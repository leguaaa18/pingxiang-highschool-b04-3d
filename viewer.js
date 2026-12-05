// B04 主楼 v13 预览版 · 静态三维查看器（Three.js r170，全部本地 vendor；模型可选公共 CDN 加速，失败自动回退本地）
// 模式：MC 漫游（第一人称贴地走 + 飞行升降，手机默认）/ 上帝视角（自由环绕俯瞰）
import * as THREE from 'three';
import { OrbitControls } from './vendor/controls/OrbitControls.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { DRACOLoader } from './vendor/loaders/DRACOLoader.js';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

const GLB_URL = './models/b04_hero_web.glb';
const GLB_BYTES = 2272492;            // 服务器未给 Content-Length（如 gzip）时用于估算进度；也用于校验 CDN 版本
const GLB_CDN = "https://fastly.jsdelivr.net/gh/leguaaa18/pingxiang-highschool-b04-3d@main/models/b04_hero_web.glb?v=036c554ed803";                // 国内加速首选（空串=不走 CDN）；超时/失败/版本不符 → 回退本地
const CDN_TIMEOUT_MS = 4000;
const GLB_CACHE = "b04-glb-036c554ed803";            // Cache API 缓存名（按模型 hash 命名，hash 变即失效；null=不缓存）
const FEEDBACK_URL = "https://wj.qq.com/s2/28954977/hbrn/";      // 反馈问卷链接（构建时注入；留空=未配置）
const ISSUES_URL = "https://github.com/leguaaa18/pingxiang-highschool-b04-3d/issues";
const FLOOR_BASE = 0.4, FLOOR_H = 3.55;     // 1F 地坪与层高（米）
const EYE = 1.6, WALK_SPEED = 13.0, FLY_SPEED = 12.0, MIN_Y = EYE, MAX_Y = 160;   // 基准速度 m/s（标准 1x）
const SPEED_LEVELS = [["慢", 0.5], ["标准", 1], ["快", 2], ["极速", 3]];      // [标签, 倍率]，单指点按循环切换
const INSTANCES = {"B04_Tpl_0":[1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,8.98,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,17.96,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,26.94,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,35.92,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,69.9,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,78.88,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,87.86,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,96.84,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,105.82,0.0,0.0,1.0],"B04_Tpl_1":[1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,8.98,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,17.96,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,26.94,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,35.92,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,3.55,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,8.98,3.55,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,17.96,3.55,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,26.94,3.55,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,35.92,3.55,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,7.1,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,8.98,7.1,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,17.96,7.1,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,26.94,7.1,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,35.92,7.1,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,10.65,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,8.98,10.65,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,17.96,10.65,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,26.94,10.65,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,35.92,10.65,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,69.9,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,78.88,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,87.86,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,96.84,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,105.82,0.0,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,69.9,3.55,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,78.88,3.55,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,87.86,3.55,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,96.84,3.55,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,105.82,3.55,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,69.9,7.1,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,78.88,7.1,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,87.86,7.1,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,96.84,7.1,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,105.82,7.1,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,69.9,10.65,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,78.88,10.65,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,87.86,10.65,0.0,1.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,96.84,10.65,0.0,1.0]};            // v1.3.1：模板节点名 → 其余实例相对矩阵（列主序 16 个一组），加载后展开并按材质并回主网格
const HAS_DRACO = true;
const QS = new URLSearchParams(location.search);   // 自检开关：b04_wasmfail=1 模拟 WASM 失败；b04_glbfail=1 模拟模型加载失败
const UA = navigator.userAgent || '';
const isMobile = innerWidth < 768 || /MicroMessenger|iPhone|iPad|iPod|Android.*Mobile/i.test(UA);

const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const state = window.__B04 = { ready: false, error: null, progress: 0, floor: 0, mode: 'god', walking: false, roofHidden: false,
  feedbackOpen: false, feedbackConfigured: !!FEEDBACK_URL, isTouch, speedLevel: 1, speedMul: 1, uiHidden: false,
  isMobile, wechat: /MicroMessenger/i.test(UA), firstFrame: false, loaderHiddenAfterFirstFrame: null, contextLost: false };
const $ = (s) => document.querySelector(s);

