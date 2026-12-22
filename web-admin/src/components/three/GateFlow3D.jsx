import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Broadcast, CarProfile, CheckCircle, WarningDiamond } from '@phosphor-icons/react';
import { prefersReducedMotion } from '../../hooks/useMotion';
import {
  createBarrierStripeTexture,
  createDetailedCarMesh,
  createLedSignTexture,
  createPillarHazardTexture,
} from './sceneTextures';
import {
  attachStudioEnvironment,
  createAnprCameraPost,
  createBarrierGateDetailed,
  createCinematicPipeline,
  createConcreteWallTexture,
  createEpoxySurfaceTextures,
  createGuardBoothDetailed,
  createQrKioskDetailed,
  RoundedBoxGeometry,
} from './pbrEngine';
import { disposeObject3D } from './sceneBuilders';

export default function GateFlow3D({ sessions = [] }) {
  const mountRef = useRef(null);
  const [fallback, setFallback] = useState(false);

  const stats = useMemo(() => {
    let parking = 0;
    let needVerify = 0;
    let completed = 0;
    for (const s of sessions) {
      if (s.status === 'PARKING') parking++;
      else if (s.status === 'ABNORMAL' && !s.checkOutAt) needVerify++;
      else completed++;
    }
    return { parking, needVerify, completed, total: sessions.length };
  }, [sessions]);

  const hasAlert = stats.needVerify > 0;
  const gateActive = stats.parking > 0 && !hasAlert;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      setFallback(true);
      return;
    }

    const reduced = prefersReducedMotion();
    const width = container.clientWidth || 480;
    const height = container.clientHeight || 228;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    container.appendChild(renderer.domElement);

    const textures = [];
    const trackTex = (t) => {
      if (t) textures.push(t);
      return t;
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x091222);
    scene.fog = new THREE.FogExp2(0x091222, 0.026);
    const disposeEnv = attachStudioEnvironment(renderer, scene, 0.78);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 80);
    camera.position.set(7.8, 4.3, 9.2);
    camera.lookAt(0.2, 1.2, -0.2);

    const pipeline = createCinematicPipeline(renderer, scene, camera, width, height, 0.12);

    scene.add(new THREE.AmbientLight(0xdbeafe, 0.38));
    scene.add(new THREE.HemisphereLight(0xeef6ff, 0x1e293b, 0.82));
    const key = new THREE.DirectionalLight(0xfffbeb, 1.38);
    key.position.set(8, 13, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);

    const statusGlow = new THREE.PointLight(hasAlert ? 0xf59e0b : 0x34d399, 11, 16);
    statusGlow.position.set(1.6, 2.5, 1.5);
    scene.add(statusGlow);

    // Sàn Epoxy phản chiếu PBR + vách tường hầm phía sau + ống PCCC đỏ
    const epoxy = createEpoxySurfaceTextures();
    trackTex(epoxy.map);
    trackTex(epoxy.roughnessMap);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 22),
      new THREE.MeshStandardMaterial({
        map: epoxy.map,
        roughnessMap: epoxy.roughnessMap,
        roughness: 0.4,
        metalness: 0.22,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const wallTex = trackTex(createConcreteWallTexture('LÀN KIỂM SOÁT RA VÀO · CỔNG B1'));
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(22, 4.0, 0.35),
      new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.78 }),
    );
    backWall.position.set(0, 2.0, -5.2);
    scene.add(backWall);

    const pipeRed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 22, 12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.55, roughness: 0.28 }),
    );
    pipeRed.rotation.z = Math.PI / 2;
    pipeRed.position.set(0, 3.65, -4.85);
    scene.add(pipeRed);

    const laneMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
    [-1.48, 1.48].forEach((z) => {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(18, 0.1), laneMat);
      l.rotation.x = -Math.PI / 2;
      l.position.set(0, 0.02, z);
      scene.add(l);
    });

    // Vạch cảm biến vòng từ dưới mặt đường
    const loopLine = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 0.98, 4),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.65 }),
    );
    loopLine.rotation.x = -Math.PI / 2;
    loopLine.rotation.z = Math.PI / 4;
    loopLine.position.set(2.3, 0.022, 0);
    scene.add(loopLine);

    // Cổng vòm QR kiến trúc bo góc
    const pillarTex = trackTex(createPillarHazardTexture('B1'));
    const pillarMat = new THREE.MeshStandardMaterial({ map: pillarTex, roughness: 0.58 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x162238, metalness: 0.52, roughness: 0.36 });

    [-2.15, 2.15].forEach((z) => {
      const col = new THREE.Mesh(new RoundedBoxGeometry(0.5, 3.35, 0.5, 2, 0.05), pillarMat);
      col.position.set(-0.95, 1.675, z);
      col.castShadow = true;
      scene.add(col);
    });

    const beam = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.82, 5.1, 2, 0.05), frameMat);
    beam.position.set(-0.95, 3.34, 0);
    scene.add(beam);

    const ledTex = trackTex(
      createLedSignTexture(
        hasAlert ? 'CẢNH BÁO · CHƯA XÁC MINH RA' : 'CỔNG KIỂM SOÁT QR THÁNG',
        hasAlert ? `${stats.needVerify} LƯỢT CẦN QUẢN LÝ ĐỐI CHIẾU` : `ĐANG GỬI: ${stats.parking} XE · CHỐNG TRÙNG LƯỢT`,
        hasAlert ? '#f59e0b' : '#34d399',
      ),
    );
    const ledMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.55, 0.66), new THREE.MeshBasicMaterial({ map: ledTex }));
    ledMesh.rotation.y = Math.PI / 2;
    ledMesh.position.set(-0.59, 3.34, 0);
    scene.add(ledMesh);

    // Bốt bảo vệ kính CCTV + Barrier LED + Cột Camera ANPR + Cột quét QR
    const booth = createGuardBoothDetailed(hasAlert ? 0xf59e0b : 0x38bdf8);
    booth.position.set(-0.7, 0, -3.15);
    booth.scale.setScalar(0.84);
    scene.add(booth);

    const barrierTex = trackTex(createBarrierStripeTexture());
    const barrier = createBarrierGateDetailed(barrierTex, 3.15, 'z');
    barrier.group.position.set(1.05, 0, -1.78);
    scene.add(barrier.group);

    const camPost = createAnprCameraPost();
    camPost.position.set(2.85, 0, -2.05);
    camPost.rotation.y = -Math.PI * 0.62;
    scene.add(camPost);

    const qrKiosk = createQrKioskDetailed(hasAlert ? 0xf59e0b : 0x38bdf8);
    qrKiosk.group.position.set(2.15, 0, -1.75);
    qrKiosk.group.scale.setScalar(0.92);
    scene.add(qrKiosk.group);

    const qrLaser = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 2.0),
      new THREE.MeshBasicMaterial({
        color: hasAlert ? 0xf59e0b : 0x38bdf8,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    qrLaser.rotation.x = Math.PI / 2;
    qrLaser.position.set(2.15, 0.98, -0.62);
    scene.add(qrLaser);

    // Ô tô khí động học siêu chi tiết chạy qua cổng kiểm soát
    const car = createDetailedCarMesh(hasAlert ? 0xf59e0b : 0x2563eb, 0xe0f2fe);
    car.scale.setScalar(0.74);
    car.rotation.y = -Math.PI / 2;
    car.position.set(3.2, 0, 0);
    scene.add(car);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        pipeline.resize(w, h);
        if (reduced) pipeline.render();
      }
    });
    resizeObserver.observe(container);

    let raf = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      const t = clock.getElapsedTime();
      if (hasAlert) {
        barrier.pivot.rotation.x += (0 - barrier.pivot.rotation.x) * 0.1;
        barrier.setOpenColor(false);
        car.position.x = 3.2;
        statusGlow.intensity = 10 + Math.sin(t * 6) * 5;
        qrLaser.visible = Math.sin(t * 6) > 0;
      } else {
        const cycle = (t % 7.2) / 7.2;
        let open = false;
        if (cycle < 0.25) {
          car.position.x = 6.2 - (cycle / 0.25) * 3.0;
        } else if (cycle < 0.42) {
          car.position.x = 3.2;
        } else if (cycle < 0.86) {
          car.position.x = 3.2 - ((cycle - 0.42) / 0.44) * 9.2;
          open = true;
        } else {
          car.position.x = 6.2;
        }
        const isOpen = open || gateActive;
        const targetRot = isOpen ? -Math.PI * 0.3 : 0;
        barrier.pivot.rotation.x += (targetRot - barrier.pivot.rotation.x) * 0.12;
        barrier.setOpenColor(isOpen);
        qrLaser.visible = cycle >= 0.22 && cycle <= 0.46;
      }
      pipeline.render();
      raf = requestAnimationFrame(animate);
    };

    if (reduced) {
      barrier.pivot.rotation.x = hasAlert ? 0 : -Math.PI * 0.34;
      barrier.setOpenColor(!hasAlert);
      pipeline.render();
    } else {
      raf = requestAnimationFrame(animate);
    }

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      pipeline.dispose();
      disposeEnv();
      textures.forEach((t) => t.dispose());
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [hasAlert, gateActive, stats.parking, stats.needVerify]);

  return (
    <section className="bezel-shell" data-reveal>
      <div className="bezel-core gate-flow-3d">
        <div className="gate-flow-stage">
          {fallback ? (
            <div className="scene-fallback">
              <span>Giám sát cổng barrier 3D · Chế độ đồ họa tối giản</span>
            </div>
          ) : (
            <div ref={mountRef} className="three-canvas-host" aria-label="Mô phỏng 3D cổng barrier kiểm soát lượt ra vào" />
          )}
        </div>

        <div className="gate-flow-metrics">
          <div className="gate-flow-head">
            <span className="eyebrow live-eyebrow">
              <i className="live-dot" aria-hidden="true" />
              <Broadcast size={14} weight="duotone" /> GIÁM SÁT BARRIER 3D THỜI GIAN THỰC
            </span>
            <strong>Luồng phương tiện qua các cổng hầm</strong>
          </div>
          <div className="gate-flow-cards">
            <article className="gf-stat is-blue">
              <CarProfile size={18} weight="duotone" />
              <div>
                <small>Đang gửi trong hầm</small>
                <strong>{stats.parking} xe</strong>
              </div>
            </article>
            <article className={`gf-stat ${hasAlert ? 'is-amber' : 'is-slate'}`}>
              <WarningDiamond size={18} weight="duotone" />
              <div>
                <small>Cần xác minh giờ ra</small>
                <strong>{stats.needVerify} lượt</strong>
              </div>
            </article>
            <article className="gf-stat is-green">
              <CheckCircle size={18} weight="duotone" />
              <div>
                <small>Đã hoàn tất ra bãi</small>
                <strong>{stats.completed} lượt</strong>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
