import { useCallback, useEffect, useMemo, useRef } from 'react';
import Stage3DCanvas from './Stage3DCanvas';
import { clearGroup, createGlowRing, createPanelTexture, createStageFloor } from './sceneBuilders';
import { createGuardBoothDetailed, createTreeDetailed, RoundedBoxGeometry } from './pbrEngine';

const ROLE_ZONES = {
  ADMIN: { label: 'Quản trị viên', short: 'PHÒNG ĐIỀU HÀNH (ADMIN)', pos: [0, 0.35, -3.4], accent: '#38bdf8' },
  MANAGER: { label: 'Quản lý tòa nhà', short: 'VĂN PHÒNG BQL (MANAGER)', pos: [-4.4, 0.18, 0.2], accent: '#34d399' },
  GUARD: { label: 'Bảo vệ trực cổng', short: 'BỐT CỔNG BARRIER (GUARD)', pos: [4.4, 0.18, 0.2], accent: '#f59e0b' },
  RESIDENT: { label: 'Cư dân ứng dụng', short: 'CỔNG APP CƯ DÂN (RESIDENT)', pos: [0, 0.14, 3.6], accent: '#a78bfa' },
};

const CAMERA_PRESETS = [
  { id: 'overview', label: 'Toàn sơ đồ 4 vai trò', pos: [0.4, 10.2, 15.2], target: [0, 0.85, 0] },
  { id: 'admin', label: 'ADMIN', pos: [0.4, 4.8, 3.2], target: [0, 1.0, -3.4] },
  { id: 'manager', label: 'MANAGER', pos: [-5.6, 4.4, 6.2], target: [-4.4, 0.8, 0.2] },
  { id: 'guard', label: 'GUARD', pos: [5.6, 4.4, 6.2], target: [4.4, 0.8, 0.2] },
  { id: 'resident', label: 'RESIDENT', pos: [0.4, 4.6, 9.6], target: [0, 0.8, 3.6] },
];

