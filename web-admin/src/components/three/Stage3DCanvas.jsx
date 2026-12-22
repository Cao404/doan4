import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import gsap from 'gsap';
import { ArrowsClockwise, Cube, Pause, Play } from '@phosphor-icons/react';
import { prefersReducedMotion } from '../../hooks/useMotion';
import { disposeObject3D } from './sceneBuilders';
import { attachStudioEnvironment, createCinematicPipeline } from './pbrEngine';

/**
 * Lõi sân khấu WebGL 3D dùng chung cho toàn bộ các mô phỏng nghiệp vụ.
 * Tự quản lý vòng đời GPU, ResizeObserver, tạm dừng khi ẩn/khuất tầm nhìn,
 * OrbitControls an toàn, GSAP chuyển góc camera và fallback 2D khi thiết bị không hỗ trợ WebGL.
 */
export default function Stage3DCanvas({
  title,
  subtitle,
  badge,
  badgeTone = 'info',
  cameraPresets = [],
  defaultPreset,
  state,
  onBuild,
  actionButton,
  sidebar,
  fallbackView,
  hint = 'Kéo để xoay 3D · Chọn dòng trong bảng để đồng bộ trực tiếp',
  minDistance = 4.5,
  maxDistance = 24,
  minPolarAngle = 0.2,
  maxPolarAngle = Math.PI / 2.15,
  fogDensity = 0.022,
  exposure = 1.12,
}) {
  const mountRef = useRef(null);
  const sceneApiRef = useRef(null);
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const camTweenRef = useRef(null);
  const onBuildRef = useRef(onBuild);
  const stateRef = useRef(state);

  const initialPresetId = defaultPreset || cameraPresets[0]?.id || 'overview';
  const [activePreset, setActivePreset] = useState(initialPresetId);
  const [autoRotate, setAutoRotate] = useState(!prefersReducedMotion());
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    onBuildRef.current = onBuild;
  }, [onBuild]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const moveCamera = useCallback((pos, target, duration = 0.72) => {
    const cam = cameraRef.current;
    const ctrls = controlsRef.current;
    if (!cam || !ctrls || !pos || !target) return;
    camTweenRef.current?.kill();
    if (prefersReducedMotion() || duration <= 0) {
      cam.position.set(pos[0], pos[1], pos[2]);
      ctrls.target.set(target[0], target[1], target[2]);
      ctrls.update();
      return;
    }
    const tl = gsap.timeline();
    tl.to(cam.position, { x: pos[0], y: pos[1], z: pos[2], duration, ease: 'power3.out' }, 0);
    tl.to(
      ctrls.target,
      {
        x: target[0],
        y: target[1],
        z: target[2],
        duration,
        ease: 'power3.out',
        onUpdate: () => ctrls.update(),
      },
      0,
    );
    camTweenRef.current = tl;
  }, []);

  const selectPreset = useCallback(
    (preset) => {
      if (!preset) return;
      setActivePreset(preset.id);
      moveCamera(preset.pos, preset.target);
    },
    [moveCamera],
  );

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = !prefersReducedMotion() && autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      setFallback(true);
      return undefined;
    }

    const reduced = prefersReducedMotion();
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 320;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = exposure;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x091222);
    scene.fog = new THREE.FogExp2(0x091222, fogDensity);
    const disposeEnv = attachStudioEnvironment(renderer, scene, 0.78);

    const firstPreset = cameraPresets.find((p) => p.id === initialPresetId) || cameraPresets[0] || {
      pos: [8.5, 6.2, 9.5],
      target: [0, 0.9, 0],
    };

    const calcFov = (w, h) => {
      const asp = w / Math.max(h, 1);
      return asp < 1.45 ? Math.min(52, Math.round(38 / Math.max(0.72, asp / 1.45))) : 38;
    };

    const camera = new THREE.PerspectiveCamera(calcFov(width, height), width / height, 0.1, 140);
    camera.position.set(...firstPreset.pos);
    cameraRef.current = camera;

    const pipeline = createCinematicPipeline(renderer, scene, camera, width, height, 0.13);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.minDistance = minDistance;
    controls.maxDistance = maxDistance;
    controls.minPolarAngle = minPolarAngle;
    controls.maxPolarAngle = maxPolarAngle;
    controls.autoRotate = !reduced && autoRotate;
    controls.autoRotateSpeed = 0.52;
    controls.target.set(...firstPreset.target);
    controls.update();
    controlsRef.current = controls;

    // Ánh sáng studio kiến trúc 3 chiều cân bằng (kết hợp RoomEnvironment IBL)
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.38));
    scene.add(new THREE.HemisphereLight(0xeef6ff, 0x1e293b, 0.85));
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
    keyLight.position.set(11, 17, 11);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.camera.left = -15;
    keyLight.shadow.camera.right = 15;
    keyLight.shadow.camera.top = 15;
    keyLight.shadow.camera.bottom = -15;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rimLight.position.set(-11, 9, -10);
    scene.add(rimLight);

    const trackedTextures = [];
    const trackTex = (tex) => {
      if (tex) trackedTextures.push(tex);
      return tex;
    };

    const api = onBuildRef.current?.({
      THREE,
      scene,
      camera,
      controls,
      renderer,
      trackTex,
      moveCamera,
      reduced,
    });
    sceneApiRef.current = api || {};

    if (api?.update) {
      api.update(stateRef.current, { moveCamera, THREE, initial: true });
    }

    // Raycaster hỗ trợ click trực tiếp vào đối tượng 3D (chỉ tính click ngắn < 5px)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e) => {
      if (!sceneApiRef.current?.onClick) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      sceneApiRef.current.onClick(raycaster, pointer);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Tự động dừng render khi ẩn tab hoặc cuộn khuất khỏi viewport để tiết kiệm GPU
    let inView = true;
    let tabVisible = !document.hidden;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const tick = (now) => {
      if (!inView || !tabVisible) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(tick);
      const delta = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      elapsed += delta;

      if (!reduced) {
        sceneApiRef.current?.frame?.(elapsed, delta);
      }
      controls.update();
      pipeline.render();
    };

    const resume = () => {
      if (inView && tabVisible && !rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const onVisibility = () => {
      tabVisible = !document.hidden;
      if (tabVisible) resume();
    };
    document.addEventListener('visibilitychange', onVisibility);

    let io;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          inView = entries[0]?.isIntersecting ?? true;
          if (inView) resume();
        },
        { threshold: 0.05 },
      );
      io.observe(container);
    }

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.fov = calcFov(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      pipeline.resize(w, h);
      pipeline.render();
    });
    ro.observe(container);

    // Render ngay 1 khung hình đầu tiên (quan trọng cho reduced-motion & ảnh chụp)
    pipeline.render();
    resume();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      io?.disconnect();
      ro.disconnect();
      camTweenRef.current?.kill();
      sceneApiRef.current?.dispose?.();
      sceneApiRef.current = null;
      controls.dispose();
      pipeline.dispose();
      disposeEnv();
      trackedTextures.forEach((t) => t.dispose());
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      cameraRef.current = null;
      controlsRef.current = null;
    };
    // Khởi tạo WebGL đúng 1 lần theo mount; mọi cập nhật dữ liệu đi qua effect dưới
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (sceneApiRef.current?.update) {
      sceneApiRef.current.update(state, { moveCamera, THREE, initial: false });
    }
  }, [state, moveCamera]);

  return (
    <section className="bezel-shell">
      <div className="bezel-core sim3d-card">
        <div className="sim3d-stage">
          <div className="sim3d-topbar">
            <div className="sim3d-title-block">
              {badge && <span className={`sim3d-badge is-${badgeTone}`}>{badge}</span>}
              <div className="sim3d-title-text">
                <strong>{title}</strong>
                {subtitle && <small>{subtitle}</small>}
              </div>
            </div>
            <div className="sim3d-controls">
              {cameraPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={activePreset === preset.id ? 'is-active' : ''}
                  onClick={() => selectPreset(preset)}
                >
                  {preset.label}
                </button>
              ))}
              {actionButton && (
                <button
                  type="button"
                  className={`sim3d-action-btn ${actionButton.active ? 'is-active' : ''}`}
                  onClick={actionButton.onClick}
                >
                  {actionButton.icon}
                  <span>{actionButton.label}</span>
                </button>
              )}
              <button
                type="button"
                className="sim3d-icon-btn"
                onClick={() => setAutoRotate((v) => !v)}
                aria-label={autoRotate ? 'Tạm dừng tự xoay 3D' : 'Bật tự xoay 3D'}
                title={autoRotate ? 'Tạm dừng tự xoay' : 'Bật tự xoay'}
              >
                {autoRotate ? <Pause weight="bold" /> : <Play weight="bold" />}
              </button>
              {cameraPresets[0] && (
                <button
                  type="button"
                  className="sim3d-icon-btn"
                  onClick={() => selectPreset(cameraPresets[0])}
                  aria-label="Đặt lại góc nhìn 3D"
                  title="Đặt lại góc nhìn"
                >
                  <ArrowsClockwise weight="bold" />
                </button>
              )}
            </div>
          </div>

          <div className="sim3d-canvas-wrap">
            {fallback ? (
              <div className="sim3d-fallback">
                <Cube size={28} weight="duotone" />
                <div>
                  <strong>Chế độ tương thích 2D</strong>
                  <p>Thiết bị không khởi tạo được WebGL 3D. Thông tin nghiệp vụ vẫn đồng bộ đầy đủ.</p>
                </div>
                {fallbackView}
              </div>
            ) : (
              <div ref={mountRef} className="sim3d-viewport" aria-label={`Mô phỏng 3D ${title}`} />
            )}

            {hint && !fallback && <div className="sim3d-hint">{hint}</div>}
          </div>
        </div>

        {sidebar && <aside className="sim3d-sidebar">{sidebar}</aside>}
      </div>
    </section>
  );
}
