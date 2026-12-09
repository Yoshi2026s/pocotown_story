'use strict';
/* ポコタウン物語 試作 — ゲーム：日誌・住人・メニュー・ひとりごと */

/* ---------- 日誌・リセット ---------- */
function openModal(html) { document.getElementById('modal-body').innerHTML = html; document.getElementById('modal').hidden = false; }
document.getElementById('modal-close').onclick = () => { document.getElementById('modal').hidden = true; };
document.getElementById('btn-town').onclick = () => {
  const project = S.economy.project;
  openModal(`<h2>町づくり手帳</h2>${townReport()}<p>${project ? TOWN_PROJECTS[project].detail : '配信を終えると、題材のある枠は4点、おしゃべりの枠は1点。評判8点で2日目の昼に施設を選べます。'}</p>`);
};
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
      <div class="sub">習得した仕事　${Object.entries(CRAFT_JOBS).filter(([job]) => trained(r.id, job)).map(([, name]) => name).join('・') || 'これから'}</div>
      <div class="fat"><span class="sub">疲労</span>${bar}</div></div></div>`;
  }).join('');
  openModal(`<h2>住人</h2>${rows}`);
};
document.getElementById('btn-menu').onclick = () => {
  openModal(`<h2>メニュー</h2><div class="menu-list">
    <button type="button" id="m-reset">最初からやり直す</button>
    <p class="sub">物語の2日間を終えても、谷の開拓と交易を続けられます。保存はこの端末のブラウザにだけ残ります。</p></div>`);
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

