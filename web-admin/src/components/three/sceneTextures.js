import * as THREE from 'three';
import {
  createCarPaintMaterial,
  createGlassMaterial,
  createGroundShadowTexture,
  RoundedBoxGeometry,
} from './pbrEngine';

let sharedShadowTex = null;
function getShadowTex() {
  if (!sharedShadowTex) sharedShadowTex = createGroundShadowTexture();
  return sharedShadowTex;
}

function makeCanvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** Sọc chéo đỏ-trắng phản quang đặc trưng thanh chắn barrier hầm chung cư */
export function createBarrierStripeTexture() {
  const tex = makeCanvasTexture(512, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#dc2626';
    const step = 46;
    for (let x = -h; x < w + h; x += step * 2) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + step, h);
      ctx.lineTo(x + step + h * 0.65, 0);
      ctx.lineTo(x + h * 0.65, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, w, h);
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Cột bê tông tầng hầm với chân sơn phản quang sọc chéo vàng-đen chuẩn Việt Nam */
export function createPillarHazardTexture(zoneLabel = 'B1') {
  return makeCanvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, w, h);

    // Đường chỉ vữa bê tông
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, 0, 10, h);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(w - 10, 0, 10, h);

    // Dải sơn định danh tầng hầm màu xanh dương
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, h * 0.4, w, h * 0.15);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, h * 0.4, w, 6);
    ctx.fillRect(0, h * 0.55 - 6, w, 6);
    ctx.fillStyle = '#eff6ff';
    ctx.font = '800 42px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(zoneLabel, w / 2, h * 0.475, w - 24);

    // Chân cột sơn sọc chéo vàng-đen phản quang
    const hazardY = h * 0.62;
    const hazardH = h - hazardY;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, hazardY, w, hazardH);
    ctx.clip();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, hazardY, w, hazardH);
    ctx.fillStyle = '#0f172a';
    const stripe = 34;
    for (let x = -hazardH; x < w + hazardH; x += stripe * 2) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + stripe, h);
      ctx.lineTo(x + stripe + hazardH * 0.75, hazardY);
      ctx.lineTo(x + hazardH * 0.75, hazardY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  });
}

/** Biển LED điện tử ma trận gắn trên cổng hầm chung cư */
export function createLedSignTexture(title, subtitle, accent = '#38bdf8') {
  return makeCanvasTexture(1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#070e1c';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
    for (let y = 10; y < h; y += 14) {
      for (let x = 10; x < w; x += 14) {
        ctx.fillRect(x, y, 3, 3);
      }
    }

    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(40, 44, 136, 168, 22);
    ctx.fill();
    ctx.fillStyle = '#06111f';
    ctx.font = '800 108px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', 108, 132);

    const maxTextWidth = w - 236;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 48px "Be Vietnam Pro", sans-serif';
    ctx.fillText(title, 204, 102, maxTextWidth);

    ctx.fillStyle = accent;
    ctx.font = '700 32px "JetBrains Mono", monospace';
    ctx.fillText(subtitle, 204, 174, maxTextWidth);
  });
}

/** Mặt đứng tòa tháp chung cư ban đêm với các ô cửa sổ sáng ấm/lạnh tự nhiên và ban công kính */
export function createBuildingFacadeTexture(seed = 1) {
  return makeCanvasTexture(512, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#182640';
    ctx.fillRect(0, 0, w, h);

    const floors = 18;
    const cols = 6;
    const padX = 26;
    const floorH = (h - 60) / floors;
    const colW = (w - padX * 2) / cols;

    let rng = seed * 9301 + 49297;
    const rand = () => {
      rng = (rng * 16807) % 2147483647;
      return (rng - 1) / 2147483646;
    };

    for (let f = 0; f < floors; f++) {
      const y = 30 + f * floorH;
      // Gờ bê tông ban công ngang sáng nhẹ
      ctx.fillStyle = '#2d4163';
      ctx.fillRect(8, y + floorH - 8, w - 16, 6);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.fillRect(8, y + floorH - 13, w - 16, 2);

      for (let c = 0; c < cols; c++) {
        const x = padX + c * colW + 7;
        const ww = colW - 14;
        const wh = floorH - 18;
        const roll = rand();
        if (roll > 0.44) {
          ctx.fillStyle = roll > 0.74 ? '#fef08a' : roll > 0.58 ? '#bae6fd' : '#fed7aa';
          ctx.globalAlpha = 0.78 + rand() * 0.22;
        } else {
          ctx.fillStyle = '#0c1527';
          ctx.globalAlpha = 0.92;
        }
        ctx.fillRect(x, y + 5, ww, wh);
      }
    }
    ctx.globalAlpha = 1;
  });
}

