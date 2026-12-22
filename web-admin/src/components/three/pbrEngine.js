import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export { RoundedBoxGeometry };

/** Gắn bản đồ phản xạ Studio IBL (RoomEnvironment) giúp sơn xe, kính, inox và sàn epoxy phản chiếu như thật */
export function attachStudioEnvironment(renderer, scene, envIntensity = 0.78) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  if ('environmentIntensity' in scene) {
    scene.environmentIntensity = envIntensity;
  }
  roomEnv.dispose();
  return () => {
    scene.environment = null;
    envRT.dispose();
    pmrem.dispose();
  };
}

/** Tạo bộ kết xuất ACES + Bloom điện ảnh dịu nhẹ (chỉ làm sáng đèn LED/đèn pha, không cháy trắng vật thể) */
export function createCinematicPipeline(renderer, scene, camera, width, height, bloomStrength = 0.13) {
  let composer = null;
  let bloomPass = null;
  try {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    composer.setSize(width, height);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), bloomStrength, 0.32, 1.15);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  } catch {
    composer = null;
  }

  return {
    render() {
      if (composer) composer.render();
      else renderer.render(scene, camera);
    },
    resize(w, h) {
      renderer.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
        bloomPass?.setSize(w, h);
      }
    },
    dispose() {
      bloomPass?.dispose?.();
      composer?.dispose?.();
    },
  };
}

/** Sơn ô tô/xe máy bóng gương nhiều lớp clearcoat phản chiếu môi trường IBL */
export function createCarPaintMaterial(hexColor) {
  return new THREE.MeshPhysicalMaterial({
    color: hexColor,
    metalness: 0.42,
    roughness: 0.24,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    reflectivity: 0.85,
    envMapIntensity: 0.95,
  });
}

/** Kính cường lực kiến trúc / kính xe trong suốt phản xạ ánh sáng */
export function createGlassMaterial(color = 0x1e3a5f, opacity = 0.44) {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.12,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity,
    envMapIntensity: 1.8,
  });
}

/** Bóng tiếp đất mềm Ambient Occlusion dưới gầm xe/bệ giúp đối tượng bám chặt mặt sàn */
export function createGroundShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
    grad.addColorStop(0, 'rgba(2, 6, 16, 0.88)');
    grad.addColorStop(0.55, 'rgba(2, 6, 16, 0.46)');
    grad.addColorStop(1, 'rgba(2, 6, 16, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Texture sàn Epoxy tầng hầm PBR kèm roughnessMap (phản chiếu bóng loáng dọc làn xe) */
export function createEpoxySurfaceTextures() {
  const w = 512;
  const h = 512;

  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = w;
  diffCanvas.height = h;
  const dctx = diffCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext('2d');

  if (dctx && rctx) {
    dctx.fillStyle = '#182436';
    dctx.fillRect(0, 0, w, h);

    // Độ nhám trung bình-bóng (giá trị thấp = bóng gương phản chiếu đèn trần)
    rctx.fillStyle = '#525252';
    rctx.fillRect(0, 0, w, h);

    // Hạt vi khoáng Epoxy tạo cảm giác bê tông đánh bóng thật
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 4200; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const sz = 1 + rand() * 2.2;
      const shade = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      dctx.fillStyle = shade;
      dctx.fillRect(x, y, sz, sz);

      const rv = Math.round(52 + rand() * 58);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x, y, sz * 1.5, sz * 1.5);
    }

    // Khe ron cắt bê tông chống nứt (2x2 ô lớn)
    dctx.strokeStyle = 'rgba(7, 13, 24, 0.55)';
    dctx.lineWidth = 3;
    rctx.strokeStyle = '#c8c8c8';
    rctx.lineWidth = 4;
    [0, 256].forEach((p) => {
      dctx.beginPath();
      dctx.moveTo(p, 0);
      dctx.lineTo(p, h);
      dctx.moveTo(0, p);
      dctx.lineTo(w, p);
      dctx.stroke();

      rctx.beginPath();
      rctx.moveTo(p, 0);
      rctx.lineTo(p, h);
      rctx.moveTo(0, p);
      rctx.lineTo(w, p);
      rctx.stroke();
    });
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4);
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 4);
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap };
}

