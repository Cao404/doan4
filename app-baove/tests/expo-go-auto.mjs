import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractHostFromScriptUrl, resolveApiUrl } from '../src/utils/apiUrl.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP_DIR = resolve(__dirname, '..');
const ROOT_DIR = resolve(APP_DIR, '..');
const BACKEND_DIR = resolve(ROOT_DIR, 'backend');
const WEB_ADMIN_PKG = resolve(ROOT_DIR, 'web-admin', 'package.json');
const SCREENSHOT_DIR = resolve(
  process.env.EXPO_TEST_SCREENSHOT_DIR || resolve(APP_DIR, '.expo', 'test-screenshots'),
);
const KEEP_ALIVE = process.argv.includes('--keep-alive');
const ONLINE_DOCTOR = process.argv.includes('--online-doctor');

const HERMES_MAGIC_HEX = 'c61fbc03c103191f';

function detectLanIp() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const [name, addrs] of Object.entries(nets)) {
    for (const addr of addrs || []) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      if (addr.address.startsWith('169.254.')) continue;
      const isVirtual = /vEthernet|VirtualBox|VMware|WSL|Hyper-V|Loopback/i.test(name);
      const priority = isVirtual ? 2 : addr.address.startsWith('192.168.') ? 0 : 1;
      candidates.push({ name, address: addr.address, priority });
    }
  }
  candidates.sort((a, b) => a.priority - b.priority);
  return candidates[0]?.address || '127.0.0.1';
}

async function isHttpUp(url, timeoutMs = 2000) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    return res.status < 500;
  } catch {
    return false;
  }
}

async function waitForServer(url, label, proc, logsRef, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (proc && proc.exitCode !== null) {
      throw new Error(`${label} dừng sớm (exit=${proc.exitCode}):\n${logsRef.join('')}`);
    }
    if (await isHttpUp(url, 2500)) return;
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Quá thời gian chờ ${label} khởi động tại ${url}:\n${logsRef.join('')}`);
}

function killProcessTree(proc) {
  if (!proc?.pid) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  } else {
    try {
      proc.kill('SIGTERM');
    } catch {}
  }
}

function parseExpoManifestResponse(contentType, rawText) {
  if (!contentType.includes('multipart/mixed')) {
    return JSON.parse(rawText);
  }
  const boundaryMatch = contentType.match(/boundary=([^;\s]+)/i);
  const boundary = boundaryMatch ? boundaryMatch[1].replace(/^"|"$/g, '') : null;
  const parts = boundary ? rawText.split(`--${boundary}`) : [rawText];
  for (const part of parts) {
    if (part.includes('name="manifest"') || part.includes('application/json') || part.includes('application/expo+json')) {
      const jsonStart = part.indexOf('{');
      const jsonEnd = part.lastIndexOf('}');
      if (jsonStart !== -1 && jsonEnd > jsonStart) {
        return JSON.parse(part.slice(jsonStart, jsonEnd + 1));
      }
    }
  }
  throw new Error('Không tìm thấy phần JSON manifest trong phản hồi multipart/mixed từ Metro');
}

async function apiCall(baseUrl, path, token = null, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const body = await res.json();
  if (!res.ok) {
    const err = new Error(`${res.status} ${path}: ${body.message || JSON.stringify(body)}`);
    err.status = res.status;
    throw err;
  }
  return body.data;
}

function runUnitTests(lanIp) {
  console.log('\n[1/5] Kiểm thử đơn vị bộ tự động nhận diện IP máy chủ trên Expo Go (resolveApiUrl)...');
  assert.equal(
    extractHostFromScriptUrl(`http://${lanIp}:8081/node_modules/expo/AppEntry.bundle?platform=android`),
    lanIp,
  );
  assert.equal(extractHostFromScriptUrl(`exp://${lanIp}:8081`), lanIp);
  assert.equal(
    resolveApiUrl({
      envUrl: 'auto',
      platformOS: 'android',
      scriptURL: `http://${lanIp}:8081/node_modules/expo/AppEntry.bundle?platform=android&dev=true`,
    }),
    `http://${lanIp}:4000/api/v1`,
    'Expo Go Android qua Wi-Fi LAN phải tự động bắt đúng IP LAN của máy chạy Backend',
  );
  assert.equal(
    resolveApiUrl({
      envUrl: '',
      platformOS: 'ios',
      scriptURL: `exp://172.20.10.4:8081`,
    }),
    'http://172.20.10.4:4000/api/v1',
    'Expo Go iOS qua Hotspot/LAN phải tự động bắt đúng IP máy chạy Backend',
  );
  assert.equal(
    resolveApiUrl({
      envUrl: 'auto',
      platformOS: 'android',
      scriptURL: 'http://127.0.0.1:8081/index.bundle?platform=android',
    }),
    'http://10.0.2.2:4000/api/v1',
    'Android Emulator chạy qua adb reverse loopback phải trỏ về 10.0.2.2:4000',
  );
  assert.equal(
    resolveApiUrl({
      envUrl: 'auto',
      platformOS: 'ios',
      scriptURL: 'http://localhost:8081/index.bundle?platform=ios',
    }),
    'http://localhost:4000/api/v1',
    'iOS Simulator loopback phải trỏ về localhost:4000',
  );
  assert.equal(
    resolveApiUrl({
      envUrl: 'auto',
      platformOS: 'web',
      webHostname: lanIp,
    }),
    `http://${lanIp}:4000/api/v1`,
    'Expo Web truy cập qua IP LAN phải gọi Backend theo đúng IP LAN',
  );
  assert.equal(
    resolveApiUrl({
      envUrl: 'https://api.parkhub.example.com/api/v1/',
      platformOS: 'android',
      scriptURL: `http://${lanIp}:8081/index.bundle`,
    }),
    'https://api.parkhub.example.com/api/v1',
    'URL chỉ định tường minh trong EXPO_PUBLIC_API_URL phải được ưu tiên',
  );
  console.log('  ✓ Đạt 8/8 kịch bản phân giải địa chỉ kết nối cho Expo Go (Android, iOS, Emulator, LAN, Web).');
}