// ---------- 错误覆盖层：任何失败都给中文提示 + 「点击重试」，绝不留空蓝屏
function showError(msg) {
  state.error = String(msg);
  loaderEl.classList.add('done');
  $('#errMsg').textContent = msg;
  $('#err').hidden = false;
  console.error('[B04] ' + msg);
}
$('#errRetry').addEventListener('click', async () => {
  $('#errRetry').disabled = true; $('#errRetry').textContent = '正在重新加载…';
  try { if (typeof caches !== 'undefined') for (const k of await caches.keys()) if (k.startsWith('b04-glb-')) await caches.delete(k); } catch {}
  location.reload();
});
const loaderEl = $('#loader');

// ---------- 渲染器（移动端：关阴影、像素比 ≤1.5，降低 iOS 微信 WKWebView 显存压力）
const canvas = $('#c3d');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  showError('当前浏览器无法启动 3D 渲染（WebGL 不可用）。请在系统浏览器中打开，或更新微信 / 系统后重试。');
  throw e;
}
const DPR_MAX = isMobile ? 1.5 : 2;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_MAX));
renderer.shadowMap.enabled = !isMobile && renderer.shadowMap.enabled;   // 移动端强制关；桌面保持原状（本场景未用投影）
state.dpr = renderer.getPixelRatio(); state.dprMax = DPR_MAX; state.shadow = renderer.shadowMap.enabled;
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault(); state.contextLost = true;
  showError('3D 画面被系统中断（手机显存 / 内存不足，或切到后台太久）。');
}, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbcd3e6);
scene.fog = new THREE.Fog(0xbcd3e6, 220, 520);
scene.add(new THREE.HemisphereLight(0xf2f6ff, 0x6b6250, 1.6));
const sun = new THREE.DirectionalLight(0xfff3e0, 2.2);
sun.position.set(60, 90, 70);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1200);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 3;
controls.maxDistance = 320;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
controls.screenSpacePanning = false;

// ---------- 视角预设（米；+Z 朝南为正门广场）
const VIEWS = {
  plaza:  { pos: [30, 17, 92], tgt: [0, 8, 4] },        // 正门广场最佳打卡视角（首屏）
  gate:   { pos: [0, 3.2, 40], tgt: [0, 8, 8] },
  east:   { pos: [98, 20, 42], tgt: [58, 8, -4] },
  indoor: { walk: true },
};
let portraitView = null;   // 加载后按包围盒算出的竖屏首屏机位（广场按钮复用）
function viewFor(name) {
  const v = VIEWS[name];
  if (name === 'plaza' && portraitView && camera.aspect < 0.85) return { pos: portraitView.pos.clone(), tgt: portraitView.tgt.clone() };
  const pos = new THREE.Vector3(...v.pos), tgt = new THREE.Vector3(...v.tgt);
  if (name === 'plaza' && camera.aspect < 0.8) {  // 竖屏手机：近一点、高一点，越过行道树看正门
    pos.set(16, 27, 104); tgt.set(0, 9, 4);
  } else if (camera.aspect < 0.8) {
    pos.sub(tgt).multiplyScalar(1.25).add(tgt);
  }
  return { pos, tgt };
}

let tween = null;
function flyTo(name, instant = false) {
  if (VIEWS[name].walk) { setMode('mc', { spot: 'indoor' }); return; }
  if (state.mode === 'mc') setMode('god', { noOverview: true });
  const v = viewFor(name);
  if (instant) { tween = null; camera.position.copy(v.pos); controls.target.copy(v.tgt); controls.update(); return; }
  tween = { t: 0, dur: 0.9, p0: camera.position.clone(), t0: controls.target.clone(), p1: v.pos, t1: v.tgt };
}

// ---------- 剖切
const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6);
renderer.clippingPlanes = [];
const floorEyeY = (n) => FLOOR_BASE + (Math.max(n, 1) - 1) * FLOOR_H + EYE;
function setFloor(n) {
  state.floor = n;
  document.querySelectorAll('#floorRow .tbtn').forEach((b) => b.classList.toggle('on', +b.dataset.floor === n));
  if (n === 0) { renderer.clippingPlanes = []; return; }
  clipPlane.constant = FLOOR_BASE + n * FLOOR_H - 0.6;     // 切在本层顶板下方，露出本层室内
  renderer.clippingPlanes = [clipPlane];
  if (state.mode === 'mc') camera.position.y = floorEyeY(n);
}

