'use strict';
/* ポコタウン物語 試作：描画
 * 斜め見下ろし（アイソメトリック）のドット絵。小さな論理解像度で描いて、整数倍に拡大する。
 * 吹き出し・名札・浮かぶ数字は、文字がにじまないよう HTML で重ねる。
 */

const N = 12;                 // 町は12×12
const PX = 2;                 // 論理1ピクセル＝画面2ピクセル
const TW = 32, TH = 16;       // 町のタイル（論理px）
const RW = 48, RH = 24;       // 町長宅の中のマス
const WALL_H = 50;            // 町長宅の壁の高さ
const OUTLINE = '#2a1c18';

/* ================= 人物のドット絵 ================= */
// 10×14 の型（輪郭は自動でつける）。h髪 H髪の光 s肌 e目 c頬 m口 b服 B服の影 l脚 f靴
const BODY = [
  '.hhhhhhhh.',
  'hhHHhhhhhh',
  'hhhhhhhhhh',
  'hssssssssh',
  'hsessssesh',
  'hsessssesh',
  '.cssssssc.',
  '..sssmss..',
  '..bbbbbb..',
  'sbbbbbbbbs',
  'sbBbbbbBbs',
  '.BBBBBBBB.',
];
const LEGS = {
  stand: ['..ll..ll..', '..ff..ff..'],
  walkA: ['..ll..ff..', '..ff......'],
  walkB: ['..ff..ll..', '......ff..'],
  sit:   ['..llllll..', '..........'],
};
const PAL_COMMON = { s: '#f8d9bd', c: '#f4a5a0', e: '#2b2030', m: '#b85450', l: '#4a3f5c', f: '#3b2a20', w: '#ffffff', o: OUTLINE };
const LOOKS = {
  mina: { h: '#7a4a2a', H: '#a8683c', b: '#f29b9b', B: '#d77a7a', a: '#fff6ee', r: '#e2465a',
    extra: g => { for (let y = 3; y <= 8; y++) { g(0, y, 'h'); g(9, y, 'h'); } g(-1, 7, 'h'); g(10, 7, 'h'); g(8, -1, 'r'); g(9, -1, 'r'); g(9, 0, 'r');
      for (let y = 9; y <= 10; y++) for (let x = 3; x <= 6; x++) g(x, y, 'a'); } },
  soh: { h: '#2d2d2d', H: '#55555f', b: '#6fa3d6', B: '#4f80b3', k: '#8a5a33', g: '#58a05a',
    extra: g => { g(1, -1, 'h'); g(4, -1, 'h'); g(7, -1, 'h'); g(2, -2, 'h'); g(6, -2, 'h');
      for (let x = 0; x <= 9; x++) g(x, 2, 'g'); g(2, 9, 'k'); g(3, 10, 'k'); g(4, 11, 'k'); } },
  hal: { h: '#5b3b1e', H: '#86592f', b: '#c9b27a', B: '#a8915c', k: '#7b4f2a', w: '#ffffff', y: '#e0b43a',
    extra: g => { for (let x = 0; x <= 9; x++) g(x, 1, 'w'); g(-1, 1, 'w'); g(-1, 2, 'w');
      for (let x = 1; x <= 8; x++) g(x, 11, 'k'); g(7, 11, 'y'); } },
  momo: { h: '#6b3b2a', H: '#93573f', b: '#f1d9a6', B: '#d6bb82', r: '#d9413b', R: '#f07a73', d: '#a82a24',
    extra: g => { for (let x = 2; x <= 7; x++) g(x, -2, 'r'); for (let x = 1; x <= 8; x++) g(x, -1, 'r'); g(3, -1, 'R'); g(4, -2, 'R');
      for (let x = 0; x <= 9; x++) g(x, 0, 'r'); for (let x = 0; x <= 10; x++) g(x, 1, 'd'); g(4, 8, 'r'); g(5, 8, 'r'); } },
  yuu: { h: '#3a3a48', H: '#5a5a6e', b: '#cfd8e3', B: '#a9b4c2', g: '#3b6fd9',
    extra: g => { [[1, 3], [2, 3], [3, 3], [6, 3], [7, 3], [8, 3], [1, 4], [3, 4], [6, 4], [8, 4], [1, 5], [3, 5], [6, 5], [8, 5], [4, 4], [5, 4], [1, 6], [2, 6], [3, 6], [6, 6], [7, 6], [8, 6]].forEach(([x, y]) => g(x, y, 'g')); } },
};
const SPR = { pad: 3, top: 4, w: 16, h: 14 + 4 + 2 };
const sprCache = new Map();
function buildGrid(id, pose) {
  const L = LOOKS[id];
  const grid = Array.from({ length: SPR.h }, () => Array(SPR.w).fill(null));
  const g = (x, y, k) => { const gy = y + SPR.top, gx = x + SPR.pad; if (gy >= 0 && gy < SPR.h && gx >= 0 && gx < SPR.w) grid[gy][gx] = k; };
  BODY.concat(LEGS[pose]).forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') g(x, y, ch); }));
  if (L.extra) L.extra(g);
  const out = grid.map(r => r.slice());
  for (let y = 0; y < SPR.h; y++) for (let x = 0; x < SPR.w; x++) {
    if (grid[y][x]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid[y + dy] && grid[y + dy][x + dx])) out[y][x] = 'o';
  }
  return out;
}
function sprite(id, pose) {
  const key = id + ':' + pose;
  if (sprCache.has(key)) return sprCache.get(key);
  const grid = buildGrid(id, pose), L = LOOKS[id];
  const c = document.createElement('canvas'); c.width = SPR.w; c.height = SPR.h;
  const x = c.getContext('2d');
  grid.forEach((row, y) => row.forEach((k, gx) => { if (k) { x.fillStyle = L[k] || PAL_COMMON[k] || '#f0f'; x.fillRect(gx, y, 1, 1); } }));
  sprCache.set(key, c);
  return c;
}
const faceCache = new Map();
function faceURL(id) {
  if (faceCache.has(id)) return faceCache.get(id);
  const src = sprite(id, 'stand'), k = 3;
  const c = document.createElement('canvas'); c.width = 16 * k; c.height = 15 * k;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  x.drawImage(src, 0, 1, SPR.w, 14, 0, 0, SPR.w * k, 14 * k);
  const url = c.toDataURL();
  faceCache.set(id, url);
  return url;
}
function face(id, cls) { return `<img class="face ${cls || ''}" src="${faceURL(id)}" alt="">`; }

/* ================= 小さなアイコン ================= */
function pixIcon(rows, pal, scale) {
  const s = scale || 2;
  const c = document.createElement('canvas'); c.width = rows[0].length * s; c.height = rows.length * s;
  const x = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((k, i) => { if (k !== '.') { x.fillStyle = pal[k]; x.fillRect(i * s, y * s, s, s); } }));
  return c.toDataURL();
}
const ICONS = {
  coin: pixIcon(['..oooo..', '.oyyyyo.', 'oyYyyyyo', 'oyYyoyyo', 'oyyyoyYo', 'oyyyyyYo', '.oyyyyo.', '..oooo..'], { o: '#7a4b10', y: '#f4c430', Y: '#fff1a0' }),
  food: pixIcon(['...oo...', '..owwo..', '.owwwwo.', 'owwwwwwo', 'owwwwwwo', 'oggggggo', '.oggggo.', '..oooo..'], { o: '#4a2a20', w: '#fffaf0', g: '#3d6b3a' }),
  wood: pixIcon(['........', '.oooooo.', 'obbbbbro', 'obBbbrRo', 'obbbbbro', 'obbbbbbo', '.oooooo.', '........'], { o: '#3b2414', b: '#b07a48', B: '#d9a26a', r: '#e7c08c', R: '#b98552' }),
  sun: pixIcon(['...y....', '.y.y.y..', '..yyy...', 'yyyYyyy.', '..yyy...', '.y.y.y..', '...y....', '........'], { y: '#ffb22e', Y: '#fff1a0' }),
  moon: pixIcon(['..oooo..', '.oyyo...', 'oyyo....', 'oyyo....', 'oyyo....', '.oyyo...', '..oooo..', '........'], { o: '#c99a2e', y: '#ffe48a' }),
  flower: pixIcon(['..pp....', '.pPPp...', 'pPyyPp..', '.pPPp...', '..pp.g..', '....gg..', '...g....', '........'], { p: '#e47aa0', P: '#ffc2d6', y: '#ffd84a', g: '#4f9a3a' }),
};
ICONS.book = pixIcon(['.oooooo.', 'orrrrrro', 'orwwwwro', 'orwbbwro', 'orwwwwro', 'orwbbwro', 'orrrrrro', '.oooooo.'], { o: '#4a2416', r: '#c8503c', w: '#fff3d6', b: '#b08a6a' }, 3);
ICONS.people = pixIcon(['..oooo..', '.ohhhho.', '.oSSSSo.', '..oSSo..', '.oBBBBo.', 'oBBBBBBo', 'oBBBBBBo', 'oooooooo'], { o: '#3a2418', h: '#6a4430', S: '#f8d9bd', B: '#4f8fd0' }, 3);
ICONS.gear = pixIcon(['...oo...', '.ooggoo.', '.oggggo.', 'oggooggo', 'oggooggo', '.oggggo.', '.ooggoo.', '...oo...'], { o: '#3c3c48', g: '#b9bfcc' }, 3);
for (const [id, k] of [['btn-journal', 'book'], ['btn-res', 'people'], ['btn-menu', 'gear']]) {
  const ic = document.querySelector('#' + id + ' .ic'); if (ic) ic.innerHTML = `<img class="bico" src="${ICONS[k]}" alt="">`;
}
function icon64(k) { return `<img class="pico" src="${ICONS[k]}" alt="">`; }

