import { useCallback, useEffect, useMemo, useRef } from 'react';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import Stage3DCanvas from './Stage3DCanvas';
import { clearGroup, createGlowRing, createPanelTexture, createStageFloor } from './sceneBuilders';
import { RoundedBoxGeometry } from './pbrEngine';
import { formatDate } from '../../utils/formatDate';

const ENTITY_COLOR = {
  Payment: '#10b981',
  ParkingTicket: '#38bdf8',
  ParkingRegistration: '#60a5fa',
  ParkingSession: '#818cf8',
  Violation: '#ef4444',
  PriceConfig: '#f59e0b',
  User: '#f97316',
};

const CAMERA_PRESETS = [
  { id: 'overview', label: 'Chuỗi thời gian', pos: [0.3, 5.0, 11.4], target: [0, 1.55, -0.3] },
  { id: 'detail', label: 'Soi khối đang chọn', pos: [2.6, 3.2, 6.2], target: [0, 1.75, -0.4] },
  { id: 'top', label: 'Từ trên xuống', pos: [0, 13.2, 3.8], target: [0, 0.8, 0] },
];

export default function AuditLedger3D({ logs = [], selectedLog = null, onSelectLog }) {
  const onSelectRef = useRef(onSelectLog);
  useEffect(() => {
    onSelectRef.current = onSelectLog;
  }, [onSelectLog]);

  // Lấy tối đa 20 khối gần nhất quanh bản ghi đang chọn để giữ 60fps
  const visibleLogs = useMemo(() => {
    if (!logs.length) return [];
    const idx = selectedLog ? logs.findIndex((x) => x.id === selectedLog.id) : 0;
    const center = idx >= 0 ? idx : 0;
    const start = Math.max(0, Math.min(Math.max(0, logs.length - 16), center - 7));
    return logs.slice(start, start + 16);
  }, [logs, selectedLog]);

  const activeLog = selectedLog || visibleLogs[0] || null;
  const activeIdx = activeLog ? logs.findIndex((x) => x.id === activeLog.id) : -1;

  const sceneState = useMemo(
    () => ({
      visibleLogs,
      selectedId: activeLog?.id ?? null,
    }),
    [visibleLogs, activeLog?.id],
  );

  const handleBuild = useCallback(({ THREE, scene }) => {
    scene.add(createStageFloor(28, 0x38bdf8));

    // Ray trục thời gian nằm ngang
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(18, 0.08, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x1e3a5f, emissive: 0x38bdf8, emissiveIntensity: 0.4 }),
    );
    rail.position.set(0, 0.72, 0);
    scene.add(rail);

    // Màn hình đối chiếu phía sau khối được chọn
    const screenMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.75), screenMat);
    screen.position.set(0, 2.75, -1.9);
    scene.add(screen);

    const blocksGroup = new THREE.Group();
    scene.add(blocksGroup);

    let clickTargets = [];
    let selectedBlock = null;
    let screenTex = null;

    return {
      update(st) {
        clearGroup(blocksGroup);
        clickTargets = [];
        selectedBlock = null;

        const list = st.visibleLogs || [];
        const selIdx = Math.max(
          0,
          list.findIndex((x) => x.id === st.selectedId),
        );
        const selLog = list[selIdx] || null;

        list.forEach((log, idx) => {
          const isSel = log.id === st.selectedId;
          const x = (idx - selIdx) * 1.15;
          const hex = ENTITY_COLOR[log.entity] || '#38bdf8';
          const colNum = parseInt(hex.slice(1), 16);

          const h = isSel ? 1.48 : 0.92;
          const w = isSel ? 0.74 : 0.56;
          const mesh = new THREE.Mesh(
            new RoundedBoxGeometry(w, h, w, 3, 0.06),
            new THREE.MeshPhysicalMaterial({
              color: colNum,
              emissive: colNum,
              emissiveIntensity: isSel ? 0.95 : 0.26,
              metalness: 0.48,
              roughness: 0.16,
              clearcoat: 1.0,
              transparent: !isSel,
              opacity: isSel ? 1 : 0.85,
            }),
          );
          mesh.position.set(x, 0.72 + (isSel ? 0.26 : 0), 0);
          mesh.castShadow = true;
          mesh.userData = { log };
          blocksGroup.add(mesh);
          clickTargets.push(mesh);

          if (isSel) {
            selectedBlock = mesh;
            const halo = createGlowRing(0.62, 0.76, colNum, 0.88);
            halo.position.set(0, 0.04, 0);
            blocksGroup.add(halo);
            const pillar = new THREE.Mesh(
              new THREE.CylinderGeometry(0.032, 0.032, 1.4, 8),
              new THREE.MeshBasicMaterial({ color: colNum, transparent: true, opacity: 0.8 }),
            );
            pillar.position.set(0, 1.75, -0.95);
            pillar.rotation.x = -Math.PI / 4;
            blocksGroup.add(pillar);
          }
        });

        if (screenTex) screenTex.dispose();
        const accentHex = selLog ? ENTITY_COLOR[selLog.entity] || '#38bdf8' : '#38bdf8';
        screenTex = createPanelTexture({
          badge: selLog
            ? `CHỦ THỂ: ${selLog.actor?.fullName || 'Hệ thống / Cron'} (${selLog.actorRole})`
            : 'NHẬT KÝ KIỂM TOÁN BẤT BIẾN',
          title: selLog ? selLog.action : 'CHƯA CÓ BẢN GHI',
          subtitle: selLog ? `ĐỐI TƯỢNG: ${selLog.entity} #${selLog.entityId}` : 'Các thao tác nhạy cảm sẽ ghi nhận tại đây',
          lines: selLog
            ? [
                `THỜI ĐIỂM: ${formatDate(selLog.createdAt, true)}`,
                `GHI CHÚ: ${selLog.reason || 'Không có ghi chú thêm'}`,
              ]
            : [],
          accent: accentHex,
          width: 896,
          height: 280,
        });
        screenMat.map = screenTex;
        screenMat.needsUpdate = true;
      },
      frame(elapsed) {
        if (selectedBlock) {
          selectedBlock.rotation.y = elapsed * 0.75;
          selectedBlock.position.y = 0.98 + Math.sin(elapsed * 2.5) * 0.08;
        }
      },
      onClick(raycaster) {
        const hits = raycaster.intersectObjects(clickTargets, false);
        const log = hits[0]?.object?.userData?.log;
        if (log) onSelectRef.current?.(log);
      },
      dispose() {
        screenTex?.dispose();
      },
    };
  }, []);

  const stepLog = (delta) => {
    if (!logs.length) return;
    const next = Math.max(0, Math.min(logs.length - 1, activeIdx + delta));
    onSelectLog?.(logs[next]);
  };

  return (
    <Stage3DCanvas
      title="Chuỗi Khối Dấu Vết Kiểm Toán 3D"
      subtitle="Truy vết tuần tự Chủ thể → Hành động → Đối tượng chống chối bỏ"
      badge={activeLog ? `${activeLog.entity} #${activeLog.entityId}` : 'AUDIT LOG'}
      badgeTone={activeLog?.entity === 'Violation' ? 'danger' : activeLog?.entity === 'Payment' ? 'success' : 'info'}
      cameraPresets={CAMERA_PRESETS}
      defaultPreset="overview"
      minDistance={4.2}
      maxDistance={20}
      state={sceneState}
      onBuild={handleBuild}
      hint="Bấm trực tiếp khối trong chuỗi 3D, bấm dòng trong bảng hoặc dùng nút Trước / Sau để trượt thời gian"
      sidebar={
        <>
          <div className="sim3d-side-head">
            <div>
              <h3 className="mono">{activeLog?.action || 'Chưa có dấu vết'}</h3>
              <p>
                {activeLog
                  ? `${activeLog.actor?.fullName || 'Hệ thống / Cron'} (${activeLog.actorRole}) · ${formatDate(activeLog.createdAt, true)}`
                  : 'Mọi thao tác nhạy cảm của nhân sự sẽ xuất hiện trong chuỗi.'}
              </p>
            </div>
          </div>

          <div className="sim3d-kpis">
            <div className="sim3d-kpi is-accent">
              <span>Tổng dấu vết (lọc)</span>
              <strong>{logs.length} bản ghi</strong>
            </div>
            <div className="sim3d-kpi">
              <span>Vị trí chuỗi</span>
              <strong>{activeIdx >= 0 ? `#${activeIdx + 1} / ${logs.length}` : '-'}</strong>
            </div>
          </div>

          {activeLog && (
            <div className="sim3d-meta-list">
              <div className="sim3d-meta-row">
                <span>Đối tượng tác động</span>
                <strong className="mono">
                  {activeLog.entity} #{activeLog.entityId}
                </strong>
              </div>
              <div className="sim3d-meta-row">
                <span>Lý do / ghi chú</span>
                <strong>{activeLog.reason || '-'}</strong>
              </div>
            </div>
          )}

          <div className="sim3d-pills">
            <button
              type="button"
              className="sim3d-pill"
              disabled={activeIdx <= 0}
              style={{ opacity: activeIdx <= 0 ? 0.4 : 1, display: 'inline-flex', alignItems: 'center', gap: 4 }}
              onClick={() => stepLog(-1)}
            >
              <CaretLeft weight="bold" /> Mới hơn
            </button>
            <button
              type="button"
              className="sim3d-pill"
              disabled={activeIdx < 0 || activeIdx >= logs.length - 1}
              style={{
                opacity: activeIdx < 0 || activeIdx >= logs.length - 1 ? 0.4 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
              onClick={() => stepLog(1)}
            >
              Cũ hơn <CaretRight weight="bold" />
            </button>
          </div>

          <div className="sim3d-legend">
            <span>
              <i style={{ background: '#10b981' }} /> Thanh toán
            </span>
            <span>
              <i style={{ background: '#38bdf8' }} /> Vé tháng
            </span>
            <span>
              <i style={{ background: '#ef4444' }} /> Vi phạm
            </span>
            <span>
              <i style={{ background: '#f59e0b' }} /> Bảng giá
            </span>
          </div>
        </>
      }
    />
  );
}
