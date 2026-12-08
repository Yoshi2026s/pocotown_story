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
const SAVE_VERSION = 1;   // 保存データの形の版（形を変えるときは docs/decisions.md の D8 に従う）
let loadBroken = false;
let S = load() || newState();

function load() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return null; }
  if (!raw) return null;            // 初回起動
  try {
    const s = JSON.parse(raw);
    if (s && s.v === SAVE_VERSION && validState(s)) return s;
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
  if (loadBroken) { showLoadBroken(); return; }
  if (staleTab || storedRev() > (S.rev || 0)) { markStale(); return; }
  try {
    const next = (S.rev || 0) + 1;   // 書き込みに成功してから S.rev に反映する
    localStorage.setItem(SAVE_KEY, JSON.stringify(Object.assign({}, S, { rev: next })));
    S.rev = next;
    warn.hidden = true;
  } catch (e) {
    warn.textContent = '保存できませんでした。ブラウザの設定で保存が止められている可能性があります。';
    warn.hidden = false;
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

/* ---------- 町長宅のマスをタップ（render.js から呼ばれる） ---------- */
function houseCellTapped(cx, cy) {
  const occupied = S.furniture.find(f => f.x === cx && f.y === cy);
  if (UI.placing) {
    if (occupied) return;
    const f = furn(UI.placing); f.x = cx; f.y = cy;
    journal("町長", `${subjectName(f.id)}を町長宅に置いた`);
    UI.placing = null; save(); render();
  } else if (UI.moving) {
    if (occupied && occupied.id !== UI.moving) { UI.moving = occupied.id; render(); return; }
    if (occupied) return;
    const f = furn(UI.moving);
    f.x = cx; f.y = cy; f.movedDay = S.day;
    S.choices.push(`${S.day}日目：${subjectName(f.id)}の場所を変えた`);
    journal("町長", `${subjectName(f.id)}の場所を変えた`);
    UI.moving = null; save(); render();
  }
}

/* ---------- 画面（下半分） ---------- */
const panel = document.getElementById('panel');
let lastRes = null;
function updateTop() {
  const di = document.getElementById('dayinfo');
  di.innerHTML = S.phase === 'end'
    ? `<span class="season">${icon64('flower')}</span><span class="daytext">試作おわり</span>`
    : `<span class="season">${icon64('flower')}</span><span class="daytext"><small>春</small>${S.day}<small>日目</small></span><span class="tod ${todOf(S.phase)}">${icon64(todOf(S.phase) === 'night' ? 'moon' : 'sun')}${phaseName[S.phase]}</span>`;
  const items = [['coin', 'コイン', S.res.coin], ['food', '食料', S.res.food], ['wood', '木材', S.res.wood]];
  document.getElementById('resinfo').innerHTML = items.map(([k, name, v]) =>
    `<span class="pill ${k}${lastRes && lastRes[k] !== v ? ' bump' : ''}" title="${name}">${icon64(k)}<b>${v}</b></span>`).join('');
  if (lastRes) for (const [k, , v] of items) if (lastRes[k] !== v) floatNum(k, v - lastRes[k]);
  lastRes = { coin: S.res.coin, food: S.res.food, wood: S.res.wood };
  // 町の上のリボン
  const rb = document.getElementById('ribbon');
  const rib = S.phase === 'broadcast' ? { t: `配信中・枠${(S.slots[S.broadcastIdx] || {}).no || S.broadcastIdx + 1}`, calm: false }
    : UI.view === 'house' ? { t: '町長宅の中', calm: true }
    : S.phase === 'night' ? { t: '今夜の配信を準備', calm: true }
    : null;
  rb.hidden = !rib;
  if (rib) { rb.textContent = rib.t; rb.className = rib.calm ? 'calm' : ''; }
}
const todOf = ph => ({ morning: 'morning', day: 'day', place: 'day', night: 'night', broadcast: 'night', result: 'night', end: 'morning' }[ph]);
let lastSplash = null;
function phaseSplash() {
  const key = S.day + ':' + S.phase;
  if (key === lastSplash) return;
  const first = lastSplash === null;
  lastSplash = key;
  if (S.phase === 'morning') splash(S.day === 1 ? 'ポコタウン物語' : `春 ${S.day}日目`, S.day === 1 ? '春 1日目・朝' : '朝になりました', S.day === 1 ? 'title' : 'morning');
  else if (S.phase === 'night' && !first) splash('夜', '配信の時間です', 'night');
  else if (S.phase === 'end') splash('試作おわり', 'あそんでくれてありがとう', 'title');
}
function render() {
  panel.scrollTop = 0;
  UI.tod = todOf(S.phase);
  if (S.phase !== 'broadcast') { if (UI.stream) { UI.textQueue = []; UI.bubbles = []; } UI.stream = null; document.getElementById('phonewrap').hidden = true; document.getElementById('app').classList.remove('streaming'); }
  phaseSplash();
  updateTop();
  UI.night = ['night', 'broadcast', 'result'].includes(S.phase);
  UI.concernMark = !!(S.concern && !S.found.checked);
  const fn = { morning: renderMorning, day: renderDay, place: renderPlace, night: renderNight, broadcast: renderBroadcast, result: renderResult, end: renderEnd }[S.phase];
  fn();
  updateTop();
}

/* ----- 朝 ----- */
let morningQueue = null;
function renderMorning() {
  UI.view = 'town';
  if (S.day === 1) {
    placeResidentsIdle();
    panel.innerHTML = `
      <h2>雪解けの谷</h2>
      <p>壊れた電波塔の前に、3人が立っています。</p>
      <div class="talk" style="border-color:#f29b9b">${face('mina', 'big')}<div><span class="tag">ミナ</span>ここで、ほんとに暮らせるの？</div></div>
      <p>ハルが最後の線をつなぎ、あなた（町長）が塔のスイッチを入れました。今夜から、この谷の暮らしを外に届けられます。</p>
      <div class="hint">町長宅はまだからっぽです。まず木材を集めて、家具を作りましょう。</div>
      <button class="primary" id="go">昼の仕事を決める</button>`;
    say('mina', '家、からっぽだね');
    document.getElementById('go').onclick = () => { journal('ミナ', '家、からっぽだね'); S.phase = 'day'; save(); render(); };
    return;
  }
  // 2日目以降：前夜の配信を見た常連の来訪
  placeResidentsIdle();
  const todays = S.visits.filter(v => v.day === S.day);
  const pending = todays.filter(v => !v.read);   // 「次へ」を押すまでは、再開しても同じ来訪を見せる
  if (pending.length) { showVisit(pending[0]); return; }
  morningSummary(todays);
}
function morningSummary(todays) {
  UI.view = 'town';
  const lines = todays.map(v => `<div><span class="who" style="color:${lisDef(v.listenerId).color}">${lisDef(v.listenerId).mark}の${lisDef(v.listenerId).name}</span>：${esc(v.line)}</div>`).join('');
  if (S.day > LAST_DAY) { S.phase = 'end'; save(); render(); return; }
  const askQ1 = S.day === 2 && !S.q1Done;
  panel.innerHTML = `
    <h2>${seasonDay()}の朝</h2>
    ${todays.length ? `<div class="card log"><h3>今朝の来訪</h3>${lines}<div class="sub">来訪した人は食堂で食べていきました（調理代 1人5コイン）</div></div>` : '<p>今朝は誰も来ませんでした。</p>'}
    ${askQ1 ? `<div class="card"><h3>（試遊アンケート）今朝、印象に残ったことは？</h3>
      <textarea id="q1" placeholder="自由に書いてください（この端末にだけ保存されます）">${esc(S.answers.q1)}</textarea>
      <div class="sub">空欄のままでも進めます。</div></div>` : ''}
    <button class="primary" id="go">昼の仕事を決める</button>`;
  if (askQ1) document.getElementById('q1').oninput = e => { S.answers.q1 = e.target.value; save(); };
  document.getElementById('go').onclick = () => {
    if (askQ1) { S.answers.q1 = document.getElementById('q1').value; S.q1Done = true; }
    S.phase = 'day'; save(); render();
  };
}
function showVisit(v) {
  UI.lastScripted = performance.now() + 2500;   // 来訪の台詞の前に、ひとりごとを割り込ませない
  const d = lisDef(v.listenerId);
  const firstTime = !v.shown;   // 再開したときは、登場の歩きを省いて会話だけ見せる
  if (!v.shown) {   // 報酬・日誌・気になる話は、最初に表示したときに一度だけ
    v.shown = true;
    S.res.coin += 5;
    journal(`${d.mark}の${d.name}`, v.line);
    if (v.concern && !S.concern) { S.concern = { listenerId: v.listenerId, about: '森の大きな足あとは、誰のものか', sinceDay: S.day }; v.madeConcern = true; }
    save();
  }
  const newConcern = !!v.madeConcern;
  updateTop();
  // 見せ場：椅子を覚えている人は、町長宅へ行って椅子に座る
  const chair = v.memory.show && v.memory.show.startsWith('chair') ? furn(v.memory.show) : null;
  UI.ents = UI.ents.filter(e => e.kind !== 'lis');
  if (chair) {
    UI.view = 'house';
    const e = firstTime ? ent(v.listenerId, 'lis', 2.1, 4.4, { view: 'house' })
      : ent(v.listenerId, 'lis', chair.x + 0.55, chair.y + 0.55, { view: 'house' });
    e.tx = chair.x + 0.55; e.ty = chair.y + 0.55;
    updateTop();
    if (firstTime) setTimeout(() => { e.sit = true; say(v.listenerId, v.line); }, 1400);
    else { e.sit = true; say(v.listenerId, v.line); }
  } else {
    UI.view = 'town';
    if (firstTime) {
      ent(v.listenerId, 'lis', SPOTS.gate[0], SPOTS.gate[1], { view: 'town' });
      moveTo(v.listenerId, SPOTS.kitchen[0], SPOTS.kitchen[1], 7000);   // 台所に寄って話したあと、町を歩く
      setTimeout(() => say(v.listenerId, v.line), 1400);
      if (newConcern) setTimeout(() => { UI.concernMark = true; panTo(3.6, 6.0); }, 2600);
    } else {
      ent(v.listenerId, 'lis', SPOTS.kitchen[0], SPOTS.kitchen[1], { view: 'town' });
      say(v.listenerId, v.line);
      if (newConcern) UI.concernMark = true;
    }
  }
  panel.innerHTML = `
    <h2>${seasonDay()}の朝：来訪</h2>
    <p class="sub">町にお客さんがやって来ました。</p>
    <div class="talk" style="border-color:${d.color}">${face(d.id, 'big')}<div><span class="tag">${d.mark}の${d.name}</span>${esc(v.line)}</div></div>
    ${newConcern ? '<div class="hint">「気になる話」が生まれました。森に <b>?</b> の印がつきます。確かめに行くかどうかは自由です。</div>' : ''}
    <button class="primary" id="next">次へ</button>`;
  document.getElementById('next').onclick = () => { v.read = true; save(); UI.view = 'town'; renderMorning(); };
}

/* ----- 昼 ----- */
const DAY1_TASKS = { soh: 'wood', hal: 'chair', mina: 'field' };
function availableTasks() {
  const t = ['wood', 'field', 'chair', 'rest'];
  if (S.concern && !S.found.checked) t.splice(1, 0, 'check');
  return t;
}
function renderDay() {
  UI.view = 'town';
  placeResidentsIdle();
  const day1 = S.day === 1;
  if (day1) for (const r of S.residents) r.task = DAY1_TASKS[r.id];   // 初日は決まった仕事
  for (const r of S.residents) {
    if (!r.task) {
      let t = S.lastTasks[r.id] || 'rest';
      if (t === 'check') t = 'wood';
      if (r.fatigue >= 5) t = 'rest';
      r.task = t;
    }
  }
  const tasks = availableTasks();
  const cards = S.residents.map(r => {
    const d = resDef(r.id);
    const btns = tasks.map(t => {
      const dis = (day1 && r.task !== t) || (t !== 'rest' && r.fatigue >= 5) || (t === 'check' && S.residents.some(o => o.id !== r.id && o.task === 'check'));
      return `<button type="button" data-r="${r.id}" data-t="${t}" class="${r.task === t ? 'sel' : ''}" ${dis ? 'disabled' : ''}>${TASKS[t].label}</button>`;
    }).join('');
    return `<div class="card"><h3>${face(d.id)} ${d.name}（${d.role}）<span class="sub">疲労 ${r.fatigue}/5</span></h3><div class="row">${btns}</div></div>`;
  }).join('');
  const hint = S.day === 1
    ? '1日目は、みんなの仕事がもう決まっています。ソウは森で木材、ハルは椅子づくり、ミナは畑。2日目からは自分で選べます。'
    : (S.day === 2 ? '今日から、みんなの仕事を自分で選べます。' + (S.concern && !S.found.checked ? '森の「気になる話」は、確かめに行っても、ほかの仕事を優先してもかまいません。' : '')
    : S.concern && !S.found.checked ? '森に「気になる話」の印があります。確かめに行ってもいいし、ほかの仕事を優先してもかまいません。' : '前の日の仕事が自動で選ばれています。変えたい人だけ選び直してください。');
  panel.innerHTML = `<h2>${seasonDay()}の昼：仕事を決める</h2><div class="hint">${hint}</div>${cards}
    <p class="sub">木材の消費：椅子1脚＝木材3（冬なら暖房3晩分）</p>
    <button class="primary" id="go">昼を進める</button>`;
  panel.querySelectorAll('button[data-t]').forEach(b => b.onclick = () => {
    resState(b.dataset.r).task = b.dataset.t; save(); renderDay();
  });
  document.getElementById('go').onclick = resolveDay;
}
// 椅子づくりの台詞（作った人の口調で）
const CHAIR_LINES = {
  hal:  { first: '節が出たが、これも味だ', next: '星の印を彫っておいた', fail: '木が足りんな' },
  mina: { first: '節があるけど、かわいいよ', next: '星の印、まねして彫ったよ！', fail: 'うーん、木が足りないや' },
  soh:  { first: '節がある。…味だな', next: '星の印、まねてみた', fail: '…木が足りない' },
};
function resolveDay() {
  const log = [];
  const order = ['wood', 'check', 'field', 'chair', 'rest'];
  const sorted = [...S.residents].sort((a, b) => order.indexOf(a.task) - order.indexOf(b.task));
  for (const r of sorted) {
    const d = resDef(r.id);
    S.lastTasks[r.id] = r.task;
    S.choices.push(`${S.day}日目の昼：${d.name}＝${TASKS[r.task].label}`);
    const [sx, sy] = SPOTS[r.task] || SPOTS['idle_' + r.id];
    moveTo(r.id, sx, sy);
    if (r.task === 'wood') {
      S.res.wood += 2; r.fatigue += 1; log.push(`${d.name}：森で木材を2つ集めた`);
      if (!S.found.footprints) {
        S.found.footprints = true;
        log.push(`${d.name}：森の入り口で、大きな足あとを見つけた`);
        say(r.id, '…大きい足あと。新しい'); icon(r.id, '足', 3000);
        journal(d.name, '…大きい足あと。新しい');
      } else say(r.id, 'よし、運ぼう');
    } else if (r.task === 'check') {
      S.found.checked = true; r.fatigue += 2;
      log.push(`${d.name}：足あとをたどると、後ろ脚をけがしたシカがいた。足あとはシカのものだった`);
      say(r.id, 'シカだ。脚、けがしてる'); journal(d.name, 'シカだ。脚、けがしてる');
      S.concern = null;
    } else if (r.task === 'field') {
      S.res.food += 3; r.fatigue += 1; log.push(`${d.name}：畑の世話をして、食料が3増えた`);
      say(r.id, 'よく育ってる！');
    } else if (r.task === 'chair') {
      if (S.res.wood >= 3) {
        S.res.wood -= 3; r.fatigue += 1;
        const first = !S.furniture.length;
        const f = { id: 'chair' + (S.nextFurnitureId++), kind: 'chair', mark: first ? '背もたれの節' : 'ハルの星の印', x: -1, y: -1, madeDay: S.day, movedDay: 0 };
        S.furniture.push(f);
        log.push(`${d.name}：椅子を作った（${f.mark}）`);
        const cl = CHAIR_LINES[r.id]; say(r.id, first ? cl.first : cl.next);
        icon(r.id, '！', 2500);
      } else { log.push(`${d.name}：木材が足りず、椅子を作れなかった`); say(r.id, CHAIR_LINES[r.id].fail); }
    } else {
      r.fatigue = Math.max(0, r.fatigue - 3); log.push(`${d.name}：ゆっくり休んだ`); icon(r.id, '♪');
    }
  }
  S.dayLog = log;
  S.residents.forEach(r => r.task = null);
  UI.view = 'town';
  S.phase = 'place';   // 結果画面（新しい家具があれば置く。家具を動かすこともできる）
  UI.placing = null;   // 置く家具は renderPlace が作った順に選ぶ
  save(); render();
}
// 町長宅の床をボタンでも選べるようにする（キーボード・読み上げ用）
function cellPicker() {
  const cells = [];
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const f = S.furniture.find(f => f.x === x && f.y === y);
    const dis = UI.placing ? !!f : (f && f.id === UI.moving);
    const name = f ? subjectName(f.id) : '空き';
    cells.push(`<button type="button" class="cell${f ? ' has' : ''}" data-cell="${x},${y}" ${dis ? 'disabled' : ''} aria-label="床のマス 奥から右へ${x + 1}、奥から左へ${y + 1}：${esc(name)}"><span>${f ? '椅' : ''}</span></button>`);
  }
  return `<div class="picker"><div class="sub">マスを選ぶ（上の床と同じ並びです）</div><div class="cells">${cells.join('')}</div></div>`;
}
function bindCellPicker() {
  panel.querySelectorAll('[data-cell]').forEach(b => b.onclick = () => { const [x, y] = b.dataset.cell.split(',').map(Number); houseCellTapped(x, y); });
}
function renderPlace() {
  const cur = UI.placing && furn(UI.placing);
  const unplaced = cur && cur.x < 0 ? cur : S.furniture.find(f => f.x < 0);
  UI.placing = unplaced ? unplaced.id : null;   // 案内に出す家具と、タップで置く家具を必ずそろえる
  if (!unplaced && UI.view !== 'house') UI.view = 'town';
  const log = S.dayLog.map(l => `<div>${esc(l)}</div>`).join('');
  panel.innerHTML = `<h2>${seasonDay()}の昼：結果</h2><div class="card log">${log}</div>
    ${unplaced
      ? (UI.view === 'house'
          ? `<div class="hint">町長宅の、${esc(subjectName(unplaced.id))}を置きたいマスを選んでください（上の床をタップするか、下のマス）。</div>${cellPicker()}`
          : `<button class="primary" id="put">${esc(subjectName(unplaced.id))}を町長宅に置く</button>`)
      : `<p>${S.furniture.length ? '町長宅の家具は、夜の配信で見せることができます。' : '町長宅にはまだ家具がありません。'}</p>
         <div class="row"><button type="button" id="mv" ${S.furniture.length ? '' : 'disabled'}>${UI.moving ? '動かす家具を選び直す…' : '家具を動かす'}</button><button type="button" id="town">町を見る</button></div>
         ${UI.moving ? `<div class="hint">移したいマスを選んでください（上の床をタップするか、下のマス）。ほかの家具のマスを選ぶと、その家具に切り替わります。</div>${cellPicker()}` : ''}
         <button class="primary" id="go">夜の配信へ</button>`}`;
  bindCellPicker();
  if (unplaced && UI.view !== 'house') document.getElementById('put').onclick = () => { UI.view = 'house'; renderPlace(); };
  if (!unplaced) {
    document.getElementById('mv').onclick = () => { UI.view = 'house'; UI.moving = S.furniture[0].id; renderPlace(); };
    document.getElementById('town').onclick = () => { UI.view = 'town'; UI.moving = null; renderPlace(); };
    document.getElementById('go').onclick = () => { UI.moving = null; S.phase = 'night'; S.slots = []; save(); render(); };
  }
}

/* ----- 夜：枠の割り当て ----- */
let pickRes = null;
function showOptions(theme) {
  if (theme === '部屋') return S.furniture.filter(f => f.x >= 0).map(f => f.id);
  if (theme === '冒険') return [S.found.footprints && 'footprints', S.found.checked && 'deer'].filter(Boolean);
  if (theme === '料理') return ['soup'];
  if (theme === '町づくり') return ['field'];
  return [];
}
function defaultSlots() {
  const latestChair = [...S.furniture].reverse().find(f => f.x >= 0);
  const adv = S.found.checked ? 'deer' : (S.found.footprints ? 'footprints' : null);
  return [
    { residentId: 'mina', theme: latestChair ? '部屋' : '料理', show: latestChair ? latestChair.id : 'soup' },
    { residentId: 'soh', theme: adv ? '冒険' : '町づくり', show: adv || 'field' },
  ].map(s => resState(s.residentId).fatigue >= 5 ? { residentId: null, theme: null, show: null } : s);
}
function renderNight() {
  UI.view = 'town';
  if (S.day === 1) S.slots = defaultSlots();   // 初夜は演出として固定
  else if (!S.slots.length) S.slots = defaultSlots();
  if (S.day === 1) return renderFirstNight();
  const resLog = S.dayLog.length ? `<div class="card log"><h3>今日の昼</h3>${S.dayLog.map(l => `<div>${esc(l)}</div>`).join('')}</div>` : '';
  const chips = S.residents.map(r => {
    const d = resDef(r.id), inSlot = S.slots.some(s => s.residentId === r.id);
    return `<button type="button" data-pick="${r.id}" class="${pickRes === r.id ? 'sel' : ''}" ${r.fatigue >= 5 ? 'disabled' : ''}>
      <span class="chip">${face(d.id)}${d.name}${inSlot ? '（出演中）' : ''}</span></button>`;
  }).join('');
  const slots = S.slots.map((s, i) => {
    const assignBtn = `<button type="button" data-assign="${i}" class="assign" ${pickRes ? '' : 'disabled'}>${pickRes ? `${resDef(pickRes).name}をこの枠にする` : '先に上で住人を選ぶ'}</button>`;
    if (!s.residentId) return `<div class="slot" data-slot="${i}"><b>枠${i + 1}</b>：空き${assignBtn}</div>`;
    const d = resDef(s.residentId);
    const themeBtns = THEMES.map(t => `<button type="button" data-theme="${i}:${t}" class="${s.theme === t ? 'sel' : ''}">${t}</button>`).join('');
    const opts = showOptions(s.theme);
    const showBtns = opts.map(o => `<button type="button" data-show="${i}:${o}" class="${s.show === o ? 'sel' : ''}">${esc(subjectName(o))}</button>`).join('')
      + `<button type="button" data-show="${i}:" class="${!s.show ? 'sel' : ''}">見せない</button>`;
    return `<div class="slot filled" data-slot="${i}"><b>枠${i + 1}</b>：${face(d.id)} ${d.name}
      <button type="button" data-clear="${i}" style="min-height:32px;padding:4px 8px;float:right">外す</button>
      ${pickRes && pickRes !== s.residentId ? assignBtn : ''}
      <div class="sub" style="margin-top:6px">テーマ</div><div class="row">${themeBtns}</div>
      <div class="sub">今夜見せるもの</div><div class="row">${showBtns}</div>
      ${s.show === 'soup' ? '<div class="sub">豆スープは食料を1使います</div>' : ''}</div>`;
  }).join('');
  panel.innerHTML = `<h2>${seasonDay()}の夜：配信</h2>${resLog}
    <div class="hint">${S.day === 1 ? 'おすすめ：ミナは「部屋」で椅子を、ソウは「冒険」で森の足あとの話を。' : '枠は空けておいても大丈夫です。出演すると疲労が1増えます。'}</div>
    <div class="sub">住人（選んでから、枠の「この枠にする」を押す）</div><div class="row">${chips}</div>${slots}
    <button class="primary" id="go" ${S.slots.some(s => s.residentId) ? '' : 'disabled'}>配信を始める</button>`;
  panel.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { pickRes = pickRes === b.dataset.pick ? null : b.dataset.pick; renderNight(); const nx = panel.querySelector('[data-assign]:not(:disabled)'); if (pickRes && nx) nx.focus(); });
  const assign = i => {
    S.slots.forEach(s => { if (s.residentId === pickRes) Object.assign(s, { residentId: null, theme: null, show: null }); });
    const theme = resDef(pickRes).id === 'soh' ? '冒険' : resDef(pickRes).id === 'hal' ? '町づくり' : '部屋';
    S.slots[i] = { residentId: pickRes, theme, show: showOptions(theme)[0] || null };
    pickRes = null; save(); renderNight();
    document.getElementById('go').focus();   // キーボードで続けて進めるように
  };
  panel.querySelectorAll('[data-assign]').forEach(b => b.onclick = () => { if (pickRes) assign(+b.dataset.assign); });
  panel.querySelectorAll('.slot').forEach(el => el.onclick = ev => { if (!ev.target.closest('button') && pickRes) assign(+el.dataset.slot); });
  panel.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => {
    const [i, t] = b.dataset.theme.split(':'); const s = S.slots[+i];
    s.theme = t; s.show = showOptions(t)[0] || null; save(); renderNight();
  });
  panel.querySelectorAll('[data-show]').forEach(b => b.onclick = () => {
    const [i, o] = b.dataset.show.split(':'); S.slots[+i].show = o || null; save(); renderNight();
  });
  panel.querySelectorAll('[data-clear]').forEach(b => b.onclick = () => {
    Object.assign(S.slots[+b.dataset.clear], { residentId: null, theme: null, show: null }); save(); renderNight();
  });
  document.getElementById('go').onclick = startBroadcast;
}

