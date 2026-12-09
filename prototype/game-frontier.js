'use strict';

// 座標と地区は保存しない。旧市街は以前と同じ 0..11 にある。
const MAP_MIN = -12, MAP_MAX = 23, REGION_SIZE = 12;
const VALLEY_REGIONS = [
  { id: 'apricot', name: '杏の高原', fit: 'orchard' },
  { id: 'birch', name: '白樺の森', fit: 'mill' },
  { id: 'slate', name: '青石の峰', fit: 'quarry' },
  { id: 'grove', name: '木霊の林', fit: 'mill' },
  { id: 'town', name: '雪解けの町', fit: null },
  { id: 'pass', name: '石切り峠', fit: 'quarry' },
  { id: 'lake', name: 'ほたる湖畔', fit: 'orchard' },
  { id: 'meadow', name: '花風の丘', fit: 'orchard' },
  { id: 'cedar', name: '杉の入江', fit: 'mill' },
].map((r, i) => ({ ...r, col: i % 3, row: Math.floor(i / 3),
  x: MAP_MIN + (i % 3) * REGION_SIZE + 6, y: MAP_MIN + Math.floor(i / 3) * REGION_SIZE + 5 }));
const INDUSTRIES = {
  orchard: { name: '果樹園', goods: '果実箱', partner: 'mill', order: '食堂のジャム仕込み', color: '#b34f38' },
  mill: { name: '製材所', goods: '板材', partner: 'quarry', order: '大工の家具注文', color: '#39765b' },
  quarry: { name: '採石場', goods: '石材', partner: 'orchard', order: '石橋の修繕', color: '#546f91' },
};
const INDUSTRY_IDS = Object.keys(INDUSTRIES);
const REGION_BY_ID = Object.fromEntries(VALLEY_REGIONS.map(r => [r.id, r]));
/** @typedef {{turn:number, plots:Object<string,{kind:string,level:number}>, stock:Object<string,number>, filled:string[], deliveries:number, fair:boolean}} Frontier */
function regionAt(x,y) {
  const col = Math.floor((x - MAP_MIN) / REGION_SIZE), row = Math.floor((y - MAP_MIN) / REGION_SIZE);
  return col >= 0 && col < 3 && row >= 0 && row < 3 ? VALLEY_REGIONS[row * 3 + col] : null;
}

function adjacentRegions(r) {
  return VALLEY_REGIONS.filter(b => Math.abs(r.col - b.col) + Math.abs(r.row - b.row) === 1);
}

function freshFrontier() {
  return { turn: 0, plots: {}, stock: { orchard: 0, mill: 0, quarry: 0 }, filled: [], deliveries: 0, fair: false };
}

function validFrontier(f) {
  const count = n => Number.isSafeInteger(n) && n >= 0;
  return !!f && count(f.turn) && count(f.deliveries) && typeof f.fair === 'boolean' &&
    f.stock && INDUSTRY_IDS.every(k => count(f.stock[k])) &&
    Array.isArray(f.filled) && f.filled.every(k => INDUSTRY_IDS.includes(k)) && new Set(f.filled).size === f.filled.length &&
    f.plots && typeof f.plots === 'object' && !Array.isArray(f.plots) &&
    Object.entries(f.plots).every(([id,p]) => Object.hasOwn(REGION_BY_ID,id) && id !== 'town' && p &&
      INDUSTRY_IDS.includes(p.kind) && Number.isInteger(p.level) && p.level >= 1 && p.level <= 3);
}

function canReach(f,r) {
  return r.id !== 'town' && adjacentRegions(r).some(b => b.id === 'town' || f.plots[b.id]);
}

function plotCost(f,r,kind) {
  const p = f.plots[r.id];
  if (!p) return Object.keys(f.plots).length ? 12 : 0;
  return p.kind === kind ? 10 * p.level : 8;
}

function supplyBonuses(state,r,kind) {
  const items = [];
  if (r.fit === kind) items.push('適地');
  if (adjacentRegions(r).some(b => state.frontier.plots[b.id]?.kind === INDUSTRIES[kind].partner)) items.push('隣接連携');
  if ((kind === 'orchard' && state.economy.project === 'market') || (kind === 'mill' && state.economy.project === 'workshop')) items.push('町の施設');
  return items;
}