// ---------- 屋顶
const roofParts = [];
function setRoof(hidden) {
  state.roofHidden = hidden;
  roofParts.forEach((o) => { o.visible = !hidden; });
  $('#roofBtn').classList.toggle('on', hidden);
  $('#roofBtn').textContent = hidden ? '显示屋顶' : '隐藏屋顶';
}

// ---------- MC 漫游：第一人称（yaw/pitch）+ 十字键 + 升降 + 拖动转头
let yaw = 0, pitch = 0;
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
function applyLook() {
  pitch = Math.max(-1.45, Math.min(1.45, pitch));
  euler.set(pitch, yaw, 0); camera.quaternion.setFromEuler(euler);
}
function lookFromCamera() {
  const d = camera.getWorldDirection(new THREE.Vector3());
  yaw = Math.atan2(-d.x, -d.z); pitch = Math.asin(Math.max(-1, Math.min(1, d.y)));
}
window.__B04cam = () => ({ x: +camera.position.x.toFixed(3), y: +camera.position.y.toFixed(3), z: +camera.position.z.toFixed(3),
  yaw: +yaw.toFixed(4), pitch: +pitch.toFixed(4), mode: state.mode });

const move = { x: 0, y: 0 };    // 十字键：x 右+，y 后+
let vert = 0;                   // 升降：+1 上升 / -1 下降
const keys = new Set();
const looks = new Map();        // pointerId -> 上一帧坐标（屏幕空白区转头）

function placeMC(spot) {
  if (spot === 'indoor') { camera.position.set(0, floorEyeY(state.floor), 6.5); yaw = 0; pitch = 0; }
  else { lookFromCamera(); camera.position.y = Math.max(MIN_Y, camera.position.y); }
  applyLook();
}
function setMode(m, opt = {}) {
  if (m === state.mode) { if (m === 'mc' && opt.spot) placeMC(opt.spot); return; }
  state.mode = m; state.walking = m === 'mc';
  document.body.classList.toggle('mc', m === 'mc');
  $('#mcBtn').classList.toggle('on', m === 'mc');
  $('#godBtn').classList.toggle('on', m === 'god');
  move.x = move.y = 0; vert = 0; looks.clear(); keys.clear();
  document.querySelectorAll('.dp.on,.flyb.on').forEach((e) => e.classList.remove('on'));
  if (m === 'mc') {
    tween = null; controls.enabled = false;
    placeMC(opt.spot || (state.floor ? 'indoor' : 'here'));   // 从当前视角接着漫游
  } else {
    controls.enabled = true;
    const f = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const tgt = camera.position.clone().addScaledVector(f, 12); tgt.y = Math.max(4, Math.min(tgt.y, 20));
    if (opt.noOverview) { controls.target.copy(tgt); return; }
    const pos = tgt.clone().addScaledVector(f, -48); pos.y = tgt.y + 34;      // 飞到身后上空俯瞰
    controls.target.copy(camera.position).addScaledVector(f, 4);
    tween = { t: 0, dur: 0.9, p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: tgt };
  }
}

// 屏幕空白区：单指 / 鼠标拖动转头（按 pointerId 区分，与十字键、升降键多点触控互不干扰）
canvas.addEventListener('pointerdown', (e) => {
  if (isTouch) side.classList.add('collapsed');
  if (state.mode !== 'mc' || looks.size) return;
  looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});
canvas.addEventListener('pointermove', (e) => {
  const p = looks.get(e.pointerId);
  if (!p || state.mode !== 'mc') return;
  const k = e.pointerType === 'mouse' ? 0.0032 : 0.0058;
  yaw -= (e.clientX - p.x) * k; pitch -= (e.clientY - p.y) * k;
  p.x = e.clientX; p.y = e.clientY; applyLook();
});
const lookEnd = (e) => looks.delete(e.pointerId);
canvas.addEventListener('pointerup', lookEnd); canvas.addEventListener('pointercancel', lookEnd);

