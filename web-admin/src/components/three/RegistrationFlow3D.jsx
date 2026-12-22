import { useCallback, useMemo, useState } from 'react';
import { PlayCircle } from '@phosphor-icons/react';
import Stage3DCanvas from './Stage3DCanvas';
import {
  clearGroup,
  createGlowRing,
  createPanelTexture,
  createStageFloor,
  createVehicleMeshByType,
  resolveVehicleColor,
} from './sceneBuilders';
import { RoundedBoxGeometry } from './pbrEngine';
import { formatCurrency } from '../../utils/formatCurrency';

const CAMERA_PRESETS = [
  { id: 'overview', label: 'Toàn quy trình', pos: [0.3, 6.4, 12.8], target: [0, 1.25, -0.2] },
  { id: 'approve', label: 'Trạm 1 · Duyệt', pos: [-3.8, 3.8, 6.2], target: [-3.4, 1.15, -0.2] },
  { id: 'pay', label: 'Trạm 2 · Thu phí', pos: [0.2, 3.8, 6.2], target: [0, 1.15, -0.2] },
  { id: 'ticket', label: 'Trạm 3 · Cấp vé', pos: [4.2, 3.8, 6.2], target: [3.4, 1.15, -0.2] },
];

const STAGE_X = [-3.4, 0, 3.4];

function deriveFlow(reg) {
  if (!reg) {
    return {
      stepIndex: 0,
      tone: 'neutral',
      stageBadge: 'CHƯA CÓ HỒ SƠ',
      s1: 'CHỜ HỒ SƠ',
      s2: 'CHỜ DUYỆT',
      s3: 'CHƯA CẤP VÉ',
      isRefunded: false,
      isBlocked: false,
      hasTicket: false,
    };
  }
  const hasPaid = reg.payments?.some((p) => p.status === 'PAID');
  const hasRefunded = !hasPaid && reg.payments?.some((p) => p.status === 'REFUNDED');
  const paidTx = reg.payments?.find((p) => p.status === 'PAID' || p.status === 'REFUNDED');
  const methodLabel = paidTx?.method === 'BANK_TRANSFER' ? 'CHUYỂN KHOẢN' : paidTx?.method === 'CASH' ? 'TIỀN MẶT' : 'CHỜ THU';

  if (reg.status === 'REJECTED' || reg.status === 'CANCELLED') {
    return {
      stepIndex: 0,
      tone: reg.status === 'REJECTED' ? 'danger' : 'neutral',
      stageBadge: reg.status === 'REJECTED' ? 'BỊ TỪ CHỐI' : 'ĐÃ HỦY',
      s1: reg.status === 'REJECTED' ? 'TỪ CHỐI HỒ SƠ' : 'HỒ SƠ ĐÃ HỦY',
      s2: 'KHÔNG PHÁT SINH',
      s3: 'KHÔNG CẤP VÉ',
      isRefunded: false,
      isBlocked: true,
      hasTicket: false,
    };
  }

  if (hasRefunded) {
    return {
      stepIndex: 1,
      tone: 'danger',
      stageBadge: 'ĐÃ HOÀN TIỀN · THU HỒI VÉ',
      s1: 'HỒ SƠ ĐÃ DUYỆT',
      s2: `HOÀN TIỀN (${methodLabel})`,
      s3: 'VÉ ĐÃ THU HỒI',
      isRefunded: true,
      isBlocked: true,
      hasTicket: false,
    };
  }

  if (hasPaid && reg.ticket) {
    return {
      stepIndex: 2,
      tone: 'success',
      stageBadge: 'ĐÃ CẤP VÉ THÁNG QR',
      s1: 'ĐÃ DUYỆT GIỮ CHỖ',
      s2: `ĐÃ THU · ${methodLabel}`,
      s3: `VÉ ${reg.ticket.status}`,
      isRefunded: false,
      isBlocked: false,
      hasTicket: true,
    };
  }

  if (reg.status === 'APPROVED') {
    return {
      stepIndex: 1,
      tone: 'warning',
      stageBadge: 'CHỜ THU PHÍ',
      s1: 'ĐÃ DUYỆT GIỮ CHỖ',
      s2: 'CHỜ XÁC NHẬN TIỀN',
      s3: 'CHỜ PHÁT HÀNH VÉ',
      isRefunded: false,
      isBlocked: false,
      hasTicket: false,
    };
  }

  return {
    stepIndex: 0,
    tone: 'info',
    stageBadge: 'CHỜ BQL XÉT DUYỆT',
    s1: 'CHỜ DUYỆT HỒ SƠ',
    s2: 'CHƯA THU PHÍ',
    s3: 'CHƯA CẤP VÉ',
    isRefunded: false,
    isBlocked: false,
    hasTicket: false,
  };
}

