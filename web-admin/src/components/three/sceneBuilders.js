import * as THREE from 'three';
import { createDetailedCarMesh, createMotorbikeMesh } from './sceneTextures';
import {
  createCarPaintMaterial,
  createEpoxySurfaceTextures,
  createGroundShadowTexture,
  RoundedBoxGeometry,
} from './pbrEngine';

const TEXTURE_KEYS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'emissiveMap',
  'envMap',
  'lightMap',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
];

let sharedShadowTex = null;
function getShadowTex() {
  if (!sharedShadowTex) sharedShadowTex = createGroundShadowTexture();
  return sharedShadowTex;
}

/** Dọn sạch geometry, material và mọi texture gắn trong cây Object3D để tránh rò rỉ GPU */
export function disposeObject3D(root) {
  if (!root) return;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  root.traverse((node) => {
    if (node.geometry) geometries.add(node.geometry);
    if (node.material) {
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) {
        if (!m) continue;
        materials.add(m);
        for (const key of TEXTURE_KEYS) {
          if (m[key] && typeof m[key].dispose === 'function' && m[key] !== sharedShadowTex) {
            textures.add(m[key]);
          }
        }
      }
    }
  });

  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
}

/** Xóa sạch và dọn GPU cho toàn bộ phần tử con của một THREE.Group */
export function clearGroup(group) {
  if (!group) return;
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    disposeObject3D(child);
  }
}

function normalizeText(input = '') {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();
}

/** Ánh xạ tên màu tiếng Việt / tiếng Anh / mã hex trong DB sang màu sơn 3D chân thực */
export function resolveVehicleColor(colorText) {
  const raw = String(colorText || '').trim();
  if (/^#[0-9a-f]{6}$/i.test(raw)) {
    const parsed = parseInt(raw.slice(1), 16);
    return parsed < 0x181818 ? 0x334155 : parsed;
  }
  const s = normalizeText(raw);
  if (!s) return 0x38bdf8;
  if (s.includes('do') || s.includes('red') || s.includes('burgundy') || s.includes('crimson')) return 0xdc2626;
  if (s.includes('trang') || s.includes('white') || s.includes('ngoc') || s.includes('kem')) return 0xf1f5f9;
  if (s.includes('den') || s.includes('black')) return 0x263142;
  if (s.includes('bac') || s.includes('silver')) return 0xcbd5e1;
  if (s.includes('xam') || s.includes('ghi') || s.includes('gray') || s.includes('grey') || s.includes('titan')) return 0x94a3b8;
  if (s.includes('xanh la') || s.includes('green') || s.includes('reu') || s.includes('luc')) return 0x10b981;
  if (s.includes('xanh ngoc') || s.includes('cyan') || s.includes('teal')) return 0x06b6d4;
  if (s.includes('xanh') || s.includes('blue') || s.includes('navy')) return 0x2563eb;
  if (s.includes('vang') || s.includes('gold') || s.includes('yellow')) return 0xf59e0b;
  if (s.includes('cam') || s.includes('orange')) return 0xf97316;
  if (s.includes('nau') || s.includes('brown') || s.includes('dong')) return 0x92400e;
  if (s.includes('tim') || s.includes('purple') || s.includes('violet')) return 0x7c3aed;
  if (s.includes('hong') || s.includes('pink')) return 0xec4899;
  return 0x38bdf8;
}

