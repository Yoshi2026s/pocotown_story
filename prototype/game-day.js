'use strict';
/* ポコタウン物語 試作 — ゲーム：町長宅のタップ・画面の切り替え・朝・昼 */

/* ---------- 町長宅のマスをタップ（render-ui.js から呼ばれる） ---------- */
function houseCellTapped(cx, cy) {
  const occupied = S.furniture.find(f => f.x === cx && f.y === cy);
  if (UI.placing) {
    if (occupied) return;
    const f = furn(UI.placing); f.x = cx; f.y = cy;
    journal("町長", `${subjectName(f.id)}を町長宅に置いた`);
    discoverSeats();
    UI.placing = null; save(); render();
  } else if (UI.moving) {
    if (occupied && occupied.id !== UI.moving) { UI.moving = occupied.id; render(); return; }
    if (occupied) return;
    const f = furn(UI.moving);
    f.x = cx; f.y = cy; f.movedDay = S.day;
    S.choices.push(`${S.day}日目：${subjectName(f.id)}の場所を変えた`);
    journal("町長", `${subjectName(f.id)}の場所を変えた`);
    discoverSeats();
    UI.moving = null; save(); render();
  }
}

/* ---------- 画面（下半分） ---------- */
const panel = document.getElementById('panel');
let lastRes = null;
function updateTop() {
  const di = document.getElementById('dayinfo');
  di.innerHTML = S.phase === 'end'
    ? `<span class="season">${icon64('flower')}</span><span class="daytext">開拓生活</span>`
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
  else if (S.phase === 'end') splash('谷の開拓へ', '交易と町づくりはつづきます', 'title');
}
let lastStoryScene = '';
function render() {
  const scene = S.day + ':' + S.phase;
  if (lastStoryScene !== scene && cam.inited && regionAt(...worldPoint(LW/2,LH/2))?.id !== 'town') { cam.target = null; centerCam(6.2,5.2); }
  lastStoryScene = scene;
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
    const marketTip = S.economy.project === 'market' && !S.visits.some(other => other !== v && other.day === S.day && other.shown);
    S.res.coin += 5 + (marketTip ? 2 : 0);
    if (marketTip) journal('朝市', '朝一番の売上 ＋2コイン');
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
  const planned = panel.querySelector('#project-plan input:checked')?.value;
  const tasks = availableTasks();
  const cards = S.residents.map(r => {
    const d = resDef(r.id);
    const btns = tasks.map(t => {
      const dis = (day1 && r.task !== t) || (t !== 'rest' && r.fatigue >= 5) || (t === 'check' && S.residents.some(o => o.id !== r.id && o.task === 'check'));
      return `<button type="button" data-r="${r.id}" data-t="${t}" class="${r.task === t ? 'sel' : ''}" ${dis ? 'disabled' : ''}>${t === 'chair' ? '椅子を作る' : TASKS[t].label}</button>`;
    }).join('');
    return `<div class="card"><h3>${face(d.id)} ${d.name}（${d.role}）<span class="sub">疲労 ${r.fatigue}/5</span></h3><div class="row">${btns}</div>
      ${Object.hasOwn(CRAFT_JOBS, r.task) ? `<div class="job-yield">${trained(r.id, r.task) ? '熟練の仕事' : '見習いの仕事'}　${jobHint(r.id, r.task)}</div>` : ''}</div>`;
  }).join('');
  const hint = S.day === 1
    ? '1日目は、みんなの仕事がもう決まっています。ソウは森で木材、ハルは椅子づくり、ミナは畑。2日目からは自分で選べます。'
    : (S.day === 2 ? '今日から、みんなの仕事を自分で選べます。' + (S.concern && !S.found.checked ? '森の「気になる話」は、確かめに行っても、ほかの仕事を優先してもかまいません。' : '')
    : S.concern && !S.found.checked ? '森に「気になる話」の印があります。確かめに行ってもいいし、ほかの仕事を優先してもかまいません。' : '前の日の仕事が自動で選ばれています。変えたい人だけ選び直してください。');
  panel.innerHTML = `<h2>${seasonDay()}の昼：仕事を決める</h2><div class="hint">${hint}</div>${S.day === 2 ? projectChoices(planned) : ''}${cards}
    <p class="sub">同じ住人にもう一度任せると、収穫量や材料の使い方が上達します。</p>
    <button class="primary" id="go">昼を進める</button>`;
  panel.querySelectorAll('button[data-t]').forEach(b => b.onclick = () => {
    resState(b.dataset.r).task = b.dataset.t; save(); renderDay();
  });
  bindProjectChoices();
  document.getElementById('go').onclick = resolveDay;
}
// 椅子づくりの台詞（作った人の口調で）
const CHAIR_LINES = {
  hal:  { first: '節が出たが、これも味だ', next: '星の印を彫っておいた', fail: '木が足りんな' },
  mina: { first: '節があるけど、かわいいよ', next: '星の印、まねして彫ったよ！', fail: 'うーん、木が足りないや' },
  soh:  { first: '節がある。…味だな', next: '星の印、まねてみた', fail: '…木が足りない' },
};
function resolveDay() {
  if (S.phase !== 'day') return;
  const log = [];
  const order = ['wood', 'check', 'field', 'chair', 'rest'];
  const sorted = [...S.residents].sort((a, b) => order.indexOf(a.task) - order.indexOf(b.task));
  for (const r of sorted) {
    const d = resDef(r.id);
    const production = Object.hasOwn(CRAFT_JOBS, r.task);
    const amount = production ? workYield(r.id, r.task) : 0;
    const completed = production && (r.task !== 'chair' || S.res.wood >= amount);
    S.lastTasks[r.id] = r.task;
    S.choices.push(`${S.day}日目の昼：${d.name}＝${r.task === 'chair' ? '椅子を作る（木材' + amount + '）' : TASKS[r.task].label}`);
    const [sx, sy] = SPOTS[r.task] || SPOTS['idle_' + r.id];
    moveTo(r.id, sx, sy);
    if (r.task === 'wood') {
      S.res.wood += amount; r.fatigue += 1; log.push(`${d.name}：森で木材を${amount}つ集めた`);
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
      S.res.food += amount; r.fatigue += 1; log.push(`${d.name}：畑の収穫で食料＋${amount}`);
      if (S.economy.project === 'market') { S.res.coin += 3; log.push('朝市の野菜売り　売上＋3コイン'); }
      say(r.id, 'よく育ってる！');
    } else if (r.task === 'chair') {
      if (completed) {
        S.res.wood -= amount; r.fatigue += 1;
        const first = !S.furniture.length;
        const f = { id: 'chair' + (S.nextFurnitureId++), kind: 'chair', mark: first ? '背もたれの節' : 'ハルの星の印', x: -1, y: -1, madeDay: S.day, movedDay: 0 };
        S.furniture.push(f);
        log.push(`${d.name}：椅子を作った（${f.mark}・材料は木材${amount}）`);
        const cl = CHAIR_LINES[r.id]; say(r.id, first ? cl.first : cl.next);
        icon(r.id, '！', 2500);
      } else { log.push(`${d.name}：木材が足りず、椅子を作れなかった`); say(r.id, CHAIR_LINES[r.id].fail); }
    } else {
      r.fatigue = Math.max(0, r.fatigue - 3); log.push(`${d.name}：ゆっくり休んだ`); icon(r.id, '♪');
    }
    if (completed) {
      const previous = S.economy.skills[r.id][r.task]++;
      log.push(previous === 0 ? `${d.name}が${CRAFT_JOBS[r.task]}を習得！` : `${d.name}の${CRAFT_JOBS[r.task]}：熟練の成果`);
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
    const spot = y === 0 && x >= 2 ? '窓辺' : [1, 2].includes(x) && [1, 2].includes(y) ? '敷物' : '';
    const name = f ? subjectName(f.id) : (spot || '空き');
    cells.push(`<button type="button" class="cell${f ? ' has' : ''}${spot ? ' marked' : ''}" data-cell="${x},${y}" ${dis ? 'disabled' : ''} aria-label="床のマス 奥から右へ${x + 1}、奥から左へ${y + 1}：${esc(name)}"><span>${f ? '椅子' : spot}</span></button>`);
  }
  return `<div class="picker"><div class="sub">座席の場所を選ぶ（上の列が窓側）</div><div class="cells">${cells.join('')}</div></div>`;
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

