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
    const width = container.clientWidth || 440;
    const height = container.clientHeight || 196;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;
    container.appendChild(renderer.domElement);

    const textures = [];
    const trackTex = (t) => {
      textures.push(t);
      return t;
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1526);
    scene.fog = new THREE.FogExp2(0x0b1526, 0.032);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 80);
    camera.position.set(7.6, 4.4, 8.8);
    camera.lookAt(0.1, 1.15, 0);

    scene.add(new THREE.AmbientLight(0x94a3b8, 0.7));
    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.35));
    const key = new THREE.DirectionalLight(0xffffff, 1.75);
    key.position.set(8, 12, 8);
    scene.add(key);

    const statusGlow = new THREE.PointLight(hasAlert ? 0xf59e0b : 0x34d399, 12, 16);
    statusGlow.position.set(1.6, 2.3, 1.5);
    scene.add(statusGlow);

    // Sàn + vạch làn
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(28, 20),
      new THREE.MeshStandardMaterial({ color: 0x16243d, roughness: 0.56, metalness: 0.18 }),
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const grid = new THREE.GridHelper(24, 24, 0x1e3a5f, 0x13243f);
    grid.position.y = 0.015;
    scene.add(grid);

    const laneMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 });
    [-1.4, 1.4].forEach((z) => {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.09), laneMat);
      l.rotation.x = -Math.PI / 2;
      l.position.set(0, 0.02, z);
      scene.add(l);
    });

    // Cổng vòm QR (đặt lùi về x = -0.8 để barrier đặt phía trước không bao giờ che biển LED)
    const pillarTex = trackTex(createPillarHazardTexture());
    const pillarMat = new THREE.MeshStandardMaterial({ map: pillarTex, roughness: 0.62 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });

    [-2.05, 2.05].forEach((z) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.46, 3.25, 0.46), pillarMat);
      col.position.set(-0.9, 1.64, z);
      scene.add(col);
    });

    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 4.9), frameMat);
    beam.position.set(-0.9, 3.28, 0);
    scene.add(beam);

    const ledTex = trackTex(
      createLedSignTexture(
        hasAlert ? 'CẢNH BÁO · CHƯA XÁC MINH RA' : 'CỔNG KIỂM SOÁT QR THÁNG',
        hasAlert ? `${stats.needVerify} LƯỢT CẦN QUẢN LÝ ĐỐI CHIẾU` : `ĐANG GỬI: ${stats.parking} XE · CHỐNG TRÙNG LƯỢT`,
        hasAlert ? '#f59e0b' : '#34d399',
      ),
    );
    const ledMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.64), new THREE.MeshBasicMaterial({ map: ledTex }));
    ledMesh.rotation.y = Math.PI / 2;
    ledMesh.position.set(-0.57, 3.28, 0);
    scene.add(ledMesh);

    // Thanh chắn Barrier sọc đỏ-trắng đặt riêng phía trước cổng
    const barrierTex = trackTex(createBarrierStripeTexture());
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.96, 0.4),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.36, metalness: 0.35 }),
    );
    housing.position.set(0.95, 0.48, -1.7);
    scene.add(housing);

    const barrierPivot = new THREE.Group();
    barrierPivot.position.set(0.95, 0.84, -1.7);
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.1, 3.1),
      new THREE.MeshStandardMaterial({ map: barrierTex, roughness: 0.36 }),
    );
    arm.position.set(0, 0, 1.55);
    barrierPivot.add(arm);
    scene.add(barrierPivot);

    // Trụ quét QR bên hông
    const qrBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.24, 0.36), frameMat);
    qrBox.position.set(2.1, 0.62, -1.7);
    scene.add(qrBox);
    const qrLaser = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 1.9),
      new THREE.MeshBasicMaterial({
        color: hasAlert ? 0xf59e0b : 0x38bdf8,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    qrLaser.rotation.x = Math.PI / 2;
    qrLaser.position.set(2.1, 0.95, -0.65);
    scene.add(qrLaser);

    // Xe ô tô 3D chạy qua cổng kiểm soát
    const car = createDetailedCarMesh(hasAlert ? 0xf59e0b : 0x3b82f6, 0xe0f2fe);
    car.scale.set(0.74, 0.74, 0.74);
    car.rotation.y = -Math.PI / 2;
    car.position.set(3.2, 0, 0);
    scene.add(car);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (reduced) renderer.render(scene, camera);
      }
    });
    resizeObserver.observe(container);

    let raf = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      const t = clock.getElapsedTime();
      if (hasAlert) {
        barrierPivot.rotation.x += (0 - barrierPivot.rotation.x) * 0.1;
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
        const targetRot = open || gateActive ? -Math.PI * 0.4 : 0;
        barrierPivot.rotation.x += (targetRot - barrierPivot.rotation.x) * 0.12;
        qrLaser.visible = cycle >= 0.22 && cycle <= 0.46;
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };

    if (reduced) {
      barrierPivot.rotation.x = hasAlert ? 0 : -Math.PI * 0.34;
      renderer.render(scene, camera);
    } else {
      raf = requestAnimationFrame(animate);
    }

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      textures.forEach((t) => t.dispose());
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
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
