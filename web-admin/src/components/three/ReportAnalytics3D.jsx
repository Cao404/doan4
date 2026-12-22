import { useCallback, useMemo } from 'react';
import Stage3DCanvas from './Stage3DCanvas';
import { clearGroup, createPanelTexture, createStageFloor } from './sceneBuilders';
import { createGlassMaterial, RoundedBoxGeometry } from './pbrEngine';
import { formatCurrency } from '../../utils/formatCurrency';

const CAMERA_PRESETS = [
  { id: 'overview', label: 'Tổng hợp 3D', pos: [0.4, 8.0, 14.4], target: [0, 1.65, 0] },
  { id: 'revenue', label: 'Doanh thu', pos: [-5.4, 4.8, 7.2], target: [-4.4, 1.6, 0] },
  { id: 'parking', label: 'Lấp đầy bãi', pos: [0.4, 5.0, 7.8], target: [0.2, 1.4, 0] },
  { id: 'violations', label: 'Vi phạm', pos: [6.4, 4.6, 7.2], target: [4.8, 1.2, 0] },
];

export default function ReportAnalytics3D({
  revenue = [],
  parking = [],
  violations = [],
  applied = {},
  totalRevenue = 0,
  usageRate = 0,
}) {
  const cashSum = useMemo(
    () => Number(revenue.find((x) => x.method === 'CASH')?._sum?.amount || 0),
    [revenue],
  );
  const bankSum = useMemo(
    () => Number(revenue.find((x) => x.method !== 'CASH')?._sum?.amount || 0),
    [revenue],
  );
  const totalViolations = useMemo(() => violations.reduce((s, x) => s + Number(x._count || 0), 0), [violations]);

  const sceneState = useMemo(
    () => ({
      cashSum,
      bankSum,
      parking: parking.slice(0, 5),
      violations: violations.slice(0, 5),
      periodText: applied.from || applied.to ? `${applied.from || '...'} → ${applied.to || 'nay'}` : 'TOÀN KỲ',
    }),
    [cashSum, bankSum, parking, violations, applied.from, applied.to],
  );

  const handleBuild = useCallback(({ THREE, scene }) => {
    scene.add(createStageFloor(28, 0x38bdf8));

    // 3 bệ phân khu báo cáo: Trái (Doanh thu), Giữa (Bãi xe), Phải (Vi phạm)
    const zones = [
      { x: -4.4, w: 3.4, title: 'DOANH THU', color: '#34d399' },
      { x: 0.2, w: 4.4, title: 'LẤP ĐẦY BÃI XE', color: '#38bdf8' },
      { x: 4.8, w: 3.4, title: 'VI PHẠM', color: '#f87171' },
    ];
    zones.forEach((z) => {
      const base = new THREE.Mesh(
        new RoundedBoxGeometry(z.w, 0.24, 3.65, 3, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x162540, metalness: 0.56, roughness: 0.28 }),
      );
      base.position.set(z.x, 0.11, 0);
      base.receiveShadow = true;
      scene.add(base);

      const labelTex = createPanelTexture({
        badge: 'PHÂN KHU BÁO CÁO',
        title: z.title,
        accent: z.color,
        width: 440,
        height: 150,
      });
      const label = new THREE.Mesh(
        new THREE.PlaneGeometry(z.w - 0.18, 0.88),
        new THREE.MeshBasicMaterial({ map: labelTex }),
      );
      label.rotation.x = -0.52;
      label.position.set(z.x, 0.44, 1.98);
      scene.add(label);
    });

    const barsGroup = new THREE.Group();
    scene.add(barsGroup);

    const animatedBars = [];

    return {
      update(st) {
        clearGroup(barsGroup);
        animatedBars.length = 0;

        // 1. Cụm Doanh thu (Tiền mặt vs Chuyển khoản)
        const maxRev = Math.max(st.cashSum, st.bankSum, 1);
        const revItems = [
          { x: -5.1, val: st.cashSum, color: 0x10b981, name: 'TIỀN MẶT' },
          { x: -3.7, val: st.bankSum, color: 0x38bdf8, name: 'CHUYỂN KHOẢN' },
        ];
        revItems.forEach((item) => {
          const h = Math.max(0.25, (item.val / maxRev) * 3.4);
          const mesh = new THREE.Mesh(
            new RoundedBoxGeometry(0.92, h, 0.92, 3, 0.06),
            new THREE.MeshPhysicalMaterial({
              color: item.color,
              emissive: item.color,
              emissiveIntensity: 0.2,
              roughness: 0.24,
              metalness: 0.35,
              clearcoat: 0.85,
            }),
          );
          mesh.position.set(item.x, 0.22 + h / 2, -0.2);
          mesh.castShadow = true;
          barsGroup.add(mesh);
          animatedBars.push({ mesh, baseY: 0.22 + h / 2, phase: item.x });

          const capTex = createPanelTexture({
            badge: item.name,
            title: formatCurrency(item.val),
            accent: item.color === 0x10b981 ? '#34d399' : '#38bdf8',
            width: 340,
            height: 130,
          });
          const cap = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.56), new THREE.MeshBasicMaterial({ map: capTex }));
          cap.position.set(item.x, 0.22 + h + 0.62, -0.2);
          barsGroup.add(cap);
        });

        // 2. Cụm Lấp đầy bãi xe (Vỏ kính sức chứa + lõi phát sáng đang đỗ)
        const areas = st.parking || [];
        const maxCap = Math.max(...areas.map((a) => Number(a.capacity || 0)), 1);
        const areaStep = areas.length > 1 ? Math.min(1.05, 3.4 / (areas.length - 1)) : 0;

        areas.forEach((a, idx) => {
          const ax = 0.2 + (idx - (areas.length - 1) / 2) * areaStep;
          const cap = Number(a.capacity || 0);
          const used = Number(a._count?.sessions || 0);
          const ratio = cap > 0 ? Math.min(1, used / cap) : 0;
          const shellH = Math.max(0.45, (cap / maxCap) * 3.2);
          const fillH = Math.max(0.12, shellH * ratio);

          const shell = new THREE.Mesh(
            new RoundedBoxGeometry(0.7, shellH, 0.7, 2, 0.04),
            createGlassMaterial(0x38bdf8, 0.22),
          );
          shell.position.set(ax, 0.22 + shellH / 2, -0.2);
          barsGroup.add(shell);

          const fillColor = ratio >= 0.9 ? 0xef4444 : ratio >= 0.7 ? 0xf59e0b : 0x34d399;
          const fill = new THREE.Mesh(
            new THREE.BoxGeometry(0.54, fillH, 0.54),
            new THREE.MeshStandardMaterial({
              color: fillColor,
              emissive: fillColor,
              emissiveIntensity: 0.24,
              roughness: 0.3,
            }),
          );
          fill.position.set(ax, 0.22 + fillH / 2, -0.2);
          barsGroup.add(fill);
        });

        // 3. Cụm Vi phạm
        const vios = st.violations || [];
        const maxVio = Math.max(...vios.map((v) => Number(v._count || 0)), 1);
        const vioStep = vios.length > 1 ? Math.min(0.7, 2.5 / (vios.length - 1)) : 0;

        if (vios.length === 0) {
          const okMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.55, 0.55, 0.22, 24),
            new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.5 }),
          );
          okMesh.position.set(4.8, 0.34, -0.2);
          barsGroup.add(okMesh);
        } else {
          vios.forEach((v, idx) => {
            const vx = 4.8 + (idx - (vios.length - 1) / 2) * vioStep;
            const vh = Math.max(0.32, (Number(v._count || 0) / maxVio) * 2.8);
            const col = v.status === 'OPEN' ? 0xef4444 : 0x34d399;
            const bar = new THREE.Mesh(
              new THREE.CylinderGeometry(0.24, 0.28, vh, 14),
              new THREE.MeshStandardMaterial({
                color: col,
                emissive: col,
                emissiveIntensity: 0.42,
                roughness: 0.3,
              }),
            );
            bar.position.set(vx, 0.22 + vh / 2, -0.2);
            bar.castShadow = true;
            barsGroup.add(bar);
          });
        }
      },
      frame(elapsed) {
        animatedBars.forEach((b) => {
          b.mesh.position.y = b.baseY + Math.sin(elapsed * 2 + b.phase) * 0.02;
        });
      },
    };
  }, []);

  return (
    <Stage3DCanvas
      title="Trung Tâm Biểu Đồ Khối 3D Đối Soát Vận Hành"
      subtitle="Đồng bộ trực tiếp theo bộ lọc thời gian và loại phương tiện"
      badge={sceneState.periodText}
      badgeTone="info"
      cameraPresets={CAMERA_PRESETS}
      defaultPreset="overview"
      minDistance={5.8}
      maxDistance={24}
      state={sceneState}
      onBuild={handleBuild}
      hint="Đổi bộ lọc ngày / loại xe ở trên để xem 3 cụm khối Doanh thu · Lấp đầy · Vi phạm tự co giãn"
      sidebar={
        <>
          <div className="sim3d-side-head">
            <div>
              <h3>Tổng quan kỳ đối soát</h3>
              <p>Kỳ lọc: {sceneState.periodText}</p>
            </div>
          </div>

          <div className="sim3d-kpis">
            <div className="sim3d-kpi is-success">
              <span>Tổng doanh thu</span>
              <strong>{formatCurrency(totalRevenue)}</strong>
            </div>
            <div className="sim3d-kpi is-accent">
              <span>Lấp đầy bãi mở</span>
              <strong>{usageRate}%</strong>
            </div>
            <div className="sim3d-kpi">
              <span>Tiền mặt</span>
              <strong>{formatCurrency(cashSum)}</strong>
            </div>
            <div className="sim3d-kpi is-accent">
              <span>Chuyển khoản</span>
              <strong>{formatCurrency(bankSum)}</strong>
            </div>
          </div>

          <div className="sim3d-meta-list">
            <div className="sim3d-meta-row">
              <span>Số bãi theo dõi</span>
              <strong className="mono">{parking.length} khu</strong>
            </div>
            <div className="sim3d-meta-row">
              <span>Tổng biên bản vi phạm</span>
              <strong className="mono">{totalViolations} biên bản</strong>
            </div>
          </div>

          <div className="sim3d-legend">
            <span>
              <i style={{ background: '#10b981' }} /> Tiền mặt / Đạt
            </span>
            <span>
              <i style={{ background: '#38bdf8' }} /> Chuyển khoản / Sức chứa
            </span>
            <span>
              <i style={{ background: '#ef4444' }} /> Quá tải / Vi phạm mở
            </span>
          </div>
        </>
      }
    />
  );
}