/** Tường vây bê tông tầng hầm chung cư có chỉ sơn định danh & chữ chỉ dẫn tầng */
export function createConcreteWallTexture(zoneText = 'TẦNG HẦM B1 · KHU GỬI XE THÁNG') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const w = canvas.width;
    const h = canvas.height;
    // Bê tông sơn xám kiến trúc
    ctx.fillStyle = '#253349';
    ctx.fillRect(0, 0, w, h);

    // Chân tường chống bẩn sơn đậm + dải vàng cảnh báo thấp
    ctx.fillStyle = '#152033';
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, h * 0.65, w, 10);

    // Dải sơn xanh định danh tầng giữa tường (kiểu hầm chung cư hiện đại)
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, h * 0.38, w, h * 0.16);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 32px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(zoneText, w / 2, h * 0.46, w - 80);

    // Mạch phân tấm bê tông đứng
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 3;
    for (let x = 128; x < w; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Texture màn hình CCTV 4 khung camera đặt bên trong bốt bảo vệ */
function createCctvScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#061121';
    ctx.fillRect(0, 0, 256, 160);
    const cells = [
      [6, 6, 118, 70, 'CAM-01 LÀN VÀO'],
      [132, 6, 118, 70, 'CAM-02 LÀN RA'],
      [6, 84, 118, 70, 'CAM-03 HẦM B1'],
      [132, 84, 118, 70, 'ANPR BIỂN SỐ'],
    ];
    cells.forEach(([x, y, cw, ch, label]) => {
      ctx.fillStyle = '#0f223d';
      ctx.fillRect(x, y, cw, ch);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cw, ch);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(x + 6, y + 6, 6, 6);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(label, x + 16, y + 13, cw - 20);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Bốt bảo vệ kính cường lực siêu chi tiết: khung nhôm bo góc, nội thất bàn trực + 2 màn hình CCTV + cục nóng điều hòa */
export function createGuardBoothDetailed(accentHex = 0x38bdf8) {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.28 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x2a3952, metalness: 0.35, roughness: 0.45 });
  const glassMat = createGlassMaterial(0x93c5fd, 0.32);
  const roofAccentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.8,
  });

  // Đế sàn nâng
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(2.15, 0.16, 1.75, 3, 0.04), frameMat);
  plinth.position.y = 0.08;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Tường lửng dưới (cao 0.92)
  const lowerBody = new THREE.Mesh(new RoundedBoxGeometry(1.95, 0.88, 1.55, 3, 0.05), wallMat);
  lowerBody.position.y = 0.6;
  lowerBody.castShadow = true;
  group.add(lowerBody);

  // 4 trụ góc khung nhôm + kính cường lực trong suốt 4 mặt
  [
    [-0.92, -0.72],
    [0.92, -0.72],
    [-0.92, 0.72],
    [0.92, 0.72],
  ].forEach(([x, z]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 0.1), frameMat);
    post.position.set(x, 1.65, z);
    group.add(post);
  });

  const frontBackGlass = new THREE.PlaneGeometry(1.74, 1.18);
  [0.75, -0.75].forEach((z) => {
    const pane = new THREE.Mesh(frontBackGlass, glassMat);
    pane.position.set(0, 1.63, z);
    if (z < 0) pane.rotation.y = Math.PI;
    group.add(pane);
  });
  const sideGlass = new THREE.PlaneGeometry(1.34, 1.18);
  [0.95, -0.95].forEach((x) => {
    const pane = new THREE.Mesh(sideGlass, glassMat);
    pane.position.set(x, 1.63, 0);
    pane.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(pane);
  });

  // Nội thất bên trong bốt: bàn trực + 2 màn hình CCTV phát sáng
  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.08, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4 }),
  );
  desk.position.set(0, 1.06, 0.36);
  group.add(desk);

  const cctvTex = createCctvScreenTexture();
  const screenMat = new THREE.MeshBasicMaterial({ map: cctvTex });
  [-0.36, 0.36].forEach((mx) => {
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.05), frameMat);
    mon.position.set(mx, 1.32, 0.42);
    mon.rotation.y = mx < 0 ? 0.16 : -0.16;
    group.add(mon);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), screenMat);
    face.position.set(mx, 1.32, 0.39);
    face.rotation.y = Math.PI + (mx < 0 ? 0.16 : -0.16);
    group.add(face);
    const faceOut = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), screenMat);
    faceOut.position.set(mx, 1.32, 0.45);
    faceOut.rotation.y = mx < 0 ? 0.16 : -0.16;
    group.add(faceOut);
  });

  // Mái che vươn rộng bo góc + dải đèn LED hắt trần
  const roof = new THREE.Mesh(new RoundedBoxGeometry(2.45, 0.18, 2.05, 3, 0.06), frameMat);
  roof.position.y = 2.34;
  roof.castShadow = true;
  group.add(roof);

  const roofStrip = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.05, 1.98), roofAccentMat);
  roofStrip.position.y = 2.24;
  group.add(roofStrip);

  // Đèn LED nội thất ấm hắt sáng trong bốt
  const interiorLight = new THREE.PointLight(0xdbeafe, 4.5, 5.5);
  interiorLight.position.set(0, 2.05, 0);
  group.add(interiorLight);

  // Cục nóng điều hòa gắn hông trái
  const acUnit = new THREE.Mesh(
    new RoundedBoxGeometry(0.24, 0.46, 0.62, 2, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.4, roughness: 0.45 }),
  );
  acUnit.position.set(-1.12, 0.72, 0);
  group.add(acUnit);

  return group;
}