/* ================= 町の地図 ================= */
const BUILDINGS = [
  { id: 'house',   label: '町長宅',  x: 5, y: 0, w: 3, h: 2, H: 22, R: 13, wall: '#f6e7c8', wall2: '#dec79c', roof: '#d0563f', roof2: '#a8402f', trim: '#8a5a33', door: 0.45, win: [[0.12, 0.34], [0.68, 0.9]], chimney: true, flowers: true },
  { id: 'nagaya',  label: '長屋',    x: 3, y: 3, w: 3, h: 2, H: 17, R: 10, wall: '#c99a66', wall2: '#a97c4e', roof: '#4f8c8a', roof2: '#3a6e6c', trim: '#6b4526', door: 0.16, door2: 0.7, win: [[0.4, 0.58]], planks: true },
  { id: 'koya',    label: '作業小屋', x: 7, y: 3, w: 2, h: 2, H: 15, R: 9,  wall: '#9b7449', wall2: '#7e5c37', roof: '#8a8f99', roof2: '#6d717a', trim: '#4f3420', door: 0.3, win: [], logs: true, planks: true, sign: 'saw' },
  { id: 'kitchen', label: '台所',    x: 3, y: 6, w: 2, h: 2, H: 16, R: 9,  wall: '#fbf4ea', wall2: '#e5d9c7', roof: '#e59a3f', roof2: '#c27c2a', trim: '#8a5a33', door: 0.55, win: [[0.1, 0.4]], awning: true, sign: 'bowl' },
  { id: 'field',   label: '畑',      x: 7, y: 6, w: 2, h: 2, field: true },
];
const TOWER = { x: 8.6, y: 0.7 };
function isPath(x, y) { return (x === 6 && y >= 2 && y <= 11) || (y === 5 && x >= 0 && x <= 9); }
function isOpen(x, y) { return x >= 2 && x <= 9 && y >= 2 && y <= 9; }
function isWater(x, y) { return (x <= 1 && y >= 9) || (x === 2 && y >= 10); }
function isCleared(x, y) { return isOpen(x, y) || (x >= 5 && x <= 8 && y <= 1) || (x <= 1 && y >= 4 && y <= 6) || isPath(x, y); }
function hash(x, y) { let h = x * 374761393 + y * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function tileKind(x, y) {
  if (x < 0 || y < 0 || x >= N || y >= N) {   // 町の外：道と川はそのまま外へ続き、ほかは深い森
    if ((x === 6 && y >= N) || (y === 5 && x < 0)) return 'path';
    if (isWater(x, y)) return 'water';
    return 'outer';
  }
  if (isPath(x, y)) return 'path';
  if (isWater(x, y)) return 'water';
  if (isCleared(x, y)) return 'grass';
  return hash(x, y) < 0.16 ? 'rock' : 'forest';
}
const SPOTS = {
  wood: [1.4, 5.5], check: [1.2, 7.6], field: [7.8, 8.4], chair: [7.7, 5.4], rest: [4.4, 5.4],
  idle_mina: [5.3, 5.6], idle_soh: [6.5, 6.2], idle_hal: [7.4, 5.6],
  gate: [6.5, 11.6], kitchen: [5.4, 7.2], door: [6.5, 2.4],
};
const PROPS = [
  { k: 'lamp', x: 5.85, y: 2.15 }, { k: 'lamp', x: 5.85, y: 8.7 }, { k: 'lamp', x: 7.15, y: 9.85 }, { k: 'lamp', x: 2.15, y: 4.85 },
  { k: 'well', x: 2.55, y: 2.55 },
  { k: 'bed', x: 7.0, y: 2.15, w: 1.5 }, { k: 'bed', x: 3.2, y: 8.15, w: 1.6 },
  { k: 'barrel', x: 9.35, y: 3.4 }, { k: 'barrel', x: 9.6, y: 3.85 }, { k: 'crate', x: 9.3, y: 4.45 },
  { k: 'bench', x: 8.3, y: 9.35 }, { k: 'sign', x: 5.55, y: 9.6 }, { k: 'mail', x: 4.7, y: 2.45 },
  { k: 'bush', x: 2.4, y: 8.9 }, { k: 'bush', x: 9.55, y: 8.8 }, { k: 'bush', x: 9.5, y: 2.4 }, { k: 'bush', x: 2.35, y: 6.6 },
  { k: 'stump', x: 1.5, y: 4.4 }, { k: 'logs', x: 0.7, y: 6.3 },
];

/* ================= キャンバス ================= */
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const viewportEl = document.getElementById('viewport');
const overlayEl = document.getElementById('overlay');
let LW = 200, LH = 300;
const cam = { ox: 0, oy: 0, inited: false };

function resizeCanvas() {
  const w = viewportEl.clientWidth, h = viewportEl.clientHeight;
  let focus = null;
  if (cam.inited) {
    const u = (LW / 2 - cam.ox) / (TW / 2), v = (LH / 2 - cam.oy) / (TH / 2);
    focus = [(u + v) / 2, (v - u) / 2];
  }
  LW = Math.max(120, Math.ceil(w / PX)); LH = Math.max(120, Math.ceil(h / PX));
  cv.width = LW; cv.height = LH;
  cv.style.width = LW * PX + 'px'; cv.style.height = LH * PX + 'px';
  ctx.imageSmoothingEnabled = false;
  if (!cam.inited) { centerCam(6.2, 5.2); cam.inited = true; }
  else if (focus) centerCam(focus[0], focus[1]);
  clampCam();
}
function centerCam(tx, ty) {
  cam.ox = Math.round(LW / 2 - (tx - ty) * TW / 2);
  cam.oy = Math.round(LH * 0.5 - (tx + ty) * TH / 2);
}
// その場所が真ん中に来るよう、ゆっくり動かす
function panTo(tx, ty) { cam.target = [Math.round(LW / 2 - (tx - ty) * TW / 2), Math.round(LH * 0.5 - (tx + ty) * TH / 2)]; }
function clampCam() {
  const minX = LW - (N * TW / 2 + 24), maxX = N * TW / 2 + 24;
  cam.ox = Math.min(Math.max(cam.ox, Math.min(minX, LW / 2)), Math.max(maxX, LW / 2));
  const minY = LH - (N * TH + 40), maxY = 80;
  cam.oy = Math.min(Math.max(cam.oy, Math.min(minY, 0)), Math.max(maxY, 0));
}
window.addEventListener('resize', resizeCanvas);
if (window.ResizeObserver) new ResizeObserver(resizeCanvas).observe(viewportEl);

const P = (x, y, z) => [Math.round((x - y) * TW / 2 + cam.ox), Math.round((x + y) * TH / 2 - (z || 0) + cam.oy)];
let hox = 0, hoy = 0;
const P2 = (x, y, z) => [Math.round((x - y) * RW / 2 + hox), Math.round((x + y) * RH / 2 - (z || 0) + hoy)];

function poly(pts, fill, stroke) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}
function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
function line(a, b, c) { ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a[0] + .5, a[1] + .5); ctx.lineTo(b[0] + .5, b[1] + .5); ctx.stroke(); }
function circle(cx, cy, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); }
function ellipse(cx, cy, rx, ry, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }
function tri(cx, top, hw, h, c) { poly([[cx, top], [cx + hw, top + h], [cx - hw, top + h]], c); }
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// 斜めの箱（x,y が奥の角。前面A＝y+h側、前面B＝x+w側、上面）
function isoBox(x, y, w, h, z0, H, top, left, right, edge) {
  poly([P(x, y + h, z0), P(x + w, y + h, z0), P(x + w, y + h, z0 + H), P(x, y + h, z0 + H)], left, edge);
  poly([P(x + w, y, z0), P(x + w, y + h, z0), P(x + w, y + h, z0 + H), P(x + w, y, z0 + H)], right, edge);
  poly([P(x, y, z0 + H), P(x + w, y, z0 + H), P(x + w, y + h, z0 + H), P(x, y + h, z0 + H)], top, edge);
}

/* ================= 描画用の状態 ================= */
const UI = {
  view: 'town',          // town | house
  ents: [],
  bubbles: [],           // {entId, text?, icon?, until}
  textQueue: [],
  floats: [],            // 浮かぶ数字
  placing: null,
  moving: null,
  night: false,
  tod: 'day',            // morning | day | night
  concernMark: false,
  lights: [],
  lamps: [],
  tick: 0,
  stream: null,          // 配信中 {residentId, theme, show, hearts:[]}
};
function ent(id, kind, x, y, extra) {
  let e = UI.ents.find(e => e.id === id);
  if (!e) { e = { id, kind, x, y, tx: x, ty: y, sit: false, view: 'town', walking: false, flip: false, scripted: false, hold: performance.now() + 800 + Math.random() * 2500, dir: null }; UI.ents.push(e); }
  Object.assign(e, extra || {});
  return e;
}
// 決まった場所へ向かわせる（着いたらしばらくその場にいて、また散歩に戻る）
function moveTo(id, x, y, stayMs) { const e = UI.ents.find(e => e.id === id); if (e) { e.tx = x; e.ty = y; e.sit = false; e.scripted = true; e.stay = stayMs || 6000; } }
function placeResidentsIdle() {
  // いない住人だけ出す（もう町にいる住人は、そのまま歩かせておく）
  for (const r of RES_DEF) if (!UI.ents.some(e => e.id === r.id)) { const [x, y] = SPOTS['idle_' + r.id]; ent(r.id, 'res', x, y, { view: 'town' }); }
}

