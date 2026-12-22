import { useCallback, useMemo } from 'react';
import { Broadcast, PaperPlaneTilt } from '@phosphor-icons/react';
import Stage3DCanvas from './Stage3DCanvas';
import { createGlowRing, createPanelTexture, createStageFloor } from './sceneBuilders';
import { createBuildingFacadeTexture } from './sceneTextures';
import { createGuardBoothDetailed, createTreeDetailed, RoundedBoxGeometry } from './pbrEngine';

const AUDIENCE_META = {
  ALL_RESIDENTS: {
    label: 'Tất cả cư dân',
    short: 'PHÁT TỚI TOÀN BỘ TÒA CĂN HỘ',
    target: 'apartments',
    accent: '#38bdf8',
  },
  AREA_RESIDENTS: {
    label: 'Cư dân theo bãi',
    short: 'PHÁT TỚI CHỦ XE ĐANG GỬI THEO HẦM',
    target: 'basement',
    accent: '#34d399',
  },
  EXPIRING_RESIDENTS: {
    label: 'Vé sắp hết hạn (7 ngày)',
    short: 'NHẮC GIA HẠN VÉ THÁNG TẠI HẦM XE',
    target: 'basement',
    accent: '#f59e0b',
  },
  ALL_GUARDS: {
    label: 'Bảo vệ trực ca',
    short: 'PHÁT LỆNH TỚI BỐT BẢO VỆ CỔNG',
    target: 'guard',
    accent: '#a78bfa',
  },
  RESIDENT: {
    label: '1 cư dân cụ thể',
    short: 'GỬI TIN RIÊNG TỚI 1 CĂN HỘ',
    target: 'single',
    accent: '#38bdf8',
  },
};

const CAMERA_PRESETS = [
  { id: 'overview', label: 'Toàn mạng phát tin', pos: [0.4, 8.5, 14.6], target: [0, 1.9, -1.1] },
  { id: 'tower', label: 'Trạm phát BQL', pos: [4.8, 4.8, 6.4], target: [0, 1.9, 0.6] },
  { id: 'top', label: 'Bản đồ phủ sóng', pos: [0, 15.6, 5.2], target: [0, 0.5, -1.2] },
];

const TARGET_POS = {
  apartments: [-4.5, 1.6, -1.2],
  basement: [0, 1.1, -4.4],
  guard: [4.5, 1.2, -1.2],
  single: [-4.5, 2.35, -1.2],
};