/** Bảng chỉ dẫn lõi thang máy lên căn hộ */
export function createElevatorSignTexture() {
  return makeCanvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#065f46';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('THANG MÁY · LÊN CHUNG CƯ ↑', w / 2, h / 2, w - 36);
  });
}

/** Sàn đường hầm epoxy có vạch kẻ phân làn, chữ LÀN VÀO / LÀN RA, mũi tên và gờ giảm tốc */
export function createBasementFloorTexture() {
  return makeCanvasTexture(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#1b283d';
    ctx.fillRect(0, 0, w, h);

    // Đường ron bê tông mờ
    ctx.strokeStyle = 'rgba(7, 13, 24, 0.35)';
    ctx.lineWidth = 2;
    for (let x = 128; x < w; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Làn chạy xe trung tâm sơn epoxy đậm có vệt bóng bánh xe
    const laneTop = h * 0.34;
    const laneH = h * 0.32;
    ctx.fillStyle = '#121c2e';
    ctx.fillRect(0, laneTop, w, laneH);

    // Vệt ma sát lốp xe mờ dọc 2 làn tạo cảm giác thực tế
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    ctx.fillRect(40, laneTop + 26, w - 80, 22);
    ctx.fillRect(40, laneTop + laneH - 48, w - 80, 22);

    // Vạch biên làn chạy đôi (vàng + trắng)
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.fillRect(20, laneTop, w - 40, 5);
    ctx.fillRect(20, laneTop + laneH - 5, w - 40, 5);

    // Vạch tim đường nét đứt phản quang xanh cyan
    ctx.fillStyle = '#38bdf8';
    for (let x = 76; x < w - 84; x += 68) {
      ctx.fillRect(x, h / 2 - 3, 38, 6);
    }

    // Mũi tên chỉ hướng 2 chiều sắc nét
    const drawArrow = (cx, cy, dir) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(dir, 1);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.fillRect(-34, -6, 40, 12);
      ctx.beginPath();
      ctx.moveTo(6, -18);
      ctx.lineTo(34, 0);
      ctx.lineTo(6, 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawArrow(270, laneTop + laneH * 0.25, 1);
    drawArrow(680, laneTop + laneH * 0.25, 1);
    drawArrow(320, laneTop + laneH * 0.75, -1);
    drawArrow(730, laneTop + laneH * 0.75, -1);

    // Chữ sơn sàn LÀN VÀO / LÀN RA
    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.font = '800 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LÀN VÀO', 148, laneTop + laneH * 0.25);
    ctx.fillText('LÀN RA', 148, laneTop + laneH * 0.75);

    // Gờ giảm tốc sọc vàng-đen ngay cổng
    const bumpX = 56;
    for (let y = laneTop + 8; y < laneTop + laneH - 8; y += 20) {
      ctx.fillStyle = ((y - laneTop) / 20) % 2 < 1 ? '#facc15' : '#0f172a';
      ctx.fillRect(bumpX, y, 16, 16);
    }
  });
}

/** Đế ô đỗ có viền trắng đôi sắc nét & ký hiệu chữ P / EV */
export function createBayPadTexture() {
  return makeCanvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    // Nền lưới chống trượt nhẹ
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.fillRect(18, 18, w - 36, h - 36);

    // Viền vạch sơn trắng 3 cạnh chuẩn ô đỗ hầm chung cư
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Chữ P mờ chính giữa + khung viền góc
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.font = '800 118px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', w / 2, h / 2);
  });
}