/* ---------- 散歩：マス目にそって、ランダムに歩く ---------- */
const BLOCKED = new Set();
for (const b of BUILDINGS) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) BLOCKED.add(x + ',' + y);
for (const p of PROPS) BLOCKED.add(Math.floor(p.x) + ',' + Math.floor(p.y));
BLOCKED.add(Math.floor(TOWER.x) + ',' + Math.floor(TOWER.y));
function walkable(x, y) {
  if (x < 0 || y < 0 || x >= N || y >= N || BLOCKED.has(x + ',' + y)) return false;
  const k = tileKind(x, y);
  return k === 'grass' || k === 'path';
}
function crossesFence(x, y, nx, ny) {   // 柵は、門のところだけ通れる
  if ((x < 2) !== (nx < 2) && y !== 5) return true;
  if ((x >= 10) !== (nx >= 10) && y !== 5) return true;
  if ((y < 2) !== (ny < 2) && !(x >= 5 && x <= 7)) return true;
  if ((y >= 10) !== (ny >= 10) && x !== 6) return true;
  return false;
}
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const EMOTES = ['♪', '…', '！', '♡'];
function wanderStep(e, now) {
  const hasText = UI.bubbles.some(b => b.entId === e.id && b.text) || UI.textQueue.some(q => q.entId === e.id);
  if (hasText || now < e.hold) return;
  const cx = Math.floor(e.x), cy = Math.floor(e.y);
  if (Math.abs(e.x - (cx + 0.5)) > 0.05 || Math.abs(e.y - (cy + 0.5)) > 0.05) { e.tx = cx + 0.5; e.ty = cy + 0.5; return; } // まずマスの真ん中へ
  if (Math.random() < 0.28) { // ひと休み
    e.hold = now + 900 + Math.random() * 2600;
    if (Math.random() < 0.18 && !UI.stream) icon(e.id, EMOTES[Math.floor(Math.random() * EMOTES.length)], 1400);
    return;
  }
  let opts = DIRS.filter(([dx, dy]) => walkable(cx + dx, cy + dy) && !crossesFence(cx, cy, cx + dx, cy + dy));
  if (!opts.length) { e.hold = now + 1000; return; }
  // 同じ向きに歩き続けやすく、町の外へは出にくくする
  const keep = e.dir && opts.find(([dx, dy]) => dx === e.dir[0] && dy === e.dir[1]);
  const inside = opts.filter(([dx, dy]) => isOpen(cx + dx, cy + dy));
  let d = keep && Math.random() < 0.6 ? keep : null;
  if (!d) { if (inside.length && Math.random() < 0.85) opts = inside; d = opts[Math.floor(Math.random() * opts.length)]; }
  e.dir = d; e.tx = cx + d[0] + 0.5; e.ty = cy + d[1] + 0.5;
}
// ambient=true は散歩中のひとりごと。物語の台詞（ambientなし）が出たあとしばらくは、ひとりごとを控える
function say(entId, text, ambient) {
  if (!ambient) UI.lastScripted = performance.now();
  UI.textQueue.push({ entId, text, ambient: !!ambient });
}
function icon(entId, ic, ms) { UI.bubbles.push({ entId, icon: ic, until: performance.now() + (ms || 2200) }); }
const FLOAT_AT = { coin: [4.2, 6.6], food: [8, 6.8], wood: [8, 3.6] };
function floatNum(kind, diff) {
  const [wx, wy] = FLOAT_AT[kind] || [6, 6];
  UI.floats.push({ html: `${icon64(kind)}${diff > 0 ? '+' : ''}${diff}`, wx, wy, neg: diff < 0, t0: performance.now() + UI.floats.length * 180 });
}

/* ================= 町の地面 ================= */
const GRASS = ['#8fd067', '#89c862'], GRASS_HI = '#a9e07f', DARK_GRASS = ['#5f9e4c', '#589646'];
function drawTile(x, y) {
  const k = tileKind(x, y);
  const a = P(x, y), b = P(x + 1, y), c = P(x + 1, y + 1), d = P(x, y + 1);
  const odd = (x + y) % 2;
  const [cx, cy] = P(x + 0.5, y + 0.5);
  if (k === 'water') {
    poly([a, b, c, d], odd ? '#4aa3d8' : '#459bd0');
    const t = (UI.tick / 20 + x * 1.7 + y) % 6;
    if (t < 3) px(cx - 6 + t * 2, cy - 1, 4, 1, '#bfe6fa');
    if (!isWater(x, y - 1) && y > 0) line(a, b, '#e9d9a3');
    if (!isWater(x + 1, y) && x < N - 1) line(b, c, '#e9d9a3');
    if (x === 0 && y === 10) { px(cx + 2, cy - 2, 5, 2, '#5aa363'); px(cx + 3, cy - 3, 3, 1, '#7cc85a'); } // 蓮の葉
    return;
  }
  poly([a, b, c, d], k === 'path' ? (odd ? '#e2c28c' : '#dcbb84') : k === 'grass' ? GRASS[odd] : DARK_GRASS[odd]);
  if (k === 'path') {
    if (hash(x, y) < 0.7) { px(cx - 5 + hash(y, x) * 6, cy - 1, 3, 2, '#c9a56f'); px(cx - 4 + hash(y, x) * 6, cy - 2, 1, 1, '#f0dcb2'); }
    if (hash(x + 9, y) < 0.5) px(cx + 4, cy + 1, 2, 1, '#c9a56f');
    return;
  }
  if (k === 'grass') {
    line(a, b, GRASS_HI);
    if (hash(x, y) < 0.55) { px(cx - 6 + hash(y, x) * 8, cy - 1, 1, 2, '#6fb04c'); px(cx - 5 + hash(y, x) * 8, cy - 2, 1, 1, '#6fb04c'); px(cx + 3, cy + 2, 1, 2, '#6fb04c'); }
    if (hash(x * 3, y * 5) < 0.12) { px(cx - 3, cy, 2, 2, '#ffd4e3'); px(cx + 4, cy - 2, 2, 2, '#fff6a8'); px(cx + 1, cy + 3, 1, 1, '#ffffff'); }
  }
}

/* ================= 木・岩・柵 ================= */
function drawTree(x, y) {
  const [bx, by] = P(x + 0.5, y + 0.5);
  const kind = hash(x + 7, y + 3), sway = Math.round(Math.sin(UI.tick / 50 + x + y) * 0.6);
  ellipse(bx, by, 8, 3, 'rgba(0,0,0,.2)');
  px(bx - 1, by - 8, 3, 8, '#6b4526'); px(bx - 1, by - 8, 1, 8, '#8a5c34');
  if (kind < 0.25) { // 桜
    circle(bx + sway, by - 14, 9, '#c9668c'); circle(bx - 3 + sway, by - 16, 7, '#e48fae'); circle(bx + 3 + sway, by - 17, 5, '#f6b9cf');
    px(bx - 4 + sway, by - 19, 2, 2, '#fff0f6'); px(bx + 4 + sway, by - 13, 2, 1, '#fff0f6');
  } else if (kind < 0.55) { // 針葉樹
    tri(bx + sway, by - 29, 7, 10, '#2c6239'); tri(bx + sway, by - 23, 10, 12, '#2f6b3e'); tri(bx + sway, by - 16, 12, 12, '#377a45');
    px(bx - 3 + sway, by - 21, 2, 2, '#5aa363'); px(bx - 5 + sway, by - 13, 2, 2, '#5aa363');
  } else {
    circle(bx + sway, by - 14, 9, '#2f7436'); circle(bx - 2 + sway, by - 16, 7, '#3f8a43'); circle(bx + 2 + sway, by - 18, 4, '#57a957');
    px(bx - 4 + sway, by - 19, 2, 2, '#8bd07a'); px(bx + 3 + sway, by - 12, 2, 2, '#e35a4a');
  }
}
function drawRock(x, y) {
  const [bx, by] = P(x + 0.5, y + 0.5);
  ellipse(bx, by + 1, 9, 3, 'rgba(0,0,0,.2)');
  poly([[bx - 9, by], [bx - 6, by - 7], [bx + 2, by - 9], [bx + 9, by - 3], [bx + 7, by + 2], [bx - 5, by + 3]], '#9c978e', OUTLINE);
  poly([[bx - 6, by - 7], [bx + 2, by - 9], [bx + 5, by - 5], [bx - 3, by - 4]], '#c2beb5');
  px(bx - 2, by - 1, 3, 1, '#7d786f');
}
function drawFenceSeg(x0, y0, x1, y1) {
  line(P(x0, y0, 6), P(x1, y1, 6), '#7a4a26'); line(P(x0, y0, 5), P(x1, y1, 5), '#c58b52');
  line(P(x0, y0, 2), P(x1, y1, 2), '#7a4a26'); line(P(x0, y0, 3), P(x1, y1, 3), '#c58b52');
  for (const [xx, yy] of [[x0, y0], [x1, y1]]) { const p = P(xx, yy, 0), t = P(xx, yy, 8); px(p[0] - 1, t[1], 3, p[1] - t[1], OUTLINE); px(p[0], t[1] + 1, 1, p[1] - t[1] - 1, '#d79c62'); }
}
function fenceSegments() {
  const segs = [];
  for (let x = 2; x <= 9; x++) { if (x < 5 || x > 7) segs.push([x, 2, x + 1, 2]); if (x !== 6) segs.push([x, 10, x + 1, 10]); }
  for (let y = 2; y <= 9; y++) { if (y !== 5) { segs.push([2, y, 2, y + 1]); segs.push([10, y, 10, y + 1]); } }
  return segs;
}
const FENCES = fenceSegments();

