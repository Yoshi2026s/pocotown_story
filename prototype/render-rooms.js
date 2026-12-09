'use strict';
/* ポコタウン物語 試作 — 描画：町長宅の中と、配信の画面（スマホの中） */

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