/** Tạo biển số xe chuẩn Việt Nam dưới dạng CanvasTexture */
export function createLicensePlateTexture(plateText = '30A-000.00', isCar = false) {
  const canvas = document.createElement('canvas');
  canvas.width = isCar ? 512 : 320;
  canvas.height = isCar ? 128 : 220;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = isCar ? 10 : 12;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const clean = String(plateText || 'CHƯA CẤP').toUpperCase().trim();
    if (isCar) {
      ctx.font = '800 72px "JetBrains Mono", monospace';
      ctx.fillText(clean, w / 2, h / 2 + 2, w - 48);
    } else {
      const parts = clean.split(/[-\s]/).filter(Boolean);
      if (parts.length >= 2) {
        ctx.font = '800 66px "JetBrains Mono", monospace';
        ctx.fillText(parts[0], w / 2, h * 0.34, w - 36);
        ctx.fillText(parts.slice(1).join(''), w / 2, h * 0.72, w - 36);
      } else {
        ctx.font = '800 58px "JetBrains Mono", monospace';
        ctx.fillText(clean, w / 2, h / 2, w - 36);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Tạo bảng LED/kính thông tin sắc nét không bao giờ tràn chữ */
export function createPanelTexture({
  badge = '',
  title = '',
  subtitle = '',
  lines = [],
  accent = '#38bdf8',
  bg = '#071122',
  width = 640,
  height = 320,
}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#0a162b');
    grad.addColorStop(1, bg);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.06)';
    for (let y = 14; y < height; y += 16) {
      for (let x = 14; x < width; x += 16) {
        ctx.fillRect(x, y, 2, 2);
      }
    }

    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, width, 10);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 16, width - 16, height - 24);

    const padX = 34;
    const maxW = width - padX * 2;
    let y = 52;

    if (badge) {
      ctx.fillStyle = accent;
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(badge).toUpperCase(), padX, y, maxW);
      y += 46;
    }

    if (title) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 42px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(title), padX, y, maxW);
      y += 48;
    }

    if (subtitle) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 24px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(subtitle), padX, y, maxW);
      y += 40;
    }

    if (lines.length) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(padX, y - 10);
      ctx.lineTo(width - padX, y - 10);
      ctx.stroke();
      y += 18;

      for (const line of lines.slice(0, 4)) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 23px "JetBrains Mono", monospace';
        ctx.fillText(String(line), padX, y, maxW);
        y += 34;
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Xe máy điện cao cấp 3D (dáng Klara/Vento bo tròn, dải đèn chữ V phát sáng, khoang pin sáng, gương tròn) */
export function createElectricBikeMesh(bodyColor = 0x38bdf8) {
  const group = new THREE.Group();
  const paintMat = createCarPaintMaterial(bodyColor);
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0d121c, roughness: 0.86 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.82, roughness: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.16 });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 1.45 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 1.45 });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 1.85),
    new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, opacity: 0.65, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  // Sàn chứa pin Lithium có dải đèn LED 2 hông
  const floorDeck = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.16, 1.0, 3, 0.04), darkMat);
  floorDeck.position.set(0, 0.3, 0.04);
  group.add(floorDeck);

  const batteryGlow = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.045, 0.66), ledMat);
  batteryGlow.position.set(0, 0.3, 0.04);
  group.add(batteryGlow);

  // Thân sau bo tròn thanh lịch
  const rearBody = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.36, 0.84, 3, 0.1), paintMat);
  rearBody.position.set(0, 0.56, -0.26);
  rearBody.castShadow = true;
  group.add(rearBody);

  // Yếm trước cong liền khối + dải đèn chữ V đặc trưng xe điện
  const frontShield = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.66, 0.25, 3, 0.07), paintMat);
  frontShield.position.set(0, 0.7, 0.5);
  frontShield.rotation.x = -0.2;
  frontShield.castShadow = true;
  group.add(frontShield);

  [-0.08, 0.08].forEach((x) => {
    const vLed = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), ledMat);
    vLed.position.set(x, 0.72, 0.63);
    vLed.rotation.z = x > 0 ? -0.45 : 0.45;
    group.add(vLed);
  });

  // Yên liền bo tròn + đồng hồ điện tử + 2 gương tròn
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.13, 0.78, 3, 0.05), darkMat);
  seat.position.set(0, 0.78, -0.22);
  group.add(seat);

  const headPod = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.18, 0.22, 3, 0.05), paintMat);
  headPod.position.set(0, 1.04, 0.45);
  group.add(headPod);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.72, 10), darkMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 1.06, 0.42);
  group.add(handle);

  [-0.28, 0.28].forEach((x) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.22, 6), chromeMat);
    stem.position.set(x, 1.18, 0.42);
    stem.rotation.z = x > 0 ? -0.25 : 0.25;
    group.add(stem);
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.025, 14), chromeMat);
    mirror.rotation.x = Math.PI / 2;
    mirror.position.set(x * 1.15, 1.29, 0.42);
    group.add(mirror);
  });

  // 2 bánh bo tròn Torus + vành xanh cyan + phanh đĩa
  const tireGeo = new THREE.TorusGeometry(0.185, 0.065, 10, 22);
  tireGeo.rotateY(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.08, 0.28, 0.028);
  [0.56, -0.54].forEach((z) => {
    const wheel = new THREE.Group();
    wheel.position.set(0, 0.25, z);
    wheel.add(new THREE.Mesh(tireGeo, tireMat));
    for (let s = 0; s < 5; s++) {
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.rotation.x = (s * Math.PI) / 5;
      wheel.add(sp);
    }
    group.add(wheel);
  });

  const head = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.1, 0.06, 2, 0.02), ledMat);
  head.position.set(0, 1.04, 0.57);
  group.add(head);

  const tail = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.07, 0.05, 2, 0.02), tailMat);
  tail.position.set(0, 0.64, -0.69);
  group.add(tail);

  return group;
}

