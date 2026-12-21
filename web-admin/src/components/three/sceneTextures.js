import * as THREE from 'three';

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
export function createPillarHazardTexture() {
  return makeCanvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, w, h);

    // Dải sơn định danh tầng hầm màu xanh dương
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, h * 0.42, w, h * 0.14);
    ctx.fillStyle = '#eff6ff';
    ctx.font = '700 40px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('B1', w / 2, h * 0.49);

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

    // Lưới pixel LED mờ
    ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
    for (let y = 10; y < h; y += 14) {
      for (let x = 10; x < w; x += 14) {
        ctx.fillRect(x, y, 3, 3);
      }
    }

    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Biểu tượng P tròn
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(40, 44, 136, 168, 22);
    ctx.fill();
    ctx.fillStyle = '#06111f';
    ctx.font = '800 108px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', 108, 132);

    // Chữ chính & phụ tự co giãn theo maxWidth để tuyệt đối không cắt mép phải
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

/** Mặt đứng tòa tháp chung cư ban đêm với các ô cửa sổ sáng ấm/lạnh tự nhiên */
export function createBuildingFacadeTexture(seed = 1) {
  return makeCanvasTexture(512, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#142038';
    ctx.fillRect(0, 0, w, h);

    // Gờ ban công ngang
    const floors = 18;
    const cols = 6;
    const padX = 28;
    const floorH = (h - 60) / floors;
    const colW = (w - padX * 2) / cols;

    let rng = seed * 9301 + 49297;
    const rand = () => {
      rng = (rng * 16807) % 2147483647;
      return (rng - 1) / 2147483646;
    };

    for (let f = 0; f < floors; f++) {
      const y = 30 + f * floorH;
      ctx.fillStyle = '#1e2f4f';
      ctx.fillRect(10, y + floorH - 7, w - 20, 5);
      for (let c = 0; c < cols; c++) {
        const x = padX + c * colW + 8;
        const ww = colW - 16;
        const wh = floorH - 18;
        const roll = rand();
        if (roll > 0.48) {
          ctx.fillStyle = roll > 0.78 ? '#fef08a' : roll > 0.62 ? '#bae6fd' : '#fed7aa';
          ctx.globalAlpha = 0.72 + rand() * 0.25;
        } else {
          ctx.fillStyle = '#0c1527';
          ctx.globalAlpha = 0.9;
        }
        ctx.fillRect(x, y + 6, ww, wh);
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

/** Sàn đường hầm epoxy có vạch kẻ phân làn, mũi tên dẫn hướng & gờ giảm tốc */
export function createBasementFloorTexture() {
  return makeCanvasTexture(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#182438';
    ctx.fillRect(0, 0, w, h);

    // Làn chạy xe trung tâm đậm hơn
    const laneTop = h * 0.34;
    const laneH = h * 0.32;
    ctx.fillStyle = '#111b2d';
    ctx.fillRect(0, laneTop, w, laneH);

    // Vạch biên làn chạy
    ctx.fillStyle = 'rgba(226, 232, 240, 0.52)';
    ctx.fillRect(24, laneTop, w - 48, 5);
    ctx.fillRect(24, laneTop + laneH - 5, w - 48, 5);

    // Vạch tim đường nét đứt xanh dương
    ctx.fillStyle = '#38bdf8';
    for (let x = 68; x < w - 90; x += 72) {
      ctx.fillRect(x, h / 2 - 3, 40, 6);
    }

    // Mũi tên chỉ hướng 2 chiều
    const drawArrow = (cx, cy, dir) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(dir, 1);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.fillRect(-30, -5, 36, 10);
      ctx.beginPath();
      ctx.moveTo(6, -16);
      ctx.lineTo(30, 0);
      ctx.lineTo(6, 16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawArrow(260, laneTop + laneH * 0.26, 1);
    drawArrow(720, laneTop + laneH * 0.26, 1);
    drawArrow(320, laneTop + laneH * 0.74, -1);
    drawArrow(760, laneTop + laneH * 0.74, -1);

    // Gờ giảm tốc sọc vàng-đen ngay đầu cổng vào
    const bumpX = 56;
    for (let y = laneTop + 8; y < laneTop + laneH - 8; y += 22) {
      ctx.fillStyle = ((y - laneTop) / 22) % 2 < 1 ? '#facc15' : '#0f172a';
      ctx.fillRect(bumpX, y, 16, 16);
    }
  });
}

/** Đế ô đỗ có viền trắng & ký hiệu chữ P sắc nét */
export function createBayPadTexture() {
  return makeCanvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    // Viền trắng đậm 3 cạnh
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Chữ P mờ chính giữa
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.font = '800 120px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', w / 2, h / 2);
  });
}

/** Hàm dựng mô hình Ô tô 3D có gầm, thân vát, kính tối, bánh xe, biển số và đèn pha/hậu */
export function createDetailedCarMesh(bodyColor, headlightColor = 0xe0f2fe) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.62, roughness: 0.22 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.35, roughness: 0.62 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0b1324, metalness: 0.9, roughness: 0.12 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.25 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: headlightColor, emissiveIntensity: 2.6 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.1 });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });

  // Gầm cản dưới
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.24, 3.68), trimMat);
  lower.position.y = 0.28;
  group.add(lower);

  // Thân chính
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.44, 3.56), bodyMat);
  chassis.position.y = 0.56;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Nắp ca-pô & kính cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.42, 1.88), glassMat);
  cabin.position.set(0, 0.94, -0.14);
  cabin.castShadow = true;
  group.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 1.48), bodyMat);
  roof.position.set(0, 1.16, -0.16);
  group.add(roof);

  // 4 bánh + mâm hợp kim
  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.24, 12);
  rimGeo.rotateZ(Math.PI / 2);
  [
    [-0.86, 0.28, 1.12],
    [0.86, 0.28, 1.12],
    [-0.86, 0.28, -1.12],
    [0.86, 0.28, -1.12],
  ].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(x, y, z);
    group.add(w);
    const r = new THREE.Mesh(rimGeo, rimMat);
    r.position.set(x, y, z);
    group.add(r);
  });

  // Đèn pha + đèn hậu + biển số
  const lightGeo = new THREE.BoxGeometry(0.38, 0.12, 0.08);
  [-0.56, 0.56].forEach((x) => {
    const head = new THREE.Mesh(lightGeo, headMat);
    head.position.set(x, 0.56, 1.79);
    group.add(head);
    const tail = new THREE.Mesh(lightGeo, tailMat);
    tail.position.set(x, 0.58, -1.79);
    group.add(tail);
  });

  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.04), plateMat);
  frontPlate.position.set(0, 0.34, 1.85);
  group.add(frontPlate);

  // Vệt ánh sáng đèn pha chiếu trên mặt đường
  const beamGeo = new THREE.ConeGeometry(0.85, 2.8, 16, 1, true);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: headlightColor,
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, 0.22, 3.15);
  group.add(beam);

  return group;
}

/** Hàm dựng mô hình Xe máy / Xe tay ga 3D cho làn xe máy chung cư Việt Nam */
export function createMotorbikeMesh(bodyColor = 0xe2e8f0) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.45, roughness: 0.3 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbae6fd, emissiveIntensity: 2.5 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 1.38), bodyMat);
  body.position.set(0, 0.5, 0);
  body.castShadow = true;
  group.add(body);

  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.22), bodyMat);
  shield.position.set(0, 0.72, 0.56);
  shield.rotation.x = -0.22;
  group.add(shield);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.84), seatMat);
  seat.position.set(0, 0.76, -0.18);
  group.add(seat);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.74, 8), seatMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 1.04, 0.48);
  group.add(handle);

  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.12, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  [0.58, -0.58].forEach((z) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(0, 0.24, z);
    group.add(w);
  });

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.08), headMat);
  head.position.set(0, 0.84, 0.69);
  group.add(head);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.06), tailMat);
  tail.position.set(0, 0.66, -0.71);
  group.add(tail);

  return group;
}