/**
 * Ô tô Sedan / Crossover 3D khí động học siêu chi tiết:
 * Thân dựng ExtrudeGeometry bo cạnh (bevel), sơn Clearcoat PBR, kính chắn gió nghiêng,
 * lưới tản nhiệt crôm, đèn pha projector + dải LED DRL, gương chiếu hậu, tay nắm cửa,
 * đèn hậu liền mạch, ống xả kép, 4 bánh lốp bo tròn + la-zăng 5 chấu + phanh đĩa đỏ + bóng AO.
 */
export function createDetailedCarMesh(bodyColor, headlightColor = 0xe0f2fe) {
  const group = new THREE.Group();

  const paintMat = createCarPaintMaterial(bodyColor);
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.35, roughness: 0.58 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.92, roughness: 0.14 });
  const glassMat = createGlassMaterial(0x0b1526, 0.86);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0d121c, roughness: 0.86, metalness: 0.06 });
  const alloyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.5, roughness: 0.35 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: headlightColor,
    emissiveIntensity: 1.55,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2a2a,
    emissive: 0xef4444,
    emissiveIntensity: 1.55,
  });

  // Bóng tiếp đất AO mềm dưới gầm xe
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 4.35),
    new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, opacity: 0.72, depthWrite: false }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  group.add(shadowPlane);

  // 1. Thân xe khí động học ExtrudeGeometry (mặt cắt ngang theo trục Z-Y, đẩy rộng theo X)
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-1.82, 0.28); // cản sau dưới
  sideShape.lineTo(1.86, 0.28); // cản trước dưới
  sideShape.quadraticCurveTo(1.94, 0.42, 1.88, 0.62); // mũi trước bo tròn
  sideShape.lineTo(1.74, 0.72); // đầu nắp ca-pô
  sideShape.lineTo(0.84, 0.8); // chân kính lái
  sideShape.lineTo(0.28, 1.24); // đỉnh kính chắn gió nghiêng
  sideShape.lineTo(-0.78, 1.23); // nóc mui coupe
  sideShape.lineTo(-1.38, 0.84); // kính hậu vát fastback
  sideShape.lineTo(-1.82, 0.78); // đuôi cốp có gờ spoiler
  sideShape.quadraticCurveTo(-1.92, 0.62, -1.82, 0.28);

  const bodyGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: 1.56,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.09,
    bevelSegments: 3,
  });
  // Extrude theo +Z, xoay sao cho chiều dài xe nằm theo +Z (mũi xe ở +Z) và bề ngang ở X
  bodyGeo.translate(0, 0, -0.78);
  bodyGeo.rotateY(-Math.PI / 2);

  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // 2. Nẹp cản dưới màu đen thể thao & hốc bánh xe
  const skirt = new THREE.Mesh(new RoundedBoxGeometry(1.82, 0.14, 3.68, 2, 0.04), trimMat);
  skirt.position.set(0, 0.24, 0.02);
  group.add(skirt);

  // 3. Khoang kính cabin vát khí động học (kính lái + kính hậu + cửa sổ hông)
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.05, 0.76), glassMat);
  windshield.position.set(0, 1.04, 0.6);
  windshield.rotation.x = 0.64;
  group.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.05, 0.72), glassMat);
  rearGlass.position.set(0, 1.05, -1.08);
  rearGlass.rotation.x = -0.58;
  group.add(rearGlass);

  const sideWinGeo = new THREE.BoxGeometry(1.59, 0.34, 1.38);
  const sideWin = new THREE.Mesh(sideWinGeo, glassMat);
  sideWin.position.set(0, 1.01, -0.26);
  group.add(sideWin);

  // Cửa sổ trời Panorama kính tối
  const sunroof = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.04, 0.88, 2, 0.015), glassMat);
  sunroof.position.set(0, 1.31, -0.25);
  group.add(sunroof);

  // 4. Gương chiếu hậu 2 bên + 4 tay nắm cửa mạ crôm
  [-0.95, 0.95].forEach((x) => {
    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.08), trimMat);
    mirrorStem.position.set(x * 0.92, 0.88, 0.56);
    group.add(mirrorStem);
    const mirrorCap = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.11, 0.14, 2, 0.03), paintMat);
    mirrorCap.position.set(x, 0.9, 0.54);
    group.add(mirrorCap);

    // Tay nắm cửa trước/sau
    [0.12, -0.62].forEach((z) => {
      const handle = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.04, 0.16, 2, 0.01), chromeMat);
      handle.position.set(x * 0.94, 0.76, z);
      group.add(handle);
    });
  });

  // 5. Lưới tản nhiệt trước + thanh nan crôm + cụm đèn pha LED projector & DRL
  const grille = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.24, 0.08, 2, 0.02), trimMat);
  grille.position.set(0, 0.48, 1.94);
  group.add(grille);

  [-0.06, 0, 0.06].forEach((dy) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.018, 0.095), chromeMat);
    slat.position.set(0, 0.48 + dy, 1.945);
    group.add(slat);
  });

  [-0.64, 0.64].forEach((x) => {
    // Cụm đèn pha LED
    const head = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.11, 0.1, 2, 0.02), headMat);
    head.position.set(x, 0.58, 1.91);
    head.rotation.y = x > 0 ? -0.18 : 0.18;
    group.add(head);

    // Ống xả kép mạ crôm phía sau
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 12), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(x * 0.85, 0.24, -1.91);
    group.add(exhaust);
  });

  // Dải đèn hậu LED liền mạch kiểu xe hiện đại
  const tailBar = new THREE.Mesh(new RoundedBoxGeometry(1.56, 0.09, 0.08, 2, 0.02), tailMat);
  tailBar.position.set(0, 0.64, -1.9);
  group.add(tailBar);

  // 6. 4 bánh xe thật: lốp bo tròn Torus + mâm hợp kim 5 chấu + phanh đĩa & cùm phanh đỏ
  const tireGeo = new THREE.TorusGeometry(0.24, 0.105, 12, 24);
  tireGeo.rotateY(Math.PI / 2);
  const rimCylinder = new THREE.CylinderGeometry(0.2, 0.2, 0.18, 18);
  rimCylinder.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.21, 0.34, 0.048);

  [
    [-0.86, 0.33, 1.18],
    [0.86, 0.33, 1.18],
    [-0.86, 0.33, -1.16],
    [0.86, 0.33, -1.16],
  ].forEach(([x, y, z]) => {
    const wheel = new THREE.Group();
    wheel.position.set(x, y, z);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    wheel.add(tire);

    const disc = new THREE.Mesh(rimCylinder, trimMat);
    wheel.add(disc);

    // 5 chấu ngôi sao hợp kim sáng
    for (let s = 0; s < 5; s++) {
      const sp = new THREE.Mesh(spokeGeo, alloyMat);
      sp.rotation.x = (s * Math.PI) / 5;
      wheel.add(sp);
    }

    // Cùm phanh đỏ thể thao nhìn xuyên qua chấu mâm
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.08), caliperMat);
    caliper.position.set(0, 0.06, -0.09);
    wheel.add(caliper);

    group.add(wheel);
  });

  // Biển số trắng phía trước
  const frontPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.12, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
  );
  frontPlate.position.set(0, 0.34, 1.96);
  group.add(frontPlate);

  // Vệt sáng đèn pha mềm rọi mặt đường
  const beamGeo = new THREE.ConeGeometry(0.88, 2.75, 16, 1, true);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: headlightColor,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, 0.24, 3.25);
  group.add(beam);

  return group;
}

