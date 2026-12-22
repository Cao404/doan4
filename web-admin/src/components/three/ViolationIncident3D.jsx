import { useCallback, useEffect, useMemo, useState } from 'react';
import { ShieldCheck } from '@phosphor-icons/react';
import Stage3DCanvas from './Stage3DCanvas';
import {
  clearGroup,
  createGlowRing,
  createPanelTexture,
  createStageFloor,
  createVehicleMeshByType,
  resolveVehicleColor,
} from './sceneBuilders';
import { createBarrierStripeTexture, createPillarHazardTexture } from './sceneTextures';
import {
  createAnprCameraPost,
  createBarrierGateDetailed,
  createConcreteWallTexture,
  createGuardBoothDetailed,
  createQrKioskDetailed,
  RoundedBoxGeometry,
} from './pbrEngine';
import { formatCurrency } from '../../utils/formatCurrency';

const TYPE_META = {
  INVALID_QR: { label: 'QR không hợp lệ', short: 'LỖI MÃ QR · TỪ CHỐI MỞ CỔNG', accent: '#ef4444' },
  EXPIRED_TICKET: { label: 'Vé hết hạn', short: 'VÉ THÁNG ĐÃ HẾT HẠN', accent: '#f97316' },
  WRONG_VEHICLE: { label: 'Sai phương tiện', short: 'SAI KHỚP LOẠI XE / BIỂN SỐ', accent: '#f59e0b' },
  UNAUTHORIZED_VEHICLE: { label: 'Xe chưa đăng ký', short: 'XE LẠ CHƯA ĐĂNG KÝ VÉ THÁNG', accent: '#ef4444' },
  OTHER: { label: 'Vi phạm khác', short: 'CẢNH BÁO SỰ CỐ NỘI QUY HẦM', accent: '#eab308' },
};

const CAMERA_PRESETS = [
  { id: 'overview', label: 'Toàn hiện trường', pos: [7.4, 4.8, 9.2], target: [0, 1.35, 0] },
  { id: 'gate', label: 'Cận cổng barrier', pos: [3.4, 2.4, 5.4], target: [0.3, 1.35, -0.6] },
  { id: 'scanner', label: 'Cột quét QR', pos: [-4.8, 2.6, 4.8], target: [-1.2, 1.15, 0.2] },
];

