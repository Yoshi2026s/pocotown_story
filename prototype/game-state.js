'use strict';
/* ポコタウン物語 試作（2日間の縦切り）
 * 確かめたいこと：前夜の配信を見た常連が、見たものを覚えていて翌朝やって来る。
 * 別の枠を見た常連は、その話をしない。
 */

const SAVE_KEY = 'pocotown_proto_v1';
const LAST_DAY = 2;            // 2日目の夜で終わり、3日目の朝の来訪を見て終了

const RES_DEF = [
  { id: 'mina', name: 'ミナ', role: '料理', color: '#f29b9b', hair: '#7a4a2a', suffix: 'ちゃん' },
  { id: 'soh',  name: 'ソウ', role: '探索', color: '#8fb7e0', hair: '#2d2d2d', suffix: 'くん' },
  { id: 'hal',  name: 'ハル', role: '大工', color: '#c9b27a', hair: '#5b3b1e', suffix: 'さん' },
];
const LIS_DEF = [
  { id: 'momo', name: 'モモ', mark: '赤い帽子', color: '#d9413b', voice: '元気',   likes: ['部屋', '料理'] },
  { id: 'yuu',  name: 'ユウ', mark: '眼鏡',     color: '#3b6fd9', voice: '落ち着き', likes: ['冒険', '町づくり'] },
];
const THEMES = ['部屋', '冒険', '料理', '町づくり'];

const TASKS = {
  wood:  { label: '森で木材を集める' },
  field: { label: '畑の世話' },
  chair: { label: '椅子を作る（木材3）' },
  check: { label: '森の足あとを確かめに行く' },
  rest:  { label: '休む' },
};

/* ---------- 状態 ---------- */
function newState() {
  return {
    v: SAVE_VERSION,
    economy: freshEconomy(),
    frontier: freshFrontier(),
    rev: 0,                // 保存のたびに増える。古いタブからの上書きを止める
    day: 1,
    phase: 'morning',      // morning → day → place → night → broadcast → result → (翌朝) … → end
    res: { food: 10, wood: 5, coin: 100 },
    residents: RES_DEF.map(r => ({ id: r.id, fatigue: 0, task: null })),
    lastTasks: { soh: 'wood', hal: 'chair', mina: 'field' },
    furniture: [],         // {id, kind:'chair', mark, x, y, madeDay, movedDay}
    found: { footprints: false, checked: false },
    concern: null,         // {listenerId, about, sinceDay}
    slots: [],             // 今夜の枠
    episodes: [],          // {id, day, slot, residentId, theme, show}
    listeners: LIS_DEF.map(l => ({ id: l.id, memories: [] })),
    visits: [],            // {day, listenerId, memory, shown, read}
    journal: [],
    dayLog: [],
    choices: [],
    answers: { q1: '', q2: '' },
    q1Done: false,
    broadcastIdx: 0,
    nextFurnitureId: 1,
  };
}
// 保存データがあるのに読めないときは、元のデータを消さないよう、
// 「最初からやり直す」を押すまで保存を止める（初回起動とは区別する）
const SAVE_VERSION = 3;   // 保存データの形の版（形を変えるときは docs/decisions.md の D8 に従う）
let loadBroken = false;
let S = load() || newState();

