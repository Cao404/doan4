import { useCallback, useEffect, useMemo, useRef } from 'react';
import Stage3DCanvas from './Stage3DCanvas';
import {
  clearGroup,
  createGlowRing,
  createPanelTexture,
  createStageFloor,
  createVehicleMeshByType,
} from './sceneBuilders';
import { RoundedBoxGeometry } from './pbrEngine';
import { formatCurrency } from '../../utils/formatCurrency';

const VEHICLE_TIERS = [
  { type: 'BICYCLE', label: 'Xe đạp', color: 0x34d399, x: -4.5 },
  { type: 'ELECTRIC_BIKE', label: 'Xe điện', color: 0x38bdf8, x: -1.5 },
  { type: 'MOTORBIKE', label: 'Xe máy', color: 0x60a5fa, x: 1.5 },
  { type: 'CAR', label: 'Ô tô', color: 0xf59e0b, x: 4.5 },
];

const CAMERA_PRESETS = [
  { id: 'overview', label: 'So sánh 4 gói', pos: [0.4, 6.2, 11.4], target: [0, 1.35, -0.4] },
  { id: 'angle', label: 'Góc nghiêng', pos: [8.8, 5.2, 8.2], target: [0, 1.2, -0.5] },
  { id: 'areas', label: 'Liên kết bãi xe', pos: [0.2, 9.8, 7.6], target: [0, 0.8, -1.6] },
];