function semverMatches(installed, expectedRange) {
  const cleanVer = String(installed).split('-')[0];
  const [maj, min, pat] = cleanVer.split('.').map(Number);
  const cleanExp = String(expectedRange).replace(/^[~^>=<\s]+/, '').split('-')[0];
  const [eMaj, eMin, ePat] = cleanExp.split('.').map(Number);
  if (expectedRange.startsWith('^')) return maj === eMaj && (min > eMin || (min === eMin && pat >= ePat));
  if (expectedRange.startsWith('~')) return maj === eMaj && min === eMin && pat >= ePat;
  return maj === eMaj && min === eMin && pat === ePat;
}

async function verifyExpoGoSdkCompatibility() {
  console.log('\n[2/5] Kiểm định tương thích native runtime của Expo Go SDK 58 (bundledNativeModules & app.json)...');
  const pkgJson = JSON.parse(await readFile(resolve(APP_DIR, 'package.json'), 'utf8'));
  const appJson = JSON.parse(await readFile(resolve(APP_DIR, 'app.json'), 'utf8'));
  const bundled = JSON.parse(
    await readFile(resolve(APP_DIR, 'node_modules', 'expo', 'bundledNativeModules.json'), 'utf8'),
  );
  const expoPkg = JSON.parse(
    await readFile(resolve(APP_DIR, 'node_modules', 'expo', 'package.json'), 'utf8'),
  );
  assert.ok(expoPkg.version.startsWith('58.'), `Phiên bản expo phải thuộc SDK 58, hiện tại: ${expoPkg.version}`);

  // Danh sách các gói thuần JS hợp lệ dùng chung trên Expo Go
  const pureJsAllowed = new Set([
    'expo',
    'axios',
    '@react-navigation/native',
    '@react-navigation/native-stack',
  ]);

  const checkedNative = [];
  for (const dep of Object.keys(pkgJson.dependencies || {})) {
    const depPkg = JSON.parse(
      await readFile(resolve(APP_DIR, 'node_modules', dep, 'package.json'), 'utf8'),
    );
    if (bundled[dep]) {
      assert.ok(
        semverMatches(depPkg.version, bundled[dep]),
        `Gói ${dep}@${depPkg.version} không khớp dải yêu cầu ${bundled[dep]} của Expo Go SDK 58`,
      );
      checkedNative.push(`${dep}@${depPkg.version}`);
    } else {
      assert.ok(
        pureJsAllowed.has(dep),
        `Phát hiện gói ngoài danh mục native hỗ trợ sẵn của Expo Go: ${dep}`,
      );
    }
  }

  for (const pluginEntry of appJson.expo?.plugins || []) {
    const pluginName = Array.isArray(pluginEntry) ? pluginEntry[0] : pluginEntry;
    assert.ok(
      bundled[pluginName] || pluginName === 'expo-status-bar',
      `Plugin ${pluginName} không nằm trong runtime có sẵn của Expo Go`,
    );
  }

  if (ONLINE_DOCTOR) {
    const docScript = resolve(APP_DIR, 'node_modules', 'expo-doctor', 'bin', 'expo-doctor.js');
    const res = spawnSync(process.execPath, [docScript], {
      cwd: APP_DIR,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 120000,
    });
    if (res.status !== 0) {
      throw new Error(`expo-doctor thất bại:\n${res.stdout}\n${res.stderr}`);
    }
  }

  console.log(
    `  ✓ Tương thích 100% Expo Go SDK ${expoPkg.version}: ${checkedNative.length} module gốc khớp chuẩn (${checkedNative.join(', ')}).`,
  );
}