function renderFirstNight() {
  const resLog = S.dayLog.length ? `<div class="card log"><h3>今日の昼</h3>${S.dayLog.map(l => `<div>${esc(l)}</div>`).join('')}</div>` : '';
  const slots = S.slots.map((s, i) => {
    const d = resDef(s.residentId);
    return `<div class="slot filled"><b>枠${i + 1}</b>：${face(d.id)} ${d.name}／テーマ「${s.theme}」／見せるもの：${esc(subjectName(s.show))}</div>`;
  }).join('');
  panel.innerHTML = `<h2>${seasonDay()}の夜：はじめての配信</h2>${resLog}
    <div class="hint">今夜は2つの枠で配信します。2日目の夜からは、誰が何を見せるかを自分で決められます。</div>
    ${slots}
    <button class="primary" id="go">配信を始める</button>`;
  document.getElementById('go').onclick = startBroadcast;
}

/* ----- 夜：配信 ----- */
function chooseSlotFor(lis) {
  const d = lisDef(lis.id);
  let best = -1, bestScore = -1;
  S.slots.forEach((s, i) => {
    if (!s.residentId) return;
    let score = d.likes.includes(s.theme) ? 2 : 0;
    if (lis.memories.some(m => related(m, s.show))) score += 3;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}
function related(mem, show) {
  if (!show || !mem.show) return false;
  if (mem.show.startsWith('chair') && show.startsWith('chair')) return true;
  if (mem.show === 'footprints' && (show === 'footprints' || show === 'deer')) return true;
  return mem.show === show;
}
const FIRST = {
  momo: { chair: '手作りの椅子だ！ 木目かわいい', footprints: 'でっか！ 何の足あと!?', deer: 'シカさん！ けが大丈夫？', soup: '豆スープ、あったまりそう！', field: '畑、いい色！', none: '{r}{s}、こんばんは！' },
  yuu:  { chair: '丁寧な仕事ですね', footprints: '足あと、かなり新しいですね', deer: 'シカでしたか', soup: 'いい香りがしそうです', field: 'よく手入れされた畑ですね', none: 'こんばんは、{r}さん' },
};
const REVISIT = {
  momo: { chair: 'また来ちゃった。この椅子、落ち着く', chair2: '星の椅子にも座ってみたい！', moved: '節の椅子、窓のそばに来たんだね！ ここ、いい席', deer: 'シカさん、元気になった？', footprints: 'まだあの足あと、追ってるの？', soup: 'また豆スープ食べに来た！', field: 'また畑見に来たよ', none: 'また来たよ！' },
  yuu:  { chair: 'また座らせてもらいに来ました', chair2: 'ハルさんの星、二脚目にもあるんですね', moved: '椅子の場所、変わりましたね。窓が近くていい', deer: 'あのシカ、また会えるといいですね', footprints: 'あの足あと、まだ分からないんですね', soup: 'またスープ、いただきに来ました', field: 'また畑を見に来ました', none: 'また来ました' },
};
const VISIT = {
  momo: { chair: '来ちゃった！ あの椅子、ほんとに背もたれに節があるね', chair2: '星の印、ちっちゃくてかわいい！ 座っていい？', footprints: 'あの足あと、何の獣だったんだろ？', deer: 'シカさん、また配信に出てくれるかな', soup: '豆スープ食べに来た！', field: '畑、見に来たよ！', none: '{r}{s}の配信、見てたよ！' },
  yuu:  { chair: '昨夜の椅子、座り心地はどうですか', chair2: '背もたれの星、ハルさんの印ですか', footprints: 'あの大きな足あと、誰のだったんでしょうね', deer: 'あのシカ、また会えるといいですね', soup: '昨夜のスープ、まだありますか', field: 'あの畑、見に来ました', none: '{r}さんの配信、見ていました' },
};
function subjKey(show) {
  if (!show) return 'none';
  if (show.startsWith('chair')) return 'chair';
  return show;
}
function fill(t, rid) { const d = resDef(rid); return t.replace('{r}', d.name).replace('{s}', d.suffix); }
function memoryComment(lis, slot) {
  // 本人が前に見た場面と、今夜の出来事が重なったときだけ
  const m = [...lis.memories].reverse().find(m => m.day < S.day && related(m, slot.show));
  if (!m) return null;
  const voice = lis.id;
  if (m.show.startsWith('chair')) {
    const f = furn(m.show);
    if (slot.show !== m.show) return voice === 'momo' ? '椅子、増えてる！ 昨日の節の椅子はどこ？' : '二脚目ですね。最初の椅子と並べるんですか';
    if (f && (f.x !== m.x || f.y !== m.y)) return voice === 'momo' ? 'あれ、椅子の場所変わった？' : '椅子、場所を移したんですね';
    return voice === 'momo' ? '昨日の椅子だ！ 今日も節、見えてる' : '昨夜の椅子、今日もそこにありますね';
  }
  if (m.show === 'footprints' && slot.show === 'deer') return voice === 'momo' ? 'あの足あと、シカだったの！？' : '足あと、シカだったんだ…！ けが、治るといいですね';
  if (m.show === 'footprints') return voice === 'momo' ? 'まだあの足あと追ってるの？' : 'まだ誰のか、分からないんですね';
  return voice === 'momo' ? `昨日の${subjectName(m.show)}だ！` : `昨夜の${subjectName(m.show)}、覚えています`;
}
const NORMAL = {
  部屋: ['部屋、まだ広いね', '木の匂いがしそう', '手作りの家具っていいな', 'ゆったりした配信だ'],
  冒険: ['森、こわそう…', 'どこまで行ったの？', '気をつけてね', '谷の奥、気になる'],
  料理: ['おいしそう！', '湯気が見える', 'レシピ知りたい', 'おなかすいてきた'],
  町づくり: ['畑ひろい！', '町、育ってきたね', '次は何を建てるの？', 'のどかでいいな'],
};
const PASSERS = ['通りすがりA', 'はじめまして', '旅の人', '谷の近所の人'];

let streamTimer = null;
function startBroadcast() {
  S.slots.forEach((s, i) => { s.no = i + 1; });   // 空き枠を除いても、元の枠番号で表示・記録する
  S.slots = S.slots.filter(s => s.residentId);
  if (S.slots.some(s => s.show === 'soup')) S.res.food -= S.slots.filter(s => s.show === 'soup').length;
  // だれがどの枠を見るか（1晩に1枠だけ）
  const watching = {};
  if (S.day === 1) {
    // 初夜は固定：赤い帽子はミナの枠（椅子）、眼鏡はソウの枠（足あと）
    watching.momo = S.slots.findIndex(s => s.residentId === 'mina');
    watching.yuu = S.slots.findIndex(s => s.residentId === 'soh');
  } else for (const lis of S.listeners) watching[lis.id] = chooseSlotFor(lis);
  S.broadcast = {
    watching,
    scripts: S.slots.map((s, i) => buildScript(s, i, watching)),
  };
  S.broadcastIdx = 0;
  S.slots.forEach((s, i) => {
    S.episodes.push({ id: `${S.day}-${i}`, day: S.day, slot: i, slotNo: s.no, residentId: s.residentId, theme: s.theme, show: s.show });
    S.choices.push(`${S.day}日目の夜：枠${s.no} ${resDef(s.residentId).name}／${s.theme}／${subjectName(s.show)}`);
    resState(s.residentId).fatigue += 1;
  });
  S.phase = 'broadcast'; save(); render();
}
function buildScript(slot, i, watching) {
  const lines = [];
  const k = subjKey(slot.show);
  const pool = NORMAL[slot.theme] || NORMAL['部屋'];
  lines.push({ who: PASSERS[(S.day + i) % 4], text: pool[(S.day + i) % pool.length] });
  for (const lis of S.listeners) {
    if (watching[lis.id] !== i) continue;
    const d = lisDef(lis.id);
    const mc = memoryComment(lis, slot);
    if (mc) lines.push({ who: `${d.mark}の${d.name}`, text: mc, memory: true, lis: lis.id });
    else lines.push({ who: `${d.mark}の${d.name}`, text: fill(FIRST[lis.id][k] || FIRST[lis.id].none, slot.residentId), lis: lis.id });
    // 推しが出ていない夜
    const oshi = lis.memories.length ? lis.memories[lis.memories.length - 1].residentId : null;
    if (oshi && !S.slots.some(s => s.residentId === oshi)) lines.push({ who: `${d.mark}の${d.name}`, text: `今日は${resDef(oshi).name}${resDef(oshi).suffix}、お休み？`, lis: lis.id });
  }
  lines.push({ who: PASSERS[(S.day + i + 1) % 4], text: pool[(S.day + i + 2) % pool.length] });
  lines.push({ who: PASSERS[(S.day + i + 2) % 4], text: pool[(S.day + i + 3) % pool.length] });
  return lines;
}
function renderBroadcast() {
  UI.view = 'town';
  const i = S.broadcastIdx, s = S.slots[i], script = S.broadcast.scripts[i];
  const d = resDef(s.residentId);
  const viewers = 3 + S.day * 2 + Object.values(S.broadcast.watching).filter(w => w === i).length;
  UI.stream = { residentId: s.residentId, theme: s.theme, show: s.show, hearts: [] };
  document.getElementById('app').classList.add('streaming');
  const pw = document.getElementById('phonewrap');
  pw.hidden = false;
  document.getElementById('pbar').innerHTML = `<span class="live">LIVE</span>${face(d.id)}<span class="host">${d.name}<small>の配信</small></span><span class="viewers">${viewers}人</span>`;
  document.getElementById('ptitle').textContent = `#${s.theme}　${s.show ? subjectName(s.show) : 'おしゃべり'}`;
  const stream = document.getElementById('pcomments'), pin = document.getElementById('ppin');
  stream.innerHTML = ''; pin.innerHTML = '';
  panel.innerHTML = `<div class="slotinfo">${face(d.id, 'big')}<div><b>枠${s.no || i + 1}　${d.name}の配信</b><span class="sub">（今夜${S.slots.length}本のうち${i + 1}本目）</span>
      <div class="sub">テーマ「${s.theme}」／見せるもの：${esc(subjectName(s.show))}</div>
      <div class="sub">コメントは上のスマホに流れます。</div></div></div>
    <button class="primary" id="go" disabled>${i + 1 < S.slots.length ? '次の枠へ' : '配信を終える'}</button>`;
  let n = 0;
  clearInterval(streamTimer);
  say(s.residentId, s.show ? `今夜は${subjectName(s.show)}` : 'こんばんは！');
  streamTimer = setInterval(() => {
    if (n >= script.length) {
      clearInterval(streamTimer);
      document.getElementById('go').disabled = false;
      return;
    }
    const c = script[n++];
    const el = document.createElement('div'); el.className = 'c';
    const av = c.lis ? face(c.lis) : `<span class="av" style="background:hsl(${(c.who.charCodeAt(0) * 47) % 360},45%,62%)">${esc(Array.from(c.who)[0])}</span>`;
    el.innerHTML = `${av}<span class="n">${esc(c.who)}</span><span class="t">${esc(c.text)}</span>`;
    if (c.lis) el.classList.add('named');
    stream.appendChild(el);
    while (stream.children.length > 6) stream.firstChild.remove();
    if (c.lis) { icon(s.residentId, '♪', 900); streamHeart(lisDef(c.lis).color); } else if (Math.random() < 0.5) streamHeart();
    if (c.memory) { // 記憶コメントだけ止まって表示
      const ld = lisDef(c.lis);
      pin.innerHTML = `<div class="pinned" style="border-color:${ld.color}">${face(ld.id)}<div><span class="tag" style="color:${ld.color}">${ld.mark}の${ld.name}（前の配信を覚えている）</span>${esc(c.text)}</div></div>`;
      journal(`${ld.mark}の${ld.name}（配信）`, c.text);
    }
  }, 900);
  document.getElementById('go').onclick = () => {
    clearInterval(streamTimer);
    if (i + 1 < S.slots.length) { S.broadcastIdx++; save(); renderBroadcast(); }
    else endNight();
  };
}
function endNight() {
  // 記憶の記録と、翌朝の来訪予定の確定
  const nextDay = S.day + 1;
  for (const lis of S.listeners) {
    const i = S.broadcast.watching[lis.id];
    if (i < 0) continue;
    const s = S.slots[i];
    const f = s.show && s.show.startsWith('chair') ? furn(s.show) : null;
    const mem = { episodeId: `${S.day}-${i}`, day: S.day, residentId: s.residentId, theme: s.theme, show: s.show, x: f ? f.x : null, y: f ? f.y : null };
    lis.memories.push(mem);
    if (lis.memories.length > 3) lis.memories.shift();
    S.visits.push({ day: nextDay, listenerId: lis.id, memory: mem, line: visitLine(lis.id, mem), concern: lis.id === 'yuu' && s.show === 'footprints' && !S.found.checked, shown: false, read: false });
  }
  S.res.food -= S.residents.length;
  S.phase = 'result'; save(); render();
}
function visitLine(lid, mem) {
  const lis = lisState(lid);
  const again = lis.memories.some(m => m !== mem && related(m, mem.show));   // 同じ題材を前の夜にも見ていた
  const V = again ? REVISIT[lid] : VISIT[lid];
  if (mem.show && mem.show.startsWith('chair')) {
    const f = furn(mem.show);
    if (f && f.mark !== '背もたれの節') return V.chair2;
    if (again && f && f.movedDay === S.day) return V.moved;
    return V.chair;
  }
  return fill(V[subjKey(mem.show)] || V.none, mem.residentId);
}
function renderResult() {
  UI.view = 'town';
  const watchers = Object.values(S.broadcast.watching).filter(i => i >= 0).length;
  panel.innerHTML = `<h2>${seasonDay()}の締め</h2>
    <div class="card log"><div>今夜の配信は、名前の分かるリスナー${watchers}人を含む、たくさんの人が見てくれました。</div></div>
    <div class="card log"><div>食事：食料 −${S.residents.length}</div></div>
    <button class="primary" id="go">${S.day >= LAST_DAY ? '最後の朝へ' : '翌朝へ'}</button>`;
  document.getElementById('go').onclick = () => {
    S.day += 1; S.phase = 'morning'; S.dayLog = []; S.slots = [];
    S.residents.forEach(r => r.fatigue = Math.max(0, r.fatigue - 1));
    save(); render();
  };
}

/* ----- おわり ----- */
function renderEnd() {
  UI.view = 'town';
  UI.night = false;
  panel.innerHTML = `<h2>試作はここまで</h2>
    <p>遊んでくれてありがとうございます。最後にもう1つだけ教えてください。</p>
    <div class="card"><h3>2日目の昼、何を選んだ？ どうして？</h3>
      <textarea id="q2" placeholder="自由に書いてください">${esc(S.answers.q2)}</textarea></div>
    <button class="primary" id="copy">回答と選んだことをコピー</button>
    <p class="sub" id="copied"></p>
    <textarea id="copytext" readonly hidden></textarea>
    <div class="card log"><h3>選んだことの記録</h3>${S.choices.map(c => `<div>${esc(c)}</div>`).join('')}</div>`;
  document.getElementById('q2').oninput = e => { S.answers.q2 = e.target.value; save(); };
  document.getElementById('copy').onclick = async () => {
    const text = [
      'ポコタウン物語 試作の感想',
      `Q1 今朝、印象に残ったことは？：${S.answers.q1}`,
      `Q2 2日目の昼、何を選んだ？ どうして？：${S.answers.q2}`,
      '--- 選んだこと ---', ...S.choices,
      '--- 端末 ---', `画面 ${innerWidth}×${innerHeight}（倍率 ${devicePixelRatio}）`, navigator.userAgent,
    ].join('\n');
    try { await navigator.clipboard.writeText(text); document.getElementById('copied').textContent = 'コピーしました。'; }
    catch (e) {
      document.getElementById('copied').textContent = 'コピーできませんでした。下の欄を長押し（または全選択）してコピーしてください。';
      const ta = document.getElementById('copytext'); ta.value = text; ta.hidden = false; ta.focus(); ta.select();
    }
  };
}

/* ---------- 日誌・リセット ---------- */
function openModal(html) { document.getElementById('modal-body').innerHTML = html; document.getElementById('modal').hidden = false; }
document.getElementById('modal-close').onclick = () => { document.getElementById('modal').hidden = true; };
document.getElementById('btn-journal').onclick = () => {
  const rows = S.journal.map(j => `<div><span class="sub">${j.day}日目${j.phase}</span> <span class="who">${esc(j.speaker)}</span>：${esc(j.text)}</div>`).join('') || '<div>まだ何もありません。</div>';
  openModal(`<h2>町の日誌</h2><div class="log">${rows}</div>`);
};
document.getElementById('btn-res').onclick = () => {
  const rows = S.residents.map(r => {
    const d = resDef(r.id);
    const bar = Array.from({ length: 5 }, (_, i) => `<i class="${i < r.fatigue ? 'on' : ''}"></i>`).join('');
    return `<div class="rescard">${face(d.id, 'big')}<div><b>${d.name}</b> <span class="sub">${d.role}</span>
      <div class="sub">いつもの仕事：${TASKS[S.lastTasks[d.id]] ? TASKS[S.lastTasks[d.id]].label : '—'}</div>
      <div class="fat"><span class="sub">疲労</span>${bar}</div></div></div>`;
  }).join('');
  openModal(`<h2>住人</h2>${rows}`);
};
document.getElementById('btn-menu').onclick = () => {
  openModal(`<h2>メニュー</h2><div class="menu-list">
    <button type="button" id="m-reset">最初からやり直す</button>
    <p class="sub">この試作は2日間で終わります。保存はこの端末のブラウザにだけ残ります。</p></div>`);
  document.getElementById('m-reset').onclick = resetGame;
};
function resetGame() {
  document.getElementById('modal').hidden = true;
  if (!confirm('最初からやり直しますか？（この端末の保存データは消えます）')) return;
  clearInterval(streamTimer);
  const prevRev = Math.max(storedRev(), S.rev || 0);
  S = newState(); S.rev = prevRev; staleTab = false; loadBroken = false;   // 本人が選んだので、読めなかったデータを上書きしてよい   // 新しい進行で上書きする（古いタブはこれより古くなる）
  save(); UI.ents = []; UI.bubbles = []; UI.textQueue = []; UI.placing = null; UI.moving = null; pickRes = null;
  render();
}

/* ---------- ひとりごと（状況に応じて、不規則に） ----------
 * 配信の記憶や、来訪の仕組みには触れない（試遊で本人が気づくかを見るため）
 */
const CHAT = {
  mina: {
    morning: ['ふぁ…おはよう', '朝ごはん、何にしよう', '朝の空気、おいしい！'],
    day: ['いい天気だね', 'お昼はスープかな'],
    night: ['星がきれい…', '今夜は何を話そう'],
    field: ['芽が伸びてる！', '水、足りてるかな'],
    kitchen: ['いい匂いしてきた', 'お鍋、見てこなきゃ'],
    forest: ['森の奥、ちょっと怖い'],
    well: ['お水、冷たっ！'],
    house: ['町長さんの家だ'],
    hungry: ['食料、心配だなあ', 'もっと畑やらなきゃ'],
    lowwood: ['薪、足りるかな'],
    chair: ['あの椅子、いい感じ'],
    concern: ['足あと…気になるね'],
    deer: ['シカさん、大丈夫かな'],
    tired: ['ちょっと疲れたかも'],
    any: ['ふんふーん♪', '花びら、きれい', '次は何作ろうかな'],
  },
  soh: {
    morning: ['…朝か', '早起きは得意だ'],
    day: ['日が高いな', '見回り、行くか'],
    night: ['夜の森は静かだ', '風が冷えてきた'],
    field: ['よく育ってる'],
    kitchen: ['…腹へった'],
    forest: ['獣のにおいがする', 'この先にも道がある'],
    well: ['水はきれいだ'],
    house: ['塔、まだ動いてるな'],
    hungry: ['食料、減ってるな'],
    lowwood: ['木、取ってくるか'],
    chair: ['ハルの椅子、丈夫だ'],
    concern: ['あの足あと…新しい', '確かめに行くか？'],
    deer: ['シカ、脚は平気か'],
    tired: ['…少し休む'],
    any: ['…', '地図、描き足すか', '空が広いな'],
  },
  hal: {
    morning: ['さて、今日も作るか', '朝の木は扱いやすい'],
    day: ['いい木目だ'],
    night: ['手元が暗いな', '明日の段取りを…'],
    field: ['柵も直さんとな'],
    kitchen: ['ミナの料理は格別だ'],
    forest: ['いい木が多い'],
    well: ['井戸の屋根、直すか'],
    house: ['この家も手を入れたい'],
    hungry: ['飯が減ってきたな'],
    lowwood: ['木材が足りん'],
    chair: ['次はもっと上手く', 'あの節も味だ'],
    concern: ['足あとか…用心しろ'],
    deer: ['シカの寝床、作るか'],
    tired: ['腰が…'],
    any: ['トントン…', '寸法、測り直すか'],
  },
  momo: {
    morning: ['おはよ〜！'],
    kitchen: ['いい匂い！'],
    field: ['畑、ひろ〜い'],
    well: ['井戸だ！ のぞいちゃお'],
    any: ['いい町だね！', 'あっ、ニワトリ！', '桜、満開だ〜'],
  },
  yuu: {
    morning: ['おはようございます'],
    kitchen: ['いい香りがします'],
    well: ['井戸があるんですね'],
    field: ['よく手入れされてますね'],
    any: ['静かでいい町ですね', '空気が澄んでます', 'この柵、手作りですね'],
  },
};
function chatKeys(e) {
  const x = e.x, y = e.y, keys = [];
  if (x > 6.5 && x < 9.6 && y > 5.6 && y < 8.9) keys.push('field');
  if (x > 2.4 && x < 5.8 && y > 5.6 && y < 8.9) keys.push('kitchen');
  if (x < 2.2) keys.push('forest');
  if (x < 3.6 && y < 3.6) keys.push('well');
  if (y < 2.8 && x > 4.5 && x < 8.5) keys.push('house');
  keys.push(UI.tod === 'night' ? 'night' : UI.tod);
  if (e.kind === 'res') {
    if (S.res.food <= 6) keys.push('hungry');
    if (S.res.wood < 3) keys.push('lowwood');
    if (S.furniture.some(f => f.x >= 0)) keys.push('chair');
    if (S.concern && !S.found.checked) keys.push('concern', 'concern');
    if (S.found.checked) keys.push('deer');
    const r = resState(e.id); if (r && r.fatigue >= 3) keys.push('tired');
  }
  return keys;
}
const lastChat = {};
let nextChat = performance.now() + 4000;
function ambientTick() {
  const now = performance.now();
  if (now < nextChat) return;
  nextChat = now + 5000 + Math.random() * 8000;   // 5〜13秒おきに、だれか1人
  if (['broadcast', 'end'].includes(S.phase) || UI.stream || UI.view !== 'town') return;
  if (now - (UI.lastScripted || 0) < 7000) return;
  if (UI.textQueue.length || UI.bubbles.some(b => b.text)) return;
  if (!document.getElementById('splash').hidden || !document.getElementById('modal').hidden) return;
  const cands = UI.ents.filter(e => e.view === 'town' && !e.scripted && !e.sit && CHAT[e.id]);
  if (!cands.length) return;
  const e = cands[Math.floor(Math.random() * cands.length)];
  const lines = CHAT[e.id];
  // 状況に合う言葉を優先し、ときどきふだんの言葉
  const keys = chatKeys(e).filter(k => lines[k]);
  const pool = [];
  for (const k of keys) for (const t of lines[k]) pool.push(t, t);
  for (const t of lines.any || []) pool.push(t);
  const choices = pool.filter(t => t !== lastChat[e.id]);
  if (!choices.length) return;
  const text = choices[Math.floor(Math.random() * choices.length)];
  lastChat[e.id] = text;
  say(e.id, text, true);
}
setInterval(ambientTick, 400);

/* ---------- 起動 ---------- */
if (loadBroken) showLoadBroken();
resizeCanvas();
placeResidentsIdle();
render();
requestAnimationFrame(frame);
