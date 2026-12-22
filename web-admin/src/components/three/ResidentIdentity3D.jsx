import { useCallback, useMemo, useState } from 'react';
import { ArrowsHorizontal } from '@phosphor-icons/react';
import Stage3DCanvas from './Stage3DCanvas';
import { createGlowRing, createPanelTexture, createStageFloor } from './sceneBuilders';
import { createGlassMaterial, createTreeDetailed, RoundedBoxGeometry } from './pbrEngine';

const CAMERA_PRESETS = [
  { id: 'overview', label: 'Thẻ & Căn hộ', pos: [0.6, 3.6, 8.2], target: [0, 1.35, 0] },
  { id: 'card', label: 'Cận thẻ cư dân', pos: [-1.8, 2.2, 5.2], target: [-1.6, 1.45, 0] },
  { id: 'tower', label: 'Cận căn hộ', pos: [3.6, 2.8, 5.6], target: [2.1, 1.45, 0] },
];

function maskIdentity(cccd) {
  const s = String(cccd || '').trim();
  if (!s) return 'Chưa bổ sung';
  if (s.length <= 6) return s;
  return `${s.slice(0, 3)}****${s.slice(-3)}`;
}

export default function ResidentIdentity3D({ residents = [], selectedResident = null }) {
  const active = selectedResident || residents[0] || null;
  const [flipped, setFlipped] = useState(false);

  const counts = useMemo(() => {
    let activeCnt = 0;
    let lockedCnt = 0;
    let assignedCnt = 0;
    for (const r of residents) {
      if (r.status === 'ACTIVE') activeCnt += 1;
      else lockedCnt += 1;
      if (r.apartment) assignedCnt += 1;
    }
    return { activeCnt, lockedCnt, assignedCnt };
  }, [residents]);

  const sceneState = useMemo(
    () => ({
      id: active?.id ?? 'none',
      code: active?.residentCode || 'CD-0000',
      fullName: active?.user?.fullName || 'Chưa chọn cư dân',
      email: active?.user?.email || '-',
      phone: active?.user?.phone || 'Chưa cập nhật',
      cccd: maskIdentity(active?.identityNumber),
      address: active?.address || 'Chung cư trung tâm',
      apartmentLabel: active?.apartment ? `${active.apartment.building}-${active.apartment.apartmentNumber}` : 'Chưa gán căn hộ',
      floor: active?.apartment?.floor ?? 1,
      hasApartment: Boolean(active?.apartment),
      isActive: active ? active.status === 'ACTIVE' : true,
      flipped,
    }),
    [active, flipped],
  );

  const handleBuild = useCallback(({ THREE, scene }) => {
    scene.add(createStageFloor(24, 0x38bdf8));

    // Bên trái: Thẻ Định Danh Cư Dân 3D 2 mặt tại (-1.8, 1.55, 0)
    const cardPivot = new THREE.Group();
    cardPivot.position.set(-1.8, 1.62, 0);
    scene.add(cardPivot);

    const cardBody = new THREE.Mesh(
      new RoundedBoxGeometry(3.26, 2.02, 0.12, 3, 0.045),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.18 }),
    );
    cardBody.castShadow = true;
    cardPivot.add(cardBody);

    // Chip EMV mạ vàng nổi 3D trên mặt trước thẻ
    const goldChip = new THREE.Mesh(
      new RoundedBoxGeometry(0.36, 0.26, 0.024, 2, 0.008),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.94, roughness: 0.18 }),
    );
    goldChip.position.set(1.12, 0.52, 0.068);
    cardPivot.add(goldChip);

    const frontMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const frontPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.08, 1.86), frontMat);
    frontPlane.position.z = 0.063;
    cardPivot.add(frontPlane);

    const backMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.08, 1.86), backMat);
    backPlane.position.z = -0.063;
    backPlane.rotation.y = Math.PI;
    cardPivot.add(backPlane);

    const cardRing = createGlowRing(1.2, 1.38, 0x34d399, 0.75);
    cardRing.position.set(-1.8, 0.03, 0);
    scene.add(cardRing);

    // Bên phải: Tháp căn hộ thu nhỏ gồm 6 tầng định vị (2.3, 0, 0)
    const towerGroup = new THREE.Group();
    towerGroup.position.set(2.3, 0, 0);
    scene.add(towerGroup);

    const towerCore = new THREE.Mesh(
      new RoundedBoxGeometry(1.78, 3.3, 1.58, 3, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x182844, roughness: 0.4, metalness: 0.36 }),
    );
    towerCore.position.y = 1.65;
    towerCore.castShadow = true;
    towerGroup.add(towerCore);

    const canopy = new THREE.Mesh(
      new RoundedBoxGeometry(1.25, 0.07, 0.65, 2, 0.02),
      createGlassMaterial(0x38bdf8, 0.5),
    );
    canopy.position.set(0, 0.42, 1.05);
    towerGroup.add(canopy);

    const miniTree = createTreeDetailed(0.62);
    miniTree.position.set(1.28, 0, 0.85);
    towerGroup.add(miniTree);

    const floorBands = Array.from({ length: 6 }, (_, idx) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(1.86, 0.32, 1.64),
        new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x0f172a, emissiveIntensity: 0.15, roughness: 0.3 }),
      );
      m.position.y = 0.45 + idx * 0.48;
      towerGroup.add(m);
      return m;
    });

    // Tia liên kết giữa thẻ cư dân và căn hộ
    const linkMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 });
    const linkBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), linkMat);
    scene.add(linkBeam);

    const pulseOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.5 }),
    );
    scene.add(pulseOrb);

    let frontTex = null;
    let backTex = null;
    let targetRotY = 0;
    let linkStart = new THREE.Vector3(-0.15, 1.62, 0);
    let linkEnd = new THREE.Vector3(1.38, 1.4, 0);
    let showLink = true;

    return {
      update(st) {
        const accentHex = st.isActive ? '#34d399' : '#ef4444';
        const colNum = parseInt(accentHex.slice(1), 16);
        targetRotY = st.flipped ? Math.PI : 0;

        cardRing.material.color.setHex(colNum);

        if (frontTex) frontTex.dispose();
        frontTex = createPanelTexture({
          badge: `THẺ CƯ DÂN · ${st.isActive ? 'HOẠT ĐỘNG' : 'ĐÃ KHÓA'}`,
          title: st.fullName,
          subtitle: `MÃ: ${st.code} · CĂN HỘ: ${st.apartmentLabel}`,
          lines: [`EMAIL: ${st.email}`, `LIÊN HỆ: ${st.phone}`],
          accent: accentHex,
          width: 720,
          height: 420,
        });
        frontMat.map = frontTex;
        frontMat.needsUpdate = true;

        if (backTex) backTex.dispose();
        backTex = createPanelTexture({
          badge: 'MẶT SAU · XÁC THỰC ĐỊNH DANH',
          title: st.code,
          subtitle: `CCCD: ${st.cccd}`,
          lines: [
            `ĐỊA CHỈ: ${st.address}`,
            st.isActive ? 'PHIÊN ĐĂNG NHẬP: ĐANG CHO PHÉP' : 'PHIÊN ĐĂNG NHẬP: ĐÃ THU HỒI TOKEN',
          ],
          accent: '#38bdf8',
          width: 720,
          height: 420,
        });
        backMat.map = backTex;
        backMat.needsUpdate = true;

        const targetFloorIdx = Math.max(0, Math.min(5, (Number(st.floor) || 1) - 1));
        floorBands.forEach((band, idx) => {
          const hit = st.hasApartment && idx === targetFloorIdx;
          const bCol = hit ? (st.isActive ? 0x38bdf8 : 0xef4444) : 0x24344f;
          band.material.color.setHex(bCol);
          band.material.emissive.setHex(hit ? bCol : 0x0f172a);
          band.material.emissiveIntensity = hit ? 0.85 : 0.08;
        });

        showLink = st.hasApartment;
        linkBeam.visible = showLink;
        pulseOrb.visible = showLink && st.isActive;
        if (showLink) {
          const yTarget = 0.45 + targetFloorIdx * 0.48;
          linkStart = new THREE.Vector3(-0.15, 1.62, 0);
          linkEnd = new THREE.Vector3(1.38, yTarget, 0);
          const dist = linkStart.distanceTo(linkEnd);
          linkBeam.scale.set(1, dist, 1);
          linkBeam.position.copy(linkStart).add(linkEnd).multiplyScalar(0.5);
          linkBeam.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            linkEnd.clone().sub(linkStart).normalize(),
          );
          const beamCol = st.isActive ? 0x38bdf8 : 0x64748b;
          linkMat.color.setHex(beamCol);
          pulseOrb.material.color.setHex(beamCol);
          pulseOrb.material.emissive.setHex(beamCol);
        }
      },
      frame(elapsed, delta) {
        const desiredY = targetRotY + Math.sin(elapsed * 0.8) * 0.14;
        cardPivot.rotation.y += (desiredY - cardPivot.rotation.y) * Math.min(1, delta * 5.2);
        cardPivot.position.y = 1.62 + Math.sin(elapsed * 1.9) * 0.06;

        if (pulseOrb.visible) {
          const t = (elapsed * 0.65) % 1;
          pulseOrb.position.lerpVectors(linkStart, linkEnd, t);
        }
      },
      dispose() {
        frontTex?.dispose();
        backTex?.dispose();
      },
    };
  }, []);

  return (
    <Stage3DCanvas
      title="Thẻ Định Danh Cư Dân & Liên Kết Căn Hộ 3D"
      subtitle="Đối chiếu hồ sơ cư dân, trạng thái khóa/mở phiên và vị trí tầng căn hộ"
      badge={active ? (active.status === 'ACTIVE' ? active.residentCode : 'ĐÃ KHÓA') : 'CHỜ DỮ LIỆU'}
      badgeTone={!active ? 'neutral' : active.status === 'ACTIVE' ? 'success' : 'danger'}
      cameraPresets={CAMERA_PRESETS}
      defaultPreset="overview"
      minDistance={4.2}
      maxDistance={16}
      state={sceneState}
      onBuild={handleBuild}
      actionButton={{
        label: flipped ? 'Xem mặt trước' : 'Lật mặt sau',
        icon: <ArrowsHorizontal weight="bold" />,
        active: flipped,
        onClick: () => setFlipped((v) => !v),
      }}
      hint="Chọn dòng cư dân trong bảng để đổi thẻ · Bấm 'Lật mặt sau' để xem CCCD (đã ẩn bớt)"
      sidebar={
        <>
          <div className="sim3d-side-head">
            <div>
              <h3>{active?.user?.fullName || 'Chưa có cư dân'}</h3>
              <p>{active ? `${active.residentCode} · ${active.user?.email}` : 'Thêm cư dân để dựng thẻ định danh 3D.'}</p>
            </div>
          </div>

          <div className="sim3d-kpis">
            <div className="sim3d-kpi is-success">
              <span>Đang hoạt động</span>
              <strong>{counts.activeCnt} cư dân</strong>
            </div>
            <div className="sim3d-kpi is-danger">
              <span>Đã khóa</span>
              <strong>{counts.lockedCnt} tài khoản</strong>
            </div>
            <div className="sim3d-kpi is-accent">
              <span>Đã gán căn hộ</span>
              <strong>{counts.assignedCnt}/{residents.length}</strong>
            </div>
            <div className="sim3d-kpi">
              <span>Căn hộ gắn kết</span>
              <strong>{sceneState.apartmentLabel}</strong>
            </div>
          </div>

          <div className="sim3d-meta-list">
            <div className="sim3d-meta-row">
              <span>Điện thoại</span>
              <strong className="mono">{sceneState.phone}</strong>
            </div>
            <div className="sim3d-meta-row">
              <span>CCCD (bảo mật)</span>
              <strong className="mono">{sceneState.cccd}</strong>
            </div>
          </div>

          <div className="sim3d-legend">
            <span>
              <i style={{ background: '#34d399' }} /> Hoạt động
            </span>
            <span>
              <i style={{ background: '#38bdf8' }} /> Liên kết căn hộ
            </span>
            <span>
              <i style={{ background: '#ef4444' }} /> Tài khoản khóa
            </span>
          </div>
        </>
      }
    />
  );
}