export default function StaffCommand3D({ users = [], selectedUser = null, roleFilter = '', onSelectUser }) {
  const onSelectRef = useRef(onSelectUser);
  useEffect(() => {
    onSelectRef.current = onSelectUser;
  }, [onSelectUser]);

  const activeUser = selectedUser || users[0] || null;

  const stats = useMemo(() => {
    const byRole = { ADMIN: 0, MANAGER: 0, GUARD: 0, RESIDENT: 0 };
    let active = 0;
    let locked = 0;
    for (const u of users) {
      if (byRole[u.role] !== undefined) byRole[u.role] += 1;
      if (u.status === 'ACTIVE') active += 1;
      else locked += 1;
    }
    return { byRole, active, locked };
  }, [users]);

  const sceneState = useMemo(
    () => ({
      users,
      selectedId: activeUser?.id ?? null,
      roleFilter,
    }),
    [users, activeUser?.id, roleFilter],
  );

  const handleBuild = useCallback(({ THREE, scene }) => {
    scene.add(createStageFloor(28, 0x38bdf8));

    const zonePads = {};
    const zoneRings = {};

    // Dựng 4 bục khu vực làm việc nối dây về trung tâm ADMIN
    const adminCenter = new THREE.Vector3(...ROLE_ZONES.ADMIN.pos);
    Object.entries(ROLE_ZONES).forEach(([role, cfg]) => {
      const [x, h, z] = cfg.pos;
      const padMat = new THREE.MeshStandardMaterial({ color: 0x162540, metalness: 0.55, roughness: 0.28 });
      const pad = new THREE.Mesh(new RoundedBoxGeometry(3.6, h * 2, 2.6, 3, 0.06), padMat);
      pad.position.set(x, h, z);
      pad.receiveShadow = true;
      scene.add(pad);
      zonePads[role] = padMat;

      // Đạo cụ kiến trúc đặc trưng từng vị trí phân quyền
      if (role === 'ADMIN') {
        // 2 tủ Server Rack máy chủ điều hành có đèn LED trạng thái
        const rackMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.72, roughness: 0.25 });
        const ledMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.2 });
        [-1.35, 1.35].forEach((rx) => {
          const rack = new THREE.Mesh(new RoundedBoxGeometry(0.45, 1.15, 0.48, 2, 0.03), rackMat);
          rack.position.set(x + rx, h * 2 + 0.58, z - 0.75);
          scene.add(rack);
          const led = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.5), ledMat);
          led.position.set(x + rx, h * 2 + 0.9, z - 0.75);
          scene.add(led);
        });
      } else if (role === 'GUARD') {
        const miniBooth = createGuardBoothDetailed(0xf59e0b);
        miniBooth.scale.setScalar(0.36);
        miniBooth.position.set(x + 2.35, 0, z - 0.5);
        scene.add(miniBooth);
      } else if (role === 'RESIDENT') {
        const t = createTreeDetailed(0.55);
        t.position.set(x + 2.35, 0, z + 0.15);
        scene.add(t);
      }

      const ring = createGlowRing(1.55, 1.72, parseInt(cfg.accent.slice(1), 16), 0.55);
      ring.position.set(x, h * 2 + 0.02, z);
      scene.add(ring);
      zoneRings[role] = ring;

      const signTex = createPanelTexture({
        badge: role,
        title: cfg.label,
        accent: cfg.accent,
        width: 420,
        height: 140,
      });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.72), new THREE.MeshBasicMaterial({ map: signTex }));
      sign.position.set(x, h * 2 + 1.55, z - 1.15);
      scene.add(sign);

      if (role !== 'ADMIN') {
        const dest = new THREE.Vector3(x, 0.08, z);
        const orig = new THREE.Vector3(adminCenter.x, 0.08, adminCenter.z);
        const dist = orig.distanceTo(dest);
        const link = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.035, dist, 8),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.32 }),
        );
        link.position.copy(orig).add(dest).multiplyScalar(0.5);
        link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dest.clone().sub(orig).normalize());
        scene.add(link);
      }
    });

    const pawnsGroup = new THREE.Group();
    scene.add(pawnsGroup);

    const focusMarker = createGlowRing(0.32, 0.44, 0x38bdf8, 0.95);
    focusMarker.visible = false;
    scene.add(focusMarker);

    let clickTargets = [];
    let selectedPawn = null;
    let selectedBaseY = 0;

    return {
      update(st, { moveCamera, initial }) {
        clearGroup(pawnsGroup);
        clickTargets = [];
        selectedPawn = null;
        focusMarker.visible = false;

        // Nhấn sáng khu theo roleFilter hoặc vai trò người dùng đang chọn
        const activeRole = st.roleFilter || st.users.find((u) => u.id === st.selectedId)?.role || '';
        Object.entries(ROLE_ZONES).forEach(([role, cfg]) => {
          const hit = !activeRole || activeRole === role;
          const col = parseInt(cfg.accent.slice(1), 16);
          zoneRings[role].material.opacity = hit ? 0.85 : 0.16;
          zonePads[role].emissive = new THREE.Color(col);
          zonePads[role].emissiveIntensity = activeRole === role ? 0.2 : 0.03;
        });

        // Nhóm tài khoản theo 4 vai trò (tối đa 10 quân cờ/khu để luôn gọn gàng)
        const buckets = { ADMIN: [], MANAGER: [], GUARD: [], RESIDENT: [] };
        for (const u of st.users || []) {
          if (buckets[u.role]) buckets[u.role].push(u);
        }

        let targetCamFocus = null;

        Object.entries(buckets).forEach(([role, list]) => {
          const cfg = ROLE_ZONES[role];
          const [zx, zh, zz] = cfg.pos;
          const visibleList = list.slice(0, 10);
          // Đảm bảo người đang chọn luôn nằm trong danh sách hiển thị
          if (st.selectedId && !visibleList.some((u) => u.id === st.selectedId)) {
            const match = list.find((u) => u.id === st.selectedId);
            if (match && visibleList.length) visibleList[visibleList.length - 1] = match;
          }

          const cols = Math.min(5, Math.max(1, visibleList.length));
          visibleList.forEach((user, idx) => {
            const row = Math.floor(idx / 5);
            const col = idx % 5;
            const px = zx + (col - (cols - 1) / 2) * 0.62;
            const pz = zz + (row - (visibleList.length > 5 ? 0.5 : 0)) * 0.72;
            const baseY = zh * 2;
            const isSel = user.id === st.selectedId;

            const statusCol =
              user.status === 'ACTIVE' ? 0x10b981 : user.status === 'LOCKED' ? 0xef4444 : 0x64748b;

            const pawn = new THREE.Group();
            pawn.position.set(px, baseY, pz);

            const body = new THREE.Mesh(
              new THREE.CylinderGeometry(0.14, 0.21, 0.58, 16),
              new THREE.MeshStandardMaterial({
                color: isSel ? 0x38bdf8 : statusCol,
                emissive: isSel ? 0x38bdf8 : statusCol,
                emissiveIntensity: isSel ? 0.7 : 0.24,
                metalness: 0.35,
                roughness: 0.3,
              }),
            );
            body.position.y = 0.29;
            body.castShadow = true;
            body.userData = { user };
            pawn.add(body);
            clickTargets.push(body);

            const head = new THREE.Mesh(
              new THREE.SphereGeometry(0.15, 14, 14),
              new THREE.MeshStandardMaterial({
                color: 0xcbd5e1,
                emissive: isSel ? 0x38bdf8 : statusCol,
                emissiveIntensity: isSel ? 0.14 : 0.04,
                roughness: 0.48,
              }),
            );
            head.position.y = 0.72;
            head.userData = { user };
            pawn.add(head);
            clickTargets.push(head);

            // Vòng khóa đỏ nổi trên đầu nếu tài khoản bị LOCKED
            if (user.status === 'LOCKED') {
              const lockHalo = new THREE.Mesh(
                new THREE.TorusGeometry(0.19, 0.03, 8, 18),
                new THREE.MeshBasicMaterial({ color: 0xef4444 }),
              );
              lockHalo.rotation.x = Math.PI / 2;
              lockHalo.position.y = 0.96;
              pawn.add(lockHalo);
            }

            pawnsGroup.add(pawn);

            if (isSel) {
              selectedPawn = pawn;
              selectedBaseY = baseY;
              focusMarker.visible = true;
              focusMarker.position.set(px, baseY + 0.03, pz);
              targetCamFocus = { x: zx, y: baseY + 0.6, z: zz };
            }
          });
        });

        if (targetCamFocus && !initial) {
          moveCamera(
            [targetCamFocus.x * 0.42 + 2.6, 8.6, targetCamFocus.z * 0.35 + 13.4],
            [targetCamFocus.x * 0.35, 0.85, targetCamFocus.z * 0.3],
            0.72,
          );
        }
      },
      frame(elapsed) {
        if (selectedPawn) {
          selectedPawn.position.y = selectedBaseY + Math.abs(Math.sin(elapsed * 3.2)) * 0.16;
        }
        if (focusMarker.visible) {
          const s = 1 + Math.sin(elapsed * 3.4) * 0.12;
          focusMarker.scale.set(s, s, 1);
        }
      },
      onClick(raycaster) {
        const hits = raycaster.intersectObjects(clickTargets, false);
        const u = hits[0]?.object?.userData?.user;
        if (u) onSelectRef.current?.(u);
      },
    };
  }, []);

  const activeCfg = ROLE_ZONES[activeUser?.role] || ROLE_ZONES.ADMIN;

  return (
    <Stage3DCanvas
      title="Trung Tâm Phân Quyền 4 Vai Trò 3D"
      subtitle="Phân bố trực quan ADMIN · MANAGER · GUARD · RESIDENT và trạng thái khóa tài khoản"
      badge={activeUser ? `${activeUser.role} · ${activeUser.status}` : 'NHÂN SỰ'}
      badgeTone={
        !activeUser ? 'neutral' : activeUser.status === 'ACTIVE' ? 'success' : activeUser.status === 'LOCKED' ? 'danger' : 'neutral'
      }
      cameraPresets={CAMERA_PRESETS}
      defaultPreset="overview"
      minDistance={4.8}
      maxDistance={24}
      state={sceneState}
      onBuild={handleBuild}
      hint="Bấm trực tiếp vào nhân sự 3D hoặc chọn dòng trong bảng để phóng tới đúng vị trí phân quyền"
      sidebar={
        <>
          <div className="sim3d-side-head">
            <div>
              <h3>{activeUser?.fullName || 'Chưa chọn tài khoản'}</h3>
              <p>{activeUser ? `${activeCfg.label} · ${activeUser.email}` : 'Chọn tài khoản để xem vị trí phân quyền.'}</p>
            </div>
          </div>

          <div className="sim3d-kpis">
            <div className="sim3d-kpi is-accent">
              <span>ADMIN / MANAGER</span>
              <strong>
                {stats.byRole.ADMIN} / {stats.byRole.MANAGER}
              </strong>
            </div>
            <div className="sim3d-kpi is-warning">
              <span>GUARD / RESIDENT</span>
              <strong>
                {stats.byRole.GUARD} / {stats.byRole.RESIDENT}
              </strong>
            </div>
            <div className="sim3d-kpi is-success">
              <span>Hoạt động</span>
              <strong>{stats.active} tài khoản</strong>
            </div>
            <div className="sim3d-kpi is-danger">
              <span>Khóa / Ngừng</span>
              <strong>{stats.locked} tài khoản</strong>
            </div>
          </div>

          {activeUser && (
            <div className="sim3d-meta-list">
              <div className="sim3d-meta-row">
                <span>Vị trí trực</span>
                <strong>{activeCfg.label}</strong>
              </div>
              <div className="sim3d-meta-row">
                <span>Điện thoại</span>
                <strong className="mono">{activeUser.phone || '-'}</strong>
              </div>
              <div className="sim3d-meta-row">
                <span>Trạng thái</span>
                <strong>{activeUser.status}</strong>
              </div>
            </div>
          )}

          <div className="sim3d-legend">
            <span>
              <i style={{ background: '#10b981' }} /> Hoạt động
            </span>
            <span>
              <i style={{ background: '#38bdf8' }} /> Đang chọn
            </span>
            <span>
              <i style={{ background: '#ef4444' }} /> Bị khóa
            </span>
            <span>
              <i style={{ background: '#64748b' }} /> Ngừng dùng
            </span>
          </div>
        </>
      }
    />
  );
}