/* ================= 小物 ================= */
function drawProp(p) {
  const [bx, by] = P(p.x, p.y);
  switch (p.k) {
    case 'lamp':
      ellipse(bx, by, 4, 2, 'rgba(0,0,0,.2)');
      px(bx - 1, by - 20, 3, 20, OUTLINE); px(bx, by - 19, 1, 18, '#5d6570');
      px(bx - 3, by - 25, 7, 6, OUTLINE); px(bx - 2, by - 24, 5, 4, UI.tod === 'night' ? '#ffe27a' : '#f4efd8');
      px(bx - 2, by - 27, 5, 2, '#3e4650');
      UI.lamps.push([bx, by - 22]);
      break;
    case 'well':
      ellipse(bx, by, 11, 6, 'rgba(0,0,0,.2)');
      ellipse(bx, by - 4, 10, 5, '#8f8a82'); ellipse(bx, by - 6, 10, 5, '#b9b4aa'); ellipse(bx, by - 6, 7, 3, '#2c5f80');
      for (let i = -8; i <= 8; i += 4) px(bx + i, by - 4 + Math.abs(i) / 4, 1, 3, '#77726a');
      px(bx - 9, by - 22, 2, 16, '#6b4526'); px(bx + 8, by - 22, 2, 16, '#6b4526');
      poly([[bx - 13, by - 20], [bx, by - 30], [bx + 13, by - 20], [bx, by - 17]], '#b9533f', OUTLINE);
      px(bx - 1, by - 18, 2, 7, '#c9b27a');
      break;
    case 'bed': {
      const w = p.w || 1.4;
      isoBox(p.x, p.y - 0.15, w, 0.35, 0, 4, '#7a4f2a', '#9b6a3c', '#865a31', OUTLINE);
      for (let i = 0; i < w * 5; i++) {
        const q = P(p.x + 0.15 + i * 0.2, p.y, 4);
        const col = ['#e2465a', '#ffd84a', '#f6a8c8', '#ffffff', '#b57be0'][i % 5];
        px(q[0] - 1, q[1] - 3, 1, 3, '#3f8a3a'); px(q[0] - 1, q[1] - 5, 3, 2, col); px(q[0], q[1] - 6, 1, 1, col);
      }
      break;
    }
    case 'barrel':
      ellipse(bx, by, 6, 3, 'rgba(0,0,0,.2)');
      px(bx - 5, by - 12, 10, 11, OUTLINE); px(bx - 4, by - 12, 8, 11, '#a5683a'); px(bx - 2, by - 12, 2, 11, '#c58550');
      px(bx - 5, by - 10, 10, 1, '#4a3a30'); px(bx - 5, by - 4, 10, 1, '#4a3a30');
      ellipse(bx, by - 12, 5, 2, '#7e4c26'); ellipse(bx, by - 12, 4, 1.5, '#5d3519');
      break;
    case 'crate':
      isoBox(p.x - 0.2, p.y - 0.2, 0.4, 0.4, 0, 9, '#d6a565', '#b9854a', '#9f6f3a', OUTLINE);
      line(P(p.x - 0.2, p.y + 0.2, 1), P(p.x + 0.2, p.y + 0.2, 8), '#7a4f2a');
      break;
    case 'bench': {
      isoBox(p.x - 0.5, p.y - 0.12, 1, 0.24, 4, 2, '#c58b52', '#a06a38', '#8a5a2e', OUTLINE);
      const l = P(p.x - 0.4, p.y + 0.1), r = P(p.x + 0.4, p.y + 0.1);
      px(l[0], l[1] - 4, 1, 4, OUTLINE); px(r[0], r[1] - 4, 1, 4, OUTLINE);
      isoBox(p.x - 0.5, p.y - 0.15, 1, 0.06, 6, 6, '#c58b52', '#b07a45', '#8a5a2e', OUTLINE);
      break;
    }
    case 'sign':
      px(bx, by - 14, 2, 14, '#6b4526');
      poly([[bx - 10, by - 22], [bx + 11, by - 22], [bx + 11, by - 13], [bx - 10, by - 13]], '#e9c48a', OUTLINE);
      px(bx - 7, by - 19, 15, 1, '#8a5a33'); px(bx - 7, by - 16, 10, 1, '#8a5a33');
      break;
    case 'mail':
      px(bx, by - 10, 1, 10, '#5d6570');
      px(bx - 3, by - 16, 7, 6, OUTLINE); px(bx - 2, by - 15, 5, 4, '#d9413b'); px(bx + 3, by - 18, 1, 3, '#ffd84a');
      break;
    case 'bush':
      ellipse(bx, by, 8, 3, 'rgba(0,0,0,.2)');
      circle(bx - 4, by - 4, 5, '#3f8a43'); circle(bx + 3, by - 4, 5, '#3a7f3e'); circle(bx, by - 7, 5, '#4f9e4f');
      px(bx - 2, by - 10, 2, 2, '#8bd07a'); px(bx + 3, by - 6, 1, 1, '#ffd4e3');
      break;
    case 'stump':
      ellipse(bx, by, 6, 3, 'rgba(0,0,0,.2)');
      px(bx - 5, by - 6, 10, 6, OUTLINE); px(bx - 4, by - 6, 8, 6, '#8a5a33');
      ellipse(bx, by - 6, 5, 2, '#e1b47c'); ellipse(bx, by - 6, 2, 1, '#b98552');
      px(bx + 4, by - 9, 1, 3, '#4f9a3a');
      break;
    case 'logs':
      for (let i = 0; i < 3; i++) { circle(bx - 4 + i * 4, by - 3, 2, '#b98552'); circle(bx - 4 + i * 4, by - 3, 1, '#e1b47c'); }
      circle(bx - 2, by - 6, 2, '#b98552'); circle(bx + 2, by - 6, 2, '#b98552'); circle(bx, by - 9, 2, '#b98552');
      break;
  }
}

