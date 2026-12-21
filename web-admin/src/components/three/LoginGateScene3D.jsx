import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { prefersReducedMotion } from '../../hooks/useMotion';
import {
  createBarrierStripeTexture,
  createBuildingFacadeTexture,
  createDetailedCarMesh,
  createLedSignTexture,
  createMotorbikeMesh,
  createPillarHazardTexture,
} from './sceneTextures';

export default function LoginGateScene3D({ gateOpen = false }) {
  const mountRef = useRef(null);
  const gateOpenRef = useRef(gateOpen);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    gateOpenRef.current = gateOpen;
  }, [gateOpen]);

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
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 720;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    container.appendChild(renderer.domElement);

    const textures = [];
    const trackTex = (t) => {
      textures.push(t);
      return t;
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07101f);
    scene.fog = new THREE.FogExp2(0x07101f, 0.026);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 140);
    const baseCamPos = new THREE.Vector3(7.0, 5.1, 13.6);
    const lookTarget = new THREE.Vector3(0.4, 0.55, -1.6);
    camera.position.copy(baseCamPos);
    camera.lookAt(lookTarget);

    // Ánh sáng studio ban đêm chung cư (sáng rõ mặt đường & 2 làn xe)
    scene.add(new THREE.AmbientLight(0x94a3b8, 0.6));
    scene.add(new THREE.HemisphereLight(0xbfdbfe, 0x1e293b, 1.3));
    const keyLight = new THREE.DirectionalLight(0xf8fafc, 2.05);
    keyLight.position.set(10, 16, 11);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 42;
    keyLight.shadow.camera.left = -13;
    keyLight.shadow.camera.right = 13;
    keyLight.shadow.camera.top = 13;
    keyLight.shadow.camera.bottom = -13;
    scene.add(keyLight);

    const cobaltRim = new THREE.PointLight(0x3b82f6, 18, 24);
    cobaltRim.position.set(-5.5, 5.4, -4.5);
    scene.add(cobaltRim);

    const gateGlow = new THREE.PointLight(0x38bdf8, 9, 12);
    gateGlow.position.set(2.3, 2.0, 1.5);
    scene.add(gateGlow);

    const boothLight = new THREE.PointLight(0x93c5fd, 6, 8);
    boothLight.position.set(-4.1, 2.2, 1.0);
    scene.add(boothLight);

    // Sàn đường vào tầng hầm + lưới kỹ thuật
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 52),
      new THREE.MeshStandardMaterial({ color: 0x17253d, roughness: 0.52, metalness: 0.2 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(44, 44, 0x1d3b66, 0x13243f);
    grid.position.y = 0.012;
    scene.add(grid);

    // Vạch kẻ phân làn (Làn ô tô bên trái, làn xe máy bên phải)
    const laneMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.62 });
    const whiteStripeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 });
    [-2.45, 0.95, 3.15].forEach((x, idx) => {
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(idx === 1 ? 0.1 : 0.08, 16), idx === 1 ? laneMat : whiteStripeMat);
      lane.rotation.x = -Math.PI / 2;
      lane.position.set(x, 0.02, 1.2);
      scene.add(lane);
    });

    // Vạch dừng quét QR phát sáng
    const stopLine = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 }),
    );
    stopLine.rotation.x = -Math.PI / 2;
    stopLine.position.set(0.35, 0.024, 2.3);
    scene.add(stopLine);

    // === 1. TỔ HỢP 2 TÒA THÁP CHUNG CƯ CAO TẦNG PHÍA SAU ===
    const towerTexA = trackTex(createBuildingFacadeTexture(1));
    const towerTexB = trackTex(createBuildingFacadeTexture(2));
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68, metalness: 0.18 });
    const podiumMat = new THREE.MeshStandardMaterial({ color: 0x162238, roughness: 0.6, metalness: 0.25 });

    // Khối đế tầng hầm & sảnh chung cư
    const podium = new THREE.Mesh(new THREE.BoxGeometry(22, 3.2, 7.5), podiumMat);
    podium.position.set(0, 1.6, -8.2);
    podium.receiveShadow = true;
    scene.add(podium);

    // Tháp A (chính)
    const towerAMat = new THREE.MeshStandardMaterial({
      map: towerTexA,
      emissiveMap: towerTexA,
      emissive: 0xdbeafe,
      emissiveIntensity: 0.65,
      roughness: 0.4,
      metalness: 0.3,
    });
    const towerA = new THREE.Mesh(new THREE.BoxGeometry(6.8, 15.5, 4.8), towerAMat);
    towerA.position.set(-3.8, 10.2, -9.2);
    scene.add(towerA);

    const crownA = new THREE.Mesh(
      new THREE.BoxGeometry(7.0, 0.24, 5.0),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x2563eb, emissiveIntensity: 2.2 }),
    );
    crownA.position.set(-3.8, 18.0, -9.2);
    scene.add(crownA);

    // Tháp B (phải)
    const towerBMat = new THREE.MeshStandardMaterial({
      map: towerTexB,
      emissiveMap: towerTexB,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.58,
      roughness: 0.42,
      metalness: 0.3,
    });
    const towerB = new THREE.Mesh(new THREE.BoxGeometry(6.2, 13.0, 4.6), towerBMat);
    towerB.position.set(4.1, 9.0, -10.0);
    scene.add(towerB);

    const crownB = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 0.22, 4.8),
      new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 2.0 }),
    );
    crownB.position.set(4.1, 15.5, -10.0);
    scene.add(crownB);

    // Cửa hầm tối dẫn xe xuống tầng B1
    const tunnelFrame = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.6, 1.4), concreteMat);
    tunnelFrame.position.set(0.3, 1.8, -4.6);
    scene.add(tunnelFrame);
    const tunnelVoid = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 2.9),
      new THREE.MeshBasicMaterial({ color: 0x040914 }),
    );
    tunnelVoid.position.set(0.3, 1.45, -3.88);
    scene.add(tunnelVoid);

    // === 2. CỔNG VÒM KIỂM SOÁT HẦM B1 + BIỂN LED ĐỘNG ===
    const pillarTex = trackTex(createPillarHazardTexture());
    const hazardColMat = new THREE.MeshStandardMaterial({ map: pillarTex, roughness: 0.65, metalness: 0.12 });
    const stripMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 2.0 });

    const gantry = new THREE.Group();
    [-2.95, 3.65].forEach((x) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.66, 4.0, 0.66), hazardColMat);
      col.position.set(x, 2.0, 0.2);
      col.castShadow = true;
      col.receiveShadow = true;
      gantry.add(col);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.7), stripMat);
      strip.position.set(x > 0 ? x - 0.34 : x + 0.34, 2.3, 0.2);
      gantry.add(strip);
    });

    const beam = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.88, 1.05), concreteMat);
    beam.position.set(0.35, 3.95, 0.2);
    beam.castShadow = true;
    gantry.add(beam);

    // Biển LED ma trận mặt trước cổng (2 trạng thái: sẵn sàng & mở barrier)
    const ledReadyTex = trackTex(createLedSignTexture('CHUNG CƯ AN BÌNH · HẦM B1', 'VÉ THÁNG QR · SẴN SÀNG QUÉT', '#38bdf8'));
    const ledOpenTex = trackTex(createLedSignTexture('CHUNG CƯ AN BÌNH · HẦM B1', 'QR HỢP LỆ · MỜI XE VÀO HẦM', '#34d399'));
    const ledSignMat = new THREE.MeshBasicMaterial({ map: ledReadyTex });
    const ledSign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.05), ledSignMat);
    ledSign.position.set(0.35, 3.98, 0.74);
    gantry.add(ledSign);

    const beamGlow = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 0.08, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 2.6 }),
    );
    beamGlow.position.set(0.35, 3.48, 0.56);
    gantry.add(beamGlow);
    scene.add(gantry);

    // === 3. BỐT BẢO VỆ TRỰC CA BÊN TRÁI ===
    const guardBooth = new THREE.Group();
    guardBooth.position.set(-4.35, 0, 1.05);

    const boothBase = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.05, 1.9), concreteMat);
    boothBase.position.y = 0.525;
    boothBase.castShadow = true;
    guardBooth.add(boothBase);

    const boothGlass = new THREE.Mesh(
      new THREE.BoxGeometry(1.62, 1.25, 1.82),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.42,
        transparent: true,
        opacity: 0.45,
        roughness: 0.12,
        metalness: 0.6,
      }),
    );
    boothGlass.position.y = 1.65;
    guardBooth.add(boothGlass);

    const boothMonitor = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.36, 0.65),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 2.0 }),
    );
    boothMonitor.position.set(0.3, 1.38, 0);
    guardBooth.add(boothMonitor);

    const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.18, 2.35), concreteMat);
    boothRoof.position.y = 2.36;
    boothRoof.castShadow = true;
    guardBooth.add(boothRoof);

    const boothBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.14, 0.16, 14),
      new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 2.4 }),
    );
    boothBeacon.position.y = 2.52;
    guardBooth.add(boothBeacon);
    scene.add(guardBooth);

    // === 4. TRỤ QUÉT QR THÔNG MINH + TIA LASER 3D ===
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.42, 0.44), concreteMat);
    pedestal.position.set(0.95, 0.71, 1.55);
    pedestal.castShadow = true;
    scene.add(pedestal);

    const screenMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.2 });
    const qrScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.36), screenMat);
    qrScreen.position.set(0.95, 1.08, 1.78);
    scene.add(qrScreen);

    const scanRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
    const scanRing = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.3, 28), scanRingMat);
    scanRing.position.set(0.95, 1.08, 1.81);
    scene.add(scanRing);

    // Tia laser quét QR chiếu ngang vào xe
    const laserMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const laserPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.22), laserMat);
    laserPlane.position.set(-0.08, 1.04, 1.72);
    scene.add(laserPlane);

    // === 5. HAI THANH BARRIER SỌC ĐỎ-TRẮNG (LÀN Ô TÔ & LÀN XE MÁY) ===
    const barrierTex = trackTex(createBarrierStripeTexture());
    const barrierArmMat = new THREE.MeshStandardMaterial({ map: barrierTex, roughness: 0.38, metalness: 0.15 });
    const housingMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.36, metalness: 0.35 });

    // Barrier làn ô tô
    const carMotorBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.08, 0.42), housingMat);
    carMotorBox.position.set(0.95, 0.54, 0.2);
    carMotorBox.castShadow = true;
    scene.add(carMotorBox);

    const carBarrierPivot = new THREE.Group();
    carBarrierPivot.position.set(0.95, 0.96, 0.2);
    const carArm = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.11, 0.11), barrierArmMat);
    carArm.position.set(-1.62, 0, 0);
    carArm.castShadow = true;
    carBarrierPivot.add(carArm);

    const tipLedMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 2.6 });
    const carTipLed = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), tipLedMat);
    carTipLed.position.set(-3.26, 0, 0);
    carBarrierPivot.add(carTipLed);
    scene.add(carBarrierPivot);

    // Barrier làn xe máy
    const bikeMotorBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.96, 0.36), housingMat);
    bikeMotorBox.position.set(3.25, 0.48, 0.2);
    bikeMotorBox.castShadow = true;
    scene.add(bikeMotorBox);

    const bikeBarrierPivot = new THREE.Group();
    bikeBarrierPivot.position.set(3.25, 0.88, 0.2);
    const bikeArm = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.09, 0.09), barrierArmMat);
    bikeArm.position.set(-1.02, 0, 0);
    bikeBarrierPivot.add(bikeArm);
    scene.add(bikeBarrierPivot);

    // === 6. PHƯƠNG TIỆN 3D: Ô TÔ LÀN CHÍNH + XE MÁY LÀN PHỤ + XE ĐỖ BÊN HÔNG ===
    const activeCar = createDetailedCarMesh(0x2563eb, 0xbae6fd);
    activeCar.position.set(-0.78, 0, 4.4);
    activeCar.rotation.y = Math.PI;
    scene.add(activeCar);

    const activeBike = createMotorbikeMesh(0xf1f5f9);
    activeBike.position.set(2.08, 0, 3.6);
    activeBike.rotation.y = Math.PI;
    scene.add(activeBike);

    const parkedCar = createDetailedCarMesh(0x64748b, 0x93c5fd);
    parkedCar.position.set(5.3, 0, -2.2);
    parkedCar.rotation.y = -Math.PI * 0.5;
    scene.add(parkedCar);

    // Pointer parallax mượt (không re-render React)
    const pointer = { x: 0, y: 0 };
    const onPointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    container.addEventListener('pointermove', onPointerMove);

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
    let lastOpenVisual = false;

    const renderFrame = () => {
      const t = clock.getElapsedTime();
      const cycle = (t % 9.0) / 9.0; // Chu kỳ 9 giây thực tế: tiến tới -> quét QR -> mở barrier -> đi qua hầm
      const forcedOpen = gateOpenRef.current;

      // Xác định trạng thái chu kỳ
      let carTargetZ = 4.2;
      let cycleGateOpen = false;
      let scanning = false;

      if (forcedOpen) {
        cycleGateOpen = true;
        carTargetZ = 1.15;
        scanning = true;
      } else if (cycle < 0.22) {
        // Tiến tới vạch dừng quét QR
        const p = cycle / 0.22;
        carTargetZ = 7.4 - p * 3.1;
      } else if (cycle < 0.42) {
        // Dừng quét QR bằng tia laser
        carTargetZ = 4.3;
        scanning = true;
      } else if (cycle < 0.82) {
        // Barrier nâng lên & xe lăn bánh vào hầm
        cycleGateOpen = true;
        const p = (cycle - 0.42) / 0.4;
        carTargetZ = 4.3 - p * 8.4;
      } else {
        // Xe mới xuất hiện phía xa cho lượt kế tiếp
        activeCar.position.z = 7.4;
      }

      // Làn xe máy lệch pha nửa chu kỳ
      const bikeCycle = ((t + 4.5) % 8.0) / 8.0;
      const bikeOpen = forcedOpen || (bikeCycle > 0.36 && bikeCycle < 0.78);
      if (forcedOpen) {
        activeBike.position.z += (1.3 - activeBike.position.z) * 0.06;
      } else if (bikeCycle < 0.25) {
        activeBike.position.z = 6.6 - (bikeCycle / 0.25) * 3.0;
      } else if (bikeCycle < 0.36) {
        activeBike.position.z = 3.6;
      } else if (bikeCycle < 0.78) {
        activeBike.position.z = 3.6 - ((bikeCycle - 0.36) / 0.42) * 7.6;
      } else {
        activeBike.position.z = 6.6;
      }

      const targetCarAngle = cycleGateOpen ? -Math.PI * 0.43 : -0.02;
      carBarrierPivot.rotation.z += (targetCarAngle - carBarrierPivot.rotation.z) * 0.1;

      const targetBikeAngle = bikeOpen ? -Math.PI * 0.43 : -0.02;
      bikeBarrierPivot.rotation.z += (targetBikeAngle - bikeBarrierPivot.rotation.z) * 0.1;

      if (forcedOpen || cycle < 0.82) {
        activeCar.position.z += (carTargetZ - activeCar.position.z) * (forcedOpen ? 0.06 : 0.12);
      }

      // Cập nhật biển LED + tia laser + đèn báo
      if (cycleGateOpen !== lastOpenVisual) {
        ledSignMat.map = cycleGateOpen ? ledOpenTex : ledReadyTex;
        ledSignMat.needsUpdate = true;
        lastOpenVisual = cycleGateOpen;
      }

      const pulse = 1 + Math.sin(t * 3.2) * 0.11;
      scanRing.scale.set(pulse, pulse, 1);
      scanRingMat.color.setHex(cycleGateOpen ? 0x34d399 : 0x38bdf8);

      laserPlane.visible = scanning || cycleGateOpen;
      laserPlane.position.y = 0.92 + Math.sin(t * 9) * 0.24;
      laserMat.color.setHex(cycleGateOpen ? 0x34d399 : 0x38bdf8);
      laserMat.opacity = scanning ? 0.48 : 0.16;

      gateGlow.color.setHex(cycleGateOpen ? 0x10b981 : 0x38bdf8);
      tipLedMat.color.setHex(cycleGateOpen ? 0x10b981 : 0xf59e0b);
      tipLedMat.emissive.setHex(cycleGateOpen ? 0x10b981 : 0xf59e0b);

      // Camera parallax + tiến gần nhẹ khi barrier mở form
      const targetCamZ = forcedOpen ? baseCamPos.z - 0.85 : baseCamPos.z;
      camera.position.x += (baseCamPos.x + pointer.x * 1.15 - camera.position.x) * 0.05;
      camera.position.y += (baseCamPos.y - pointer.y * 0.55 - camera.position.y) * 0.05;
      camera.position.z += (targetCamZ - camera.position.z) * 0.04;
      camera.lookAt(lookTarget);

      renderer.render(scene, camera);
      if (!reduced) raf = requestAnimationFrame(renderFrame);
    };

    if (reduced) {
      carBarrierPivot.rotation.z = -Math.PI * 0.34;
      bikeBarrierPivot.rotation.z = -Math.PI * 0.28;
      activeCar.position.z = 3.2;
      activeBike.position.z = 2.8;
      ledSignMat.map = ledOpenTex;
      ledSignMat.needsUpdate = true;
      renderer.render(scene, camera);
    } else {
      raf = requestAnimationFrame(renderFrame);
    }

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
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
  }, []);

  if (fallback) {
    return (
      <div className="scene-fallback">
        <div className="scene-fallback-grid" />
        <span>Tổ hợp chung cư &amp; cổng hầm 3D · Chế độ đồ họa tối giản</span>
      </div>
    );
  }

  return <div ref={mountRef} className="three-canvas-host" aria-label="Mô phỏng 3D tổ hợp chung cư và cổng kiểm soát bãi xe thông minh" />;
}
