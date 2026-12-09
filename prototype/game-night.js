'use strict';
/* ポコタウン物語 試作 — ゲーム：夜（枠の割り当て・配信・翌朝の結果・おわり） */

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
  if (S.phase !== 'broadcast') return;
  if (Object.keys(S.frontier.plots).length) settleCargo(S);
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
    <div class="built-note">今夜の評判 ＋${finishedEpisodes(S).filter(e => e.day === S.day).reduce((sum, e) => sum + episodePoints(e), 0)}点　／　累計 ${townReputation(S)}点${S.day === 1 && townReputation(S) >= PROJECT_REPUTATION ? '<br>明日の昼、町の空き地に施設を建てられます。' : ''}</div>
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
  panel.innerHTML = `<h2>谷の暮らしはつづく</h2>
    <p>ここからは谷の開拓を自由に続けられます。定期便を迎えて産品を届けましょう。</p>
    <button type="button" id="continue-valley">谷の開拓を続ける</button>
    <div class="card"><h3>2日目の昼、何を選んだ？ どうして？</h3>
      <textarea id="q2" placeholder="自由に書いてください">${esc(S.answers.q2)}</textarea></div>
    <button class="primary" id="copy">回答と選んだことをコピー</button>
    <p class="sub" id="copied"></p>
    <textarea id="copytext" readonly hidden></textarea>
    ${townReport()}
    <div class="card log"><h3>選んだことの記録</h3>${S.choices.map(c => `<div>${esc(c)}</div>`).join('')}</div>`;
  document.getElementById('continue-valley').onclick = () => openValley();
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