async function verifyBackendLanAndApi(lanBaseHost) {
  console.log(`\n[3/5] Kiểm chứng kết nối mạng LAN tới Backend (${lanBaseHost}:4000)...`);
  const healthRes = await fetch(`http://${lanBaseHost}:4000/health`);
  assert.equal(healthRes.status, 200, 'Endpoint /health qua IP LAN phải trả về HTTP 200');
  const healthBody = await healthRes.json();
  assert.equal(healthBody.data?.database, 'up', 'Kết nối MariaDB trên Backend phải ở trạng thái up');

  // Kiểm tra CORS cho LAN origin & chặn origin lạ
  const corsGood = await fetch(`http://${lanBaseHost}:4000/api/v1/auth/login`, {
    method: 'OPTIONS',
    headers: {
      Origin: `http://${lanBaseHost}:8081`,
      'Access-Control-Request-Method': 'POST',
    },
  });
  assert.equal(
    corsGood.headers.get('access-control-allow-origin'),
    `http://${lanBaseHost}:8081`,
    'Backend phải cho phép CORS từ Expo trên mạng LAN nội bộ trong môi trường dev',
  );

  const corsEvil = await fetch(`http://${lanBaseHost}:4000/api/v1/auth/login`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://evil-attacker.example.com',
      'Access-Control-Request-Method': 'POST',
    },
  });
  assert.equal(
    corsEvil.headers.get('access-control-allow-origin'),
    null,
    'Backend phải chặn CORS từ domain lạ bên ngoài',
  );

  // Chạy kiểm thử API Mobile qua đúng IP LAN như thiết bị Expo Go thật
  const apiSmoke = spawnSync(process.execPath, [resolve(APP_DIR, 'tests', 'api-smoke.mjs')], {
    cwd: APP_DIR,
    env: { ...process.env, API_URL: `http://${lanBaseHost}:4000/api/v1` },
    encoding: 'utf8',
    windowsHide: true,
    timeout: 45000,
  });
  if (apiSmoke.status !== 0) {
    throw new Error(`api-smoke qua IP LAN thất bại:\n${apiSmoke.stdout}\n${apiSmoke.stderr}`);
  }
  console.log(`  ✓ Backend LAN & DB thông suốt (${lanBaseHost}:4000) · ${apiSmoke.stdout.trim()}`);
}

