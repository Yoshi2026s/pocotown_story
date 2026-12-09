'use strict';

function frontierTerrain(x,y) {
  const r = regionAt(x,y);
  if (!r) return 'outer';
  const u = x - r.x, v = y - r.y;
  if (u === 0 || v === 0) return 'path';
  if (Math.abs(u) <= 2 && Math.abs(v) <= 2) return 'grass';
  if ((r.id === 'lake' || r.id === 'cedar' || r.id === 'meadow') && v > 1 && Math.abs(u + Math.round(Math.sin(v * 0.6))) >= 3) return 'water';
  const seed = hash(x + 41,y + 63);
  if (r.fit === 'quarry') return seed < 0.24 ? 'rock' : 'heath';
  if (r.fit === 'mill') return seed < 0.44 ? 'forest' : 'grass';
  return seed < 0.13 ? 'forest' : 'meadow';
}

function visibleValleyBounds() {
  // 四隅を地面へ逆投影する。背の高い樹木が下端で消えない分も含める。
  const corners = [[-32,-20],[LW+32,-20],[-32,LH+50],[LW+32,LH+50]].map(([x,y]) => worldPoint(x,y));
  const axis = i => [Math.max(MAP_MIN-OUT,Math.floor(Math.min(...corners.map(p=>p[i])))-1),
    Math.min(MAP_MAX+OUT,Math.ceil(Math.max(...corners.map(p=>p[i])))+1)];
  return [axis(0),axis(1)];
}

function drawDistrictSite(r,p) {
  const x = r.x + 0.65, y = r.y + 0.55;
  const [cx, cy] = P(x+0.5,y+0.5);
  if (!p) {
    isoBox(x,y,0.15,0.18,0,9,'#edc685','#845e3b','#624127',OUTLINE);
    px(cx-3,cy-15,10,5,'#75472b'); px(cx-2,cy-14,8,3,'#f4d58c');
    return;
  }
  if (p.kind === 'orchard') {
    isoBox(x,y,1.8,1.7,0,2,'#ad854d','#785b38','#69492e',OUTLINE);
    for (const [tx,ty] of [[0.3,0.4],[1.25,0.45],[0.4,1.25],[1.28,1.24]]) {
      const [a,b] = P(x+tx,y+ty,2);
      px(a-1,b-8,3,8,'#805633'); circle(a,b-11,6,'#386b43'); circle(a-1,b-13,5,'#659348');
      px(a-3,b-13,2,2,'#ef8261'); px(a+1,b-10,2,2,'#ffd16d');
    }
  } else if (p.kind === 'mill') {
    isoBox(x,y,1.65,1.2,0,11,'#cf9965','#aa7649','#805539',OUTLINE);
    const a=P(x-0.13,y-0.12,11), b=P(x+0.82,y-0.12,20), c=P(x+0.82,y+1.32,20), d=P(x-0.13,y+1.32,11);
    poly([a,b,c,d],'#57958b',OUTLINE);
    poly([b,P(x+1.8,y-0.12,11),P(x+1.8,y+1.32,11),c],'#396f70',OUTLINE);
    // 羽目板・採光窓とベルト駆動の丸鋸。
    for (const t of [0.1,0.43,0.76,1.09,1.42]) line(P(x+t,y+1.21,0),P(x+t,y+1.21,10),'#8e603b');
    poly([P(x+0.15,y+1.22,1),P(x+0.6,y+1.22,1),P(x+0.6,y+1.22,9),P(x+0.15,y+1.22,9)],'#644830',OUTLINE);
    poly([P(x+0.81,y+1.22,4),P(x+1.3,y+1.22,4),P(x+1.3,y+1.22,9),P(x+0.81,y+1.22,9)],'#c8e5d2',OUTLINE);
    for (const t of [0.15,0.5,0.85,1.2]) line(P(x+0.83,y+t,20),P(x+1.8,y+t,11),'#6a9390');
    const [wx,wy]=P(x+1.7,y+0.82,4);
    circle(wx,wy,4,'#433f35');circle(wx,wy,3,'#a9b3aa');
    const spin=UI.tick/15;line([wx-Math.cos(spin)*3,wy-Math.sin(spin)*3],[wx+Math.cos(spin)*3,wy+Math.sin(spin)*3],'#526963');
    for(let i=0;i<3;i++) isoBox(x+0.18,y+1.36+i*0.13,1.1,0.12,0,3,'#e5b675','#ac7648','#654629',OUTLINE);
  } else {
    isoBox(x,y,1.8,1.6,0,3,'#b1b5b0','#82898c','#5f6976',OUTLINE);
    for(let i=0;i<3;i++) isoBox(x+0.35+i*0.36,y+0.32,0.45,0.7,3,7-i,'#ced5d2','#99a6ae','#778491',OUTLINE);
    px(cx-6,cy-20,3,19,'#775831'); px(cx-8,cy-20,22,3,'#c59657'); px(cx+11,cy-17,1,11,'#525b67');
    px(cx+9,cy-7,4,3,'#505b67');
  }
  if (p.level >= 2) {
    isoBox(x+1.8,y+0.4,0.55,0.55,0,4,'#cfab6e','#a27e4d','#815e3b',OUTLINE);
    if (p.level === 3) isoBox(x+1.8,y+0.4,0.5,0.5,4,4,'#edd192','#b58d56','#815e3b',OUTLINE);
  }
  for (let i=0;i<p.level;i++) px(cx-5+i*4,cy+5,3,2,'#ffe499');
}