// 旧版で確実に終えた初日の固定仕事を引き継ぐ。既に置いてある席にはお祝いを再配布しない。
function migrateV1(s) {
  const economy = freshEconomy();
  if (s.day > 1 || !['morning', 'day'].includes(s.phase)) {
    economy.skills.soh.wood = 1;
    economy.skills.mina.field = 1;
    economy.skills.hal.chair = Number(s.furniture.some(f => f.madeDay === 1));
  }
  economy.discoveries = seatDiscoveries(s.furniture);
  return { ...s, v: 2, economy };
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return null; }
  if (!raw) return null;            // 初回起動
  try {
    const s = JSON.parse(raw);
    if (s && s.v === SAVE_VERSION && validState(s) && validEconomy(s.economy) && validFrontier(s.frontier)) return s;
    if (s && (s.v === 1 || s.v === 2) && validState(s)) {
      const v2 = s.v === 1 ? migrateV1(s) : s;
      if (!validEconomy(v2.economy)) throw new Error('移行できない町のデータ');
      const next = { ...v2, v: SAVE_VERSION, rev: (v2.rev || 0) + 1, frontier: freshFrontier() };
      if (!validState(next) || !validEconomy(next.economy) || !validFrontier(next.frontier)) throw new Error('移行後の状態が不正です');
      if (localStorage.getItem(SAVE_KEY) !== raw) throw new Error('別タブで更新されました');
      const backup = SAVE_KEY + '_backup_v' + s.v;
      if (localStorage.getItem(backup) === null) localStorage.setItem(backup, raw);
      localStorage.setItem(SAVE_KEY, JSON.stringify(next));
      return next;
    }
  } catch (e) { /* 下で読めなかった扱いにする */ }
  loadBroken = true;
  return null;
}
function validState(s) {   // 起動直後に呼ばれるので、使う定数はこの中で作る
  const PHASES = ['morning', 'day', 'place', 'night', 'broadcast', 'result', 'end'];
  const isArr = Array.isArray, isNum = n => typeof n === 'number' && isFinite(n);
  try {
    if (!isNum(s.day) || s.day < 1 || !PHASES.includes(s.phase)) return false;
    if (!s.res || !isNum(s.res.food) || !isNum(s.res.wood) || !isNum(s.res.coin)) return false;
    if (!isArr(s.residents) || !RES_DEF.every(r => s.residents.some(x => x && x.id === r.id && isNum(x.fatigue)))) return false;
    if (!isArr(s.listeners) || !LIS_DEF.every(l => s.listeners.some(x => x && x.id === l.id && isArr(x.memories)))) return false;
    for (const k of ['furniture', 'slots', 'episodes', 'visits', 'journal', 'dayLog', 'choices']) if (!isArr(s[k])) return false;
    if (!s.lastTasks || !s.found || !s.answers) return false;
    if (s.furniture.some(f => !f || typeof f.id !== 'string' || !isNum(f.x) || !isNum(f.y))) return false;
    if (s.visits.some(v => !v || !v.memory || typeof v.line !== 'string' || !LIS_DEF.some(l => l.id === v.listenerId))) return false;
    if (s.phase === 'broadcast') {
      const b = s.broadcast, slot = s.slots[s.broadcastIdx];
      if (!b || !isArr(b.scripts) || !b.watching || typeof b.watching !== 'object' || !slot || !slot.residentId) return false;
      const sc = b.scripts[s.broadcastIdx];
      if (!isArr(sc) || sc.some(c => !c || typeof c.who !== 'string' || typeof c.text !== 'string')) return false;
    }
    if (s.phase === 'result' && (!s.broadcast || !s.broadcast.watching || typeof s.broadcast.watching !== 'object')) return false;
    if (s.phase === 'broadcast') {   // 常連ごとの視聴先は、-1（見ない）か実在する枠の番号
      const w = s.broadcast.watching;
      if (!LIS_DEF.every(l => Number.isInteger(w[l.id]) && w[l.id] >= -1 && w[l.id] < s.slots.length && (w[l.id] < 0 || (s.slots[w[l.id]] && s.slots[w[l.id]].residentId)))) return false;
    }
    return true;
  } catch (e) { return false; }
}
function showLoadBroken() {
  const warn = document.getElementById('savewarn');
  warn.textContent = '前の保存データを読み込めませんでした。データは消さずに残しています。この状態の進行は保存されません。新しく始めるときは、メニューの「最初からやり直す」を押してください。';
  warn.hidden = false;
}
function storedRev() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && typeof s.v === 'number' && s.v !== SAVE_VERSION) return Infinity;   // 知らない版：上書きしない（D8）
    return s && s.v === SAVE_VERSION ? (s.rev || 0) : -1;
  }
  catch (e) { return -1; }
}
let staleTab = false;
function markStale() {
  staleTab = true;
  const warn = document.getElementById('savewarn');
  warn.textContent = '別のタブで先に進んでいます。このタブの操作は保存されません。ページを再読み込みしてください。';
  warn.hidden = false;
}
// 別のタブが保存したら、その時点でこのタブは保存をやめる（同時に開いて遊ぶ場合の上書きを防ぐ）
window.addEventListener('storage', e => { if (e.key === SAVE_KEY && storedRev() > (S.rev || 0)) markStale(); });
function save() {
  const warn = document.getElementById('savewarn');
  if (loadBroken) { showLoadBroken(); return false; }
  if (staleTab || storedRev() > (S.rev || 0)) { markStale(); return false; }
  try {
    const next = (S.rev || 0) + 1;   // 書き込みに成功してから S.rev に反映する
    localStorage.setItem(SAVE_KEY, JSON.stringify(Object.assign({}, S, { rev: next })));
    S.rev = next;
    warn.hidden = true;
    return true;
  } catch (e) {
    warn.textContent = '保存できませんでした。ブラウザの設定で保存が止められている可能性があります。';
    warn.hidden = false;
    return false;
  }
}

/* ---------- 便利関数 ---------- */
const resDef = id => RES_DEF.find(r => r.id === id);
const lisDef = id => LIS_DEF.find(l => l.id === id);
const lisState = id => S.listeners.find(l => l.id === id);
const resState = id => S.residents.find(r => r.id === id);
const furn = id => S.furniture.find(f => f.id === id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const seasonDay = () => `春 ${S.day}日目`;
const phaseName = { morning: '朝', day: '昼', place: '昼', night: '夜', broadcast: '夜', result: '夜', end: '' };

function journal(speaker, text) {
  S.journal.push({ day: S.day, phase: phaseName[S.phase] || '', speaker, text });
}
function subjectName(show) {
  if (!show) return 'なし';
  if (show.startsWith('chair')) { const f = furn(show); return f ? `椅子（${f.mark}）` : '椅子'; }
  return { footprints: '森の大きな足あと', deer: 'けがをしたシカ', soup: '豆スープ', field: '畑' }[show] || show;
}