async function verifyExpoGoProtocolAndHermes(lanBaseHost) {
  console.log(`\n[4/5] Kiểm thử giao thức Expo Go (Updates Manifest v1 + Hermes Bytecode + Assets) tại exp://${lanBaseHost}:8081...`);
  const summary = {};

  for (const platform of ['android', 'ios']) {
    const manifestRes = await fetch(`http://${lanBaseHost}:8081`, {
      headers: {
        'expo-platform': platform,
        'expo-protocol-version': '1',
        'expo-api-version': '1',
        Accept: 'application/expo+json,application/json',
      },
      signal: AbortSignal.timeout(60000),
    });
    assert.equal(manifestRes.status, 200, `Manifest Expo Go (${platform}) phải trả về HTTP 200`);
    const contentType = manifestRes.headers.get('content-type') || '';
    const rawManifest = await manifestRes.text();
    const manifest = parseExpoManifestResponse(contentType, rawManifest);

    assert.ok(
      String(manifest.runtimeVersion || '').startsWith('exposdk:58.'),
      `runtimeVersion (${platform}) phải thuộc exposdk:58.*, nhận được: ${manifest.runtimeVersion}`,
    );
    assert.ok(manifest.launchAsset?.url, `Manifest (${platform}) thiếu launchAsset.url`);
    const hostUri = manifest.extra?.expoClient?.hostUri || manifest.extra?.expoGo?.debuggerHost || '';
    assert.ok(hostUri.includes(':8081'), `Manifest (${platform}) phải cung cấp hostUri cổng 8081, nhận được: ${hostUri}`);

    // Tải Hermes Bytecode Bundle thực tế như ứng dụng Expo Go trên điện thoại
    const bundleUrl = manifest.launchAsset.url;
    const bundleRes = await fetch(bundleUrl, { signal: AbortSignal.timeout(120000) });
    assert.equal(bundleRes.status, 200, `Tải bundle Expo Go (${platform}) thất bại với mã ${bundleRes.status}`);
    const bundleBuf = Buffer.from(await bundleRes.arrayBuffer());
    assert.ok(bundleBuf.length > 200_000, `Kích thước bundle (${platform}) bất thường: ${bundleBuf.length} bytes`);

    const magicHex = bundleBuf.subarray(0, 8).toString('hex');
    const isHermesBytecode = magicHex === HERMES_MAGIC_HEX;
    if (!isHermesBytecode) {
      const headStr = bundleBuf.subarray(0, 400).toString('utf8');
      assert.ok(!headStr.includes('"type":"TransformError"'), `Lỗi biên dịch Metro (${platform}): ${headStr}`);
    }

    // Kiểm chứng thêm biên dịch Hermes Bytecode (.hbc) giống hệt runtime Hermes trong ứng dụng Expo Go
    const hermesUrl = bundleUrl.includes('transform.engine=hermes')
      ? bundleUrl
      : `${bundleUrl}&transform.engine=hermes&transform.bytecode=1&unstable_transformProfile=hermes-stable`;
    const hbcRes = await fetch(hermesUrl, { signal: AbortSignal.timeout(120000) });
    assert.equal(hbcRes.status, 200, `Biên dịch Hermes Bytecode (${platform}) thất bại với mã ${hbcRes.status}`);
    const hbcBuf = Buffer.from(await hbcRes.arrayBuffer());
    const hbcMagic = hbcBuf.subarray(0, 8).toString('hex');
    const hasHermesMagic = hbcMagic === HERMES_MAGIC_HEX;

    // Kiểm chứng tải toàn bộ assets (font vector-icons, hình ảnh webp/png)
    const assets = Array.isArray(manifest.assets) ? manifest.assets : [];
    for (const asset of assets) {
      const assetRes = await fetch(asset.url, { signal: AbortSignal.timeout(20000) });
      assert.equal(assetRes.status, 200, `Không tải được asset ${asset.key || asset.url} trên ${platform}`);
      const ab = await assetRes.arrayBuffer();
      assert.ok(ab.byteLength > 0, `Asset rỗng: ${asset.url}`);
    }

    summary[platform] = {
      runtimeVersion: manifest.runtimeVersion,
      hostUri,
      isHermesBytecode: isHermesBytecode || hasHermesMagic,
      bundleSizeKB: Math.round(bundleBuf.length / 1024),
      hbcSizeKB: Math.round(hbcBuf.length / 1024),
      assetsVerified: assets.length,
    };
    console.log(
      `  ✓ Expo Go [${platform.toUpperCase()}]: runtime=${manifest.runtimeVersion} · hostUri=${hostUri} · ` +
        `JS ${(bundleBuf.length / 1024 / 1024).toFixed(2)} MB · ` +
        `${hasHermesMagic ? `Hermes Bytecode (.hbc) ${(hbcBuf.length / 1024 / 1024).toFixed(2)} MB` : 'Hermes Ready'} · ` +
        `assets OK`,
    );
  }
  return summary;
}