function drawTradeCart(r) {
  const t = (Math.sin(UI.tick / 110) + 1) * 2.2 - 2.2;
  const [x,y] = P(r.x + t, r.y + 0.5);
  ellipse(x,y,6,2,'rgba(0,0,0,.2)');
  px(x-5,y-7,10,5,'#79502f'); px(x-4,y-6,8,2,'#d1a663');
  px(x-3,y-9,6,2,INDUSTRIES[S.frontier.plots[r.id].kind].color);
  circle(x-3,y-1,2,OUTLINE); circle(x+3,y-1,2,OUTLINE);
}
function drawValleyFair() {
  const [x,y]=P(6.5,9.5);
  for (const dx of [-13,12]) { px(x+dx,y-20,2,20,'#774f35'); px(x+dx,y-22,3,3,'#eabf60'); }
  line([x-12,y-18],[x+13,y-17],'#674d33');
  for(let i=0;i<5;i++) tri(x-9+i*5,y-18,2,4,i%2?'#df9b42':'#c85653');
}
function paintValleyAtlas(canvas,state) {
  // 地区ボタンの下に同じ地形を上空から描く。海岸線・街道・町の建物を現地と共有する。
  const c = canvas.getContext('2d'), s = 5;
  canvas.width = canvas.height = REGION_SIZE*3*s;
  const colors = { water:'#75b6c4', path:'#e1c18a', grass:'#9eb579', forest:'#668e66', rock:'#8d98a3', heath:'#a7a99b', outer:'#728c67', meadow:'#bfbe7d' };
  for(let y=MAP_MIN;y<=MAP_MAX;y++) for(let x=MAP_MIN;x<=MAP_MAX;x++) {
    const a=(x-MAP_MIN)*s,b=(y-MAP_MIN)*s,k=tileKind(x,y);
    c.fillStyle=colors[k]; c.fillRect(a,b,s,s);
    if(k==='forest') {c.fillStyle='#436e54';c.fillRect(a+1,b+2,3,2);c.fillRect(a+2,b,1,2);}
    if(k==='rock') {c.fillStyle='#687887';c.fillRect(a+1,b+2,3,2);c.fillStyle='#d1d1b8';c.fillRect(a+1,b+1,2,1);}
    if(k==='water' && hash(x+25,y+27)<0.25) {c.fillStyle='#add6d7';c.fillRect(a+1,b+2,3,1);}
    if(k==='meadow' && hash(x,y)<0.28) {c.fillStyle='#e4d796';c.fillRect(a+1,b+2,2,1);}
  }
  for(const b of BUILDINGS) {
    c.fillStyle=b.roof||'#697c40';c.fillRect((b.x-MAP_MIN)*s,(b.y-MAP_MIN)*s,b.w*s,b.h*s);
  }
  for(const [id,p] of Object.entries(state.frontier.plots)) {
    const r=REGION_BY_ID[id],x=(r.x-MAP_MIN)*s,y=(r.y-MAP_MIN)*s;
    c.fillStyle='#344832';c.fillRect(x-5,y-5,11,9);
    c.fillStyle=INDUSTRIES[p.kind].color;c.fillRect(x-4,y-4,9,5);
    c.fillStyle='#f9dfa9';c.fillRect(x-3,y+1,7,3);
  }
}