export default function ViolationIncident3D({ violations = [], selectedViolation = null }) {
  const activeVio = selectedViolation || violations[0] || null;
  const [previewResolved, setPreviewResolved] = useState(false);

  useEffect(() => {
    setPreviewResolved(false);
  }, [activeVio?.id]);

  const counts = useMemo(() => {
    let open = 0;
    let resolved = 0;
    let fineTotal = 0;
    for (const v of violations) {
      if (v.status === 'OPEN') open += 1;
      else resolved += 1;
      fineTotal += Number(v.fineAmount || 0);
    }
    return { open, resolved, fineTotal };
  }, [violations]);

  const effectiveResolved = activeVio ? activeVio.status === 'RESOLVED' || previewResolved : true;

  const sceneState = useMemo(
    () => ({
      id: activeVio?.id ?? 'none',
      type: activeVio?.type || 'OTHER',
      resolved: effectiveResolved,
      hasItem: Boolean(activeVio),
      plate: activeVio?.vehicle?.licensePlate || 'CHƯA CÓ BIÊN BẢN',
      vehicleType: activeVio?.vehicle?.type || 'MOTORBIKE',
      vehicleColor: activeVio?.vehicle?.color || '',
      fineAmount: activeVio?.fineAmount || 0,
    }),
    [activeVio, effectiveResolved],
  );

  const handleBuild = useCallback(({ THREE, scene, trackTex }) => {
    scene.add(createStageFloor(26, 0xf59e0b));

    // Làn đường kiểm soát cổng hầm
    const lane = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 14),
      new THREE.MeshStandardMaterial({ color: 0x131f34, roughness: 0.58, metalness: 0.16 }),
    );
    lane.rotation.x = -Math.PI / 2;
    lane.position.y = 0.018;
    lane.receiveShadow = true;
    scene.add(lane);

    // Tường vây bê tông phía sau + ống PCCC sơn đỏ
    const wallTex = trackTex(createConcreteWallTexture('CỔNG KIỂM SOÁT AN NINH HẦM B1'));
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(16, 4.0, 0.35),
      new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.72 }),
    );
    backWall.position.set(0, 2.0, -4.2);
    scene.add(backWall);

    const pipeRed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.55, roughness: 0.26 }),
    );
    pipeRed.rotation.z = Math.PI / 2;
    pipeRed.position.set(0, 3.65, -3.85);
    scene.add(pipeRed);

    // 2 cột cổng hầm sọc hazard bo góc + thanh dầm biển LED
    const pillarTex = trackTex(createPillarHazardTexture('B1'));
    const pillarMat = new THREE.MeshStandardMaterial({ map: pillarTex, roughness: 0.58 });
    [-2.5, 2.5].forEach((x) => {
      const col = new THREE.Mesh(new RoundedBoxGeometry(0.48, 3.25, 0.48, 2, 0.05), pillarMat);
      col.position.set(x, 1.625, -1.2);
      col.castShadow = true;
      scene.add(col);
    });

    const beam = new THREE.Mesh(
      new RoundedBoxGeometry(5.6, 0.98, 0.52, 2, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.58, roughness: 0.34 }),
    );
    beam.position.set(0, 3.12, -1.16);
    scene.add(beam);

    const signMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const signFace = new THREE.Mesh(new THREE.PlaneGeometry(4.85, 0.82), signMat);
    signFace.position.set(0, 3.12, -0.89);
    scene.add(signFace);

    // Bốt bảo vệ kính cường lực CCTV đặt bên phải cổng + Cột camera ANPR
    const booth = createGuardBoothDetailed(0xf59e0b);
    booth.position.set(3.8, 0, -1.05);
    booth.scale.setScalar(0.84);
    scene.add(booth);

    const anpr = createAnprCameraPost();
    anpr.position.set(2.3, 0, 1.6);
    anpr.rotation.y = Math.PI * 0.72;
    scene.add(anpr);

    // Barrier công nghiệp có đèn LED dọc cần
    const stripeTex = trackTex(createBarrierStripeTexture());
    const barrierUnit = createBarrierGateDetailed(stripeTex, 3.85, 'x');
    barrierUnit.group.position.set(-2.05, 0, -0.35);
    scene.add(barrierUnit.group);
    const barrierPivot = barrierUnit.pivot;

    // Cột máy quét QR chi tiết inox bên trái xe
    const qrKiosk = createQrKioskDetailed(0xef4444);
    qrKiosk.group.position.set(-2.05, 0, 1.45);
    qrKiosk.group.rotation.y = Math.PI / 2;
    scene.add(qrKiosk.group);

    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 2.8,
    });
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 16), beaconMat);
    beacon.position.set(-2.05, 1.68, 1.45);
    scene.add(beacon);

    const alertLight = new THREE.PointLight(0xef4444, 11, 14);
    alertLight.position.set(0, 2.5, 1.2);
    scene.add(alertLight);

    // Nhóm hiệu ứng đặc thù cho từng loại vi phạm
    const incidentFx = new THREE.Group();
    scene.add(incidentFx);

    // Tia laser quét lỗi QR (INVALID_QR)
    const qrLaser = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.05, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.85 }),
    );
    qrLaser.position.set(-0.9, 1.15, 1.45);
    incidentFx.add(qrLaser);

    // Khung laser so khớp lệch loại xe (WRONG_VEHICLE)
    const mismatchCage = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.55, 3.9),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true, transparent: true, opacity: 0.72 }),
    );
    mismatchCage.position.set(0, 0.9, 1.65);
    incidentFx.add(mismatchCage);

    // 3 cọc tiêu chắn đầu xe lạ (UNAUTHORIZED_VEHICLE)
    const conesGroup = new THREE.Group();
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
    const coneBandMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfef08a, emissiveIntensity: 0.4 });
    [-0.95, 0, 0.95].forEach((x) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.62, 14), coneMat);
      cone.position.set(x, 0.31, -0.05);
      conesGroup.add(cone);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.14, 14), coneBandMat);
      band.position.set(x, 0.34, -0.05);
      conesGroup.add(band);
    });
    incidentFx.add(conesGroup);

    // Vòng cảnh báo dưới gầm xe
    const groundRing = createGlowRing(1.55, 1.78, 0xef4444, 0.85);
    groundRing.position.set(0, 0.03, 1.65);
    scene.add(groundRing);

    const vehicleHolder = new THREE.Group();
    vehicleHolder.position.set(0, 0.02, 1.75);
    scene.add(vehicleHolder);

    let signTex = null;
    let targetBarrierAngle = 0;
    let isOpenAlert = false;

    return {
      update(st) {
        clearGroup(vehicleHolder);
        const mesh = createVehicleMeshByType(st.vehicleType, resolveVehicleColor(st.vehicleColor), st.plate);
        mesh.rotation.y = Math.PI; // Hướng mũi xe tiến vào cổng barrier (-Z)
        mesh.scale.setScalar(st.vehicleType === 'CAR' ? 0.86 : 1.25);
        vehicleHolder.add(mesh);

        const meta = TYPE_META[st.type] || TYPE_META.OTHER;
        isOpenAlert = st.hasItem && !st.resolved;
        const accentHex = isOpenAlert ? meta.accent : '#34d399';
        const colorNum = parseInt(accentHex.slice(1), 16);

        targetBarrierAngle = isOpenAlert ? 0 : 1.18;
        barrierUnit.setOpenColor(!isOpenAlert);
        qrKiosk.glowMat.color.setHex(colorNum);
        qrKiosk.glowMat.emissive.setHex(colorNum);
        beaconMat.color.setHex(colorNum);
        beaconMat.emissive.setHex(colorNum);
        alertLight.color.setHex(colorNum);
        groundRing.material.color.setHex(colorNum);

        // Hiển thị hiệu ứng đặc trưng khớp loại vi phạm khi đang OPEN
        qrLaser.visible = isOpenAlert && st.type === 'INVALID_QR';
        mismatchCage.visible = isOpenAlert && st.type === 'WRONG_VEHICLE';
        conesGroup.visible = isOpenAlert && (st.type === 'UNAUTHORIZED_VEHICLE' || st.type === 'OTHER');

        if (signTex) signTex.dispose();
        signTex = createPanelTexture({
          badge: isOpenAlert ? `SỰ CỐ · ${meta.label}` : 'ĐÃ XỬ LÝ · MỞ CỔNG AN TOÀN',
          title: isOpenAlert ? meta.short : `BIỂN SỐ ${st.plate} · ĐÃ ĐÓNG BIÊN BẢN`,
          subtitle: st.fineAmount ? `Mức phạt: ${formatCurrency(st.fineAmount)}` : 'Cổng kiểm soát tầng hầm B1',
          accent: accentHex,
          width: 896,
          height: 180,
        });
        signMat.map = signTex;
        signMat.needsUpdate = true;
      },
      frame(elapsed, delta) {
        barrierPivot.rotation.z += (targetBarrierAngle - barrierPivot.rotation.z) * Math.min(1, delta * 5.2);
        if (isOpenAlert) {
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * 7.2);
          beaconMat.emissiveIntensity = 1.4 + pulse * 2.2;
          alertLight.intensity = 7 + pulse * 8;
          qrLaser.position.y = 0.95 + Math.sin(elapsed * 5.5) * 0.35;
          mismatchCage.rotation.y = Math.sin(elapsed * 1.4) * 0.08;
        } else {
          beaconMat.emissiveIntensity = 1.5;
          alertLight.intensity = 8;
        }
      },
      dispose() {
        if (signTex) signTex.dispose();
      },
    };
  }, []);

  const meta = TYPE_META[activeVio?.type] || TYPE_META.OTHER;

  return (
    <Stage3DCanvas
      title="Mô Phỏng Hiện Trường Vi Phạm Cổng Hầm 3D"
      subtitle="Tái hiện đúng 5 mã sự cố kiểm soát vé và trạng thái chặn/mở barrier"
      badge={activeVio ? (effectiveResolved ? 'ĐÃ XỬ LÝ' : meta.label) : 'AN TOÀN'}
      badgeTone={!activeVio ? 'success' : effectiveResolved ? 'success' : 'danger'}
      cameraPresets={CAMERA_PRESETS}
      defaultPreset="overview"
      minDistance={4.2}
      maxDistance={18}
      state={sceneState}
      onBuild={handleBuild}
      actionButton={
        activeVio && activeVio.status === 'OPEN'
          ? {
              label: previewResolved ? 'Về hiện trường lỗi' : 'Mô phỏng sau xử lý',
              icon: <ShieldCheck weight="bold" />,
              active: previewResolved,
              onClick: () => setPreviewResolved((v) => !v),
            }
          : undefined
      }
      hint="Chọn biên bản vi phạm trong bảng để xem đúng kịch bản cổng hầm (QR lỗi, hết hạn, sai xe, xe lạ)"
      sidebar={
        <>
          <div className="sim3d-side-head">
            <div>
              <h3>
                {activeVio
                  ? `BB-${String(activeVio.id).padStart(5, '0')} · ${activeVio.vehicle.licensePlate}`
                  : 'Không có vi phạm'}
              </h3>
              <p>{activeVio ? activeVio.description : 'Hệ thống ghi nhận mọi phương tiện đều tuân thủ nội quy.'}</p>
            </div>
          </div>

          <div className="sim3d-kpis">
            <div className="sim3d-kpi is-danger">
              <span>Chưa xử lý</span>
              <strong>{counts.open} biên bản</strong>
            </div>
            <div className="sim3d-kpi is-success">
              <span>Đã xử lý</span>
              <strong>{counts.resolved} biên bản</strong>
            </div>
            <div className="sim3d-kpi is-warning">
              <span>Tổng phạt (lọc)</span>
              <strong>{formatCurrency(counts.fineTotal)}</strong>
            </div>
            <div className="sim3d-kpi is-accent">
              <span>Loại sự cố</span>
              <strong>{activeVio ? meta.label : '-'}</strong>
            </div>
          </div>

          {activeVio && (
            <div className="sim3d-meta-list">
              <div className="sim3d-meta-row">
                <span>Người lập</span>
                <strong>{activeVio.guard?.fullName || '-'}</strong>
              </div>
              <div className="sim3d-meta-row">
                <span>Mức phạt biên bản</span>
                <strong className="mono">{activeVio.fineAmount ? formatCurrency(activeVio.fineAmount) : 'Nhắc nhở'}</strong>
              </div>
              <div className="sim3d-meta-row">
                <span>Kết quả xử lý</span>
                <strong>{activeVio.resolution || (previewResolved ? 'Đang xem thử mở cổng' : 'Chờ BQL xử lý')}</strong>
              </div>
            </div>
          )}

          <div className="sim3d-legend">
            <span>
              <i style={{ background: '#ef4444' }} /> Barrier chặn · Chưa xử lý
            </span>
            <span>
              <i style={{ background: '#34d399' }} /> Đã xử lý · Mở cổng
            </span>
          </div>
        </>
      }
    />
  );
}
