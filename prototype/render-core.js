'use strict';
/* ポコタウン物語 試作 — 描画：キャンバス・カメラ・描画用の状態・住人の散歩 */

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
function worldPoint(lx,ly) {
  const u = (lx - cam.ox) / (TW / 2), v = (ly - cam.oy) / (TH / 2);
  return [(u + v) / 2, (v - u) / 2];
}
function clampCam() {
  const [x,y] = worldPoint(LW / 2,LH / 2);
  const bound = v => Math.max(MAP_MIN + 0.5,Math.min(MAP_MAX + 0.5,v));
  if (bound(x) !== x || bound(y) !== y) centerCam(bound(x),bound(y));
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
  if (S.economy.project && x === TOWN_PROJECT_TILE.x && y === TOWN_PROJECT_TILE.y) return false;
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