export default function PricingTiers3D({
  plans = [],
  prices = [],
  areas = [],
  focusedPlan = null,
  focusedPrice = null,
  onSelectVehicleType,
}) {
  const onSelectTypeRef = useRef(onSelectVehicleType);
  useEffect(() => {
    onSelectTypeRef.current = onSelectVehicleType;
  }, [onSelectVehicleType]);

  const activeType = focusedPrice?.plan?.vehicleType || focusedPlan?.vehicleType || plans[0]?.vehicleType || 'MOTORBIKE';
  const activeAreaId = focusedPrice ? focusedPrice.areaId ?? 'ALL' : 'ALL';

  const tierStats = useMemo(() => {
    return VEHICLE_TIERS.map((tier) => {
      const matchingPlans = plans.filter((p) => p.vehicleType === tier.type && p.status === 'ACTIVE');
      const allPlans = plans.filter((p) => p.vehicleType === tier.type);
      const list = matchingPlans.length ? matchingPlans : allPlans;
      const minPrice = list.length ? Math.min(...list.map((p) => Number(p.monthlyPrice || 0))) : 0;
      const maxPrice = list.length ? Math.max(...list.map((p) => Number(p.monthlyPrice || 0))) : 0;
      return {
        ...tier,
        planCount: list.length,
        minPrice,
        maxPrice,
        displayPrice: focusedPrice?.plan?.vehicleType === tier.type
          ? Number(focusedPrice.amount || 0)
          : focusedPlan?.vehicleType === tier.type
            ? Number(focusedPlan.monthlyPrice || 0)
            : minPrice,
      };
    });
  }, [plans, focusedPlan, focusedPrice]);

  const sceneState = useMemo(
    () => ({
      tierStats,
      areas,
      activeType,
      activeAreaId,
      focusedPriceId: focusedPrice?.id ?? null,
    }),
    [tierStats, areas, activeType, activeAreaId, focusedPrice?.id],
  );

  const handleBuild = useCallback(({ THREE, scene }) => {
    scene.add(createStageFloor(28, 0x38bdf8));

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    let clickTargets = [];
    let activeRing = null;
    let beamMeshes = [];

    return {
      update(st) {
        clearGroup(dynamicGroup);
        clickTargets = [];
        activeRing = null;
        beamMeshes = [];

        const maxVal = Math.max(...st.tierStats.map((t) => t.displayPrice || 0), 100000);
        const tierTopPoints = new Map();

        st.tierStats.forEach((tier) => {
          const isSelected = tier.type === st.activeType;
          const ratio = tier.displayPrice > 0 ? Math.pow(tier.displayPrice / maxVal, 0.55) : 0.15;
          const plinthH = 0.45 + ratio * 1.45;

          const plinth = new THREE.Mesh(
            new RoundedBoxGeometry(2.25, plinthH, 2.35, 3, 0.06),
            new THREE.MeshStandardMaterial({
              color: isSelected ? 0x1e3a8a : 0x162540,
              emissive: isSelected ? 0x2563eb : 0x0f172a,
              emissiveIntensity: isSelected ? 0.42 : 0.08,
              metalness: 0.58,
              roughness: 0.24,
            }),
          );
          plinth.position.set(tier.x, plinthH / 2, 0.6);
          plinth.castShadow = true;
          plinth.receiveShadow = true;
          plinth.userData = { vehicleType: tier.type };
          dynamicGroup.add(plinth);
          clickTargets.push(plinth);

          // Vòng sáng mặt bục
          const ring = createGlowRing(0.88, 1.02, isSelected ? 0x38bdf8 : tier.color, isSelected ? 0.95 : 0.35);
          ring.position.set(tier.x, plinthH + 0.02, 0.6);
          dynamicGroup.add(ring);
          if (isSelected) activeRing = ring;

          // Mô hình xe đặt trên bục (xoay nghiêng ngang để khoe trọn dáng xe kể cả xe đạp)
          const vehicle = createVehicleMeshByType(tier.type, tier.color);
          const sc = tier.type === 'CAR' ? 0.52 : tier.type === 'BICYCLE' ? 0.95 : 0.86;
          vehicle.scale.setScalar(sc);
          vehicle.position.set(tier.x, plinthH + 0.02, 0.6);
          vehicle.rotation.y = tier.type === 'BICYCLE' ? Math.PI / 2 - 0.35 : isSelected ? 0.62 : 0.45;
          dynamicGroup.add(vehicle);

          // Bảng LED giá tiền gắn mặt trước bục
          const priceTex = createPanelTexture({
            badge: `${tier.label} · ${tier.planCount} GÓI`,
            title: tier.displayPrice ? formatCurrency(tier.displayPrice) : 'Chưa đặt giá',
            subtitle: 'MỖI THÁNG',
            accent: isSelected ? '#38bdf8' : '#94a3b8',
            width: 440,
            height: 190,
          });
          const labelBoard = new THREE.Mesh(
            new THREE.PlaneGeometry(2.05, 0.88),
            new THREE.MeshBasicMaterial({ map: priceTex }),
          );
          labelBoard.position.set(tier.x, Math.max(0.46, plinthH * 0.5), 1.79);
          dynamicGroup.add(labelBoard);

          tierTopPoints.set(tier.type, new THREE.Vector3(tier.x, plinthH, -0.55));
        });

        // Dãy khối bãi xe phía sau (Z = -3.8) + tia nối tới bãi áp dụng giá
        const areaList = (st.areas || []).slice(0, 6);
        const areaSpacing = areaList.length > 1 ? Math.min(2.6, 11.2 / (areaList.length - 1)) : 0;
        const originPt = tierTopPoints.get(st.activeType) || new THREE.Vector3(0, 1.2, -0.55);

        areaList.forEach((area, idx) => {
          const ax = (idx - (areaList.length - 1) / 2) * areaSpacing;
          const isMatched = st.activeAreaId === 'ALL' || Number(st.activeAreaId) === area.id;
          const isActiveArea = area.status === 'ACTIVE';

          const block = new THREE.Mesh(
            new RoundedBoxGeometry(1.75, 0.66, 1.24, 3, 0.06),
            new THREE.MeshStandardMaterial({
              color: isMatched ? (isActiveArea ? 0x0f766e : 0x64748b) : 0x16243d,
              emissive: isMatched && isActiveArea ? 0x14b8a6 : 0x000000,
              emissiveIntensity: isMatched ? 0.42 : 0,
              metalness: 0.48,
              roughness: 0.3,
            }),
          );
          block.position.set(ax, 0.31, -3.7);
          dynamicGroup.add(block);

          const areaTex = createPanelTexture({
            badge: area.code,
            title: area.name,
            accent: isMatched ? '#34d399' : '#64748b',
            width: 360,
            height: 140,
          });
          const aSign = new THREE.Mesh(
            new THREE.PlaneGeometry(1.65, 0.56),
            new THREE.MeshBasicMaterial({ map: areaTex }),
          );
          aSign.position.set(ax, 0.98, -3.7);
          dynamicGroup.add(aSign);

          if (isMatched) {
            const dest = new THREE.Vector3(ax, 0.55, -3.1);
            const dist = originPt.distanceTo(dest);
            const beam = new THREE.Mesh(
              new THREE.CylinderGeometry(0.032, 0.032, dist, 8),
              new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 }),
            );
            beam.position.copy(originPt).add(dest).multiplyScalar(0.5);
            beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dest.clone().sub(originPt).normalize());
            dynamicGroup.add(beam);
            beamMeshes.push(beam);
          }
        });
      },
      frame(elapsed) {
        if (activeRing) {
          const s = 1 + Math.sin(elapsed * 2.8) * 0.06;
          activeRing.scale.set(s, s, 1);
        }
        beamMeshes.forEach((b, idx) => {
          b.material.opacity = 0.45 + 0.4 * Math.sin(elapsed * 3.2 + idx * 0.6);
        });
      },
      onClick(raycaster) {
        const hits = raycaster.intersectObjects(clickTargets, false);
        const type = hits[0]?.object?.userData?.vehicleType;
        if (type) onSelectTypeRef.current?.(type);
      },
    };
  }, []);

  const activeTier = tierStats.find((t) => t.type === activeType) || tierStats[2];

  return (
    <Stage3DCanvas
      title="Bục Trưng Bày Biểu Phí & Phạm Vi Bãi Xe 3D"
      subtitle="So sánh độ cao mức phí 4 loại phương tiện và khu vực hầm xe áp dụng"
      badge={focusedPrice ? 'CẤU HÌNH GIÁ KHU VỰC' : activeTier.label}
      badgeTone="info"
      cameraPresets={CAMERA_PRESETS}
      defaultPreset="overview"
      minDistance={5.5}
      maxDistance={22}
      state={sceneState}
      onBuild={handleBuild}
      hint="Bấm trực tiếp bục xe 3D hoặc chọn dòng ở bảng Gói gửi / Lịch sử mức giá để soi khu áp dụng"
      sidebar={
        <>
          <div className="sim3d-side-head">
            <div>
              <h3>{focusedPrice ? focusedPrice.plan.name : focusedPlan?.name || `Nhóm ${activeTier.label}`}</h3>
              <p>
                {focusedPrice
                  ? `Áp dụng tại: ${focusedPrice.area?.name || 'Tất cả khu vực bãi xe'}`
                  : focusedPlan
                    ? `Thời hạn chuẩn ${focusedPlan.durationMonths} tháng · ${focusedPlan.code}`
                    : 'Chọn gói hoặc bảng giá để xem liên kết bãi xe.'}
              </p>
            </div>
          </div>

          <div className="sim3d-kpis">
            <div className="sim3d-kpi is-accent">
              <span>Đơn giá đang soi</span>
              <strong>{activeTier.displayPrice ? formatCurrency(activeTier.displayPrice) : '-'}</strong>
            </div>
            <div className="sim3d-kpi is-success">
              <span>Tổng gói / bảng giá</span>
              <strong>
                {plans.length} gói · {prices.length} mức
              </strong>
            </div>
          </div>

          <div>
            <small style={{ color: '#94a3b8', display: 'block', marginBottom: 6, fontSize: 11 }}>
              Chọn nhanh nhóm phương tiện:
            </small>
            <div className="sim3d-pills">
              {tierStats.map((t) => (
                <button
                  key={t.type}
                  type="button"
                  className={`sim3d-pill ${activeType === t.type ? 'is-active' : ''}`}
                  onClick={() => onSelectVehicleType?.(t.type)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="sim3d-meta-list">
            <div className="sim3d-meta-row">
              <span>Khu vực áp dụng</span>
              <strong>{focusedPrice ? focusedPrice.area?.name || 'Toàn bộ hầm xe' : `${areas.length} bãi xe`}</strong>
            </div>
            <div className="sim3d-meta-row">
              <span>Khung giá {activeTier.label}</span>
              <strong className="mono">
                {activeTier.minPrice ? formatCurrency(activeTier.minPrice) : '-'}
              </strong>
            </div>
          </div>

          <div className="sim3d-legend">
            <span>
              <i style={{ background: '#38bdf8' }} /> Đang soi & tia nối bãi
            </span>
            <span>
              <i style={{ background: '#14b8a6' }} /> Bãi xe áp dụng
            </span>
          </div>
        </>
      }
    />
  );
}