/**
 * Xe máy / Xe tay ga chung cư 3D siêu chi tiết:
 * Thân vỏ cong sơn clearcoat, yếm trước vát, kính chắn gió khói, đồng hồ LCD sáng,
 * 2 gương chiếu hậu, phuộc trước + đĩa phanh, yên 2 tầng, tay dắt nhôm, ống xả crôm và 2 lốp bo tròn.
 */
export function createMotorbikeMesh(bodyColor = 0xe2e8f0) {
  const group = new THREE.Group();
  const paintMat = createCarPaintMaterial(bodyColor);
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.16 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0d121c, roughness: 0.88 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0xbae6fd, emissiveIntensity: 1.5 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xef4444, emissiveIntensity: 1.45 });
  const lcdMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.15 });

  // Bóng tiếp đất AO
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 1.95),
    new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, opacity: 0.65, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  // Sàn để chân + gầm máy
  const floorboard = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.12, 0.72, 2, 0.03), seatMat);
  floorboard.position.set(0, 0.34, 0.14);
  group.add(floorboard);

  // Thân vỏ sau bo tròn
  const rearShell = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.38, 0.96, 3, 0.09), paintMat);
  rearShell.position.set(0, 0.56, -0.26);
  rearShell.castShadow = true;
  group.add(rearShell);

  // Yếm trước vát khí động học + vè chắn bùn trước
  const frontApron = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.68, 0.24, 3, 0.06), paintMat);
  frontApron.position.set(0, 0.72, 0.52);
  frontApron.rotation.x = -0.24;
  frontApron.castShadow = true;
  group.add(frontApron);

  const fender = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.08, 0.36, 2, 0.03), paintMat);
  fender.position.set(0, 0.52, 0.62);
  fender.rotation.x = 0.15;
  group.add(fender);

  // Yên 2 tầng da đen + tay dắt sau nhôm
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.15, 0.86, 3, 0.05), seatMat);
  seat.position.set(0, 0.8, -0.22);
  group.add(seat);

  const grabRail = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 8, 16, Math.PI), chromeMat);
  grabRail.rotation.x = Math.PI / 2;
  grabRail.rotation.z = Math.PI;
  grabRail.position.set(0, 0.82, -0.68);
  group.add(grabRail);

  // Đầu xe + kính chắn gió khói + màn hình đồng hồ + ghi-đông & 2 gương chiếu hậu
  const headCowling = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.22, 0.26, 3, 0.05), paintMat);
  headCowling.position.set(0, 1.07, 0.46);
  group.add(headCowling);

  const windVisor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.03), createGlassMaterial(0x0f172a, 0.55));
  windVisor.position.set(0, 1.24, 0.52);
  windVisor.rotation.x = -0.35;
  group.add(windVisor);

  const meter = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.09), lcdMat);
  meter.position.set(0, 1.15, 0.34);
  meter.rotation.x = -0.85;
  group.add(meter);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.78, 10), seatMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 1.07, 0.42);
  group.add(handle);

  [-0.3, 0.3].forEach((x) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 6), chromeMat);
    stem.position.set(x, 1.2, 0.42);
    stem.rotation.z = x > 0 ? -0.3 : 0.3;
    group.add(stem);
    const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.08, 0.03, 2, 0.015), seatMat);
    mirror.position.set(x * 1.18, 1.32, 0.42);
    group.add(mirror);
  });

  // Cặp phuộc trước mạ crôm + ống xả mạ crôm bên phải
  [-0.1, 0.1].forEach((x) => {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.62, 8), chromeMat);
    fork.position.set(x, 0.54, 0.56);
    fork.rotation.x = -0.25;
    group.add(fork);
  });

  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.58, 12), chromeMat);
  muffler.rotation.x = Math.PI / 2 - 0.18;
  muffler.position.set(0.24, 0.36, -0.45);
  group.add(muffler);

  // 2 bánh xe lốp bo tròn Torus + vành đúc 5 chấu
  const tireGeo = new THREE.TorusGeometry(0.2, 0.072, 10, 22);
  tireGeo.rotateY(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.09, 0.3, 0.032);
  [0.62, -0.58].forEach((z) => {
    const wheel = new THREE.Group();
    wheel.position.set(0, 0.27, z);
    wheel.add(new THREE.Mesh(tireGeo, tireMat));
    for (let s = 0; s < 5; s++) {
      const sp = new THREE.Mesh(spokeGeo, chromeMat);
      sp.rotation.x = (s * Math.PI) / 5;
      wheel.add(sp);
    }
    group.add(wheel);
  });

  // Đèn bi-LED trước & đèn hậu đỏ
  const head = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.13, 0.07, 2, 0.02), headMat);
  head.position.set(0, 1.07, 0.6);
  group.add(head);

  const drl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.04), headMat);
  drl.position.set(0, 0.72, 0.66);
  group.add(drl);

  const tail = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.1, 0.06, 2, 0.02), tailMat);
  tail.position.set(0, 0.66, -0.75);
  group.add(tail);

  return group;
}