// 十字键：按住连续走，手指在十字上滑动切向（8 方向）
const dpad = $('#dpad'), dpCells = { up: $('.dp.up'), down: $('.dp.down'), left: $('.dp.left'), right: $('.dp.right') };
let dpadId = null;
function dpadAt(e) {
  const r = dpad.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  let mx = 0, my = 0;
  if (Math.hypot(dx, dy) > r.width * 0.11) {
    const s = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
    mx = Math.round(Math.cos(s * Math.PI / 4)); my = Math.round(Math.sin(s * Math.PI / 4));
  }
  move.x = mx; move.y = my;
  dpCells.right.classList.toggle('on', mx > 0); dpCells.left.classList.toggle('on', mx < 0);
  dpCells.down.classList.toggle('on', my > 0); dpCells.up.classList.toggle('on', my < 0);
}
function dpadEnd(e) {
  if (e.pointerId !== dpadId) return;
  dpadId = null; move.x = move.y = 0;
  Object.values(dpCells).forEach((c) => c.classList.remove('on'));
}
dpad.addEventListener('pointerdown', (e) => {
  e.preventDefault(); e.stopPropagation();
  if (dpadId !== null) return;
  dpadId = e.pointerId; try { dpad.setPointerCapture(e.pointerId); } catch {}
  dpadAt(e);
});
dpad.addEventListener('pointermove', (e) => { if (e.pointerId === dpadId) { e.preventDefault(); dpadAt(e); } });
dpad.addEventListener('pointerup', dpadEnd); dpad.addEventListener('pointercancel', dpadEnd);
dpad.addEventListener('lostpointercapture', dpadEnd);

// 升降大按钮：按住持续升降
const flyHeld = new Map();   // pointerId -> +1/-1
function flyRefresh() {
  const vs = [...flyHeld.values()];
  vert = vs.length ? Math.sign(vs.reduce((a, b) => a + b, 0)) : 0;
  $('#flyUp').classList.toggle('on', vs.includes(1)); $('#flyDown').classList.toggle('on', vs.includes(-1));
}
document.querySelectorAll('.flyb').forEach((b) => {
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    flyHeld.set(e.pointerId, +b.dataset.v); try { b.setPointerCapture(e.pointerId); } catch {}
    flyRefresh();
  });
  const end = (e) => { if (flyHeld.delete(e.pointerId)) flyRefresh(); };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => b.addEventListener(t, end));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
});

