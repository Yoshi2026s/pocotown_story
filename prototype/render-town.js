'use strict';
/* ポコタウン物語 試作 — 描画：町（地面・木・小物・建物・動物・人物） */

/* ================= 町の地面 ================= */
const GRASS = ['#8fd067', '#89c862'], GRASS_HI = '#a9e07f', DARK_GRASS = ['#5f9e4c', '#589646'];
function drawTile(x, y) {
  const k = tileKind(x, y);
  const a = P(x, y), b = P(x + 1, y), c = P(x + 1, y + 1), d = P(x, y + 1);
  const odd = (x + y) & 1;
  const [cx, cy] = P(x + 0.5, y + 0.5);
  if (k === 'heath' || k === 'meadow') {
    const meadow = k === 'meadow';
    poly([a,b,c,d],meadow ? (odd ? '#b6c875' : '#adbf6e') : (odd ? '#b1b2a0' : '#a8ad9a'));
    if (hash(x,y) < 0.38) { px(cx-3,cy-1,2,2,meadow ? '#f7d87b' : '#858e86'); px(cx+2,cy,2,1,meadow ? '#fff1c0' : '#d9d6c0'); }
    return;
  }
  if (k === 'water') {
    poly([a, b, c, d], odd ? '#4aa3d8' : '#459bd0');
    const t = (UI.tick / 20 + x * 1.7 + y) % 6;
    if (t < 3) px(cx - 6 + t * 2, cy - 1, 4, 1, '#bfe6fa');
    if (tileKind(x, y - 1) !== 'water') line(a, b, '#e9d9a3');
    if (tileKind(x + 1, y) !== 'water') line(b, c, '#e9d9a3');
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
// 空き地の屋台と作業台。天幕・野菜籠／万力・材木を別々に描く。
function drawTownProject(kind) {
  const x = TOWN_PROJECT_TILE.x + 0.03, y = TOWN_PROJECT_TILE.y + 0.08;
  isoBox(x, y, 0.94, 0.55, 0, 6, '#dda95f', '#93613a', '#734728', OUTLINE);
  if (kind === 'market') {
    for (const dx of [0.06, 0.86]) isoBox(x + dx, y + 0.03, 0.06, 0.07, 6, 12, '#c99858', '#885233', '#77482b');
    for (let i = 0; i < 5; i++) {
      const color = i % 2 ? '#fff2bf' : '#c75038';
      isoBox(x - 0.07 + i * 0.22, y - 0.05, 0.22, 0.74, 17, 2, color, color, '#8b4935', OUTLINE);
    }
    for (let i = 0; i < 5; i++) { const [cx, cy] = P(x + 0.13 + i * 0.15, y + 0.4, 7); circle(cx, cy, 2, i % 2 ? '#7a9c3a' : '#de7942'); }
  } else {
    isoBox(x - 0.06, y - 0.06, 1.08, 0.67, 6, 2, '#efbf78', '#ad7846', '#926339', OUTLINE);
    isoBox(x + 0.09, y + 0.23, 0.24, 0.26, 8, 4, '#9bb3b3', '#526d72', '#354c58', OUTLINE);
    for (let i = 0; i < 3; i++) isoBox(x + 0.46, y + 0.08 + i * 0.12, 0.46, 0.09, 8, 2, '#eac692', '#b07844', '#784725');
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