/* ================= 建物 ================= */
function faceA(b, t0, t1, z0, z1) { const y = b.y + b.h; return [P(b.x + t0 * b.w, y, z0), P(b.x + t1 * b.w, y, z0), P(b.x + t1 * b.w, y, z1), P(b.x + t0 * b.w, y, z1)]; }
function faceB(b, s0, s1, z0, z1) { const x = b.x + b.w; return [P(x, b.y + s0 * b.h, z0), P(x, b.y + s1 * b.h, z0), P(x, b.y + s1 * b.h, z1), P(x, b.y + s0 * b.h, z1)]; }
function windowOn(b, q) {
  poly(q, OUTLINE);
  const [a, bb, c, d] = q;
  const inner = [lerp(a, c, 0.14), lerp(bb, d, 0.14), lerp(c, a, 0.14), lerp(d, bb, 0.14)];
  poly(inner, '#9ed3ee');
  line(lerp(inner[0], inner[1], 0.5), lerp(inner[3], inner[2], 0.5), b.trim);
  line(lerp(inner[0], inner[3], 0.5), lerp(inner[1], inner[2], 0.5), b.trim);
  px(inner[3][0] + 1, inner[3][1] + 1, 2, 1, '#e6f6ff');
  line([a[0] - 1, a[1] + 1], [bb[0] + 1, bb[1] + 1], b.trim);
  UI.lights.push(inner);
}
function drawBuilding(b) {
  if (b.field) return drawField(b);
  const { x, y, w, h, H, R } = b;
  poly([P(x + w, y, 0), P(x + w + 0.4, y + 0.25, 0), P(x + w + 0.4, y + h + 0.35, 0), P(x + 0.25, y + h + 0.35, 0), P(x, y + h, 0)], 'rgba(0,0,0,.16)');
  poly([P(x, y + h, 0), P(x + w, y + h, 0), P(x + w, y + h, 3), P(x, y + h, 3)], '#8f8a82', OUTLINE);
  poly([P(x + w, y, 0), P(x + w, y + h, 0), P(x + w, y + h, 3), P(x + w, y, 3)], '#77726a', OUTLINE);
  poly([P(x, y + h, 3), P(x + w, y + h, 3), P(x + w, y + h, H), P(x, y + h, H)], b.wall, OUTLINE);
  poly([P(x + w, y, 3), P(x + w, y + h, 3), P(x + w, y + h, H), P(x + w, y, H)], b.wall2, OUTLINE);
  if (b.planks) for (let z = 6; z < H; z += 3) { line(P(x, y + h, z), P(x + w, y + h, z), 'rgba(0,0,0,.12)'); line(P(x + w, y, z), P(x + w, y + h, z), 'rgba(0,0,0,.12)'); }
  line(P(x + w, y + h, 3), P(x + w, y + h, H), b.trim);
  const dw = Math.min(0.2, 0.55 / w);
  [b.door, b.door2].filter(v => v != null).forEach(d => {
    const q = faceA(b, d, d + dw, 3, Math.min(H - 3, 15));
    poly(q, OUTLINE); poly([lerp(q[0], q[1], .15), lerp(q[1], q[0], .15), lerp(q[2], q[3], .15), lerp(q[3], q[2], .15)], '#7b4f2a');
    const k = lerp(q[1], q[2], 0.45); px(k[0] - 3, k[1], 1, 1, '#ffd84a');
    poly([P(x + (d - 0.03) * w, y + h + 0.12, 0), P(x + (d + dw + 0.03) * w, y + h + 0.12, 0), P(x + (d + dw + 0.03) * w, y + h, 0), P(x + (d - 0.03) * w, y + h, 0)], '#b9b4aa', OUTLINE);
  });
  for (const [t0, t1] of b.win) windowOn(b, faceA(b, t0, t1, H * 0.42, H * 0.8));
  if (b.w >= 2) windowOn(b, faceB(b, 0.32, 0.68, H * 0.42, H * 0.8));
  if (b.awning) {
    for (let i = 0; i < 6; i++) poly(faceA(b, 0.48 + i * 0.08, 0.48 + (i + 1) * 0.08, H * 0.72, H * 0.98), i % 2 ? '#ffffff' : '#4d8fd6');
    line(P(x + w * 0.48, y + h, H * 0.72), P(x + w * 0.96, y + h, H * 0.72), OUTLINE);
  }
  if (b.flowers) for (const [t0, t1] of b.win) { const q = faceA(b, t0, t1, H * 0.34, H * 0.42); poly(q, '#7b4f2a'); for (let i = 0; i < 4; i++) { const p = lerp(q[3], q[2], 0.15 + i * 0.23); px(p[0], p[1] - 2, 2, 2, i % 2 ? '#e2465a' : '#ffd84a'); } }
  const ov = 0.18;
  const a = P(x - ov, y - ov, H), bb = P(x + w + ov, y - ov, H), c = P(x + w + ov, y + h + ov, H), d = P(x - ov, y + h + ov, H);
  const r0 = P(x - ov, y + h / 2, H + R), r1 = P(x + w + ov, y + h / 2, H + R);
  poly([a, bb, r1, r0], b.roof2, OUTLINE);
  poly([bb, c, r1], b.wall2, OUTLINE);
  poly([d, c, r1, r0], b.roof, OUTLINE);
  for (let t = 0.2; t < 1; t += 0.2) line(lerp(d, r0, t), lerp(c, r1, t), 'rgba(0,0,0,.22)');
  for (let i = 1; i < w * 4; i++) { const t = i / (w * 4); line(lerp(d, c, t), lerp(lerp(d, c, t), lerp(r0, r1, t), 0.2), 'rgba(0,0,0,.14)'); }
  line(r0, r1, 'rgba(255,255,255,.45)');
  line([d[0], d[1] + 1], [c[0], c[1] + 1], 'rgba(0,0,0,.35)');
  if (b.chimney) {
    const q = P(x + w * 0.25, y + h * 0.3, H + R - 2);
    px(q[0] - 3, q[1] - 10, 7, 11, OUTLINE); px(q[0] - 2, q[1] - 9, 5, 10, '#a1785f'); px(q[0] - 2, q[1] - 9, 2, 10, '#bd927a');
    px(q[0] - 4, q[1] - 12, 9, 3, OUTLINE); px(q[0] - 3, q[1] - 11, 7, 1, '#6d4c41');
    UI.chimney = [q[0], q[1] - 12];
  }
  if (b.logs) { const q = P(x + w + 0.25, y + h * 0.75, 0); for (let i = 0; i < 3; i++) { circle(q[0] + 3 + i * 4, q[1] - 3, 2, '#b98552'); circle(q[0] + 3 + i * 4, q[1] - 3, 1, '#e1b47c'); } circle(q[0] + 5, q[1] - 6, 2, '#b98552'); circle(q[0] + 9, q[1] - 6, 2, '#b98552'); }
  if (b.sign) {
    const q = P(x + w, y + h * 0.2, H * 0.85);
    line([q[0], q[1]], [q[0] + 6, q[1] - 3], OUTLINE);
    px(q[0] + 2, q[1] - 2, 9, 8, OUTLINE); px(q[0] + 3, q[1] - 1, 7, 6, '#fff1c8');
    if (b.sign === 'bowl') { px(q[0] + 4, q[1] + 2, 5, 2, '#d9673b'); px(q[0] + 5, q[1] + 4, 3, 1, '#d9673b'); px(q[0] + 5, q[1], 1, 1, '#ffffff'); px(q[0] + 7, q[1] - 1, 1, 1, '#ffffff'); }
    else { px(q[0] + 4, q[1] + 2, 5, 1, '#8f9aa6'); px(q[0] + 4, q[1] + 3, 1, 1, '#8f9aa6'); px(q[0] + 6, q[1] + 3, 1, 1, '#8f9aa6'); px(q[0] + 8, q[1], 1, 3, '#7b4f2a'); }
  }
}
function drawField(b) {
  const { x, y, w, h } = b;
  isoBox(x, y, w, h, 0, 2, '#8b5e34', '#6e4826', '#5e3d20', OUTLINE);
  for (let i = 0; i < 4; i++) {
    const yy = y + 0.25 + i * 0.5;
    line(P(x + 0.1, yy + 0.12, 2), P(x + w - 0.1, yy + 0.12, 2), '#6e4826');
    for (let t = 0.2; t < w; t += 0.3) {
      const q = P(x + t, yy, 2);
      px(q[0], q[1] - 4, 1, 4, '#3f8a3a'); px(q[0] - 2, q[1] - 4, 2, 2, '#6cc04f'); px(q[0] + 1, q[1] - 5, 2, 2, '#8ad86a');
      if (i % 2 && hash(i, Math.round(t * 10)) > 0.5) px(q[0], q[1] - 1, 2, 2, '#e07a3a');
    }
  }
  const s = P(x + w - 0.15, y + 0.2, 2); // かかし
  px(s[0], s[1] - 18, 1, 18, '#6b4526'); px(s[0] - 5, s[1] - 13, 11, 1, '#6b4526');
  px(s[0] - 3, s[1] - 14, 7, 6, '#d9b45a'); px(s[0] - 2, s[1] - 22, 5, 5, '#f4e2b8'); px(s[0] - 4, s[1] - 23, 9, 2, '#c78a3a');
  px(s[0] - 1, s[1] - 20, 1, 1, OUTLINE); px(s[0] + 1, s[1] - 20, 1, 1, OUTLINE);
}
function drawTower() {
  const base = [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]].map(([dx, dy]) => P(TOWER.x + dx, TOWER.y + dy, 0));
  const top = P(TOWER.x, TOWER.y, 70);
  for (const p of base) { line(p, top, '#4b5563'); line([p[0] + 1, p[1]], [top[0] + 1, top[1]], '#9aa6b4'); }
  for (let z = 10; z < 64; z += 9) {
    const k = 1 - z / 70, l = P(TOWER.x - 0.3 * k, TOWER.y + 0.3 * k, z), r = P(TOWER.x + 0.3 * k, TOWER.y - 0.3 * k, z), f = P(TOWER.x + 0.3 * k, TOWER.y + 0.3 * k, z);
    line(l, f, '#7d8794'); line(f, r, '#7d8794');
  }
  px(top[0] - 6, top[1] + 8, 13, 2, OUTLINE); px(top[0] - 5, top[1] + 8, 11, 1, '#c7d0db');
  if (UI.tod === 'night' || UI.stream) {
    const t = (UI.tick % 60) / 60;
    ctx.lineWidth = 1; ctx.strokeStyle = `rgba(255,220,120,${1 - t})`; ctx.beginPath(); ctx.arc(top[0], top[1], 4 + t * 14, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  }
  const blink = UI.tod === 'night' ? (Math.floor(UI.tick / 30) % 2 ? '#ffd54a' : '#ff8a3d') : '#e25b45';
  px(top[0] - 1, top[1] - 2, 3, 3, blink);
  UI.towerTop = top; UI.towerBlink = blink;
}

