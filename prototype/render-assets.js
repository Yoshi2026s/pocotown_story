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
ICONS.town = pixIcon(['...oo...', '..oggo..', '.ogGGgo.', 'oggGGggo', '..owwo..', '..owOo..', '..owOo..', '.oooooo.'], { o: '#354633', g: '#59844c', G: '#91bd60', w: '#ffe5ad', O: '#915a35' }, 3);
const TOWN_PROJECT_TILE = { x: 4, y: 9 };
for (const [id, k] of [['btn-town', 'town'], ['btn-journal', 'book'], ['btn-res', 'people'], ['btn-menu', 'gear']]) {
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