/** Xe đạp thành phố / thể thao 3D chi tiết: khung ống vát, đĩa xích + bàn đạp, chắn bùn, đèn LED & bánh 6 nan hoa */
export function createBicycleMesh(bodyColor = 0x34d399) {
  const group = new THREE.Group();
  const frameMat = createCarPaintMaterial(bodyColor);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0d121c, roughness: 0.88 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 2.5 });
  const refMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.0 });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 1.75),
    new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, opacity: 0.55, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  const tireGeo = new THREE.TorusGeometry(0.32, 0.042, 12, 28);
  tireGeo.rotateY(Math.PI / 2);
  const rimGeo = new THREE.TorusGeometry(0.28, 0.016, 8, 24);
  rimGeo.rotateY(Math.PI / 2);
  const spokeGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.56, 6);

  [0.56, -0.56].forEach((z) => {
    const wheel = new THREE.Group();
    wheel.position.set(0, 0.36, z);
    wheel.add(new THREE.Mesh(tireGeo, tireMat));
    wheel.add(new THREE.Mesh(rimGeo, metalMat));
    for (let s = 0; s < 6; s++) {
      const sp = new THREE.Mesh(spokeGeo, metalMat);
      sp.rotation.x = (s * Math.PI) / 6;
      wheel.add(sp);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.1, 10), metalMat);
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);
    group.add(wheel);
  });

  const addTube = (p1, p2, radius = 0.025, mat = frameMat) => {
    const v1 = new THREE.Vector3(...p1);
    const v2 = new THREE.Vector3(...p2);
    const len = v1.distanceTo(v2);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10), mat);
    mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
    mesh.castShadow = true;
    group.add(mesh);
  };

  addTube([0, 0.36, -0.56], [0, 0.38, -0.02]);
  addTube([0, 0.36, -0.56], [0, 0.8, -0.18]);
  addTube([0, 0.38, -0.02], [0, 0.88, -0.2]);
  addTube([0, 0.38, -0.02], [0, 0.79, 0.38]);
  addTube([0, 0.78, -0.18], [0, 0.84, 0.38]);
  addTube([-0.04, 0.36, 0.56], [-0.03, 0.96, 0.36], 0.018, metalMat);
  addTube([0.04, 0.36, 0.56], [0.03, 0.96, 0.36], 0.018, metalMat);

  // Bộ đĩa xích + bàn đạp 2 bên
  const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.025, 16), metalMat);
  chainring.rotation.z = Math.PI / 2;
  chainring.position.set(0.05, 0.38, -0.02);
  group.add(chainring);
  [-0.14, 0.14].forEach((x) => {
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.08), seatMat);
    pedal.position.set(x, 0.38 + (x > 0 ? 0.08 : -0.08), -0.02);
    group.add(pedal);
  });

  // Ghi-đông, yên công thái học, đèn pha tròn & phản quang sau
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.58, 10), seatMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 0.99, 0.34);
  group.add(handle);

  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.06, 0.28, 2, 0.02), seatMat);
  seat.position.set(0, 0.92, -0.22);
  group.add(seat);

  const headLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.06, 12), lampMat);
  headLamp.rotation.x = Math.PI / 2;
  headLamp.position.set(0, 0.92, 0.48);
  group.add(headLamp);

  const rearRef = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.03), refMat);
  rearRef.position.set(0, 0.82, -0.34);
  group.add(rearRef);

  // Giỏ trước khung nan mảnh
  const basket = new THREE.Mesh(
    new RoundedBoxGeometry(0.3, 0.22, 0.22, 2, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.55, roughness: 0.4 }),
  );
  basket.position.set(0, 0.84, 0.52);
  group.add(basket);

  return group;
}

/** Dựng mô hình xe khớp loại DB (CAR, MOTORBIKE, ELECTRIC_BIKE, BICYCLE) + dán biển số thật */
export function createVehicleMeshByType(type, bodyColor = 0x38bdf8, plateText = '') {
  const normalized = String(type || 'MOTORBIKE').toUpperCase();
  let group;
  if (normalized === 'CAR') {
    group = createDetailedCarMesh(bodyColor);
  } else if (normalized === 'ELECTRIC_BIKE') {
    group = createElectricBikeMesh(bodyColor);
  } else if (normalized === 'BICYCLE') {
    group = createBicycleMesh(bodyColor);
  } else {
    group = createMotorbikeMesh(bodyColor);
  }

  if (plateText) {
    const isCar = normalized === 'CAR';
    const plateTex = createLicensePlateTexture(plateText, isCar);
    const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });
    if (isCar) {
      const front = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.14), plateMat);
      front.position.set(0, 0.34, 1.985);
      group.add(front);
      const rear = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.14), plateMat);
      rear.position.set(0, 0.44, -1.925);
      rear.rotation.y = Math.PI;
      group.add(rear);
    } else if (normalized !== 'BICYCLE') {
      const rear = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.17), plateMat);
      rear.position.set(0, 0.48, -0.785);
      rear.rotation.y = Math.PI;
      group.add(rear);
    }
  }

  return group;
}

/** Mặt sàn sân khấu Epoxy PBR phản chiếu ánh đèn trần + lưới kỹ thuật + vòng định vị */
export function createStageFloor(size = 28, accent = 0x38bdf8) {
  const group = new THREE.Group();
  const { map, roughnessMap } = createEpoxySurfaceTextures();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({
      map,
      roughnessMap,
      roughness: 0.48,
      metalness: 0.22,
      envMapIntensity: 1.15,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const grid = new THREE.GridHelper(size - 2, Math.round(size - 2), 0x1e3a5f, 0x152540);
  grid.position.y = 0.012;
  grid.material.transparent = true;
  grid.material.opacity = 0.42;
  group.add(grid);

  const ring = createGlowRing(3.3, 3.44, accent, 0.5);
  ring.position.y = 0.02;
  group.add(ring);

  return group;
}

/** Vòng phát sáng công nghệ gắn trên sàn hoặc quanh đối tượng chọn */
export function createGlowRing(innerRadius, outerRadius, color = 0x38bdf8, opacity = 0.78) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(innerRadius, outerRadius, 56),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}