function regionYield(state,r,kind,level) {
  return level + supplyBonuses(state,r,kind).length;
}

function warehouseCapacity(f,k) {
  // 転業後も手持ちは残す。容量を上回る間は、その産品の新規入荷だけを止める。
  return 8 + 2 * Object.values(f.plots).filter(p => p.kind === k).reduce((sum,p)=>sum+p.level,0);
}

function cargoIncome(f,goods) {
  const units = Object.values(goods).reduce((sum,n)=>sum+n,0);
  return 2 * Math.min(Object.keys(f.plots).length,units);
}

function nextCargo(state) {
  const goods = { orchard: 0, mill: 0, quarry: 0 };
  for (const [id,p] of Object.entries(state.frontier.plots)) goods[p.kind] += regionYield(state,REGION_BY_ID[id],p.kind,p.level);
  for (const k of INDUSTRY_IDS) goods[k] = Math.min(goods[k],Math.max(0,warehouseCapacity(state.frontier,k) - state.frontier.stock[k]));
  return goods;
}

function settleCargo(state) {
  const f = state.frontier, goods = nextCargo(state);
  for (const k of INDUSTRY_IDS) f.stock[k] += goods[k];
  f.turn++;
  f.filled = [];
  // 船賃は取らず、開拓した地区から定期収入を得る。
  state.res.coin += cargoIncome(f,goods);
}

function cargoOrder(f,k) {
  const featured = INDUSTRY_IDS[(Math.max(1,f.turn) - 1) % INDUSTRY_IDS.length] === k;
  const need = Math.min(5, 2 + Math.floor(f.deliveries / 3));
  return { need, featured, reward: need * ((featured ? 5 : 3) + Number(f.fair)) };
}

function frontierGoal(f) {
  return Object.keys(f.plots).length >= 4 && f.deliveries >= 3 && INDUSTRY_IDS.every(k => Object.values(f.plots).some(p => p.kind === k));
}

function changeFrontier(action,id,kind) {
  // 送信する前に候補の状態を作る。別タブや保存失敗で残高だけが変わることを防ぐ。
  const before = S, old = S.frontier;
  const f = { ...old, plots: { ...old.plots }, stock: { ...old.stock }, filled: [...old.filled] };
  const next = { ...S, res: { ...S.res }, frontier: f };
  const r = REGION_BY_ID[id], p = f.plots[id];
  let message;
  if (action === 'build') {
    if (!r || !canReach(f,r) || !INDUSTRY_IDS.includes(kind) || (p?.kind === kind && p.level === 3)) return '';
    const price = plotCost(f,r,kind);
    // 物語を進めるための町の施設選択分を残す。初めの1地区は残高ゼロから始められる。
    const reserve = S.phase !== 'end' && !S.economy.project ? PROJECT_PRICE : 0;
    if (price > 0 && S.res.coin - price < reserve) return '';
    const level = p ? p.level + Number(p.kind === kind) : 1;
    f.plots[id] = { kind, level };
    next.res.coin -= price;
    message = `${r.name}に${INDUSTRIES[kind].name} Lv.${level}が完成しました。`;
  } else if (action === 'deliver') {
    if (!INDUSTRY_IDS.includes(kind) || !f.turn || f.filled.includes(kind)) return '';
    const order = cargoOrder(f,kind);
    if (f.stock[kind] < order.need) return '';
    f.stock[kind] -= order.need;
    f.filled.push(kind);
    f.deliveries++;
    next.res.coin += order.reward;
    message = `${INDUSTRIES[kind].goods}を納品。売上は${order.reward}コインです。`;
  } else if (action === 'advance') {
    if (S.phase !== 'end' || !Object.keys(f.plots).length) return '';
    settleCargo(next);
    message = `第${f.turn}便が到着。各地区の産品を倉庫に入れました。`;
  } else return '';
  if (!f.fair && frontierGoal(f)) {
    f.fair = true;
    next.res.coin += 30;
    message += ' 谷の物産市を初開催！ お祝い30コイン。';
  }
  S = next;
  if (!save()) { S = before; return '保存できませんでした。画面の保存案内を確認してください。'; }
  updateTop();
  return message;
}