/* ================= 動物・粒 ================= */
const CRITTERS = [
  { k: 'hen', x: 9.3, y: 6.6, tx: 9.3, ty: 6.6, box: [9.1, 6.1, 9.85, 8.6] },
  { k: 'hen', x: 9.6, y: 7.8, tx: 9.6, ty: 7.8, box: [9.1, 6.1, 9.85, 8.6] },
  { k: 'fly', x: 7.6, y: 2.4, ph: 0 }, { k: 'fly', x: 3.8, y: 8.3, ph: 2 },
];
function stepCritters() {
  for (const c of CRITTERS) {
    if (c.k !== 'hen') continue;
    const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
    if (d < 0.02) {
      if (Math.random() < 0.01) { const [x0, y0, x1, y1] = c.box; c.tx = x0 + Math.random() * (x1 - x0); c.ty = y0 + Math.random() * (y1 - y0); }
      c.peck = Math.random() < 0.02 ? 14 : Math.max(0, (c.peck || 0) - 1);
    } else { c.x += dx / d * 0.012; c.y += dy / d * 0.012; c.flip = (dx - dy) < 0; }
  }
}
function drawCritter(c) {
  if (c.k === 'hen') {
    const [bx, by] = P(c.x, c.y), f = c.flip ? -1 : 1, pk = c.peck > 7 ? 2 : 0;
    ellipse(bx, by, 4, 1.5, 'rgba(0,0,0,.2)');
    px(bx - 3, by - 6, 7, 5, OUTLINE); px(bx - 2, by - 5, 5, 4, '#ffffff');
    const hx = bx + (f > 0 ? 2 : -4);
    px(hx, by - 9 + pk, 3, 4, OUTLINE); px(hx + 1, by - 8 + pk, 1, 2, '#ffffff');
    px(f > 0 ? hx + 3 : hx - 1, by - 7 + pk, 1, 1, '#f4a623'); px(hx + 1, by - 10 + pk, 1, 1, '#e2465a');
    px(bx - 1, by - 1, 1, 1, '#f4a623'); px(bx + 1, by - 1, 1, 1, '#f4a623');
  } else if (c.k === 'fly' && UI.tod !== 'night') {
    const t = UI.tick / 40 + c.ph;
    const [bx, by] = P(c.x + Math.sin(t) * 0.4, c.y + Math.cos(t * 1.3) * 0.3, 10 + Math.sin(t * 3) * 3);
    const wing = Math.floor(UI.tick / 5) % 2;
    px(bx - 1 - wing, by, 1 + wing, 2, '#fff6a8'); px(bx + 1, by, 1 + wing, 2, '#fff6a8'); px(bx, by, 1, 2, OUTLINE);
  }
}
const PETALS = Array.from({ length: 22 }, (_, i) => ({ x: hash(i, 1) * 400, y: hash(2, i) * 300, s: 0.2 + hash(i, i) * 0.3, ph: hash(i, 5) * 6 }));
const SMOKE = [];
function drawParticles() {
  if (UI.view !== 'town') return;
  if (UI.tod !== 'night') {
    for (const p of PETALS) {
      p.y += p.s; p.x += Math.sin(UI.tick / 30 + p.ph) * 0.3 - 0.1;
      if (p.y > LH) { p.y = -4; p.x = Math.random() * LW; }
      if (p.x < -4) p.x = LW;
      px(p.x, p.y, 2, 1, '#ffc2d6'); px(p.x, p.y + 1, 1, 1, '#f39abb');
    }
  }
  if (UI.chimney) {
    if (UI.tick % 18 === 0) SMOKE.push({ x: 0, y: 0, a: 1, r: 2 });
    for (const s of SMOKE) { s.y -= 0.25; s.x += 0.12; s.a -= 0.008; s.r += 0.03; }
    while (SMOKE.length && SMOKE[0].a <= 0) SMOKE.shift();
    for (const s of SMOKE) circle(UI.chimney[0] + s.x, UI.chimney[1] + s.y, s.r, `rgba(235,235,240,${s.a * 0.7})`);
  }
}

/* ================= 人物を描く ================= */
function drawEnt(e, sx, sy, s) {
  const pose = e.sit ? 'sit' : e.walking ? (Math.floor(UI.tick / 9) % 2 ? 'walkA' : 'walkB') : 'stand';
  const img = sprite(e.id, pose);
  const bob = e.walking && Math.floor(UI.tick / 9) % 2 ? -s : 0;
  ellipse(sx, sy, 5 * s, 2 * s, 'rgba(0,0,0,.25)');
  const w = SPR.w * s, h = SPR.h * s;
  const top = Math.round(sy - h + 2 * s + bob - (e.sit ? 2 * s : 0));
  if (e.flip) { ctx.save(); ctx.translate(Math.round(sx), 0); ctx.scale(-1, 1); ctx.drawImage(img, -Math.round(w / 2), top, w, h); ctx.restore(); }
  else ctx.drawImage(img, Math.round(sx - w / 2), top, w, h);
}
function entScreen(e) { return e.view === 'house' ? P2(e.x, e.y, 0) : P(e.x, e.y, 0); }

/* ================= 町長宅の中 ================= */
function layoutHouse() {
  hox = Math.round(LW / 2);
  hoy = Math.round(LH / 2 - 2 * RH + WALL_H / 2 - 2);
}
function drawHouse() {
  layoutHouse();
  const grd = ctx.createLinearGradient(0, 0, 0, LH); grd.addColorStop(0, '#2a2236'); grd.addColorStop(1, '#3b2e3e');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, LW, LH);
  poly([P2(0, 0, 0), P2(0, 4, 0), P2(0, 4, WALL_H), P2(0, 0, WALL_H)], '#ead2a8', OUTLINE);
  poly([P2(0, 0, 0), P2(4, 0, 0), P2(4, 0, WALL_H), P2(0, 0, WALL_H)], '#f7e5c2', OUTLINE);
  for (let i = 1; i < 8; i++) { line(P2(0, i / 2, 8), P2(0, i / 2, WALL_H), 'rgba(0,0,0,.06)'); line(P2(i / 2, 0, 8), P2(i / 2, 0, WALL_H), 'rgba(0,0,0,.05)'); }
  poly([P2(0, 0, 0), P2(0, 4, 0), P2(0, 4, 8), P2(0, 0, 8)], '#a5784d', OUTLINE);
  poly([P2(0, 0, 0), P2(4, 0, 0), P2(4, 0, 8), P2(0, 0, 8)], '#b98a5a', OUTLINE);
  line(P2(0, 0, WALL_H - 3), P2(4, 0, WALL_H - 3), '#c9a06c'); line(P2(0, 0, WALL_H - 3), P2(0, 4, WALL_H - 3), '#b98a5a');
  // 窓
  poly([P2(2.3, 0, 22), P2(3.5, 0, 22), P2(3.5, 0, 42), P2(2.3, 0, 42)], '#6b4f36');
  poly([P2(2.4, 0, 23), P2(3.4, 0, 23), P2(3.4, 0, 41), P2(2.4, 0, 41)], UI.tod === 'night' ? '#2c3a6b' : UI.tod === 'morning' ? '#ffd9b0' : '#aee0f7');
  line(P2(2.9, 0, 23), P2(2.9, 0, 41), '#6b4f36'); line(P2(2.4, 0, 32), P2(3.4, 0, 32), '#6b4f36');
  if (UI.tod === 'night') { const s1 = P2(2.6, 0, 37), s2 = P2(3.2, 0, 30); px(s1[0], s1[1], 1, 1, '#fff7d6'); px(s2[0], s2[1], 1, 1, '#fff7d6'); }
  // 額・棚
  poly([P2(0, 1.0, 26), P2(0, 1.8, 26), P2(0, 1.8, 40), P2(0, 1.0, 40)], '#7b4f2a', OUTLINE);
  poly([P2(0, 1.1, 28), P2(0, 1.7, 28), P2(0, 1.7, 38), P2(0, 1.1, 38)], '#9fd0e8');
  poly([P2(0, 1.1, 28), P2(0, 1.7, 28), P2(0, 1.4, 34)], '#5a9e5a');
  poly([P2(0.6, 0, 30), P2(1.8, 0, 30), P2(1.8, 0, 28), P2(0.6, 0, 28)], '#8a5a33', OUTLINE);
  const pot = P2(0.9, 0, 30); px(pot[0] - 2, pot[1] - 5, 5, 5, '#c0603a'); circle(pot[0], pot[1] - 8, 4, '#4f9e4f');
  const bk = P2(1.5, 0, 30); px(bk[0] - 4, bk[1] - 8, 2, 8, '#3b6fd9'); px(bk[0] - 2, bk[1] - 7, 2, 7, '#e2465a'); px(bk[0], bk[1] - 8, 2, 8, '#ffd84a');
  // 床
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    poly([P2(x, y), P2(x + 1, y), P2(x + 1, y + 1), P2(x, y + 1)], (x + y) % 2 ? '#d6ab78' : '#cda06c', '#b0875a');
    line(lerp(P2(x, y), P2(x, y + 1), 0.5), lerp(P2(x + 1, y), P2(x + 1, y + 1), 0.5), 'rgba(0,0,0,.06)');
  }
  if (UI.tod !== 'night') poly([P2(2.3, 0), P2(3.5, 0), P2(3.9, 1.6), P2(2.7, 1.6)], UI.tod === 'morning' ? 'rgba(255,200,140,.22)' : 'rgba(255,255,220,.18)');
  poly([P2(1.25, 1.25), P2(2.75, 1.25), P2(2.75, 2.75), P2(1.25, 2.75)], '#b8504a');
  poly([P2(1.4, 1.4), P2(2.6, 1.4), P2(2.6, 2.6), P2(1.4, 2.6)], '#d9735f');
  poly([P2(1.75, 1.75), P2(2.25, 1.75), P2(2.25, 2.25), P2(1.75, 2.25)], '#f2c46b');
  if (UI.placing || UI.moving) {
    const a = (Math.sin(UI.tick / 12) + 1) / 2;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      if (S.furniture.some(f => f.x === x && f.y === y)) continue;
      poly([P2(x + 0.1, y + 0.1), P2(x + 0.9, y + 0.1), P2(x + 0.9, y + 0.9), P2(x + 0.1, y + 0.9)], `rgba(255,255,200,${0.22 + a * 0.22})`, '#fff6c0');
    }
  }
  poly([P2(1.6, 4), P2(2.6, 4), P2(2.6, 4.3), P2(1.6, 4.3)], '#6b4a2f');
  const items = [];
  for (const f of S.furniture) if (f.x >= 0) items.push({ k: f.x + f.y + 1, draw: () => drawChair(f) });
  for (const e of UI.ents) if (e.view === 'house') items.push({ k: e.x + e.y + (e.sit ? 0.05 : 0), draw: () => { const [sx, sy] = entScreen(e); drawEnt(e, sx, sy - (e.sit ? 6 : 0), 2); } });
  items.sort((a, b) => a.k - b.k).forEach(i => i.draw());
  if (UI.tod === 'night') { ctx.fillStyle = 'rgba(30,30,80,.25)'; ctx.fillRect(0, 0, LW, LH); }
}
function drawChair(f) {
  const [cx, cy] = P2(f.x + 0.5, f.y + 0.5);
  const sel = UI.moving === f.id;
  const wood = sel ? '#f1c96a' : '#9a6538', dark = '#5e3b20', light = '#c08850';
  ellipse(cx, cy, 12, 4, 'rgba(0,0,0,.2)');
  px(cx - 9, cy - 11, 2, 11, dark); px(cx + 7, cy - 11, 2, 11, dark); px(cx - 3, cy - 7, 2, 9, dark); px(cx + 3, cy - 7, 2, 9, dark);
  poly([[cx - 11, cy - 12], [cx, cy - 18], [cx + 11, cy - 12], [cx, cy - 6]], light, OUTLINE);
  poly([[cx - 11, cy - 12], [cx, cy - 6], [cx, cy - 4], [cx - 11, cy - 10]], dark);
  poly([[cx - 11, cy - 12], [cx, cy - 18], [cx, cy - 40], [cx - 11, cy - 34]], wood, OUTLINE);
  line([cx - 9, cy - 31], [cx - 2, cy - 35], 'rgba(255,255,255,.3)');
  line([cx - 9, cy - 24], [cx - 2, cy - 28], 'rgba(0,0,0,.2)');
  if (f.mark === '背もたれの節') { px(cx - 7, cy - 28, 3, 3, '#3e230f'); px(cx - 6, cy - 27, 1, 1, '#7a4a25'); }
  else { const sx = cx - 6, sy = cy - 27; px(sx, sy - 2, 1, 5, '#ffd54a'); px(sx - 2, sy, 5, 1, '#ffd54a'); px(sx - 1, sy - 1, 3, 3, '#ffe98a'); }
}