export default function RegistrationFlow3D({ registrations = [], selectedRegistration = null }) {
  const activeReg = selectedRegistration || registrations[0] || null;
  const [replayTick, setReplayTick] = useState(0);

  const flow = useMemo(() => deriveFlow(activeReg), [activeReg]);

  const counts = useMemo(() => {
    let pending = 0;
    let awaitingPay = 0;
    let issued = 0;
    let refunded = 0;
    for (const r of registrations) {
      const paid = r.payments?.some((p) => p.status === 'PAID');
      const ref = !paid && r.payments?.some((p) => p.status === 'REFUNDED');
      if (ref) refunded += 1;
      else if (paid && r.ticket) issued += 1;
      else if (r.status === 'APPROVED') awaitingPay += 1;
      else if (r.status === 'PENDING') pending += 1;
    }
    return { pending, awaitingPay, issued, refunded };
  }, [registrations]);

  const sceneState = useMemo(
    () => ({
      id: activeReg?.id ?? 'none',
      vehicleType: activeReg?.vehicle?.type || 'MOTORBIKE',
      vehicleColor: activeReg?.vehicle?.color || '',
      plate: activeReg?.vehicle?.licensePlate || 'CHỜ HỒ SƠ',
      planName: activeReg?.plan?.name || 'Gói vé tháng',
      amount: activeReg?.quotedAmount || 0,
      flow,
      replayTick,
    }),
    [activeReg, flow, replayTick],
  );

  const handleBuild = useCallback(({ THREE, scene }) => {
    scene.add(createStageFloor(26, 0x38bdf8));

    // Dựng 3 bệ trạm quy trình: Duyệt -> Thu phí -> Cấp vé QR
    const padMaterials = [];
    const ringMeshes = [];
    const signMats = [];

    STAGE_X.forEach((x, idx) => {
      const padMat = new THREE.MeshStandardMaterial({ color: 0x162540, metalness: 0.45, roughness: 0.35 });
      padMaterials.push(padMat);
      const pad = new THREE.Mesh(new RoundedBoxGeometry(2.38, 0.28, 2.78, 3, 0.05), padMat);
      pad.position.set(x, 0.14, 0);
      pad.receiveShadow = true;
      scene.add(pad);

      // Khung vòm cổng ánh sáng đặc trưng cho từng trạm nghiệp vụ
      const archMat = new THREE.MeshStandardMaterial({ color: 0x24344f, metalness: 0.65, roughness: 0.28 });
      [-1.12, 1.12].forEach((dz) => {
        const stPost = new THREE.Mesh(new RoundedBoxGeometry(0.1, 1.75, 0.1, 2, 0.02), archMat);
        stPost.position.set(x, 1.0, dz);
        scene.add(stPost);
      });
      const archTop = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.1, 2.34, 2, 0.02), archMat);
      archTop.position.set(x, 1.88, 0);
      scene.add(archTop);

      const ring = createGlowRing(0.95, 1.1, 0x38bdf8, 0.78);
      ring.position.set(x, 0.295, 0);
      scene.add(ring);
      ringMeshes.push(ring);

      // Cột bảng LED trạm bo góc phía sau
      const pillar = new THREE.Mesh(
        new RoundedBoxGeometry(0.16, 2.25, 0.16, 2, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 }),
      );
      pillar.position.set(x, 1.12, -1.65);
      scene.add(pillar);

      const boardMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      signMats.push(boardMat);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 0.96), boardMat);
      board.position.set(x, 2.22, -1.56);
      scene.add(board);

      // Tuyến băng dẫn nối trạm idx -> idx + 1
      if (idx < 2) {
        const track = new THREE.Mesh(
          new THREE.BoxGeometry(1.05, 0.08, 0.48),
          new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.4, metalness: 0.4 }),
        );
        track.position.set(x + 1.7, 0.05, 0);
        scene.add(track);
      }
    });

    // Hạt xung tín hiệu chạy trên 2 băng dẫn
    const pulses = [];
    const pulseGeo = new THREE.SphereGeometry(0.11, 12, 12);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.2 });
      const m = new THREE.Mesh(pulseGeo, mat);
      m.position.set(-2.0, 0.18, 0);
      scene.add(m);
      pulses.push(m);
    }

    // Thẻ vé QR 3D nổi phía trên khung vòm Trạm 3 (tách hoàn toàn khỏi xe và khung vòm)
    const ticketCard = new THREE.Mesh(
      new RoundedBoxGeometry(0.92, 0.56, 0.06, 2, 0.015),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0.55,
        metalness: 0.5,
        roughness: 0.25,
      }),
    );
    ticketCard.position.set(STAGE_X[2], 2.38, 0.55);
    ticketCard.visible = false;
    scene.add(ticketCard);

    // Khối xe đại diện chạy theo tiến độ hồ sơ
    const vehicleHolder = new THREE.Group();
    vehicleHolder.position.set(STAGE_X[0], 0.28, 0);
    scene.add(vehicleHolder);

    const signTextures = [null, null, null];
    let targetX = STAGE_X[0];
    let currentX = STAGE_X[0];
    let activeStep = 0;
    let flowColor = 0x38bdf8;
    let flowReverse = false;
    let replayProgress = 1;

    return {
      update(st) {
        clearGroup(vehicleHolder);
        const mesh = createVehicleMeshByType(st.vehicleType, resolveVehicleColor(st.vehicleColor), st.plate);
        const sc = st.vehicleType === 'CAR' ? 0.55 : 0.92;
        mesh.scale.setScalar(sc);
        mesh.rotation.y = Math.PI / 2;
        vehicleHolder.add(mesh);

        const fl = st.flow;
        activeStep = fl.stepIndex;
        targetX = STAGE_X[activeStep];
        flowReverse = fl.isRefunded;
        flowColor = fl.isBlocked ? 0xef4444 : fl.hasTicket ? 0x10b981 : activeStep === 1 ? 0xf59e0b : 0x38bdf8;

        // Nếu người dùng bấm "Mô phỏng quy trình", cho xe trượt từ Trạm 1 tới đúng trạm hiện tại
        if (st.replayTick > 0) {
          currentX = STAGE_X[0];
          replayProgress = 0;
        } else {
          currentX = targetX;
          replayProgress = 1;
        }
        vehicleHolder.position.x = currentX;
        ticketCard.visible = fl.hasTicket;

        const stationMeta = [
          { badge: 'TRẠM 1 · XÉT DUYỆT', title: fl.s1, sub: st.plate },
          { badge: 'TRẠM 2 · THU PHÍ', title: fl.s2, sub: st.amount ? formatCurrency(st.amount) : 'Chưa tính' },
          { badge: 'TRẠM 3 · CẤP VÉ QR', title: fl.s3, sub: st.planName },
        ];

        stationMeta.forEach((meta, idx) => {
          const isReached = idx <= activeStep;
          const accentHex =
            idx === activeStep && fl.isBlocked
              ? '#ef4444'
              : fl.hasTicket || idx < activeStep
                ? '#34d399'
                : idx === activeStep
                  ? '#38bdf8'
                  : '#64748b';
          const ringColor = parseInt(accentHex.slice(1), 16);
          ringMeshes[idx].material.color.setHex(ringColor);
          ringMeshes[idx].material.opacity = isReached ? 0.92 : 0.25;
          padMaterials[idx].emissive = new THREE.Color(ringColor);
          padMaterials[idx].emissiveIntensity = idx === activeStep ? 0.16 : 0.04;

          if (signTextures[idx]) signTextures[idx].dispose();
          signTextures[idx] = createPanelTexture({
            badge: meta.badge,
            title: meta.title,
            subtitle: meta.sub,
            accent: accentHex,
            width: 512,
            height: 220,
          });
          signMats[idx].map = signTextures[idx];
          signMats[idx].needsUpdate = true;
        });

        pulses.forEach((p) => {
          p.material.color.setHex(flowColor);
          p.material.emissive.setHex(flowColor);
        });
      },
      frame(elapsed, delta) {
        if (replayProgress < 1) {
          replayProgress = Math.min(1, replayProgress + delta * 0.65);
          const eased = 1 - Math.pow(1 - replayProgress, 3);
          vehicleHolder.position.x = STAGE_X[0] + (targetX - STAGE_X[0]) * eased;
        }
        vehicleHolder.position.y = 0.28 + Math.sin(elapsed * 2.4) * 0.025;

        if (ticketCard.visible) {
          ticketCard.rotation.y = elapsed * 0.9;
          ticketCard.position.y = 2.42 + Math.sin(elapsed * 2.2) * 0.07;
        }

        // Hạt xung chạy giữa các trạm đã thông
        pulses.forEach((p, idx) => {
          const seg = idx < 3 ? 0 : 1;
          const activeSeg = flowReverse ? seg <= 1 : seg < activeStep;
          p.visible = activeSeg;
          if (!activeSeg) return;
          const rawT = (elapsed * 0.65 + (idx % 3) * 0.33) % 1;
          const t = flowReverse ? 1 - rawT : rawT;
          p.position.x = STAGE_X[seg] + 1.18 + t * 1.04;
        });
      },
      dispose() {
        signTextures.forEach((t) => t?.dispose());
      },
    };
  }, []);

  return (
    <Stage3DCanvas
      title="Dây Chuyền 3 Trạm Đăng Ký Vé Tháng 3D"
      subtitle="Mô phỏng trực tiếp luồng Duyệt giữ chỗ → Thu phí thực nhận → Cấp thẻ QR"
      badge={flow.stageBadge}
      badgeTone={flow.tone}
      cameraPresets={CAMERA_PRESETS}
      defaultPreset="overview"
      minDistance={5}
      maxDistance={20}
      state={sceneState}
      onBuild={handleBuild}
      actionButton={{
        label: 'Mô phỏng luồng',
        icon: <PlayCircle weight="bold" />,
        onClick: () => setReplayTick((v) => v + 1),
      }}
      hint="Chọn hồ sơ trong bảng · Bấm 'Mô phỏng luồng' để diễn hoạt xe chạy qua từng trạm"
      sidebar={
        <>
          <div className="sim3d-side-head">
            <div>
              <h3>{activeReg ? `${activeReg.vehicle.licensePlate} · ${activeReg.resident.user.fullName}` : 'Chưa có hồ sơ'}</h3>
              <p>
                {activeReg
                  ? `${activeReg.plan.name} · ${formatCurrency(activeReg.quotedAmount)} (${activeReg.plan.durationMonths} tháng)`
                  : 'Chọn hồ sơ đăng ký để mô phỏng tiến độ.'}
              </p>
            </div>
          </div>

          <div className="sim3d-kpis">
            <div className="sim3d-kpi is-accent">
              <span>Chờ duyệt</span>
              <strong>{counts.pending} hồ sơ</strong>
            </div>
            <div className="sim3d-kpi is-warning">
              <span>Chờ thu phí</span>
              <strong>{counts.awaitingPay} hồ sơ</strong>
            </div>
            <div className="sim3d-kpi is-success">
              <span>Đã cấp vé</span>
              <strong>{counts.issued} vé</strong>
            </div>
            <div className="sim3d-kpi is-danger">
              <span>Đã hoàn tiền</span>
              <strong>{counts.refunded} hồ sơ</strong>
            </div>
          </div>

          <div className="sim3d-meta-list">
            <div className="sim3d-meta-row">
              <span>Trạm 1 · Hồ sơ</span>
              <strong>{flow.s1}</strong>
            </div>
            <div className="sim3d-meta-row">
              <span>Trạm 2 · Tài chính</span>
              <strong>{flow.s2}</strong>
            </div>
            <div className="sim3d-meta-row">
              <span>Trạm 3 · Vé tháng</span>
              <strong>{flow.s3}</strong>
            </div>
          </div>

          <div className="sim3d-legend">
            <span>
              <i style={{ background: '#38bdf8' }} /> Đang chờ xử lý
            </span>
            <span>
              <i style={{ background: '#34d399' }} /> Đạt / Đã cấp vé
            </span>
            <span>
              <i style={{ background: '#f59e0b' }} /> Chờ thu tiền
            </span>
            <span>
              <i style={{ background: '#ef4444' }} /> Từ chối / Hoàn tiền
            </span>
          </div>
        </>
      }
    />
  );
}