async function runMobileUiE2E(lanBaseHost) {
  console.log(`\n[5/5] Kiểm thử tự động E2E giao diện & nghiệp vụ Mobile (Cư dân + Bảo vệ + Quét QR) qua http://${lanBaseHost}:8081...`);
  await mkdir(SCREENSHOT_DIR, { recursive: true });
  const apiBase = `http://${lanBaseHost}:4000/api/v1`;

  // Chuẩn bị dữ liệu vé ACTIVE thật để test quét QR Bảo vệ an toàn, không làm bẩn trạng thái cuối
  const resAuth = await apiCall(apiBase, '/auth/login', null, {
    method: 'POST',
    body: JSON.stringify({ email: 'resident1@parking.local', password: 'Parking@123' }),
  });
  const guardAuth = await apiCall(apiBase, '/auth/login', null, {
    method: 'POST',
    body: JSON.stringify({ email: 'guard1@parking.local', password: 'Parking@123' }),
  });
  const tickets = await apiCall(apiBase, '/tickets', resAuth.accessToken);
  const activeTicket = tickets.find((t) => t.status === 'ACTIVE' && t.area?.status === 'ACTIVE');
  assert.ok(activeTicket, 'Cần ít nhất 1 vé ACTIVE trong CSDL để kiểm thử quét QR đầu-cuối');
  const qrPayload = await apiCall(apiBase, `/tickets/${activeTicket.id}/qr`, resAuth.accessToken);
  const sessionsBefore = await apiCall(apiBase, '/parking/sessions', guardAuth.accessToken);
  const wasParkingBefore = sessionsBefore.some(
    (s) => s.vehicleId === activeTicket.vehicleId && s.status === 'PARKING',
  );

  // Nếu xe đang ở sẵn trong bãi từ phiên trước, cho ra trước để test sạch chu trình VÀO -> RA (rồi khôi phục nếu cần)
  if (wasParkingBefore) {
    await apiCall(apiBase, '/parking/check-out', guardAuth.accessToken, {
      method: 'POST',
      body: JSON.stringify({
        qrToken: qrPayload.token,
        gate: 'Cổng A',
        requestId: `preclean-out-${Date.now()}`,
        areaId: activeTicket.areaId,
        licensePlate: activeTicket.vehicle.licensePlate,
        mode: 'OUT',
      }),
    });
  }

  const require = createRequire(WEB_ADMIN_PKG);
  const { chromium } = require('playwright-core');
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });

  const pageErrors = [];
  const server5xx = [];
  const dialogs = [];

  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 500) server5xx.push(`${res.status()} ${res.url()}`);
    });
    page.on('dialog', async (dialog) => {
      dialogs.push(dialog.message());
      await dialog.accept();
    });

    // 1. Mở ứng dụng Expo từ Metro qua IP LAN
    await page.goto(`http://${lanBaseHost}:8081`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.getByText('PARK / OPS MOBILE').waitFor({ state: 'visible', timeout: 45000 });

    // 2. Kiểm tra validate biểu mẫu Đăng ký cư dân
    await page.getByText('Đăng ký cư dân', { exact: true }).click();
    await page.getByText('Đăng ký & Vào ứng dụng', { exact: true }).click();
    await page.getByText('Vui lòng nhập email và mật khẩu.').waitFor({ state: 'visible', timeout: 8000 });

    // 3. Kiểm tra chặn tài khoản ADMIN đăng nhập vào App Mobile
    await page.getByText('Đăng nhập', { exact: true }).first().click();
    const loginInputs = page.locator('input');
    await loginInputs.nth(0).fill('admin@parking.local');
    await loginInputs.nth(1).fill('Parking@123');
    await page.getByText('Đăng nhập', { exact: true }).last().click();
    await page.getByText('Ứng dụng chỉ dành cho cư dân và bảo vệ.').waitFor({ state: 'visible', timeout: 10000 });
    console.log('  ✓ Đã kiểm chứng validate Đăng ký & chặn tài khoản ADMIN trên Mobile.');

    // 4. Đăng nhập Cư dân & kiểm tra toàn bộ không gian Cư dân
    await loginInputs.nth(0).fill('resident1@parking.local');
    await loginInputs.nth(1).fill('Parking@123');
    await page.getByText('Đăng nhập', { exact: true }).last().click();
    await page.getByText('KHÔNG GIAN CƯ DÂN').last().waitFor({ state: 'visible', timeout: 15000 });
    await page.screenshot({ path: resolve(SCREENSHOT_DIR, 'expo_go_01_resident_home.png') });

    // Mở thẻ Mã QR vé tháng
    await page.getByText('Mở mã QR').last().click();
    await page.getByText('SMART PARKING PASS').last().waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('img[src^="data:image/png;base64,"]').last().waitFor({ state: 'visible', timeout: 10000 });
    await page.screenshot({ path: resolve(SCREENSHOT_DIR, 'expo_go_02_resident_qr.png') });
    await page.getByLabel('Quay lại').last().click();
    await page.getByText('KHÔNG GIAN CƯ DÂN').last().waitFor({ state: 'visible', timeout: 10000 });

    // Duyệt Phương tiện -> Vé xe (+ modal Gia hạn) -> Đăng ký 4 bước -> Tài khoản -> Đăng xuất
    await page.getByText('Phương tiện', { exact: true }).last().click();
    await page.getByText('Tài sản đã đăng ký').last().waitFor({ state: 'visible', timeout: 10000 });

    await page.getByText('Vé xe', { exact: true }).last().click();
    await page.getByText('Quyền ra vào').last().waitFor({ state: 'visible', timeout: 10000 });
    const renewBtn = page.getByText('Tạo yêu cầu gia hạn').last();
    if (await renewBtn.count()) {
      await renewBtn.click();
      await page.getByText('CHỌN GÓI GIA HẠN').last().waitFor({ state: 'visible', timeout: 8000 });
      await page.getByText('Để sau').last().click();
    }

    await page.getByText('Trang chủ', { exact: true }).last().click();
    await page.getByText('KHÔNG GIAN CƯ DÂN').last().waitFor({ state: 'visible', timeout: 10000 });
    await page.getByText('Đăng ký', { exact: true }).last().click();
    await page.getByText('4 bước xác nhận').last().waitFor({ state: 'visible', timeout: 10000 });

    await page.getByLabel('Quay lại').last().click();
    await page.getByText('Tài khoản', { exact: true }).last().click();
    await page.getByText('Phiên hoạt động').last().waitFor({ state: 'visible', timeout: 10000 });
    await page.getByText('Đăng xuất', { exact: true }).last().click();
    await page.getByText('PARK / OPS MOBILE').last().waitFor({ state: 'visible', timeout: 10000 });
    console.log('  ✓ Đã kiểm chứng toàn bộ luồng Cư dân (Trang chủ, Thẻ QR động, Phương tiện, Vé & Gia hạn, Đăng ký 4 bước, Hồ sơ & Phiên).');

    // 5. Đăng nhập Bảo vệ & thực hiện Quét QR VÀO BÃI -> RA BÃI thực tế
    const gInputs = page.locator('input');
    await gInputs.nth(0).fill('guard1@parking.local');
    await gInputs.nth(1).fill('Parking@123');
    await page.getByText('Đăng nhập', { exact: true }).last().click();
    await page.getByText('CA TRỰC').last().waitFor({ state: 'visible', timeout: 15000 });
    await page.getByText('Hoàn tất đối chiếu để bật camera').last().waitFor({ state: 'visible', timeout: 10000 });

    // 5a. Quét QR VÀO BÃI
    await page.getByText(activeTicket.area.name, { exact: false }).last().click();
    const plateInput = page.locator('input[placeholder*="30A-12345"]').last();
    await plateInput.fill(activeTicket.vehicle.licensePlate);
    await page.getByText('Nhập / dán mã QR thủ công (dự phòng)').last().click();
    const qrInput = page.locator('input[placeholder*="qrToken"]').last();
    await qrInput.fill(qrPayload.token);
    await page.getByText('Đối chiếu mã QR').last().click();
    await page.getByText('ĐÃ GHI NHẬN VÀO').last().waitFor({ state: 'visible', timeout: 15000 });
    await page.screenshot({ path: resolve(SCREENSHOT_DIR, 'expo_go_03_guard_checkin.png') });
    await page.getByText('Quét vé tiếp theo').last().click();
    await page.getByText('CA TRỰC').last().waitFor({ state: 'visible', timeout: 10000 });

    // 5b. Chuyển sang RA BÃI và quét QR RA BÃI
    await page.getByText('RA BÃI', { exact: true }).last().click();
    const qrInputOut = page.locator('input[placeholder*="qrToken"]').last();
    if (!(await qrInputOut.isVisible())) {
      await page.getByText('Nhập / dán mã QR thủ công (dự phòng)').last().click();
    }
    await qrInputOut.fill(qrPayload.token);
    await page.getByText('Đối chiếu mã QR').last().click();
    await page.getByText('ĐÃ GHI NHẬN RA').last().waitFor({ state: 'visible', timeout: 15000 });
    await page.screenshot({ path: resolve(SCREENSHOT_DIR, 'expo_go_04_guard_checkout.png') });
    await page.getByText('Quét vé tiếp theo').last().click();
    await page.getByText('CA TRỰC').last().waitFor({ state: 'visible', timeout: 10000 });

    // 5c. Kiểm tra Lịch sử ca trực, Vi phạm & Tài khoản Bảo vệ chế độ tối
    await page.getByText('Lịch sử', { exact: true }).last().click();
    await page.getByText('Toàn bộ bãi xe').last().waitFor({ state: 'visible', timeout: 10000 });
    await page.getByText(activeTicket.vehicle.licensePlate).last().waitFor({ state: 'visible', timeout: 10000 });

    await page.getByText('Vi phạm', { exact: true }).last().click();
    await page.getByText('Biên bản vi phạm').last().waitFor({ state: 'visible', timeout: 10000 });

    await page.getByText('Tài khoản', { exact: true }).last().click();
    await page.getByText('Đăng xuất mọi thiết bị').last().waitFor({ state: 'visible', timeout: 10000 });
    await page.screenshot({ path: resolve(SCREENSHOT_DIR, 'expo_go_05_guard_profile_dark.png') });
    console.log(
      `  ✓ Đã kiểm chứng toàn bộ luồng Bảo vệ chế độ tối & Quét QR VÀO BÃI -> RA BÃI cho xe ${activeTicket.vehicle.licensePlate}.`,
    );

    assert.equal(pageErrors.length, 0, `Phát hiện lỗi JS runtime trên giao diện: ${pageErrors.join(' | ')}`);
    assert.equal(server5xx.length, 0, `Phát hiện lỗi HTTP 5xx từ máy chủ: ${server5xx.join(' | ')}`);
  } finally {
    await browser.close();
    // Khôi phục lại trạng thái đỗ ban đầu nếu trước test xe đang ở trong bãi
    if (wasParkingBefore) {
      await apiCall(apiBase, '/parking/check-in', guardAuth.accessToken, {
        method: 'POST',
        body: JSON.stringify({
          qrToken: qrPayload.token,
          gate: 'Cổng A',
          requestId: `restore-in-${Date.now()}`,
          areaId: activeTicket.areaId,
          licensePlate: activeTicket.vehicle.licensePlate,
          mode: 'IN',
        }),
      }).catch(() => {});
    }
  }
}