/* ================= 配信の画面（スマホの中） ================= */
const pcv = document.getElementById('pcv');
const pctx = pcv ? pcv.getContext('2d') : null;
function drawPhoneScreen() {
  if (!UI.stream || !pctx) return;
  const st = UI.stream, W = pcv.width, H = pcv.height, x = pctx, G = Math.round(H * 0.64);
  x.imageSmoothingEnabled = false;
  const r = (a, b, w, h, c) => { x.fillStyle = c; x.fillRect(Math.round(a), Math.round(b), w, h); };
  const bg = { 部屋: ['#f3dfbd', '#caa06c'], 冒険: ['#bfe3f2', '#5f9e4c'], 料理: ['#fbe8d0', '#d9a066'], 町づくり: ['#a8dcf0', '#8fd067'] }[st.theme] || ['#ddd', '#bbb'];
  r(0, 0, W, H, bg[0]); r(0, G, W, H - G, bg[1]);
  if (st.theme === '冒険') for (let i = 0; i < 6; i++) { r(i * 20 + 6, G - 18, 3, 18, '#6b4526'); x.fillStyle = i % 2 ? '#2f6b3e' : '#377a45'; x.beginPath(); x.arc(i * 20 + 7, G - 22, 10, 0, 7); x.fill(); }
  if (st.theme === '部屋') { r(W - 30, 10, 20, 24, '#6b4f36'); r(W - 28, 12, 16, 20, '#2c3a6b'); r(W - 24, 16, 1, 1, '#fff7d6'); r(0, G - 3, W, 3, '#a5784d'); }
  if (st.theme === '料理') { r(6, G - 22, 44, 22, '#8a5a33'); r(14, G - 32, 22, 10, '#4b4b55'); r(18, G - 38, 2, 5, 'rgba(255,255,255,.6)'); r(26, G - 40, 2, 7, 'rgba(255,255,255,.6)'); }
  if (st.theme === '町づくり') for (let i = 0; i < 7; i++) { r(i * 16 + 4, G + 10, 2, 6, '#3f8a3a'); r(i * 16 + 2, G + 8, 6, 3, '#6cc04f'); }
  const sx = Math.round(W * 0.7);
  if (st.show && st.show.startsWith('chair')) {
    const f = furn(st.show);
    r(sx, G - 2, 20, 4, '#c08850'); r(sx, G - 30, 4, 30, '#9a6538'); r(sx + 17, G + 2, 3, 12, '#5e3b20'); r(sx, G + 2, 3, 12, '#5e3b20');
    r(sx, G - 30, 4, 1, OUTLINE); if (f && f.mark === '背もたれの節') r(sx + 1, G - 20, 3, 3, '#3e230f'); else { r(sx, G - 21, 4, 1, '#ffd54a'); r(sx + 1, G - 22, 1, 3, '#ffd54a'); }
  }
  if (st.show === 'footprints') for (let i = 0; i < 4; i++) { const fx = sx - 8 + i * 9, fy = G + 14 + (i % 2) * 6; r(fx, fy, 6, 4, '#2a4a24'); r(fx, fy - 3, 2, 2, '#2a4a24'); r(fx + 4, fy - 3, 2, 2, '#2a4a24'); }
  if (st.show === 'deer') { r(sx - 4, G - 16, 22, 12, '#b98552'); r(sx + 14, G - 26, 8, 10, '#b98552'); r(sx + 15, G - 32, 1, 6, '#6b4526'); r(sx + 20, G - 32, 1, 6, '#6b4526'); r(sx - 2, G - 4, 3, 10, '#8a5a33'); r(sx + 14, G - 4, 3, 10, '#8a5a33'); r(sx + 1, G - 4, 4, 3, '#ffffff'); }
  if (st.show === 'soup') { x.fillStyle = '#e8d9b0'; x.beginPath(); x.arc(sx + 8, G + 2, 11, 0, Math.PI); x.fill(); r(sx - 3, G, 22, 3, '#c78a3a'); r(sx + 4, G - 6, 2, 4, 'rgba(255,255,255,.7)'); }
  if (st.show === 'field') for (let i = 0; i < 3; i++) { r(sx - 6 + i * 10, G + 4, 6, 6, '#e07a3a'); r(sx - 4 + i * 10, G, 2, 4, '#4f9a3a'); }
  const img = sprite(st.residentId, 'stand'), s = 4, bob = Math.floor(UI.tick / 30) % 2;
  x.fillStyle = 'rgba(0,0,0,.2)'; x.beginPath(); x.ellipse(W * 0.34, G + 18, 22, 6, 0, 0, 7); x.fill();
  x.drawImage(img, Math.round(W * 0.34 - SPR.w * s / 2), Math.round(G + 18 - SPR.h * s + 2 * s - bob), SPR.w * s, SPR.h * s);
  const now = performance.now();
  for (const hrt of st.hearts) {
    const t = (now - hrt.t0) / 1600; if (t > 1 || t < 0) continue;
    const hx = W - 14 + Math.sin(t * 8 + hrt.ph) * 5, hy = H * 0.9 - t * H * 0.7;
    x.globalAlpha = 1 - t; r(hx - 3, hy, 3, 3, hrt.c); r(hx + 1, hy, 3, 3, hrt.c); r(hx - 2, hy + 3, 5, 2, hrt.c); r(hx - 1, hy + 5, 3, 1, hrt.c); r(hx, hy + 6, 1, 1, hrt.c); x.globalAlpha = 1;
  }
  st.hearts = st.hearts.filter(h => now - h.t0 < 1600);
}
function streamHeart(color) { if (UI.stream) UI.stream.hearts.push({ t0: performance.now(), ph: Math.random() * 6, c: color || '#ff6b8a' }); }

/* ================= 吹き出し・名札・数字（HTML） ================= */
const overlayEls = new Map();
function setOverlay(items) {
  const keep = new Set();
  for (const it of items) {
    keep.add(it.key);
    let el = overlayEls.get(it.key);
    if (!el) { el = document.createElement('div'); overlayEls.set(it.key, el); overlayEl.appendChild(el); }
    if (el.className !== it.cls) el.className = it.cls;
    if (el._html !== it.html) { el.innerHTML = it.html; el._html = it.html; }
    if (it.style !== undefined && el._style !== it.style) { el.style.cssText = it.style; el._style = it.style; }
    el.style.transform = `translate(${Math.round(it.x)}px, ${Math.round(it.y)}px) translate(-50%, -100%)`;
    el.style.opacity = it.opacity === undefined ? '' : it.opacity;
  }
  for (const [k, el] of overlayEls) if (!keep.has(k)) { el.remove(); overlayEls.delete(k); }
}
function wrap9(text) {
  const chars = Array.from(text);
  const l1 = chars.slice(0, 9).join(''), rest = chars.slice(9);
  if (!rest.length) return [l1];
  return [l1, rest.length > 9 ? rest.slice(0, 8).join('') + '…' : rest.join('')];
}
function overlayItems(now) {
  const items = [];
  if (!UI.bubbles.some(b => b.text) && UI.textQueue.length) {
    const q = UI.textQueue.shift(); UI.bubbles.push({ entId: q.entId, text: q.text, ambient: q.ambient, until: now + (q.ambient ? 3000 : 4200) });
  }
  UI.bubbles = UI.bubbles.filter(b => b.until > now);
  let shown = 0;
  UI.bubbles.forEach((b, i) => {
    const e = UI.ents.find(e => e.id === b.entId);
    if (!e || e.view !== UI.view || shown >= 3 || UI.stream) return;
    shown++;
    const [sx, sy] = entScreen(e);
    const head = e.view === 'house' ? (e.sit ? 42 : 36) : 19;
    const color = e.kind === 'lis' ? lisDef(e.id).color : resDef(e.id).hair;
    const html = b.text ? wrap9(b.text).map(esc).join('<br>') : esc(b.icon);
    items.push({ key: 'b' + b.entId + (b.text ? 't' : 'i' + i), cls: b.text ? 'bub' : 'bub icon', html, style: `border-color:${color}`, x: sx * PX, y: (sy - head) * PX });
  });
  UI.floats = UI.floats.filter(f => now - f.t0 < 1800);
  for (const f of UI.floats) {
    if (now < f.t0 || UI.view !== 'town') continue;
    const t = (now - f.t0) / 1800;
    const [lx, ly] = P(f.wx, f.wy, 22 + t * 26);
    items.push({ key: 'f' + f.t0, cls: 'floatnum' + (f.neg ? ' neg' : ''), html: f.html, x: lx * PX, y: ly * PX, opacity: t < 0.75 ? 1 : (1 - t) * 4 });
  }
  if (UI.view === 'town' && !UI.stream) {
    for (const bd of BUILDINGS) {
      const [lx, ly] = P(bd.x + bd.w / 2, bd.y + bd.h / 2, bd.field ? 4 : bd.H + bd.R + 8);
      items.push({ key: 'n' + bd.id, cls: 'nametag', html: bd.label, style: `--c:${bd.roof || '#6f9e4a'}`, x: lx * PX, y: ly * PX });
    }
    if (UI.concernMark) { const [lx, ly] = P(1.3, 6.3, 28); items.push({ key: 'concern', cls: 'concern', html: '?', x: lx * PX, y: ly * PX }); }
  }
  return items;
}