addEventListener('keydown', (e) => {
  if (state.feedbackOpen && e.key === 'Escape') { openFeedback(false); return; }
  if (e.key === 'h' || e.key === 'H') { setUiHidden(!state.uiHidden); return; }
  if (e.key === 'f' || e.key === 'F') { setSpeed(state.speedLevel + 1); return; }
  if (state.mode === 'mc' && [' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) e.preventDefault();
  keys.add(e.key.toLowerCase());
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), step = new THREE.Vector3();
function mcStep(dt) {
  let mx = move.x, my = move.y, vy = vert;
  if (keys.has('w') || keys.has('arrowup')) my = -1;
  if (keys.has('s') || keys.has('arrowdown')) my = 1;
  if (keys.has('a') || keys.has('arrowleft')) mx = -1;
  if (keys.has('d') || keys.has('arrowright')) mx = 1;
  if (keys.has(' ') || keys.has('e')) vy = 1;
  if (keys.has('shift') || keys.has('q') || keys.has('c')) vy = -1;
  if (!mx && !my && !vy) return;
  fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw)); right.set(Math.cos(yaw), 0, -Math.sin(yaw));
  step.copy(fwd).multiplyScalar(-my).addScaledVector(right, mx);
  if (step.lengthSq() > 1) step.normalize();
  const k = state.speedMul;
  camera.position.addScaledVector(step, WALK_SPEED * k * dt);
  camera.position.y = Math.max(MIN_Y, Math.min(MAX_Y, camera.position.y + vy * FLY_SPEED * k * dt));
}

// ---------- 提建议弹窗
const fb = $('#fb'), fbPrimary = $('#fbPrimary'), fbNote = $('#fbNote');
$('#fbGithub').href = ISSUES_URL;
if (FEEDBACK_URL) fbPrimary.href = FEEDBACK_URL;
else { fbPrimary.classList.add('unset'); fbPrimary.title = '请管理员配置反馈链接'; fbPrimary.removeAttribute('href'); }
function openFeedback(on) {
  state.feedbackOpen = on; fb.hidden = !on;
  if (!on) fbNote.hidden = true;
}
$('#fbBtn').addEventListener('click', () => openFeedback(true));
$('#fbClose').addEventListener('click', () => openFeedback(false));
fb.addEventListener('click', (e) => { if (e.target === fb) openFeedback(false); });
fbPrimary.addEventListener('click', (e) => {   // 已配置：原生 <a target=_blank rel=noopener> 直接新标签打开问卷
  if (FEEDBACK_URL) return;
  e.preventDefault(); fbNote.hidden = false; fbNote.textContent = '请管理员配置反馈链接（可先用下方 GitHub 提 Issue）';
});

// ---------- 速度档位（慢 0.5x / 标准 1x / 快 2x / 极速 3x）：单指点按循环
const spdBtn = $('#spdBtn');
function setSpeed(lv) {
  lv = ((lv % SPEED_LEVELS.length) + SPEED_LEVELS.length) % SPEED_LEVELS.length;
  const [label, mul] = SPEED_LEVELS[lv];
  state.speedLevel = lv; state.speedMul = mul;
  spdBtn.textContent = label + ' ' + mul + 'x'; spdBtn.dataset.lv = String(lv);
  spdBtn.setAttribute('aria-label', '移动速度：' + label + ' ' + mul + 'x，点按切换');
}
spdBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
spdBtn.addEventListener('click', (e) => { e.preventDefault(); setSpeed(state.speedLevel + 1); });
setSpeed(1);

// ---------- 右上角：一键隐藏 / 显示顶部界面（纯净观景、拍照）
const uiBtn = $('#uiBtn');
function setUiHidden(on) {
  state.uiHidden = on; document.body.classList.toggle('uiHidden', on);
  uiBtn.textContent = on ? '显示界面' : '隐藏界面'; uiBtn.setAttribute('aria-pressed', String(on));
  if (on) side.classList.add('collapsed');
}
uiBtn.addEventListener('click', () => setUiHidden(!state.uiHidden));

// ---------- UI
const side = $('#side');
document.querySelectorAll('#floorRow .tbtn').forEach((b) => b.addEventListener('click', () => setFloor(+b.dataset.floor)));
document.querySelectorAll('#viewRow [data-view]').forEach((b) => b.addEventListener('click', () => flyTo(b.dataset.view)));
document.querySelectorAll('.seg [data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
$('#roofBtn').addEventListener('click', () => setRoof(!state.roofHidden));
$('#menuBtn').addEventListener('click', () => side.classList.toggle('collapsed'));
$('#sideClose').addEventListener('click', () => side.classList.add('collapsed'));
document.addEventListener('touchmove', (e) => { if (e.target === canvas || e.target.closest('#mcpad')) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => { if (e.target === canvas || e.target.closest('#mcpad')) e.preventDefault(); });

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
flyTo('plaza', true);
if (isTouch) setMode('mc', { spot: 'here' });   // 手机 / 平板默认进入 MC 漫游（从广场机位起飞）

// ---------- 加载（0%→100% 进度）
const fill = $('#ldFill'), pct = $('#ldPct');
function setProgress(p) {
  p = Math.max(state.progress, Math.min(100, Math.round(p)));
  state.progress = p; fill.style.width = p + '%'; pct.textContent = p + '%';
  loaderEl.setAttribute('aria-valuenow', String(p));
}
function fail(msg) {
  const m = String(msg);
  showError(/decode|draco|wasm/i.test(m) ? '模型解码失败（' + m + '）。' : /HTTP|fetch|network|abort|load/i.test(m) ? '模型下载失败，请检查网络（' + m + '）。' : '模型加载失败（' + m + '）。');
}
// Draco：WASM 首选；WASM 加载/解码失败或超时 → 自动换纯 JS 解码器 draco_decoder.js；两者都失败才报错
const WASM_OK = typeof WebAssembly === 'object' && typeof WebAssembly.instantiate === 'function';
function makeDraco(type) {
  const d = new DRACOLoader();
  d.setDecoderPath(type === 'wasm' && QS.has('b04_wasmfail') ? './vendor/draco/__wasm_fail_test__/' : './vendor/draco/');
  d.setDecoderConfig({ type });
  return d;
}
let draco = HAS_DRACO ? makeDraco(WASM_OK ? 'wasm' : 'js') : null;
state.dracoMode = draco ? (WASM_OK ? 'wasm' : 'js') : 'none'; state.dracoFallback = null;
if (draco && GLB_CDN && WASM_OK) { try { draco._initDecoder().catch(() => {}); } catch {} }   // 解码器与模型并行拉取（index.html 已 preload）
function parseWith(buf, d, timeoutMs) {
  return new Promise((ok, ng) => {
    const l = new GLTFLoader();
    if (d) l.setDRACOLoader(d);
    const t = setTimeout(() => ng(new Error('draco decode timeout ' + timeoutMs + 'ms')), timeoutMs);
    l.parse(buf, './models/', (g) => { clearTimeout(t); ok(g); }, (e) => { clearTimeout(t); ng(e); });
  });
}
async function parseModel(buf) {
  if (!draco) return parseWith(buf, null, 120000);
  try {
    return await parseWith(buf.slice(0), draco, state.dracoMode === 'wasm' ? 15000 : 90000);
  } catch (e) {
    if (state.dracoMode !== 'wasm') throw e;
    state.dracoFallback = 'wasm→js: ' + ((e && e.message) || e);
    console.warn('[B04] Draco WASM 失败，回退纯 JS 解码器', e);
    try { draco.dispose(); } catch {}
    draco = makeDraco('js'); state.dracoMode = 'js';
    return parseWith(buf, draco, 90000);
  }
}

// 带进度 + 超时的整包读取；stallMs>0 时：首包响应与下载停滞均受限，超时即 abort
async function fetchBuf(url, stallMs, expect) {
  const ctl = new AbortController();
  let timer = 0;
  const arm = () => { if (stallMs) { clearTimeout(timer); timer = setTimeout(() => ctl.abort(), stallMs); } };
  arm();
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const len = +res.headers.get('content-length') || 0;
    if (expect && len && !res.headers.get('content-encoding') && len !== expect) { ctl.abort(); throw new Error('version mismatch ' + len); }
    const total = len || GLB_BYTES;
    if (!res.body || !res.body.getReader) { const b = await res.arrayBuffer(); setProgress(92); return b; }
    const reader = res.body.getReader(), parts = [];
    let got = 0;
    for (;;) {
      arm();
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value); got += value.length;
      setProgress((got / total) * 92);
    }
    const out = new Uint8Array(got);
    let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
    if (expect && got !== expect) throw new Error('version mismatch ' + got);
    return out.buffer;
  } finally { clearTimeout(timer); }
}
const cacheOk = () => GLB_CACHE && typeof caches !== 'undefined' && window.isSecureContext;
async function readCache() {
  if (!cacheOk()) return null;
  try {
    const c = await caches.open(GLB_CACHE);
    const hit = await c.match(GLB_URL);
    if (!hit) return null;
    const b = await hit.arrayBuffer();
    return b.byteLength === GLB_BYTES ? b : null;
  } catch { return null; }
}
async function writeCache(buf) {
  if (!cacheOk()) return;
  try {
    for (const k of await caches.keys()) if (k.startsWith('b04-glb-') && k !== GLB_CACHE) await caches.delete(k);   // 旧版本 hash 自动清掉
    const c = await caches.open(GLB_CACHE);
    await c.put(GLB_URL, new Response(buf, { headers: { 'Content-Type': 'model/gltf-binary', 'Content-Length': String(buf.byteLength) } }));
    state.cacheStored = true;
  } catch (e) { state.cacheStored = false; }
}
async function getModel() {
  const t0 = performance.now();
  state.cacheKey = GLB_CACHE; state.loadTried = [];
  let buf = QS.has('b04_glbfail') ? null : await readCache();
  if (buf) { state.loadSource = 'cache'; setProgress(92); }
  if (!buf && GLB_CDN && !QS.has('b04_glbfail') && location.protocol !== 'file:' && navigator.onLine !== false) {
    try { buf = await fetchBuf(GLB_CDN, CDN_TIMEOUT_MS, GLB_BYTES); state.loadSource = 'cdn'; }
    catch (e) { state.loadTried.push('cdn: ' + (e && e.name === 'AbortError' ? 'timeout' : (e && e.message) || e)); state.progress = 0; }
  }
  if (!buf) { buf = await fetchBuf(QS.has('b04_glbfail') ? './models/__missing__.glb' : GLB_URL, 0, 0); state.loadSource = 'local'; }
  state.fetchMs = Math.round(performance.now() - t0);
  if (state.loadSource !== 'cache') writeCache(buf);
  return buf;
}
// 模板实例展开：每个模板 primitive × 全部实例矩阵 → 按材质并入 B04_Merged_Main 同材质网格（不新增 draw call）
function expandInstances(root) {
  root.updateMatrixWorld(true);
  const main = root.getObjectByName('B04_Merged_Main');
  const byMat = new Map();
  if (main) main.traverse((o) => { if (o.isMesh) byMat.set(o.material, o); });
  const rep = { templates: 0, merged: 0, separate: 0, instances: 0 };
  for (const [name, flat] of Object.entries(INSTANCES)) {
    const node = root.getObjectByName(name);
    if (!node) continue;
    rep.templates++;
    const mats = [new THREE.Matrix4()];
    for (let i = 0; i + 16 <= flat.length; i += 16) mats.push(new THREE.Matrix4().fromArray(flat, i));
    rep.instances += mats.length;
    const meshes = []; node.traverse((o) => { if (o.isMesh) meshes.push(o); });
    for (const m of meshes) {
      const target = byMat.get(m.material);
      const toLocal = target ? target.matrixWorld.clone().invert() : new THREE.Matrix4();
      const parts = mats.map((d) => m.geometry.clone().applyMatrix4(toLocal.clone().multiply(d).multiply(m.matrixWorld)));
      let merged = target ? mergeGeometries([target.geometry, ...parts], false) : null;
      if (merged) { target.geometry.dispose(); target.geometry = merged; rep.merged++; }
      else {   // 属性不一致等极端情况：实例自身合成一个网格（仍只 1 个 draw call）
        merged = mergeGeometries(parts, false);
        if (!merged) continue;
        const nm = new THREE.Mesh(merged, m.material); nm.name = name + '_merged';
        root.add(nm); rep.separate++;
      }
      parts.forEach((g) => g.dispose());
    }
    node.parent.remove(node);
    meshes.forEach((m) => m.geometry.dispose());
  }
  return rep;
}
// 竖屏首屏：lookAt 模型包围盒中心，并解析求出让「B04 主楼 + 正门国旗」8 个角点全部落在视野内的最小距离
function framePortrait(box, center) {
  const fit = new THREE.Box3(new THREE.Vector3(Math.max(box.min.x, -59), box.min.y, Math.max(box.min.z, -24)),
                             new THREE.Vector3(Math.min(box.max.x, 59), box.max.y, Math.min(box.max.z, 24)));
  const dir = new THREE.Vector3(0.16, 0.34, 1).normalize();          // 正门偏右、略俯视
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right);
  const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.94, th = tv * camera.aspect;
  let d = 10;
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Vector3(i & 1 ? fit.max.x : fit.min.x, i & 2 ? fit.max.y : fit.min.y, i & 4 ? fit.max.z : fit.min.z).sub(center);
    const z = p.dot(dir);
    d = Math.max(d, z + Math.abs(p.dot(right)) / th, z + Math.abs(p.dot(up)) / tv);
  }
  const pos = center.clone().addScaledVector(dir, d);
  portraitView = { pos, tgt: center.clone(), dist: d };
  controls.maxDistance = Math.max(controls.maxDistance, d * 1.3);
  scene.fog.near = Math.max(scene.fog.near, d * 1.15); scene.fog.far = Math.max(scene.fog.far, d * 2.6);
  tween = null;
  camera.position.copy(pos); camera.lookAt(center); controls.target.copy(center); camera.updateMatrixWorld();
  if (state.mode === 'mc') { lookFromCamera(); applyLook(); } else controls.update();
  state.portraitFrame = { dist: +d.toFixed(1), pos: pos.toArray().map((v) => +v.toFixed(2)), lookAt: center.toArray().map((v) => +v.toFixed(2)), aspect: +camera.aspect.toFixed(3) };
}
let firstFramePending = false;
getModel().then((buf) => { setProgress(94); return parseModel(buf); }).then((gltf) => {
  setProgress(96);
  const root = gltf.scene;
  state.instancing = expandInstances(root);
  root.traverse((o) => {
    if (/Roof|Pediment|Parapet/i.test(o.name)) roofParts.push(o);
    if (o.isMesh && o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => { if (m.transparent) m.depthWrite = false; m.side = THREE.DoubleSide; });
    }
  });
  scene.add(root);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), center = box.getCenter(new THREE.Vector3());
  state.bbox = { min: box.min.toArray().map((v) => +v.toFixed(2)), max: box.max.toArray().map((v) => +v.toFixed(2)), center: center.toArray().map((v) => +v.toFixed(2)) };
  window.__B04center = center;
  let meshes = 0; root.traverse((o) => { if (o.isMesh) meshes++; }); state.meshes = meshes;
  if (camera.aspect < 0.85) framePortrait(box, center);
  setProgress(98);
  firstFramePending = true;          // 进度条等「模型已挂入场景 + 首帧渲染完成」才隐藏（见主循环）
  if (draco) draco.dispose();
}).catch((err) => fail(err && err.message ? err.message : err));
function onFirstFrame() {
  if (state.error) return;
  setProgress(100);
  state.ready = true; state.firstFrame = true; state.loaderHiddenAfterFirstFrame = true;
  loaderEl.classList.add('done');
  setTimeout(() => $('#hint').classList.add('fade'), 9000);
  state.readyMs = Math.round(performance.now());
}
// 自检探针：draw call / mesh 数、包围盒中心 NDC、画面非天空像素比例
window.__B04probe = () => {
  const gl = renderer.getContext();
  renderer.render(scene, camera);
  const out = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, meshes: 0, contextLost: gl.isContextLost(),
    dpr: renderer.getPixelRatio(), shadow: renderer.shadowMap.enabled, aspect: +camera.aspect.toFixed(3), mode: state.mode };
  scene.traverse((o) => { if (o.isMesh) out.meshes++; });
  const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(4), bg = [188, 211, 230];
  let non = 0, n = 0;
  for (let i = 1; i <= 20; i++) for (let j = 1; j <= 20; j++) {
    gl.readPixels(Math.floor(W * i / 21), Math.floor(H * j / 21), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); n++;
    if (Math.abs(px[0] - bg[0]) + Math.abs(px[1] - bg[1]) + Math.abs(px[2] - bg[2]) > 36) non++;
  }
  out.nonSkyRatio = +(non / n).toFixed(3);
  if (window.__B04center) {
    const c = window.__B04center.clone().project(camera);
    out.centerNdc = [+c.x.toFixed(3), +c.y.toFixed(3), +c.z.toFixed(3)];
    out.centerInView = Math.abs(c.x) <= 1 && Math.abs(c.y) <= 1 && c.z > -1 && c.z < 1;
  }
  return out;
};

// ---------- 主循环
const clock = new THREE.Clock();
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (state.mode === 'mc') {
    mcStep(dt);
  } else {
    if (tween) {
      tween.t += dt / tween.dur;
      const k = ease(Math.min(tween.t, 1));
      camera.position.lerpVectors(tween.p0, tween.p1, k);
      controls.target.lerpVectors(tween.t0, tween.t1, k);
      if (tween.t >= 1) tween = null;
    }
    controls.update();
  }
  renderer.render(scene, camera);
  if (firstFramePending) {
    firstFramePending = false;
    const gl = renderer.getContext();
    state.firstFrameCalls = renderer.info.render.calls;
    if (gl.isContextLost()) showError('3D 画面被系统中断（手机显存 / 内存不足）。');
    else requestAnimationFrame(onFirstFrame);   // 首帧已提交 → 下一帧再撤进度条
  }
});
