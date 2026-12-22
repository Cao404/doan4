import { useCallback, useEffect, useMemo, useRef } from 'react';
import Stage3DCanvas from './Stage3DCanvas';
import { clearGroup, createGlowRing, createPanelTexture, createStageFloor } from './sceneBuilders';
import { createGlassMaterial, createTreeDetailed, RoundedBoxGeometry } from './pbrEngine';

const CAMERA_PRESETS = [
  { id: 'overview', label: 'Toàn khu tháp', pos: [11.2, 8.6, 15.8], target: [0, 1.85, 0] },
  { id: 'front', label: 'Mặt đứng', pos: [0.4, 5.2, 16.0], target: [0, 1.9, 0] },
  { id: 'top', label: 'Mặt bằng trên cao', pos: [0.2, 16.5, 6.4], target: [0, 1.2, 0] },
];

export default function ApartmentTower3D({ apartments = [], selectedApartment = null, onSelectApartment }) {
  const onSelectRef = useRef(onSelectApartment);
  useEffect(() => {
    onSelectRef.current = onSelectApartment;
  }, [onSelectApartment]);

  const activeApt = selectedApartment || apartments[0] || null;

  const stats = useMemo(() => {
    const buildings = new Set(apartments.map((a) => a.building));
    let occupied = 0;
    let empty = 0;
    let inactive = 0;
    let totalResidents = 0;
    for (const a of apartments) {
      const cnt = a._count?.residents ?? 0;
      totalResidents += cnt;
      if (a.status !== 'ACTIVE') inactive += 1;
      else if (cnt > 0) occupied += 1;
      else empty += 1;
    }
    return { buildingCount: buildings.size, occupied, empty, inactive, totalResidents };
  }, [apartments]);

  const sceneState = useMemo(
    () => ({
      apartments,
      selectedId: activeApt?.id ?? null,
    }),
    [apartments, activeApt?.id],
  );

  const handleBuild = useCallback(({ THREE, scene }) => {
    scene.add(createStageFloor(30, 0x38bdf8));

    // Khối đế tầng hầm gửi xe chung cư B1 bo góc + tiểu cảnh sân vườn cây xanh + đèn lối đi
    const podium = new THREE.Mesh(
      new RoundedBoxGeometry(16.0, 0.78, 8.2, 3, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x16243d, roughness: 0.48, metalness: 0.3 }),
    );
    podium.position.set(0, 0.39, 0);
    podium.receiveShadow = true;
    scene.add(podium);

    // Dải cỏ tiểu cảnh và cây xanh 4 góc khuôn viên
    [
      [-7.2, 0.78, 3.1],
      [7.2, 0.78, 3.1],
      [-7.2, 0.78, -3.0],
      [7.2, 0.78, -3.0],
    ].forEach(([tx, ty, tz]) => {
      const tree = createTreeDetailed(0.85);
      tree.position.set(tx, ty, tz);
      scene.add(tree);
    });

    // Đèn đường sân vườn hắt sáng ấm hai bên mặt tiền
    const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfde68a, emissiveIntensity: 2.6 });
    [-4.8, 0, 4.8].forEach((lx) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.35, 8), lampPostMat);
      pole.position.set(lx, 1.45, 3.35);
      scene.add(pole);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), bulbMat);
      bulb.position.set(lx, 2.15, 3.35);
      scene.add(bulb);
    });

    const podiumSignTex = createPanelTexture({
      badge: 'TẦNG HẦM GỬI XE B1 · KẾT NỐI TRỰC TIẾP CĂN HỘ',
      title: 'KHU CHUNG CƯ',
      accent: '#38bdf8',
      width: 768,
      height: 150,
    });
    const podiumSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 0.62),
      new THREE.MeshBasicMaterial({ map: podiumSignTex }),
    );
    podiumSign.position.set(0, 0.38, 3.82);
    scene.add(podiumSign);

    const towersGroup = new THREE.Group();
    scene.add(towersGroup);

    const focusRing = createGlowRing(1.05, 1.24, 0x38bdf8, 0.9);
    focusRing.visible = false;
    scene.add(focusRing);

    let clickTargets = [];
    let selectedMesh = null;
    let selectedBaseZ = 0;

    return {
      update(st, { moveCamera, initial }) {
        clearGroup(towersGroup);
        clickTargets = [];
        selectedMesh = null;
        focusRing.visible = false;

        const list = st.apartments || [];
        if (!list.length) return;

        // Gom căn hộ theo tòa nhà (building) và sắp theo tầng
        const byBuilding = new Map();
        for (const apt of list) {
          const b = String(apt.building || 'A').toUpperCase();
          if (!byBuilding.has(b)) byBuilding.set(b, []);
          byBuilding.get(b).push(apt);
        }
        const buildingKeys = [...byBuilding.keys()].sort();
        const spacingX = Math.min(4.8, 12.5 / Math.max(buildingKeys.length, 1));

        let focusTargetPos = null;

        buildingKeys.forEach((bKey, bIdx) => {
          const bx = (bIdx - (buildingKeys.length - 1) / 2) * spacingX;
          const bApts = byBuilding.get(bKey).slice().sort((a, c) => {
            if (a.floor !== c.floor) return a.floor - c.floor;
            return String(a.apartmentNumber).localeCompare(String(c.apartmentNumber));
          });

          // Xếp từng tầng từ dưới lên (dùng chỉ số tầng nén hợp lý để tòa nhà luôn cân đối)
          const floors = [...new Set(bApts.map((a) => a.floor))].sort((a, c) => a - c);
          const maxPerFloor = Math.max(
            2,
            ...floors.map((f) => bApts.filter((a) => a.floor === f).length),
          );
          const towerW = Math.max(2.3, Math.min(3.5, maxPerFloor * 0.96 + 0.55));
          const towerH = Math.max(2.8, floors.length * 0.88 + 1.25);

          // Khung bê tông lõi tòa nhà bo góc + mái kính sảnh + tum mái kỹ thuật
          const core = new THREE.Mesh(
            new RoundedBoxGeometry(towerW, towerH, 2.3, 3, 0.07),
            new THREE.MeshStandardMaterial({ color: 0x1a2a47, roughness: 0.42, metalness: 0.36 }),
          );
          core.position.set(bx, 0.78 + towerH / 2, 0);
          core.castShadow = true;
          core.receiveShadow = true;
          towersGroup.add(core);

          // Mái sảnh kính canopy lối vào sảnh tòa nhà
          const canopy = new THREE.Mesh(
            new RoundedBoxGeometry(towerW * 0.72, 0.08, 0.85, 2, 0.02),
            createGlassMaterial(0x38bdf8, 0.48),
          );
          canopy.position.set(bx, 1.15, 1.48);
          towersGroup.add(canopy);

          // Tum mái kỹ thuật trên nóc tòa
          const roofDeck = new THREE.Mesh(
            new RoundedBoxGeometry(towerW * 0.65, 0.34, 1.35, 2, 0.04),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.55, roughness: 0.35 }),
          );
          roofDeck.position.set(bx, 0.78 + towerH + 0.17, -0.2);
          towersGroup.add(roofDeck);

          // Biển nóc tên Tòa nhà
          const roofTex = createPanelTexture({
            badge: `${bApts.length} CĂN HỘ`,
            title: `TÒA ${bKey}`,
            accent: '#38bdf8',
            width: 320,
            height: 150,
          });
          const roofSign = new THREE.Mesh(
            new THREE.BoxGeometry(1.75, 0.72, 0.14),
            [
              new THREE.MeshStandardMaterial({ color: 0x0f172a }),
              new THREE.MeshStandardMaterial({ color: 0x0f172a }),
              new THREE.MeshStandardMaterial({ color: 0x0f172a }),
              new THREE.MeshStandardMaterial({ color: 0x0f172a }),
              new THREE.MeshBasicMaterial({ map: roofTex }),
              new THREE.MeshBasicMaterial({ map: roofTex }),
            ],
          );
          roofSign.position.set(bx, 0.78 + towerH + 0.76, 0.05);
          towersGroup.add(roofSign);

          // Dựng từng mô-đun căn hộ theo đúng tầng
          floors.forEach((floorNum, fIdx) => {
            const rowApts = bApts.filter((a) => a.floor === floorNum);
            const y = 1.35 + fIdx * 0.88;
            const slotW = Math.min(0.84, (towerW - 0.36) / Math.max(rowApts.length, 1) - 0.1);

            rowApts.forEach((apt, idx) => {
              const isSelected = apt.id === st.selectedId;
              const residentsCount = apt._count?.residents ?? 0;
              const isInactive = apt.status !== 'ACTIVE';
              const baseColor = isSelected
                ? 0x38bdf8
                : isInactive
                  ? 0x475569
                  : residentsCount > 0
                    ? 0x10b981
                    : 0xf59e0b;

              const cell = new THREE.Mesh(
                new RoundedBoxGeometry(slotW, 0.54, 0.44, 2, 0.04),
                new THREE.MeshStandardMaterial({
                  color: baseColor,
                  emissive: baseColor,
                  emissiveIntensity: isSelected ? 0.55 : isInactive ? 0.08 : 0.24,
                  roughness: 0.28,
                  metalness: 0.22,
                }),
              );
              const ox = (idx - (rowApts.length - 1) / 2) * (slotW + 0.12);
              const zBase = 1.06;
              cell.position.set(bx + ox, y, isSelected ? zBase + 0.28 : zBase);
              cell.userData = { apartment: apt };
              towersGroup.add(cell);
              clickTargets.push(cell);

              // Gờ ban công nổi dưới mỗi ô căn hộ
              const balcony = new THREE.Mesh(
                new THREE.BoxGeometry(slotW + 0.06, 0.07, 0.22),
                new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.4 }),
              );
              balcony.position.set(bx + ox, y - 0.3, zBase + 0.2);
              towersGroup.add(balcony);

              if (isSelected) {
                selectedMesh = cell;
                selectedBaseZ = zBase + 0.28;
                focusRing.visible = true;
                focusRing.position.set(bx, 0.74, 0);
                focusTargetPos = [bx + ox, y, zBase];
              }
            });
          });
        });

        if (focusTargetPos && !initial) {
          moveCamera(
            [focusTargetPos[0] * 0.45 + 6.8, Math.max(5.6, focusTargetPos[1] + 3.1), 13.6],
            [focusTargetPos[0] * 0.3, Math.max(1.75, focusTargetPos[1] * 0.65), 0],
            0.75,
          );
        }
      },
      frame(elapsed) {
        if (selectedMesh) {
          selectedMesh.position.z = selectedBaseZ + Math.sin(elapsed * 3.2) * 0.08;
        }
        if (focusRing.visible) {
          const s = 1 + Math.sin(elapsed * 2.5) * 0.06;
          focusRing.scale.set(s, s, 1);
        }
      },
      onClick(raycaster) {
        const hits = raycaster.intersectObjects(clickTargets, false);
        const apt = hits[0]?.object?.userData?.apartment;
        if (apt) onSelectRef.current?.(apt);
      },
    };
  }, []);

  const aptResidents = activeApt?._count?.residents ?? 0;
  const badgeTone = !activeApt
    ? 'neutral'
    : activeApt.status !== 'ACTIVE'
      ? 'neutral'
      : aptResidents > 0
        ? 'success'
        : 'warning';

  return (
    <Stage3DCanvas
      title="Mô Hình Tháp Căn Hộ 3D"
      subtitle="Đồng bộ tòa nhà, tầng, chủ hộ và mật độ cư dân gắn với hầm xe B1"
      badge={activeApt ? `${activeApt.building}-${activeApt.apartmentNumber}` : 'CHƯA CHỌN'}
      badgeTone={badgeTone}
      cameraPresets={CAMERA_PRESETS}
      defaultPreset="overview"
      minDistance={5.2}
      maxDistance={24}
      state={sceneState}
      onBuild={handleBuild}
      hint="Bấm trực tiếp vào khối căn hộ 3D hoặc chọn dòng trong bảng để soi tòa & tầng"
      sidebar={
        <>
          <div className="sim3d-side-head">
            <div>
              <h3>{activeApt ? `Căn hộ ${activeApt.building}-${activeApt.apartmentNumber}` : 'Chưa có căn hộ'}</h3>
              <p>
                {activeApt
                  ? `Tòa ${activeApt.building} · Tầng ${activeApt.floor} · Chủ hộ: ${activeApt.ownerName}`
                  : 'Tạo mới căn hộ để xây dựng tháp chung cư 3D.'}
              </p>
            </div>
          </div>

          <div className="sim3d-kpis">
            <div className="sim3d-kpi is-accent">
              <span>Tổng tòa / căn</span>
              <strong>
                {stats.buildingCount} tòa · {apartments.length} căn
              </strong>
            </div>
            <div className="sim3d-kpi is-success">
              <span>Đang có cư dân</span>
              <strong>
                {stats.occupied} căn ({stats.totalResidents} người)
              </strong>
            </div>
            <div className="sim3d-kpi is-warning">
              <span>Căn hộ trống</span>
              <strong>{stats.empty} căn</strong>
            </div>
            <div className="sim3d-kpi">
              <span>Ngừng sử dụng</span>
              <strong>{stats.inactive} căn</strong>
            </div>
          </div>

          {activeApt && (
            <div className="sim3d-meta-list">
              <div className="sim3d-meta-row">
                <span>Chủ hộ</span>
                <strong>{activeApt.ownerName}</strong>
              </div>
              <div className="sim3d-meta-row">
                <span>Số cư dân đăng ký</span>
                <strong className="mono">{aptResidents} cư dân</strong>
              </div>
              <div className="sim3d-meta-row">
                <span>Trạng thái</span>
                <strong>{activeApt.status === 'ACTIVE' ? 'Đang hoạt động' : 'Ngừng sử dụng'}</strong>
              </div>
            </div>
          )}

          <div className="sim3d-legend">
            <span>
              <i style={{ background: '#38bdf8' }} /> Đang chọn
            </span>
            <span>
              <i style={{ background: '#10b981' }} /> Có cư dân
            </span>
            <span>
              <i style={{ background: '#f59e0b' }} /> Chưa có cư dân
            </span>
            <span>
              <i style={{ background: '#475569' }} /> Ngừng dùng
            </span>
          </div>
        </>
      }
    />
  );
}