/* ================= 時間帯の色 ================= */
const STARS = Array.from({ length: 50 }, (_, i) => [hash(i, 3), hash(5, i), hash(i, i + 9)]);
function applyTimeOfDay() {
  if (UI.tod === 'morning') {
    ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(255,160,110,.6)'; ctx.fillRect(0, 0, LW, LH);
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createLinearGradient(0, 0, 0, LH * 0.6); g.addColorStop(0, 'rgba(255,214,170,.32)'); g.addColorStop(1, 'rgba(255,214,170,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, LW, LH * 0.6);
  } else if (UI.tod === 'night') {
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#3d4a92'; ctx.fillRect(0, 0, LW, LH);
    ctx.globalCompositeOperation = 'source-over';
    for (const [sx, sy, tw] of STARS) if ((UI.tick + tw * 100) % 90 > 12) px(sx * LW, sy * LH * 0.4, 1, 1, '#fff7d6');
    ctx.globalCompositeOperation = 'lighter';
    for (const q of UI.lights) poly(q, 'rgba(255,190,80,.85)');
    for (const [lx, ly] of UI.lamps) {
      const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, 26); g.addColorStop(0, 'rgba(255,200,110,.5)'); g.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = g; ctx.fillRect(lx - 26, ly - 26, 52, 52);
    }
    for (const q of UI.lights) { const c = lerp(q[0], q[2], 0.5); const g = ctx.createRadialGradient(c[0], c[1], 1, c[0], c[1], 18); g.addColorStop(0, 'rgba(255,190,90,.3)'); g.addColorStop(1, 'rgba(255,190,90,0)'); ctx.fillStyle = g; ctx.fillRect(c[0] - 18, c[1] - 18, 36, 36); }
    ctx.globalCompositeOperation = 'source-over';
    if (UI.towerTop) px(UI.towerTop[0] - 1, UI.towerTop[1] - 2, 3, 3, UI.towerBlink);
  }
}

/* ================= 毎フレーム ================= */
function frame(now) {
  UI.tick++;
  for (const e of UI.ents) {
    const dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy);
    const sp = e.view === 'house' ? 0.035 : e.scripted ? 0.045 : 0.022;
    if (d > sp) { e.x += dx / d * sp; e.y += dy / d * sp; e.walking = true; if (Math.abs(dx - dy) > 0.01) e.flip = (dx - dy) < 0; }
    else {
      e.x = e.tx; e.y = e.ty; e.walking = false;
      if (e.scripted) { e.scripted = false; e.hold = now + e.stay; e.dir = null; }
      else if (e.view === 'town' && !e.sit) wanderStep(e, now);
    }
  }
  if (cam.target && !drag) { const step = d => Math.round(d * 0.08) || Math.sign(d); const bx = cam.ox, by = cam.oy; cam.ox += step(cam.target[0] - cam.ox); cam.oy += step(cam.target[1] - cam.oy); clampCam(); if ((cam.ox === bx && cam.oy === by) || (cam.ox === cam.target[0] && cam.oy === cam.target[1])) cam.target = null; }
  stepCritters();
  UI.lights = []; UI.lamps = [];
  if (UI.view === 'house') drawHouse();
  else drawTown();
  drawParticles();
  if (UI.view === 'town') applyTimeOfDay();
  drawPhoneScreen();
  setOverlay(overlayItems(now));
  document.getElementById('draghint').hidden = UI.view !== 'town' || !!UI.stream;
  requestAnimationFrame(frame);
}
const OUT = 8;   // 町の外側に描く森の幅（マス）
function nearRoad(x, y) { return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tileKind(x + dx, y + dy) === 'path'); }
function onScreen(x, y) { const [sx, sy] = P(x + 0.5, y + 0.5); return sx > -24 && sx < LW + 24 && sy > -12 && sy < LH + 40; }
function drawTown() {
  ctx.fillStyle = '#558f45'; ctx.fillRect(0, 0, LW, LH);
  const objs = [];
  for (let y = -OUT; y < N + OUT; y++) for (let x = -OUT; x < N + OUT; x++) {
    if (!onScreen(x, y)) continue;
    drawTile(x, y);
    const k = tileKind(x, y);
    if (k === 'forest' || (k === 'outer' && hash(x + 31, y + 17) < 0.62 && !nearRoad(x, y))) objs.push({ k: x + y + 1, d: () => drawTree(x, y) });
    else if (k === 'rock' || (k === 'outer' && hash(x + 31, y + 17) > 0.97)) objs.push({ k: x + y + 1, d: () => drawRock(x, y) });
  }
  for (const b of BUILDINGS) objs.push({ k: b.field ? b.x + b.y + 0.5 : b.x + b.w / 2 + b.y + b.h / 2, d: () => drawBuilding(b) });
  for (const f of FENCES) objs.push({ k: (f[0] + f[2]) / 2 + (f[1] + f[3]) / 2 - 0.1, d: () => drawFenceSeg(...f) });
  for (const p of PROPS) objs.push({ k: p.x + p.y, d: () => drawProp(p) });
  for (const c of CRITTERS) objs.push({ k: c.k === 'fly' ? 99 : c.x + c.y, d: () => drawCritter(c) });
  objs.push({ k: TOWER.x + TOWER.y, d: drawTower });
  for (const e of UI.ents) if (e.view === 'town') objs.push({ k: e.x + e.y, d: () => { const [sx, sy] = P(e.x, e.y); drawEnt(e, sx, sy, 1); } });
  objs.sort((a, b) => a.k - b.k).forEach(o => o.d());
  if (UI.tod !== 'night') for (let i = 0; i < 3; i++) {   // 流れる雲の影
    const span = LW + 260, cx = ((UI.tick * 0.12 + i * 190) % span) - 130, cy = LH * (0.18 + i * 0.3);
    for (const [ox, oy, rx, ry] of [[0, 0, 46, 14], [-30, 6, 30, 10], [34, 5, 28, 9]]) ellipse(cx + ox, cy + oy, rx, ry, 'rgba(20,50,30,.07)');
  }
}

/* ================= 中央のお知らせ（時間の切り替わり） ================= */
let splashTimer = null, splashTimer2 = null;
function splash(title, sub, kind) {
  const el = document.getElementById('splash');
  el.innerHTML = `<div class="sp-icon">${icon64(kind === 'night' ? 'moon' : kind === 'title' ? 'flower' : 'sun')}</div><div class="sp-title">${title}</div>${sub ? `<div class="sp-sub">${sub}</div>` : ''}`;
  el.className = 'show ' + (kind || '');
  el.hidden = false;
  clearTimeout(splashTimer); clearTimeout(splashTimer2);
  splashTimer = setTimeout(() => { el.className = 'hide ' + (kind || ''); splashTimer2 = setTimeout(() => { el.hidden = true; }, 400); }, kind === 'title' ? 2300 : 1500);
}

/* ================= 操作：ドラッグで町を動かす、タップで家具を置く ================= */
let drag = null;
cv.addEventListener('pointerdown', ev => { cam.target = null; drag = { x: ev.clientX, y: ev.clientY, ox: cam.ox, oy: cam.oy, moved: false }; cv.setPointerCapture(ev.pointerId); });
cv.addEventListener('pointermove', ev => {
  if (!drag || UI.view !== 'town') return;
  const dx = (ev.clientX - drag.x) / PX, dy = (ev.clientY - drag.y) / PX;
  if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
  if (drag.moved) { document.getElementById('draghint').classList.add('gone'); cam.ox = Math.round(drag.ox + dx); cam.oy = Math.round(drag.oy + dy); clampCam(); }
});
cv.addEventListener('pointerup', ev => { const d = drag; drag = null; if (!d || d.moved) return; onTap(ev); });
function onTap(ev) {
  if (UI.view !== 'house' || !(UI.placing || UI.moving)) return;
  const r = cv.getBoundingClientRect();
  const lx = (ev.clientX - r.left) / PX, ly = (ev.clientY - r.top) / PX;
  const u = (lx - hox) / (RW / 2), v = (ly - hoy) / (RH / 2);
  const cx = Math.floor((u + v) / 2), cy = Math.floor((v - u) / 2);
  if (cx < 0 || cy < 0 || cx > 3 || cy > 3) return;
  houseCellTapped(cx, cy);
}