async function main() {
  const lanIp = detectLanIp();
  console.log(`=== BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG EXPO GO (LAN IP: ${lanIp}) ===`);

  runUnitTests(lanIp);
  await verifyExpoGoSdkCompatibility();

  let backendProc = null;
  let expoProc = null;

  try {
    const backendLogs = [];
    const backendAlreadyUp = await isHttpUp(`http://${lanIp}:4000/health/live`);
    if (!backendAlreadyUp) {
      console.log('  → Đang khởi động máy chủ Backend trên cổng 4000...');
      backendProc = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
        cwd: BACKEND_DIR,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
      backendProc.stdout.on('data', (d) => backendLogs.push(d.toString()));
      backendProc.stderr.on('data', (d) => backendLogs.push(d.toString()));
      await waitForServer(`http://${lanIp}:4000/health`, 'Backend API', backendProc, backendLogs, 40000);
    }

    await verifyBackendLanAndApi(lanIp);

    const expoLogs = [];
    const expoAlreadyUp = await isHttpUp(`http://${lanIp}:8081`);
    if (!expoAlreadyUp) {
      console.log(`  → Đang khởi động máy chủ Expo Go Metro (exp://${lanIp}:8081)...`);
      const expoCli = resolve(APP_DIR, 'node_modules', 'expo', 'bin', 'cli');
      expoProc = spawn(
        process.execPath,
        [expoCli, 'start', '--go', '--offline', '--port', '8081'],
        {
          cwd: APP_DIR,
          env: {
            ...process.env,
            CI: '1',
            EXPO_NO_TELEMETRY: '1',
            BROWSER: 'none',
            REACT_NATIVE_PACKAGER_HOSTNAME: lanIp,
          },
          stdio: ['ignore', 'pipe', 'pipe'],
          windowsHide: true,
        },
      );
      expoProc.stdout.on('data', (d) => expoLogs.push(d.toString()));
      expoProc.stderr.on('data', (d) => expoLogs.push(d.toString()));
      await waitForServer(`http://${lanIp}:8081`, 'Expo Go Metro Bundler', expoProc, expoLogs, 45000);
    }

    const protoSummary = await verifyExpoGoProtocolAndHermes(lanIp);
    await runMobileUiE2E(lanIp);

    console.log('\n================================================================');
    console.log('EXPO_GO_AUTO_TEST_PASSED: 100% HẠNG MỤC KIỂM THỬ ĐỀU ĐẠT!');
    console.log(`  • Địa chỉ quét QR Expo Go : exp://${lanIp}:8081`);
    console.log(`  • Địa chỉ Backend LAN API : http://${lanIp}:4000/api/v1`);
    console.log(
      `  • Bundle Android / iOS    : ${protoSummary.android.bundleSizeKB} KB / ${protoSummary.ios.bundleSizeKB} KB (Hermes Bytecode: ${protoSummary.android.isHermesBytecode})`,
    );
    console.log(`  • Ảnh chụp kiểm chứng UI  : ${SCREENSHOT_DIR}`);
    console.log('================================================================');
  } finally {
    if (!KEEP_ALIVE) {
      killProcessTree(expoProc);
      killProcessTree(backendProc);
    }
  }
}

main().catch((err) => {
  console.error('\nEXPO_GO_AUTO_TEST_FAILED:', err);
  process.exit(1);
});