/** Cụm Barrier tự động công nghiệp: tủ motor vát cạnh, đèn giao thông tích hợp và dải LED dọc cần */
export function createBarrierGateDetailed(stripeTex, armLength = 3.2, directionAxis = 'z') {
  const group = new THREE.Group();
  const housingMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.38,
    roughness: 0.28,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.25 });

  // Đế thép bắt vít xuống sàn
  const basePlate = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.08, 0.56, 2, 0.02), capMat);
  basePlate.position.y = 0.04;
  group.add(basePlate);

  // Thân tủ motor bo tròn cạnh
  const cabinet = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.98, 0.42, 3, 0.06), housingMat);
  cabinet.position.y = 0.55;
  cabinet.castShadow = true;
  group.add(cabinet);

  // Nắp đen nóc tủ + dải đèn tín hiệu trạng thái
  const cap = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.1, 0.45, 3, 0.03), capMat);
  cap.position.y = 1.07;
  group.add(cap);

  const signalMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x34d399,
    emissiveIntensity: 2.2,
  });
  const signalBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.44), signalMat);
  signalBar.position.y = 0.94;
  group.add(signalBar);

  // Khớp trục xoay nâng hạ cần
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.86, 0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 16), capMat);
  hub.rotation.z = Math.PI / 2;
  pivot.add(hub);

  const armMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.32, metalness: 0.25 });
  const ledStripMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.0,
  });

  const isX = directionAxis === 'x';
  const sign = directionAxis === '-z' ? -1 : 1;
  const armGeo = isX ? new THREE.BoxGeometry(armLength, 0.11, 0.07) : new THREE.BoxGeometry(0.07, 0.11, armLength);
  const arm = new THREE.Mesh(armGeo, armMat);
  if (isX) arm.position.set(armLength / 2, 0, 0);
  else arm.position.set(0, 0, (armLength / 2) * sign);
  arm.castShadow = true;
  pivot.add(arm);

  // Dải đèn LED chạy dọc bụng thanh chắn
  const ledGeo = isX
    ? new THREE.BoxGeometry(armLength * 0.92, 0.035, 0.085)
    : new THREE.BoxGeometry(0.085, 0.035, armLength * 0.92);
  const ledStrip = new THREE.Mesh(ledGeo, ledStripMat);
  if (isX) ledStrip.position.set(armLength / 2, -0.055, 0);
  else ledStrip.position.set(0, -0.055, (armLength / 2) * sign);
  pivot.add(ledStrip);

  group.add(pivot);

  return {
    group,
    pivot,
    setOpenColor(isOpen) {
      const hex = isOpen ? 0x34d399 : 0xef4444;
      signalMat.color.setHex(hex);
      signalMat.emissive.setHex(hex);
      ledStripMat.color.setHex(hex);
      ledStripMat.emissive.setHex(hex);
    },
  };
}

