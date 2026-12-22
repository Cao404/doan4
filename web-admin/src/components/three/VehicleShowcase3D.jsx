import { useCallback, useMemo } from 'react';
import gsap from 'gsap';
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

const VEHICLE_LABELS = {
  CAR: 'Ô tô',
  MOTORBIKE: 'Xe máy',
  ELECTRIC_BIKE: 'Xe máy điện',
  BICYCLE: 'Xe đạp',
};

const CAMERA_PRESETS = [
  { id: 'front', label: '3/4 Trước', pos: [5.7, 3.45, 7.6], target: [0, 1.3, -0.5] },
  { id: 'rear', label: 'Đuôi & Biển số', pos: [-4.4, 2.5, -5.6], target: [0, 1.0, 0] },
  { id: 'top', label: 'Từ trên cao', pos: [0.3, 7.6, 3.8], target: [0, 0.6, 0] },
];

export default function VehicleShowcase3D({ vehicles = [], selectedVehicle = null, onSelectVehicle }) {
  const activeVehicle = selectedVehicle || vehicles[0] || null;

  const counts = useMemo(() => {
    const map = { CAR: 0, MOTORBIKE: 0, ELECTRIC_BIKE: 0, BICYCLE: 0 };
    for (const v of vehicles) {
      if (map[v.type] !== undefined) map[v.type] += 1;
    }
    return map;
  }, [vehicles]);

  const sceneState = useMemo(
    () => ({
      id: activeVehicle?.id ?? 'empty',
      type: activeVehicle?.type || 'MOTORBIKE',
      plate: activeVehicle?.licensePlate || 'CHƯA CÓ XE',
      color: activeVehicle?.color || '',
      brand: activeVehicle?.brand || 'Chưa khai báo hãng',
      model: activeVehicle?.model || '',
      owner: activeVehicle?.resident?.user?.fullName || 'Chưa gán cư dân',
      status: activeVehicle?.status || 'ACTIVE',
    }),
    [activeVehicle],
  );

  const handleBuild = useCallback(({ THREE, scene, reduced }) => {
    scene.add(createStageFloor(24, 0x38bdf8));

    // Bệ xoay showroom hầm xe 2 tầng
    const pedestalGroup = new THREE.Group();
    const baseOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(2.65, 2.85, 0.24, 48),
      new THREE.MeshStandardMaterial({ color: 0x162540, metalness: 0.55, roughness: 0.35 }),
    );
    baseOuter.position.y = 0.12;
    baseOuter.receiveShadow = true;
    pedestalGroup.add(baseOuter);

    const baseTop = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 2.45, 0.12, 48),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.22 }),
    );
    baseTop.position.y = 0.28;
    baseTop.receiveShadow = true;
    pedestalGroup.add(baseTop);

    const statusRing = createGlowRing(2.36, 2.52, 0x34d399, 0.92);
    statusRing.position.y = 0.345;
    pedestalGroup.add(statusRing);
    scene.add(pedestalGroup);

    // Vòng đèn trần Showroom Ring-Light dịu nhẹ tạo phản xạ trên sơn Clearcoat
    const haloLightMesh = new THREE.Mesh(
      new THREE.TorusGeometry(2.55, 0.045, 12, 48),
      new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 1.15 }),
    );
    haloLightMesh.rotation.x = Math.PI / 2;
    haloLightMesh.position.set(0, 3.95, 0);
    scene.add(haloLightMesh);

    // Hai trụ đèn rọi studio bo góc hai bên bệ
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.28 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.1,
    });
    [-3.15, 3.15].forEach((x) => {
      const post = new THREE.Mesh(new RoundedBoxGeometry(0.18, 3.1, 0.18, 2, 0.04), postMat);
      post.position.set(x, 1.55, -2.5);
      scene.add(post);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.35, 0.06), lampMat);
      strip.position.set(x > 0 ? x - 0.1 : x + 0.1, 1.6, -2.42);
      scene.add(strip);
    });

    // Bảng LED định danh phương tiện khung nhôm vát cạnh phía sau (đặt cao và tách mặt khỏi khung để 0 Z-fighting)
    const boardFrame = new THREE.Mesh(
      new RoundedBoxGeometry(4.85, 2.24, 0.18, 3, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.3 }),
    );
    boardFrame.position.set(0, 2.48, -3.02);
    scene.add(boardFrame);

    const boardFaceMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(4.56, 1.98), boardFaceMat);
    boardFace.position.set(0, 2.48, -2.9);
    scene.add(boardFace);

    const spotLight = new THREE.PointLight(0x34d399, 5.5, 12);
    spotLight.position.set(0, 3.4, 1.8);
    scene.add(spotLight);

    const turntable = new THREE.Group();
    turntable.position.y = 0.34;
    scene.add(turntable);

    const vehicleHolder = new THREE.Group();
    turntable.add(vehicleHolder);

    let lastBoardTex = null;
    let popTween = null;

    return {
      update(st) {
        clearGroup(vehicleHolder);
        const hexColor = resolveVehicleColor(st.color);
        const mesh = createVehicleMeshByType(st.type, hexColor, st.plate);
        const scale = st.type === 'CAR' ? 1.05 : st.type === 'BICYCLE' ? 1.55 : 1.48;
        mesh.scale.setScalar(scale);
        vehicleHolder.add(mesh);

        const isActive = st.status === 'ACTIVE';
        const statusColor = isActive ? 0x34d399 : 0xf59e0b;
        statusRing.material.color.setHex(statusColor);
        spotLight.color.setHex(statusColor);

        if (lastBoardTex) lastBoardTex.dispose();
        lastBoardTex = createPanelTexture({
          badge: `${VEHICLE_LABELS[st.type] || st.type} · ${isActive ? 'ĐANG LƯU HÀNH' : 'NGỪNG SỬ DỤNG'}`,
          title: st.plate,
          subtitle: `${st.brand}${st.model ? ` ${st.model}` : ''}`,
          lines: [
            `CHỦ XE: ${st.owner}`,
            `MÀU SƠN: ${st.color || 'Mặc định hệ thống'}`,
          ],
          accent: isActive ? '#34d399' : '#f59e0b',
          width: 768,
          height: 340,
        });
        boardFaceMat.map = lastBoardTex;
        boardFaceMat.needsUpdate = true;

        popTween?.kill();
        if (!reduced) {
          vehicleHolder.scale.setScalar(0.84);
          popTween = gsap.to(vehicleHolder.scale, { x: 1, y: 1, z: 1, duration: 0.45, ease: 'back.out(1.6)' });
        } else {
          vehicleHolder.scale.setScalar(1);
        }
      },
      frame(elapsed) {
        turntable.rotation.y = Math.sin(elapsed * 0.38) * 0.36;
        statusRing.material.opacity = 0.72 + Math.sin(elapsed * 2.4) * 0.18;
      },
      dispose() {
        popTween?.kill();
        if (lastBoardTex) lastBoardTex.dispose();
      },
    };
  }, []);

  const pickByType = (type) => {
    const match = vehicles.find((v) => v.type === type);
    if (match) onSelectVehicle?.(match);
  };

  const isActive = activeVehicle?.status === 'ACTIVE';

  return (
    <Stage3DCanvas
      title="Showroom Định Danh Phương Tiện 3D"
      subtitle="Dựng đúng loại xe, màu sơn và biển số thật của bản ghi đang chọn"
      badge={activeVehicle ? VEHICLE_LABELS[activeVehicle.type] || activeVehicle.type : 'CHỜ DỮ LIỆU'}
      badgeTone={activeVehicle ? (isActive ? 'success' : 'warning') : 'neutral'}
      cameraPresets={CAMERA_PRESETS}
      defaultPreset="front"
      minDistance={3.8}
      maxDistance={13}
      state={sceneState}
      onBuild={handleBuild}
      hint="Kéo xoay 360° quanh xe · Chọn dòng phương tiện trong bảng để đổi mẫu, màu và biển số"
      sidebar={
        <>
          <div className="sim3d-side-head">
            <div>
              <h3 className="mono">{activeVehicle?.licensePlate || 'Chưa có phương tiện'}</h3>
              <p>
                {activeVehicle
                  ? `${activeVehicle.brand || 'Chưa rõ hãng'} ${activeVehicle.model || ''} · Màu ${activeVehicle.color || 'mặc định'}`
                  : 'Thêm phương tiện mới để hiển thị mô hình 3D.'}
              </p>
            </div>
          </div>

          <div className="sim3d-kpis">
            <div className="sim3d-kpi is-accent">
              <span>Tổng số xe</span>
              <strong>{vehicles.length} xe</strong>
            </div>
            <div className={`sim3d-kpi ${isActive ? 'is-success' : 'is-warning'}`}>
              <span>Trạng thái</span>
              <strong>{activeVehicle ? (isActive ? 'Hoạt động' : 'Ngừng dùng') : '-'}</strong>
            </div>
          </div>

          <div className="sim3d-meta-list">
            <div className="sim3d-meta-row">
              <span>Chủ sở hữu</span>
              <strong>{activeVehicle?.resident?.user?.fullName || '-'}</strong>
            </div>
            <div className="sim3d-meta-row">
              <span>Mã cư dân</span>
              <strong className="mono">{activeVehicle?.resident?.residentCode || '-'}</strong>
            </div>
            <div className="sim3d-meta-row">
              <span>Loại phương tiện</span>
              <strong>{VEHICLE_LABELS[activeVehicle?.type] || '-'}</strong>
            </div>
          </div>

          <div>
            <small style={{ color: '#94a3b8', display: 'block', marginBottom: 6, fontSize: 11 }}>
              Nhảy nhanh xem mẫu 3D theo loại xe:
            </small>
            <div className="sim3d-pills">
              {Object.entries(VEHICLE_LABELS).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`sim3d-pill ${activeVehicle?.type === key ? 'is-active' : ''}`}
                  disabled={!counts[key]}
                  style={{ opacity: counts[key] ? 1 : 0.4 }}
                  onClick={() => pickByType(key)}
                >
                  {label} ({counts[key]})
                </button>
              ))}
            </div>
          </div>

          <div className="sim3d-legend">
            <span>
              <i style={{ background: '#34d399' }} /> Đang lưu hành
            </span>
            <span>
              <i style={{ background: '#f59e0b' }} /> Ngừng sử dụng
            </span>
          </div>
        </>
      }
    />
  );
}