export default function NotificationBroadcast3D({
  notifications = [],
  areas = [],
  residents = [],
  audience = 'ALL_RESIDENTS',
  onChangeAudience,
  onOpenCompose,
  selectedItem = null,
  pulseSeq = 0,
}) {
  const activeResidentsCount = useMemo(() => residents.filter((r) => r.status === 'ACTIVE').length, [residents]);
  const unreadCount = useMemo(() => notifications.filter((n) => !n.readAt).length, [notifications]);
  const meta = AUDIENCE_META[audience] || AUDIENCE_META.ALL_RESIDENTS;

  const sceneState = useMemo(
    () => ({
      audience,
      targetKey: meta.target,
      accent: selectedItem?.type === 'VIOLATION' ? '#ef4444' : selectedItem?.type === 'TICKET_EXPIRING' ? '#f59e0b' : meta.accent,
      short: meta.short,
      pulseSeq,
      areasCount: areas.length,
      residentsCount: activeResidentsCount,
    }),
    [audience, meta.target, meta.accent, meta.short, selectedItem?.type, pulseSeq, areas.length, activeResidentsCount],
  );

  const handleBuild = useCallback(({ THREE, scene }) => {
    scene.add(createStageFloor(28, 0x38bdf8));

    // Trung tâm: Trạm điều hành & Tháp phát sóng BQL tại (0, 0, 1.4)
    const hubPos = new THREE.Vector3(0, 0, 1.4);
    const hubBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.35, 0.55, 24),
      new THREE.MeshStandardMaterial({ color: 0x162540, metalness: 0.5, roughness: 0.35 }),
    );
    hubBase.position.set(hubPos.x, 0.28, hubPos.z);
    scene.add(hubBase);

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.22, 2.8, 12),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 }),
    );
    mast.position.set(hubPos.x, 1.9, hubPos.z);
    scene.add(mast);

    const emitterMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.5,
    });
    const emitter = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), emitterMat);
    emitter.position.set(hubPos.x, 3.45, hubPos.z);
    scene.add(emitter);

    const emitterLight = new THREE.PointLight(0x38bdf8, 12, 16);
    emitterLight.position.set(hubPos.x, 3.45, hubPos.z);
    scene.add(emitterLight);

    // 3 vòng sóng đồng tâm mở rộng liên tục quanh tháp phát sóng
    const waves = [0, 1, 2].map(() => {
      const w = createGlowRing(0.45, 0.56, 0x38bdf8, 0.75);
      w.position.set(hubPos.x, 0.06, hubPos.z);
      scene.add(w);
      return w;
    });

    // 3 cụm đích: Tòa Căn Hộ (trái), Hầm Xe (giữa sau), Bốt Bảo Vệ (phải)
    const targetGroups = {};

    // Cụm 1: Tòa Căn Hộ có mặt đứng cửa sổ sáng ấm nổi bật
    const aptGroup = new THREE.Group();
    const facadeTex = createBuildingFacadeTexture(3);
    const aptMat = new THREE.MeshStandardMaterial({
      map: facadeTex,
      color: 0xe2e8f0,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.22,
      roughness: 0.42,
    });
    const t1 = new THREE.Mesh(new RoundedBoxGeometry(1.45, 3.1, 1.45, 3, 0.06), aptMat);
    t1.position.set(-4.5, 1.55, -1.2);
    t1.castShadow = true;
    aptGroup.add(t1);
    const t2 = new THREE.Mesh(new RoundedBoxGeometry(1.15, 2.35, 1.15, 3, 0.05), aptMat);
    t2.position.set(-5.7, 1.18, -0.5);
    t2.castShadow = true;
    aptGroup.add(t2);
    const aptTree = createTreeDetailed(0.75);
    aptTree.position.set(-3.35, 0, -0.4);
    aptGroup.add(aptTree);
    const aptSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 0.72),
      new THREE.MeshBasicMaterial({
        map: createPanelTexture({ badge: 'NHÓM CƯ DÂN', title: 'TÒA CĂN HỘ', accent: '#38bdf8', width: 380, height: 120 }),
      }),
    );
    aptSign.position.set(-4.7, 4.35, -0.45);
    aptGroup.add(aptSign);
    scene.add(aptGroup);
    targetGroups.apartments = { mat: aptMat, ring: createGlowRing(1.5, 1.72, 0x38bdf8, 0.8) };
    targetGroups.apartments.ring.position.set(-4.7, 0.04, -1.0);
    scene.add(targetGroups.apartments.ring);

    // Cụm 2: Hầm xe nhiều khu
    const baseGroup = new THREE.Group();
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x34d399, emissiveIntensity: 0.22, roughness: 0.42 });
    const deck = new THREE.Mesh(new RoundedBoxGeometry(3.5, 1.18, 1.88, 3, 0.06), baseMat);
    deck.position.set(0, 0.59, -4.4);
    deck.castShadow = true;
    baseGroup.add(deck);
    const tunnelMouth = new THREE.Mesh(
      new THREE.PlaneGeometry(1.85, 0.78),
      new THREE.MeshBasicMaterial({ color: 0x040914 }),
    );
    tunnelMouth.position.set(0, 0.44, -3.45);
    baseGroup.add(tunnelMouth);
    const baseSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 0.72),
      new THREE.MeshBasicMaterial({
        map: createPanelTexture({ badge: 'NHÓM GỬI XE', title: 'HẦM XE B1/B2', accent: '#34d399', width: 380, height: 120 }),
      }),
    );
    baseSign.position.set(0, 2.55, -3.45);
    baseGroup.add(baseSign);
    scene.add(baseGroup);
    targetGroups.basement = { mat: baseMat, ring: createGlowRing(1.75, 1.98, 0x34d399, 0.8) };
    targetGroups.basement.ring.position.set(0, 0.04, -4.4);
    scene.add(targetGroups.basement.ring);

    // Cụm 3: Bốt bảo vệ kính cường lực CCTV thật
    const guardGroup = new THREE.Group();
    const guardMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0xa78bfa, emissiveIntensity: 0.25, roughness: 0.35 });
    const boothReal = createGuardBoothDetailed(0xa78bfa);
    boothReal.position.set(4.5, 0, -1.2);
    boothReal.scale.setScalar(0.84);
    guardGroup.add(boothReal);
    const guardBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 16), guardMat);
    guardBeacon.position.set(4.5, 2.08, -1.2);
    guardGroup.add(guardBeacon);
    const guardSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 0.72),
      new THREE.MeshBasicMaterial({
        map: createPanelTexture({ badge: 'NHÓM VẬN HÀNH', title: 'BỐT BẢO VỆ', accent: '#a78bfa', width: 380, height: 120 }),
      }),
    );
    guardSign.position.set(4.5, 3.3, -0.45);
    guardGroup.add(guardSign);
    scene.add(guardGroup);
    targetGroups.guard = { mat: guardMat, ring: createGlowRing(1.35, 1.56, 0xa78bfa, 0.8) };
    targetGroups.guard.ring.position.set(4.5, 0.04, -1.2);
    scene.add(targetGroups.guard.ring);

    // Chùm hạt tin nhắn bay theo đường cong từ ăng-ten tới cụm đích
    const origin = new THREE.Vector3(0, 3.45, 1.4);
    let currentDest = new THREE.Vector3(...TARGET_POS.apartments);
    let burstBoost = 0;

    const packets = Array.from({ length: 8 }, () => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.4 }),
      );
      scene.add(m);
      return m;
    });

    const lineMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 });
    const arcGeo = new THREE.BufferGeometry().setFromPoints([origin, currentDest]);
    const arcLine = new THREE.Line(arcGeo, lineMat);
    scene.add(arcLine);

    const updateArc = (dest) => {
      const mid = origin.clone().add(dest).multiplyScalar(0.5);
      mid.y += 1.05;
      const curve = new THREE.QuadraticBezierCurve3(origin, mid, dest);
      arcLine.geometry.dispose();
      arcLine.geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(28));
      return curve;
    };

    let activeCurve = updateArc(currentDest);
    let lastPulseSeq = 0;

    return {
      update(st) {
        const colNum = parseInt((st.accent || '#38bdf8').slice(1), 16);
        emitterMat.color.setHex(colNum);
        emitterMat.emissive.setHex(colNum);
        emitterLight.color.setHex(colNum);
        lineMat.color.setHex(colNum);

        waves.forEach((w) => w.material.color.setHex(colNum));
        packets.forEach((p) => {
          p.material.color.setHex(colNum);
          p.material.emissive.setHex(colNum);
        });

        const destArr = TARGET_POS[st.targetKey] || TARGET_POS.apartments;
        currentDest = new THREE.Vector3(...destArr);
        activeCurve = updateArc(currentDest);

        const activeCluster = st.targetKey === 'single' ? 'apartments' : st.targetKey;
        Object.entries(targetGroups).forEach(([key, obj]) => {
          const hit = key === activeCluster;
          obj.mat.emissive.setHex(hit ? colNum : 0x1e293b);
          obj.mat.emissiveIntensity = hit ? 0.55 : 0.08;
          obj.ring.material.color.setHex(hit ? colNum : 0x475569);
          obj.ring.material.opacity = hit ? 0.92 : 0.2;
        });

        if (st.pulseSeq > lastPulseSeq) {
          lastPulseSeq = st.pulseSeq;
          burstBoost = 1.6;
        }
      },
      frame(elapsed, delta) {
        burstBoost = Math.max(0, burstBoost - delta * 0.9);
        emitter.rotation.y = elapsed * (1.2 + burstBoost * 2);
        emitterLight.intensity = 10 + Math.sin(elapsed * 4) * 2 + burstBoost * 8;

        waves.forEach((w, idx) => {
          const t = (elapsed * (0.45 + burstBoost * 0.4) + idx * 0.33) % 1;
          const sc = 1 + t * 5.2;
          w.scale.set(sc, sc, 1);
          w.material.opacity = (1 - t) * (0.62 + burstBoost * 0.25);
        });

        packets.forEach((p, idx) => {
          const t = (elapsed * (0.55 + burstBoost * 0.45) + idx / packets.length) % 1;
          activeCurve.getPoint(t, p.position);
        });
      },
    };
  }, []);

  return (
    <Stage3DCanvas
      title="Trạm Phát Thông Báo Điều Hành BQL 3D"
      subtitle="Mô phỏng trực quan vùng phủ sóng tới Tòa căn hộ, Hầm xe hoặc Bốt bảo vệ"
      badge={meta.label}
      badgeTone={audience === 'EXPIRING_RESIDENTS' ? 'warning' : 'info'}
      cameraPresets={CAMERA_PRESETS}
      defaultPreset="overview"
      minDistance={5.5}
      maxDistance={22}
      state={sceneState}
      onBuild={handleBuild}
      actionButton={
        onOpenCompose
          ? {
              label: 'Soạn cho nhóm này',
              icon: <PaperPlaneTilt weight="bold" />,
              onClick: () => onOpenCompose(audience),
            }
          : undefined
      }
      hint="Chọn 1 trong 5 nhóm đích bên phải để xem trước luồng phát sóng tới đúng cụm chung cư"
      sidebar={
        <>
          <div className="sim3d-side-head">
            <div>
              <h3>{meta.label}</h3>
              <p>{selectedItem ? `Đang xem tin: ${selectedItem.title}` : meta.short}</p>
            </div>
          </div>

          <div className="sim3d-kpis">
            <div className="sim3d-kpi is-accent">
              <span>Cư dân hoạt động</span>
              <strong>{activeResidentsCount} tài khoản</strong>
            </div>
            <div className="sim3d-kpi is-success">
              <span>Khu bãi xe</span>
              <strong>{areas.length} bãi</strong>
            </div>
            <div className="sim3d-kpi">
              <span>Hộp thư cá nhân</span>
              <strong>{notifications.length} tin</strong>
            </div>
            <div className="sim3d-kpi is-warning">
              <span>Chưa đọc</span>
              <strong>{unreadCount} tin</strong>
            </div>
          </div>

          <div>
            <small style={{ color: '#94a3b8', display: 'block', marginBottom: 6, fontSize: 11 }}>
              Chọn nhóm đích phát sóng 3D:
            </small>
            <div className="sim3d-pills">
              {Object.entries(AUDIENCE_META).map(([key, item]) => (
                <button
                  key={key}
                  type="button"
                  className={`sim3d-pill ${audience === key ? 'is-active' : ''}`}
                  onClick={() => onChangeAudience?.(key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {onOpenCompose && (
            <button type="button" className="sim3d-cta" onClick={() => onOpenCompose(audience)}>
              <Broadcast weight="bold" size={16} />
              Phát thông báo cho nhóm này
            </button>
          )}

          <div className="sim3d-legend">
            <span>
              <i style={{ background: '#38bdf8' }} /> Cư dân
            </span>
            <span>
              <i style={{ background: '#34d399' }} /> Bãi xe
            </span>
            <span>
              <i style={{ background: '#a78bfa' }} /> Bảo vệ
            </span>
          </div>
        </>
      }
    />
  );
}
