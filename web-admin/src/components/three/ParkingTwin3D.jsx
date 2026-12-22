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
  createMotorbikeMesh,
  createPillarHazardTexture,
} from './sceneTextures';
import {
  attachStudioEnvironment,
  createAnprCameraPost,
  createBarrierGateDetailed,
  createCinematicPipeline,
  createConcreteWallTexture,
  createEpoxySurfaceTextures,
  createEvChargerDetailed,
  createGuardBoothDetailed,
  createQrKioskDetailed,
  RoundedBoxGeometry,
} from './pbrEngine';
import { disposeObject3D } from './sceneBuilders';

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

  // Ánh xạ tỷ lệ sức chứa thực tế lên tối đa 24 vị trí đỗ 3D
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
    const width = container.clientWidth || 680;
    const height = container.clientHeight || 420;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    container.appendChild(renderer.domElement);

    const textures = [];
    const trackTex = (t) => {
      if (t) textures.push(t);
      return t;
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x091120);
    scene.fog = new THREE.FogExp2(0x091120, 0.015);
    const disposeEnv = attachStudioEnvironment(renderer, scene, 0.82);

    const camera = new THREE.PerspectiveCamera(39, width / height, 0.1, 140);
    camera.position.set(12.8, 9.4, 13.6);
    cameraRef.current = camera;

    const pipeline = createCinematicPipeline(renderer, scene, camera, width, height, 0.14);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 7.6;
    controls.maxDistance = 27;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = Math.PI / 2.18;
    controls.autoRotate = !reduced && autoRotateRef.current;
    controls.autoRotateSpeed = 0.48;
    controls.target.set(0, 0.7, 0);
    controlsRef.current = controls;

    // Ánh sáng kiến trúc tầng hầm + IBL phản chiếu
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.42));
    scene.add(new THREE.HemisphereLight(0xeef6ff, 0x162235, 1.0));
    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.75);
    dirLight.position.set(12, 19, 11);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.bias = -0.0005;
    dirLight.shadow.camera.left = -15;
    dirLight.shadow.camera.right = 15;
    dirLight.shadow.camera.top = 15;
    dirLight.shadow.camera.bottom = -15;
    scene.add(dirLight);

    const warmBayLight = new THREE.PointLight(0xe0f2fe, 10, 26);
    warmBayLight.position.set(-4.5, 4.2, 0);
    scene.add(warmBayLight);

    const rightBayLight = new THREE.PointLight(0xbae6fd, 10, 26);
    rightBayLight.position.set(5.5, 4.2, 0);
    scene.add(rightBayLight);

    // === 1. NỀN ĐẾ KIẾN TRÚC TẦNG HẦM EPOXY BÓNG PHẢN CHIẾU PBR ===
    const floorTex = trackTex(createBasementFloorTexture());
    const epoxyPbr = createEpoxySurfaceTextures();
    trackTex(epoxyPbr.map);
    trackTex(epoxyPbr.roughnessMap);

    const deckMatSide = new THREE.MeshStandardMaterial({ color: 0x182336, roughness: 0.58, metalness: 0.22 });
    const deckMatTop = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughnessMap: epoxyPbr.roughnessMap,
      roughness: 0.36,
      metalness: 0.2,
      envMapIntensity: 1.25,
    });
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(22.4, 0.56, 14.4),
      [deckMatSide, deckMatSide, deckMatTop, deckMatSide, deckMatSide, deckMatSide],
    );
    deck.position.y = -0.28;
    deck.receiveShadow = true;
    scene.add(deck);

    // Viền nền kiến trúc vát cạnh sáng nhẹ
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.35 });
    const basePlinth = new THREE.Mesh(new RoundedBoxGeometry(23.0, 0.16, 15.0, 2, 0.04), trimMat);
    basePlinth.position.y = -0.58;
    scene.add(basePlinth);

    // === 2. TƯỜNG VÂY BÊ TÔNG PHÍA SAU + TỦ PCCC ĐỎ + BIỂN THOÁT HIỂM (MẶT CẮT CUTAWAY) ===
    const wallTex = trackTex(
      createConcreteWallTexture(`${selectedArea?.code || 'B1'} · ${selectedArea?.name || 'HẦM GỬI XE THÁNG'}`),
    );
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(22.4, 3.85, 0.38),
      new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.72, metalness: 0.08 }),
    );
    backWall.position.set(0, 1.92, -7.02);
    backWall.receiveShadow = true;
    scene.add(backWall);

    // Bó vỉa thấp phía trước & hông để mô hình như một sa bàn kiến trúc hoàn chỉnh
    const frontCurb = new THREE.Mesh(new RoundedBoxGeometry(22.4, 0.24, 0.32, 2, 0.04), deckMatSide);
    frontCurb.position.set(0, 0.12, 7.04);
    scene.add(frontCurb);

    // 2 tủ hộp cứu hỏa PCCC sơn đỏ + đèn lối thoát hiểm EXIT xanh gắn trên tường sau
    const fireMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.45, roughness: 0.3 });
    const exitMat = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 2.2 });
    [-4.8, 4.8].forEach((fx) => {
      const cabinet = new THREE.Mesh(new RoundedBoxGeometry(0.75, 1.12, 0.26, 2, 0.03), fireMat);
      cabinet.position.set(fx, 1.25, -6.72);
      scene.add(cabinet);
      const glassDoor = new THREE.Mesh(
        new THREE.PlaneGeometry(0.46, 0.46),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.7 }),
      );
      glassDoor.position.set(fx, 1.44, -6.58);
      scene.add(glassDoor);

      const exitSign = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.24, 0.08, 2, 0.02), exitMat);
      exitSign.position.set(fx, 3.35, -6.78);
      scene.add(exitSign);
    });

    // === 3. CÁC Ô ĐỖ XE + CHẶN BÁNH VÁT CẠNH + ĐÈN CẢM BIẾN TRẦN + XE ĐỖ SIÊU CHI TIẾT ===
    const cols = Math.ceil(totalSlots / 2);
    const spacingX = Math.min(2.15, 14.2 / Math.max(cols, 4));
    const startX = -((cols - 1) * spacingX) / 2 + 0.4;

    const bayPadTex = trackTex(createBayPadTexture());
    const bayGeo = new THREE.PlaneGeometry(spacingX * 0.86, 3.35);
    const bayMat = new THREE.MeshStandardMaterial({
      map: bayPadTex,
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.12,
    });
    const bayInst = new THREE.InstancedMesh(bayGeo, bayMat, totalSlots);
    bayInst.receiveShadow = true;

    const ledGeo = new RoundedBoxGeometry(0.42, 0.12, 0.24, 2, 0.03);
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 1.6,
    });
    const ledInst = new THREE.InstancedMesh(ledGeo, ledMat, totalSlots);

    const stopGeo = new RoundedBoxGeometry(spacingX * 0.66, 0.14, 0.22, 2, 0.04);
    const stopMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5, metalness: 0.15 });
    const stopInst = new THREE.InstancedMesh(stopGeo, stopMat, totalSlots);

    const slotMeta = [];
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const carPalette = [0xf1f5f9, 0x2563eb, 0x94a3b8, 0xdc2626, 0x0ea5e9, 0x334155, 0x10b981, 0xf59e0b];
    let parkedIdx = 0;

    for (let i = 0; i < totalSlots; i++) {
      const row = i < cols ? 0 : 1;
      const col = i < cols ? i : i - cols;
      const x = startX + col * spacingX;
      const z = row === 0 ? -3.85 : 3.85;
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
        color.setHex(isInactive ? 0x5c4318 : isOccupied ? 0x1e40af : isEvBay ? 0x0d9488 : 0x0f766e),
      );

      // Thanh chặn bánh xe cao su vàng
      dummy.position.set(x, 0.07, row === 0 ? z - 1.38 : z + 1.38);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      stopInst.setMatrixAt(i, dummy.matrix);

      // Cảm biến siêu âm trên trần ô đỗ (gắn dưới dầm kỹ thuật y = 3.22)
      dummy.position.set(x, 3.16, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      ledInst.setMatrixAt(i, dummy.matrix);
      ledInst.setColorAt(i, color.setHex(isInactive ? 0xf59e0b : isOccupied ? 0xef4444 : 0x10b981));

      // Xe đỗ chi tiết thật (Ô tô khí động học & xen kẽ xe tay ga cư dân)
      if (isOccupied) {
        const carHex = carPalette[parkedIdx % carPalette.length];
        const useBike = parkedIdx > 2 && parkedIdx % 4 === 3;
        const veh = useBike ? createMotorbikeMesh(carHex) : createDetailedCarMesh(carHex, 0xdbeafe);
        const sc = useBike ? 0.88 : Math.min(0.68, (spacingX * 0.42) / 1.0);
        veh.scale.setScalar(sc);
        veh.position.set(x, 0, z);
        veh.rotation.y = row === 0 ? 0 : Math.PI;
        scene.add(veh);
        parkedIdx++;
      }
    }

    bayInst.instanceMatrix.needsUpdate = true;
    if (bayInst.instanceColor) bayInst.instanceColor.needsUpdate = true;
    ledInst.instanceMatrix.needsUpdate = true;
    if (ledInst.instanceColor) ledInst.instanceColor.needsUpdate = true;
    stopInst.instanceMatrix.needsUpdate = true;
    scene.add(bayInst, ledInst, stopInst);

    // Khung sáng định vị ô đỗ khi di chuột / click (Raycaster)
    const selectHighlight = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.12, 4),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.94 }),
    );
    selectHighlight.rotation.x = -Math.PI / 2;
    selectHighlight.rotation.z = Math.PI / 4;
    selectHighlight.scale.set(spacingX * 0.56, 1.88, 1);
    selectHighlight.visible = false;
    scene.add(selectHighlight);

    // === 4. CỘT BÊ TÔNG + XÀ DẦM TRẦN + ỐNG PCCC ĐỎ + ỐNG GIÓ BẠC + MÁNG ĐÈN LED TREO ===
    const pillarTex = trackTex(createPillarHazardTexture((selectedArea?.code || 'B1').slice(0, 6)));
    const pillarMat = new THREE.MeshStandardMaterial({ map: pillarTex, roughness: 0.58, metalness: 0.14 });
    const pillarGeo = new RoundedBoxGeometry(0.54, 3.85, 0.54, 2, 0.05);
    const beamConcreteMat = new THREE.MeshStandardMaterial({ color: 0x1e2b40, roughness: 0.72, metalness: 0.12 });

    const colXs = [-8.6, 0.2, 8.8];
    colXs.forEach((x) => {
      [-6.05, 6.05].forEach((z) => {
        const p = new THREE.Mesh(pillarGeo, pillarMat);
        p.position.set(x, 1.925, z);
        p.castShadow = true;
        scene.add(p);
      });
      // Xà dầm bê tông ngang nối 2 cột đối diện
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 12.6), beamConcreteMat);
      crossBeam.position.set(x, 3.75, 0);
      scene.add(crossBeam);
    });

    // Dầm dọc 2 bên & hệ ống MEP (ống chữa cháy PCCC đỏ + ống thông gió tôn bạc)
    const pipeRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.52, roughness: 0.26 });
    const ductSilverMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.26 });
    [-5.35, 5.35].forEach((z) => {
      const firePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 19.6, 12), pipeRedMat);
      firePipe.rotation.z = Math.PI / 2;
      firePipe.position.set(0.2, 3.48, z);
      scene.add(firePipe);
    });
    const airDuct = new THREE.Mesh(new RoundedBoxGeometry(19.2, 0.24, 0.52, 2, 0.03), ductSilverMat);
    airDuct.position.set(0.2, 3.46, -4.65);
    scene.add(airDuct);

    // Máng đèn LED công nghiệp thật (chụp nhôm + dải phát quang + thanh treo từ dầm)
    const housingAluMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.25 });
    const tubeGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 2.3,
    });
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.3 });

    [-4.4, 0.2, 4.8].forEach((x) => {
      [-1.7, 1.7].forEach((z) => {
        const fixture = new THREE.Group();
        fixture.position.set(x, 3.48, z);
        const cap = new THREE.Mesh(new RoundedBoxGeometry(2.85, 0.09, 0.24, 2, 0.02), housingAluMat);
        cap.position.y = 0.04;
        fixture.add(cap);
        const diffuser = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.04, 0.16), tubeGlowMat);
        diffuser.position.y = -0.015;
        fixture.add(diffuser);
        [-1.1, 1.1].forEach((rx) => {
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 6), rodMat);
          rod.position.set(rx, 0.24, 0);
          fixture.add(rod);
        });
        scene.add(fixture);
      });
    });

    // Thanh máng treo cảm biến dọc 2 dãy đỗ
    [-3.85, 3.85].forEach((z) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.06, 0.08), housingAluMat);
      rail.position.set(0.4, 3.26, z);
      scene.add(rail);
    });

    // === 5. TRẠM SẠC XE ĐIỆN EV CÓ DÂY CÁP CONG (NGHỊ ĐỊNH 95/2024) ===
    [-5.8, 5.8].forEach((zPos) => {
      const ev = createEvChargerDetailed();
      ev.position.set(startX, 0, zPos);
      ev.rotation.y = zPos > 0 ? Math.PI : 0;
      scene.add(ev);
    });

    // === 6. SẢNH THANG MÁY LÊN CĂN HỘ ỐP ĐÁ + CỬA INOX BÓNG + LAN CAN ===
    const elevStoneMat = new THREE.MeshStandardMaterial({ color: 0x26344b, roughness: 0.42, metalness: 0.22 });
    const elevWall = new THREE.Mesh(new RoundedBoxGeometry(1.3, 3.85, 5.6, 2, 0.05), elevStoneMat);
    elevWall.position.set(10.35, 1.925, 0);
    scene.add(elevWall);

    // Viền sảnh bậc thềm & cửa inox xước phản chiếu IBL
    const lobbyStep = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.1, 5.6, 2, 0.03), deckMatSide);
    lobbyStep.position.set(9.18, 0.05, 0);
    scene.add(lobbyStep);

    const steelDoorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 });
    const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.25 });
    const floorLedMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 2.2 });

    [-1.25, 1.25].forEach((z) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.38, 1.66), doorFrameMat);
      frame.position.set(9.7, 1.22, z);
      scene.add(frame);
      [-0.38, 0.38].forEach((dz) => {
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.24, 0.72), steelDoorMat);
        leaf.position.set(9.66, 1.18, z + dz);
        scene.add(leaf);
      });
      const indicator = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.34), floorLedMat);
      indicator.position.set(9.65, 2.48, z);
      scene.add(indicator);
    });

    const elevSignTex = trackTex(createElevatorSignTexture());
    const elevSign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.78), new THREE.MeshBasicMaterial({ map: elevSignTex }));
    elevSign.rotation.y = -Math.PI / 2;
    elevSign.position.set(9.62, 3.12, 0);
    scene.add(elevSign);

    const elevGlow = new THREE.PointLight(0x34d399, 9, 12);
    elevGlow.position.set(8.1, 2.8, 0);
    scene.add(elevGlow);

    // === 7. CỔNG KIỂM SOÁT RA/VÀO + BỐT BẢO VỆ KÍNH CCTV + 2 BARRIER LED + CAMERA ANPR + CỘT QR ===
    const barrierTex = trackTex(createBarrierStripeTexture());

    // Cổng vòm đầu hầm trái
    const entrySignTex = trackTex(
      createLedSignTexture(
        `${selectedArea?.code || 'B1'} · ${selectedArea?.name || 'HẦM XE'}`.slice(0, 26),
        isInactive ? 'TẠM ĐÓNG · KHÔNG NHẬN XE MỚI' : `CÒN ${Math.max(0, capacity - occupied)}/${capacity} CHỖ`,
        isInactive ? '#f59e0b' : '#34d399',
      ),
    );
    const entryBeam = new THREE.Mesh(
      new RoundedBoxGeometry(0.55, 0.82, 5.8, 2, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x162238, metalness: 0.45, roughness: 0.4 }),
    );
    entryBeam.position.set(-9.65, 3.12, 0);
    scene.add(entryBeam);

    const entrySign = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 0.68), new THREE.MeshBasicMaterial({ map: entrySignTex }));
    entrySign.rotation.y = -Math.PI / 2;
    entrySign.position.set(-9.94, 3.12, 0);
    scene.add(entrySign);

    const entrySignInner = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 0.68), new THREE.MeshBasicMaterial({ map: entrySignTex }));
    entrySignInner.rotation.y = Math.PI / 2;
    entrySignInner.position.set(-9.36, 3.12, 0);
    scene.add(entrySignInner);

    // Bốt bảo vệ kính trong suốt có 2 màn hình CCTV đặt cạnh cổng vào
    const guardBooth = createGuardBoothDetailed(isInactive ? 0xf59e0b : 0x38bdf8);
    guardBooth.position.set(-9.55, 0, -4.45);
    guardBooth.rotation.y = Math.PI / 2;
    guardBooth.scale.setScalar(0.86);
    scene.add(guardBooth);

    // 2 Barrier LED làn vào & làn ra
    const gateIn = createBarrierGateDetailed(barrierTex, 2.15, 'z');
    gateIn.group.position.set(-8.95, 0, -2.25);
    scene.add(gateIn.group);

    const gateOut = createBarrierGateDetailed(barrierTex, 2.15, '-z');
    gateOut.group.position.set(-8.95, 0, 2.25);
    scene.add(gateOut.group);

    // 2 Cột camera ANPR nhận diện biển số + 2 trụ quẹt QR
    const camIn = createAnprCameraPost();
    camIn.position.set(-9.9, 0, -2.35);
    camIn.rotation.y = -0.35;
    scene.add(camIn);

    const camOut = createAnprCameraPost();
    camOut.position.set(-7.9, 0, 2.35);
    camOut.rotation.y = Math.PI + 0.35;
    scene.add(camOut);

    const qrIn = createQrKioskDetailed(0x38bdf8);
    qrIn.group.position.set(-9.7, 0, -1.95);
    qrIn.group.rotation.y = Math.PI / 2;
    qrIn.group.scale.setScalar(0.82);
    scene.add(qrIn.group);

    const qrOut = createQrKioskDetailed(0x34d399);
    qrOut.group.position.set(-8.15, 0, 1.95);
    qrOut.group.rotation.y = -Math.PI / 2;
    qrOut.group.scale.setScalar(0.82);
    scene.add(qrOut.group);

    // === 8. HAI PHƯƠNG TIỆN DI CHUYỂN NGƯỢC CHIỀU DỌC LÀN (Ô TÔ + XE TAY GA) ===
    const movingCar = createDetailedCarMesh(0x38bdf8, 0xe0f2fe);
    movingCar.scale.setScalar(0.66);
    movingCar.position.set(-6.5, 0, -0.95);
    movingCar.rotation.y = Math.PI / 2;
    movingCar.visible = !isInactive;
    scene.add(movingCar);

    const movingBike = createMotorbikeMesh(0xf8fafc);
    movingBike.scale.setScalar(0.84);
    movingBike.position.set(2.8, 0, 1.0);
    movingBike.rotation.y = -Math.PI / 2;
    movingBike.visible = !isInactive;
    scene.add(movingBike);

    // Raycaster tương tác hover & click ô đỗ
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
      if (dx > 6 || dy > 6) return;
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
            y: 0.45,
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
        pipeline.resize(w, h);
        if (reduced) pipeline.render();
      }
    });
    resizeObserver.observe(container);

    let raf = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      const t = clock.getElapsedTime();
      controls.update();

      if (!isInactive) {
        const loop = (t % 14) / 14;
        if (loop < 0.46) {
          const p = loop / 0.46;
          movingCar.position.set(-9.4 + p * 16.0, 0, -0.95);
          movingCar.rotation.y = Math.PI / 2;
        } else if (loop < 0.54) {
          const p = (loop - 0.46) / 0.08;
          const angle = Math.PI / 2 - p * Math.PI;
          movingCar.position.set(6.6 + Math.sin(p * Math.PI) * 0.9, 0, -0.95 + p * 1.9);
          movingCar.rotation.y = angle;
        } else {
          const p = (loop - 0.54) / 0.46;
          movingCar.position.set(6.6 - p * 16.0, 0, 0.95);
          movingCar.rotation.y = -Math.PI / 2;
        }

        // Xe tay ga lệch pha nửa chu kỳ
        const bLoop = ((t + 7) % 14) / 14;
        if (bLoop < 0.46) {
          const p = bLoop / 0.46;
          movingBike.position.set(-9.2 + p * 15.6, 0, -0.95);
          movingBike.rotation.y = Math.PI / 2;
        } else if (bLoop < 0.54) {
          const p = (bLoop - 0.46) / 0.08;
          movingBike.position.set(6.4 + Math.sin(p * Math.PI) * 0.7, 0, -0.95 + p * 1.9);
          movingBike.rotation.y = Math.PI / 2 - p * Math.PI;
        } else {
          const p = (bLoop - 0.54) / 0.46;
          movingBike.position.set(6.4 - p * 15.6, 0, 0.95);
          movingBike.rotation.y = -Math.PI / 2;
        }

        const inOpen = loop < 0.16 || bLoop < 0.16;
        const outOpen = loop > 0.84 || bLoop > 0.84;
        gateIn.pivot.rotation.x += ((inOpen ? -Math.PI * 0.42 : 0) - gateIn.pivot.rotation.x) * 0.12;
        gateOut.pivot.rotation.x += ((outOpen ? Math.PI * 0.42 : 0) - gateOut.pivot.rotation.x) * 0.12;
        gateIn.setOpenColor(inOpen);
        gateOut.setOpenColor(outOpen);
      } else {
        gateIn.pivot.rotation.x = 0;
        gateOut.pivot.rotation.x = 0;
        gateIn.setOpenColor(false);
        gateOut.setOpenColor(false);
      }

      pipeline.render();
      raf = requestAnimationFrame(animate);
    };

    if (reduced) {
      gateIn.pivot.rotation.x = isInactive ? 0 : -0.75;
      gateIn.setOpenColor(!isInactive);
      gateOut.setOpenColor(false);
      controls.addEventListener('change', () => pipeline.render());
      pipeline.render();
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
      pipeline.dispose();
      disposeEnv();
      textures.forEach((t) => t.dispose());
      disposeObject3D(scene);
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
      overview: { pos: { x: 12.8, y: 9.4, z: 13.6 }, look: { x: 0, y: 0.7, z: 0 } },
      gate: { pos: { x: -15.4, y: 5.4, z: 6.4 }, look: { x: -3.2, y: 1.15, z: -0.5 } },
      top: { pos: { x: 0.01, y: 20.5, z: 2.4 }, look: { x: 0, y: 0, z: 0 } },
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