/** Cột Camera ANPR (nhận diện biển số) gắn đèn hồng ngoại đỏ */
export function createAnprCameraPost() {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.28 });
  const camMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.35, roughness: 0.32 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 });
  const irMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.5 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.14, 16), darkMat);
  base.position.y = 0.07;
  group.add(base);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.35, 14), poleMat);
  mast.position.y = 1.2;
  mast.castShadow = true;
  group.add(mast);

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.75, 10), poleMat);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(0.32, 2.28, 0);
  group.add(arm);

  // Thân camera ANPR góc chúi xuống mặt đường
  const camHead = new THREE.Group();
  camHead.position.set(0.65, 2.22, 0);
  camHead.rotation.z = -0.35;
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.18, 0.2, 2, 0.03), camMat);
  camHead.add(body);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 12), darkMat);
  lens.rotation.z = Math.PI / 2;
  lens.position.x = 0.2;
  camHead.add(lens);
  const irRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 8, 16), irMat);
  irRing.rotation.y = Math.PI / 2;
  irRing.position.x = 0.21;
  camHead.add(irRing);
  group.add(camHead);

  return group;
}

/** Cột quẹt thẻ QR / RFID chung cư có đầu đọc nghiêng, màn hình LCD và khung inox chống va chạm */
export function createQrKioskDetailed(accentHex = 0x38bdf8) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.58, roughness: 0.28 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.15,
  });

  const stand = new THREE.Mesh(new RoundedBoxGeometry(0.34, 1.18, 0.34, 3, 0.05), bodyMat);
  stand.position.y = 0.59;
  stand.castShadow = true;
  group.add(stand);

  // Đầu đọc nghiêng 35 độ
  const head = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.44, 0.24, 3, 0.04), bodyMat);
  head.position.set(0, 1.24, 0.05);
  head.rotation.x = -0.5;
  group.add(head);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), glowMat);
  screen.position.set(0, 1.29, 0.165);
  screen.rotation.x = -0.5;
  group.add(screen);

  // Vòng khung inox bảo vệ chống va quệt phía trước trụ
  const guardRail = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.028, 10, 20, Math.PI), steelMat);
  guardRail.position.set(0, 0.35, 0.22);
  group.add(guardRail);

  return { group, glowMat };
}

/** Trụ sạc xe điện EV cao cấp có màn hình trạng thái và dây cáp sạc cong 3D */
export function createEvChargerDetailed() {
  const group = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.35, roughness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.35 });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x34d399,
    emissiveIntensity: 2.3,
  });

  const base = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.1, 0.4, 2, 0.03), darkMat);
  base.position.y = 0.05;
  group.add(base);

  const tower = new THREE.Mesh(new RoundedBoxGeometry(0.4, 1.48, 0.28, 3, 0.06), shellMat);
  tower.position.y = 0.8;
  tower.castShadow = true;
  group.add(tower);

  const bezel = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.52, 0.3, 2, 0.03), darkMat);
  bezel.position.set(0, 1.05, 0.01);
  group.add(bezel);

  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.34), ledMat);
  scr.position.set(0, 1.08, 0.165);
  group.add(scr);

  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.24), ledMat);
  crown.position.y = 1.56;
  group.add(crown);

  // Dây cáp sạc uốn cong 3D bên hông trụ
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.2, 1.08, 0.02),
    new THREE.Vector3(0.38, 0.82, 0.08),
    new THREE.Vector3(0.34, 0.42, 0.05),
    new THREE.Vector3(0.22, 0.72, -0.02),
  ]);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.024, 8, false), darkMat);
  group.add(cable);

  return group;
}

/** Cây xanh tiểu cảnh khuôn viên chung cư */
export function createTreeDetailed(scale = 1) {
  const group = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.92, metalness: 0.0 });
  const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.88, metalness: 0.0 });

  const pot = new THREE.Mesh(new RoundedBoxGeometry(0.65, 0.32, 0.65, 2, 0.05), potMat);
  pot.position.y = 0.16;
  group.add(pot);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.85, 8), trunkMat);
  trunk.position.y = 0.65;
  group.add(trunk);

  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), leafMat);
  c1.position.set(0, 1.2, 0);
  c1.castShadow = true;
  group.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 1), leafLightMat);
  c2.position.set(0.22, 1.38, 0.14);
  group.add(c2);

  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), leafMat);
  c3.position.set(-0.2, 1.32, -0.1);
  group.add(c3);

  group.scale.setScalar(scale);
  return group;
}
