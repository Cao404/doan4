import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import gsap from 'gsap';
import { ArrowsClockwise, Cube, Eye, MapTrifold, Pause, Play, X } from '@phosphor-icons/react';
import { prefersReducedMotion } from '../../hooks/useMotion';
import {
  createBarrierStripeTexture,
  createBasementFloorTexture,
  createBayPadTexture,
  createDetailedCarMesh,
  createElevatorSignTexture,
  createLedSignTexture,
  createPillarHazardTexture,
} from './sceneTextures';

const MAX_RENDERED_SLOTS = 24;

export default function ParkingTwin3D({ areas = [], selectedId = null, onSelectArea, compact = false }) {
  const mountRef = useRef(null);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);
  const camTweenRef = useRef(null);
  const autoRotateRef = useRef(!prefersReducedMotion());
  const [autoRotate, setAutoRotate] = useState(!prefersReducedMotion());
  const [activeView, setActiveView] = useState('overview');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [fallback, setFallback] = useState(false);

  const activeAreas = useMemo(() => (areas.length ? areas : []), [areas]);
  const selectedArea = useMemo(() => {
    if (!activeAreas.length) return { id: 0, code: 'B1', name: 'Bãi xe tầng hầm', capacity: 20, status: 'ACTIVE', _count: { sessions: 0 } };
    return activeAreas.find((a) => a.id === selectedId) || activeAreas[0];
  }, [activeAreas, selectedId]);

  const occupied = Number(selectedArea?._count?.sessions ?? 0);
  const capacity = Number(selectedArea?.capacity ?? 0);
  const usageRate = capacity > 0 ? Math.min(100, Math.round((occupied / capacity) * 100)) : 0;
  const isInactive = selectedArea?.status !== 'ACTIVE';

  // Ánh xạ tỷ lệ sức chứa thực tế lên tối đa 24 vị trí đỗ 3D (InstancedMesh)
  const totalSlots = Math.max(8, Math.min(MAX_RENDERED_SLOTS, capacity || 12));
  const filledSlots =
    capacity > 0 && occupied > 0
      ? Math.max(1, Math.min(totalSlots, Math.round((occupied / capacity) * totalSlots)))
      : 0;

  useEffect(() => {
    setSelectedSlot(null);
  }, [selectedArea?.id]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) controlsRef.current.autoRotate = autoRotate;
  }, [autoRotate]);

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
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 380;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.38;
    container.appendChild(renderer.domElement);

    const textures = [];
    const trackTex = (t) => {
      textures.push(t);
      return t;
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1526);
    scene.fog = new THREE.FogExp2(0x0b1526, 0.016);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 130);
    camera.position.set(12.2, 9.6, 12.6);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 8.2;
    controls.maxDistance = 26;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI / 2.22;
    controls.autoRotate = !reduced && autoRotateRef.current;
    controls.autoRotateSpeed = 0.55;
    controls.target.set(0, 0.5, 0);
    controlsRef.current = controls;

    // Ánh sáng studio 3 điểm + đèn hành lang tầng hầm
    scene.add(new THREE.AmbientLight(0xcbd5e1, 0.72));
    scene.add(new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 1.3));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.85);
    dirLight.position.set(11, 18, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.left = -13;
    dirLight.shadow.camera.right = 13;
    dirLight.shadow.camera.top = 13;
    dirLight.shadow.camera.bottom = -13;
    scene.add(dirLight);

    const accentPoint = new THREE.PointLight(isInactive ? 0xf59e0b : 0x3b82f6, 16, 28);
    accentPoint.position.set(-7.5, 5.5, -4.5);
    scene.add(accentPoint);

    const fillPoint = new THREE.PointLight(0x38bdf8, 12, 26);
    fillPoint.position.set(7.5, 5.2, 5.0);
    scene.add(fillPoint);

    // === 1. SÀN EPOXY HẦM CHUNG CƯ & ĐƯỜNG CHẠY PHÂN LÀN ===
    const floorTex = trackTex(createBasementFloorTexture());
    const deckMatSide = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68, metalness: 0.16 });
    const deckMatTop = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.52, metalness: 0.14 });
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(20.4, 0.45, 13.4),
      [deckMatSide, deckMatSide, deckMatTop, deckMatSide, deckMatSide, deckMatSide],
    );
    deck.position.y = -0.225;
    deck.receiveShadow = true;
    scene.add(deck);

    const deckEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(20.44, 0.47, 13.44)),
      new THREE.LineBasicMaterial({ color: isInactive ? 0xf59e0b : 0x38bdf8, transparent: true, opacity: 0.4 }),
    );
    deckEdge.position.y = -0.225;
    scene.add(deckEdge);

    // === 2. CÁC Ô ĐỖ XE (INSTANCEDMESH + RAYCASTER) ===
    const cols = Math.ceil(totalSlots / 2);
    const spacingX = Math.min(2.1, 14.6 / Math.max(cols, 4));
    const startX = -((cols - 1) * spacingX) / 2;

    const bayPadTex = trackTex(createBayPadTexture());
    const bayGeo = new THREE.PlaneGeometry(spacingX * 0.85, 3.25);
    const bayMat = new THREE.MeshStandardMaterial({ map: bayPadTex, color: 0xffffff, roughness: 0.48, metalness: 0.1 });
    const bayInst = new THREE.InstancedMesh(bayGeo, bayMat, totalSlots);
    bayInst.receiveShadow = true;

    const ledGeo = new THREE.BoxGeometry(0.56, 0.11, 0.22);
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const ledInst = new THREE.InstancedMesh(ledGeo, ledMat, totalSlots);

    const stopGeo = new THREE.BoxGeometry(spacingX * 0.64, 0.13, 0.19);
    const stopMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
    const stopInst = new THREE.InstancedMesh(stopGeo, stopMat, totalSlots);

    // Đội xe đỗ chi tiết gồm 3 lớp InstancedMesh: thân xe + kính cabin + 4 lốp
    const carCount = Math.max(1, filledSlots);
    const carBodyGeo = new THREE.BoxGeometry(spacingX * 0.65, 0.48, 2.35);
    const carBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.58 });
    const carInst = new THREE.InstancedMesh(carBodyGeo, carBodyMat, carCount);
    carInst.castShadow = true;

    const cabinGeo = new THREE.BoxGeometry(spacingX * 0.52, 0.36, 1.24);
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x0b1324, roughness: 0.12, metalness: 0.88 });
    const cabinInst = new THREE.InstancedMesh(cabinGeo, cabinMat, carCount);

    const tailGeo = new THREE.BoxGeometry(spacingX * 0.56, 0.08, 0.06);
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
    const tailInst = new THREE.InstancedMesh(tailGeo, tailMat, carCount);

    const slotMeta = [];
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const carPalette = [0x3b82f6, 0x60a5fa, 0xe2e8f0, 0x94a3b8, 0x0ea5e9, 0x38bdf8];
    let carIdx = 0;

    for (let i = 0; i < totalSlots; i++) {
      const row = i < cols ? 0 : 1;
      const col = i < cols ? i : i - cols;
      const x = startX + col * spacingX;
      const z = row === 0 ? -3.65 : 3.65;
      const isOccupied = i < filledSlots;
      const isEvBay = col === 0;
      const codePrefix = row === 0 ? 'A' : 'B';
      const slotCode = `${codePrefix}${String(col + 1).padStart(2, '0')}`;

      slotMeta.push({ index: i, code: slotCode, x, z, row, isOccupied, isEvBay });

      // Đế ô đỗ
      dummy.position.set(x, 0.016, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bayInst.setMatrixAt(i, dummy.matrix);
      bayInst.setColorAt(
        i,
        color.setHex(isInactive ? 0x5c4318 : isOccupied ? 0x1d4ed8 : isEvBay ? 0x0f766e : 0x115e59),
      );

      // Thanh chặn bánh xe sơn vàng
      dummy.position.set(x, 0.065, row === 0 ? z - 1.32 : z + 1.32);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      stopInst.setMatrixAt(i, dummy.matrix);

      // Đèn LED cảm biến trên trần ô đỗ
      dummy.position.set(x, 2.85, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      ledInst.setMatrixAt(i, dummy.matrix);
      ledInst.setColorAt(i, color.setHex(isInactive ? 0xf59e0b : isOccupied ? 0x60a5fa : 0x10b981));

      if (isOccupied) {
        dummy.position.set(x, 0.36, z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        carInst.setMatrixAt(carIdx, dummy.matrix);
        carInst.setColorAt(carIdx, color.setHex(carPalette[carIdx % carPalette.length]));

        dummy.position.set(x, 0.72, z + (row === 0 ? -0.06 : 0.06));
        dummy.updateMatrix();
        cabinInst.setMatrixAt(carIdx, dummy.matrix);

        dummy.position.set(x, 0.42, z + (row === 0 ? 1.18 : -1.18));
        dummy.updateMatrix();
        tailInst.setMatrixAt(carIdx, dummy.matrix);
        carIdx++;
      }
    }

    bayInst.instanceMatrix.needsUpdate = true;
    if (bayInst.instanceColor) bayInst.instanceColor.needsUpdate = true;
    ledInst.instanceMatrix.needsUpdate = true;
    if (ledInst.instanceColor) ledInst.instanceColor.needsUpdate = true;
    stopInst.instanceMatrix.needsUpdate = true;
    scene.add(bayInst, ledInst, stopInst);

    if (filledSlots > 0) {
      carInst.instanceMatrix.needsUpdate = true;
      if (carInst.instanceColor) carInst.instanceColor.needsUpdate = true;
      cabinInst.instanceMatrix.needsUpdate = true;
      tailInst.instanceMatrix.needsUpdate = true;
      scene.add(carInst, cabinInst, tailInst);
    }

    // Khung sáng định vị ô đỗ khi di chuột / click (Raycaster)
    const selectHighlight = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.12, 4),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
    );
    selectHighlight.rotation.x = -Math.PI / 2;
    selectHighlight.rotation.z = Math.PI / 4;
    selectHighlight.scale.set(spacingX * 0.56, 1.85, 1);
    selectHighlight.visible = false;
    scene.add(selectHighlight);

    // === 3. CỘT KẾT CẤU CHÂN SƠN VÀNG-ĐEN PHẢN QUANG + ĐÈN TUÝP TRẦN ===
    const pillarTex = trackTex(createPillarHazardTexture());
    const pillarMat = new THREE.MeshStandardMaterial({ map: pillarTex, roughness: 0.62, metalness: 0.1 });
    const pillarGeo = new THREE.BoxGeometry(0.48, 3.4, 0.48);
    [
      [-8.8, 1.72, -5.85],
      [0, 1.72, -5.85],
      [8.8, 1.72, -5.85],
      [-8.8, 1.72, 5.85],
      [0, 1.72, 5.85],
      [8.8, 1.72, 5.85],
    ].forEach(([x, y, z]) => {
      const p = new THREE.Mesh(pillarGeo, pillarMat);
      p.position.set(x, y, z);
      p.castShadow = true;
      scene.add(p);
    });

    // Thanh đèn tuýp LED bố trí dọc 2 mép làn (z = ±1.55, y = 3.68) để giữ tầm nhìn thẳng tới biển Thang máy thoáng 100%
    const tubeGeo = new THREE.BoxGeometry(3.2, 0.06, 0.14);
    const tubeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    [-5.2, 0, 5.2].forEach((x) => {
      [-1.55, 1.55].forEach((z) => {
        const tube = new THREE.Mesh(tubeGeo, tubeMat);
        tube.position.set(x, 3.68, z);
        scene.add(tube);
      });
    });

    // === 4. TRẠM SẠC XE ĐIỆN EV (NGHỊ ĐỊNH 95/2024 & LUẬT NHÀ Ở 2023) ===
    const evBodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.4 });
    const evScreenMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    [-5.35, 5.35].forEach((zPos) => {
      const charger = new THREE.Group();
      charger.position.set(startX, 0, zPos);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.25, 0.28), evBodyMat);
      box.position.y = 0.625;
      charger.add(box);
      const scr = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.3), evScreenMat);
      scr.position.y = 0.92;
      charger.add(scr);
      scene.add(charger);
    });

    // === 5. LÕI THANG MÁY LÊN TÒA NHÀ CHUNG CƯ (CUỐI HẦM PHẢI) ===
    const elevWall = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 3.45, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x24344d, roughness: 0.55 }),
    );
    elevWall.position.set(9.55, 1.74, 0);
    scene.add(elevWall);

    const doorMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.72, roughness: 0.22 });
    [-1.1, 1.1].forEach((z) => {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.25, 1.55), doorMat);
      door.position.set(8.98, 1.14, z);
      scene.add(door);
    });

    const elevSignTex = trackTex(createElevatorSignTexture());
    const elevSign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.78), new THREE.MeshBasicMaterial({ map: elevSignTex }));
    elevSign.rotation.y = -Math.PI / 2;
    elevSign.position.set(8.94, 2.82, 0);
    scene.add(elevSign);

    const elevGlow = new THREE.PointLight(0x34d399, 10, 11);
    elevGlow.position.set(7.4, 2.6, 0);
    scene.add(elevGlow);

    // === 6. CỔNG KIỂM SOÁT RA/VÀO + 2 BARRIER SỌC ĐỎ-TRẮNG + BỐT BẢO VỆ ===
    const barrierTex = trackTex(createBarrierStripeTexture());
    const barrierMat = new THREE.MeshStandardMaterial({ map: barrierTex, roughness: 0.38 });
    const housingMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.3 });

    // Cổng vòm đầu hầm trái
    const entrySignTex = trackTex(
      createLedSignTexture(
        `${selectedArea?.code || 'B1'} · ${selectedArea?.name || 'HẦM XE'}`.slice(0, 26),
        isInactive ? 'TẠM ĐÓNG · KHÔNG NHẬN XE MỚI' : `CÒN ${Math.max(0, capacity - occupied)}/${capacity} CHỖ`,
        isInactive ? '#f59e0b' : '#34d399',
      ),
    );
    const entryBeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.72, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }),
    );
    entryBeam.position.set(-9.15, 2.95, 0);
    scene.add(entryBeam);
    const entrySign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.64), new THREE.MeshBasicMaterial({ map: entrySignTex }));
    entrySign.rotation.y = -Math.PI / 2;
    entrySign.position.set(-9.4, 2.95, 0);
    scene.add(entrySign);

    // Hộp động cơ & thanh chắn làn vào
    const motorIn = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.92, 0.38), housingMat);
    motorIn.position.set(-8.8, 0.46, -2.05);
    scene.add(motorIn);

    const gateInPivot = new THREE.Group();
    gateInPivot.position.set(-8.8, 0.82, -2.05);
    const armIn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.15), barrierMat);
    armIn.position.set(0, 0, 1.08);
    gateInPivot.add(armIn);
    scene.add(gateInPivot);

    // Hộp động cơ & thanh chắn làn ra
    const motorOut = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.92, 0.38), housingMat);
    motorOut.position.set(-8.8, 0.46, 2.05);
    scene.add(motorOut);

    const gateOutPivot = new THREE.Group();
    gateOutPivot.position.set(-8.8, 0.82, 2.05);
    const armOut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.15), barrierMat);
    armOut.position.set(0, 0, -1.08);
    gateOutPivot.add(armOut);
    scene.add(gateOutPivot);

    // === 7. XE CƯ DÂN DI CHUYỂN TUẦN HOÀN DỌC LÀN DẪN HƯỚNG ===
    const movingCar = createDetailedCarMesh(0x38bdf8, 0xe0f2fe);
    movingCar.scale.set(0.68, 0.68, 0.68);
    movingCar.position.set(-6.5, 0, -0.92);
    movingCar.rotation.y = Math.PI / 2;
    movingCar.visible = !isInactive;
    scene.add(movingCar);

    // Raycaster tương tác hover & click ô đỗ (tái sử dụng Vector2 để không tạo rác)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const pickSlot = (event) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(bayInst, false);
      if (hits.length > 0 && hits[0].instanceId !== undefined) {
        return slotMeta[hits[0].instanceId] || null;
      }
      return null;
    };

    const onPointerMove = (e) => {
      const hit = pickSlot(e);
      if (hit) {
        selectHighlight.position.set(hit.x, 0.04, hit.z);
        selectHighlight.visible = true;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        selectHighlight.visible = false;
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerDown = (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e) => {
      const dx = Math.abs(e.clientX - pointerDownPos.x);
      const dy = Math.abs(e.clientY - pointerDownPos.y);
      if (dx > 6 || dy > 6) return; // Đang xoay camera bằng kéo chuột
      const hit = pickSlot(e);
      if (hit) {
        setSelectedSlot(hit);
        selectHighlight.position.set(hit.x, 0.04, hit.z);
        selectHighlight.visible = true;
        setAutoRotate(false);
        if (!reduced) {
          camTweenRef.current?.kill();
          camTweenRef.current = gsap.to(controls.target, {
            x: hit.x * 0.55,
            y: 0.4,
            z: hit.z * 0.55,
            duration: 0.65,
            ease: 'power2.out',
            onUpdate: () => controls.update(),
          });
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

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
      controls.update();

      if (!isInactive) {
        // Xe cư dân chạy dọc làn vào -> vòng cuối hầm -> quay ra cổng
        const loop = (t % 14) / 14;
        if (loop < 0.46) {
          const p = loop / 0.46;
          movingCar.position.set(-9.2 + p * 15.6, 0, -0.95);
          movingCar.rotation.y = Math.PI / 2;
        } else if (loop < 0.54) {
          const p = (loop - 0.46) / 0.08;
          const angle = Math.PI / 2 - p * Math.PI;
          movingCar.position.set(6.4 + Math.sin(p * Math.PI) * 0.9, 0, -0.95 + p * 1.9);
          movingCar.rotation.y = angle;
        } else {
          const p = (loop - 0.54) / 0.46;
          movingCar.position.set(6.4 - p * 15.6, 0, 0.95);
          movingCar.rotation.y = -Math.PI / 2;
        }

        const inOpen = loop < 0.14;
        const outOpen = loop > 0.86;
        gateInPivot.rotation.x += ((inOpen ? -Math.PI * 0.42 : 0) - gateInPivot.rotation.x) * 0.12;
        gateOutPivot.rotation.x += ((outOpen ? Math.PI * 0.42 : 0) - gateOutPivot.rotation.x) * 0.12;
      } else {
        gateInPivot.rotation.x = 0;
        gateOutPivot.rotation.x = 0;
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };

    if (reduced) {
      gateInPivot.rotation.x = isInactive ? 0 : -0.75;
      controls.addEventListener('change', () => renderer.render(scene, camera));
      renderer.render(scene, camera);
    } else {
      raf = requestAnimationFrame(animate);
    }

    return () => {
      cancelAnimationFrame(raf);
      camTweenRef.current?.kill();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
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
  }, [totalSlots, filledSlots, isInactive, selectedArea?.code, selectedArea?.name, capacity, occupied]);

  const setView = (preset) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    setActiveView(preset);
    const targets = {
      overview: { pos: { x: 12.2, y: 9.6, z: 12.6 }, look: { x: 0, y: 0.5, z: 0 } },
      gate: { pos: { x: -14.8, y: 5.4, z: 6.2 }, look: { x: -2.4, y: 1.0, z: 0 } },
      top: { pos: { x: 0.01, y: 19.5, z: 2.2 }, look: { x: 0, y: 0, z: 0 } },
    };
    const next = targets[preset] || targets.overview;
    if (prefersReducedMotion()) {
      cam.position.set(next.pos.x, next.pos.y, next.pos.z);
      ctrl.target.set(next.look.x, next.look.y, next.look.z);
      ctrl.update();
      return;
    }
    camTweenRef.current?.kill();
    camTweenRef.current = gsap.timeline({ onUpdate: () => ctrl.update() });
    camTweenRef.current
      .to(cam.position, { ...next.pos, duration: 0.85, ease: 'power3.out' }, 0)
      .to(ctrl.target, { ...next.look, duration: 0.85, ease: 'power3.out' }, 0);
  };

  return (
    <div className={`twin-3d-shell ${compact ? 'is-compact' : ''}`}>
      <div className="twin-3d-topbar">
        <div className="twin-3d-title">
          <Cube weight="duotone" size={18} />
          <div>
            <strong>Bản sao số 3D · {selectedArea?.name}</strong>
            <small>
              {selectedArea?.code} · {isInactive ? 'Ngừng nhận xe mới' : 'Đang vận hành'} · Kéo xoay hoặc bấm vào ô đỗ
            </small>
          </div>
        </div>
        <div className="twin-3d-controls">
          {activeAreas.length > 1 && onSelectArea && (
            <select
              aria-label="Chọn khu vực mô phỏng 3D"
              value={selectedArea?.id ?? ''}
              onChange={(e) => onSelectArea(Number(e.target.value))}
            >
              {activeAreas.slice(0, 20).map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name} ({area._count?.sessions ?? 0}/{area.capacity})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className={activeView === 'overview' ? 'is-active' : ''}
            onClick={() => setView('overview')}
            title="Góc tổng quan 3D"
            aria-label="Góc tổng quan"
          >
            <ArrowsClockwise size={15} />
          </button>
          <button
            type="button"
            className={activeView === 'gate' ? 'is-active' : ''}
            onClick={() => setView('gate')}
            title="Góc cổng barrier"
            aria-label="Góc cổng barrier"
          >
            <Eye size={15} />
          </button>
          <button
            type="button"
            className={activeView === 'top' ? 'is-active' : ''}
            onClick={() => setView('top')}
            title="Mặt bằng từ trên xuống"
            aria-label="Mặt bằng từ trên xuống"
          >
            <MapTrifold size={15} />
          </button>
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            title={autoRotate ? 'Tạm dừng xoay' : 'Tự xoay'}
            aria-label={autoRotate ? 'Tạm dừng xoay' : 'Tự xoay'}
          >
            {autoRotate ? <Pause size={15} /> : <Play size={15} />}
          </button>
        </div>
      </div>

      <div className="twin-3d-viewport">
        {fallback ? (
          <div className="scene-fallback">
            <span>Trình duyệt không hỗ trợ WebGL · Hiển thị số liệu trực tiếp bên dưới</span>
          </div>
        ) : (
          <div ref={mountRef} className="three-canvas-host" aria-label={`Mô hình 3D ${selectedArea?.name}`} />
        )}

        {selectedSlot && (
          <div className="twin-slot-inspector" role="status">
            <header>
              <strong>Ô {selectedSlot.code}</strong>
              <button type="button" onClick={() => setSelectedSlot(null)} aria-label="Đóng chi tiết ô đỗ">
                <X size={13} />
              </button>
            </header>
            <span className={`slot-pill ${isInactive ? 'warn' : selectedSlot.isOccupied ? 'used' : 'free'}`}>
              {isInactive ? 'Bãi tạm đóng' : selectedSlot.isOccupied ? 'Đang có xe đỗ' : 'Vị trí còn trống'}
            </span>
            <small>{selectedSlot.isEvBay ? 'Khu vực có trạm sạc xe điện (EV)' : 'Vị trí gửi xe tháng tiêu chuẩn'}</small>
          </div>
        )}

        <div className="twin-3d-hud">
          <div>
            <small>Đang chiếm chỗ</small>
            <strong>
              {occupied} / {capacity}
            </strong>
          </div>
          <div>
            <small>Tỷ lệ lấp đầy</small>
            <strong>{usageRate}%</strong>
          </div>
          <div className="twin-legend">
            <span><i className="dot-free" />Trống</span>
            <span><i className="dot-used" />Đang đỗ</span>
            <span><i className="dot-ev" />Sạc EV</span>
            {isInactive && <span><i className="dot-warn" />Tạm đóng</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
