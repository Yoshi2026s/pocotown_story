'use strict';
/* ポコタウン物語 試作 — 描画：吹き出し・名札・時間帯の色・毎フレームの処理・町の操作 */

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
    for (const r of VALLEY_REGIONS) if (r.id !== 'town' && onScreen(r.x,r.y)) {
      const [lx,ly] = P(r.x+1.2,r.y+1.2,25), p = S.frontier.plots[r.id];
      items.push({ key: 'region-'+r.id, cls: 'nametag', html: p ? INDUSTRIES[p.kind].name+' Lv.'+p.level : r.name, x: lx*PX, y: ly*PX });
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
  if (valleyDialog.open) { requestAnimationFrame(frame); return; }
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
  const mapIsVisible = UI.view === 'town' && !UI.stream;
  document.getElementById('map-tools').hidden = !mapIsVisible;
  if (mapIsVisible) document.getElementById('map-home').hidden = regionAt(...worldPoint(LW/2,LH/2))?.id === 'town';
  document.getElementById('draghint').hidden = UI.view !== 'town' || !!UI.stream;
  requestAnimationFrame(frame);
}
const OUT = 8;   // 町の外側に描く森の幅（マス）
function nearRoad(x, y) { return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tileKind(x + dx, y + dy) === 'path'); }
function onScreen(x, y) { const [sx, sy] = P(x + 0.5, y + 0.5); return sx > -24 && sx < LW + 24 && sy > -12 && sy < LH + 40; }
function drawTown() {
  ctx.fillStyle = '#558f45'; ctx.fillRect(0, 0, LW, LH);
  const objs = [];
  const [[x0,x1],[y0,y1]] = visibleValleyBounds();
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!onScreen(x, y)) continue;
    drawTile(x, y);
    const k = tileKind(x, y);
    if (k === 'forest' || (k === 'outer' && hash(x + 31, y + 17) < 0.62 && !nearRoad(x, y))) objs.push({ k: x + y + 1, d: () => drawTree(x, y) });
    else if (k === 'rock' || (k === 'outer' && hash(x + 31, y + 17) > 0.97)) objs.push({ k: x + y + 1, d: () => drawRock(x, y) });
  }
  for (const r of VALLEY_REGIONS) if (r.id !== 'town' && onScreen(r.x,r.y)) {
    objs.push({ k: r.x + r.y + 2.8, d: () => drawDistrictSite(r,S.frontier.plots[r.id]) });
    if (S.frontier.plots[r.id]) objs.push({ k: r.x + r.y + 0.5, d: () => drawTradeCart(r) });
  }
  if (S.frontier.fair) objs.push({ k: 16, d: drawValleyFair });
  for (const b of BUILDINGS) objs.push({ k: b.field ? b.x + b.y + 0.5 : b.x + b.w / 2 + b.y + b.h / 2, d: () => drawBuilding(b) });
  for (const f of FENCES) objs.push({ k: (f[0] + f[2]) / 2 + (f[1] + f[3]) / 2 - 0.1, d: () => drawFenceSeg(...f) });
  if (S.economy.project) objs.push({ k: TOWN_PROJECT_TILE.x + TOWN_PROJECT_TILE.y + 0.9, d: () => drawTownProject(S.economy.project) });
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
cv.addEventListener('pointerdown', ev => { if (drag || !ev.isPrimary) return; cam.target = null; drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, ox: cam.ox, oy: cam.oy, moved: false }; cv.setPointerCapture(ev.pointerId); });
cv.addEventListener('pointermove', ev => {
  if (!drag || drag.id !== ev.pointerId || UI.view !== 'town') return;
  const dx = (ev.clientX - drag.x) / PX, dy = (ev.clientY - drag.y) / PX;
  if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
  if (drag.moved) { document.getElementById('draghint').classList.add('gone'); cam.ox = Math.round(drag.ox + dx); cam.oy = Math.round(drag.oy + dy); clampCam(); }
});
const cancelMapDrag = () => { drag = null; };
for (const type of ['pointercancel','lostpointercapture']) cv.addEventListener(type,cancelMapDrag);
window.addEventListener('blur',cancelMapDrag);
document.addEventListener('visibilitychange',cancelMapDrag);
cv.addEventListener('pointerup', ev => { if (drag?.id !== ev.pointerId) return; const d = drag; drag = null; if (!d || d.moved) return; onTap(ev); });
function onTap(ev) {
  if (UI.view === 'town' && !UI.stream) {
    const rect = cv.getBoundingClientRect();
    const [x,y] = worldPoint((ev.clientX-rect.left)/PX,(ev.clientY-rect.top)/PX);
    const region = regionAt(x,y);
    if (region && region.id !== 'town') openValley(region.id);
    return;
  }
  if (UI.view !== 'house' || !(UI.placing || UI.moving)) return;
  const r = cv.getBoundingClientRect();
  const lx = (ev.clientX - r.left) / PX, ly = (ev.clientY - r.top) / PX;
  const u = (lx - hox) / (RW / 2), v = (ly - hoy) / (RH / 2);
  const cx = Math.floor((u + v) / 2), cy = Math.floor((v - u) / 2);
  if (cx < 0 || cy < 0 || cx > 3 || cy > 3) return;
  houseCellTapped(cx, cy);
}
