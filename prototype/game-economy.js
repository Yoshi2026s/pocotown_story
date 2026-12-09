'use strict';

/* 2日版の町づくり。保存するのは習得した仕事、発見済みの席、建てた施設。 */
const CRAFT_JOBS = { wood: '木こり', field: '畑仕事', chair: '木工' };
const ROOM_SEATS = { window: '陽だまりの窓辺', rug: 'じゅうたんの特等席', pair: 'ふたりの談話席' };
const TOWN_PROJECTS = {
  market: { name: '朝市', detail: '畑の仕事1人につき売上3コイン。翌朝の最初のお客から調理代が2コイン増える。' },
  workshop: { name: '共同作業台', detail: '木こり1人につき木材をもう1つ集め、椅子1脚の材料を木材1つ節約する。' },
};
const PROJECT_PRICE = 4, PROJECT_REPUTATION = 8;

function freshEconomy() {
  const skills = Object.fromEntries(RES_DEF.map(r => [r.id, { wood: 0, field: 0, chair: 0 }]));
  return { skills, discoveries: [], project: null };
}

function validEconomy(e) {
  return !!e && (e.project === null || Object.hasOwn(TOWN_PROJECTS, e.project)) &&
    Array.isArray(e.discoveries) && new Set(e.discoveries).size === e.discoveries.length &&
    e.discoveries.every(id => Object.hasOwn(ROOM_SEATS, id)) &&
    RES_DEF.every(r => Object.keys(CRAFT_JOBS).every(job => {
      const count = e.skills?.[r.id]?.[job];
      return Number.isSafeInteger(count) && count >= 0;
    }));
}

function seatDiscoveries(furniture) {
  const seats = furniture.filter(f => f.kind === 'chair' && f.x >= 0 && f.y >= 0);
  const found = [];
  if (seats.some(f => f.y === 0 && f.x >= 2)) found.push('window');
  if (seats.some(f => [1, 2].includes(f.x) && [1, 2].includes(f.y))) found.push('rug');
  if (seats.some(a => seats.some(b => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1))) found.push('pair');
  return found;
}

function discoverSeats() {
  for (const id of seatDiscoveries(S.furniture)) {
    if (S.economy.discoveries.includes(id)) continue;
    S.economy.discoveries.push(id);
    S.res.coin += 3;
    const line = `${ROOM_SEATS[id]}を発見！　お祝いに3コイン`;
    journal('町長', line);
    S.dayLog.push(line);
    icon('hal', '！', 2000);
  }
}

function finishedEpisodes(state) {
  return state.episodes.filter(e => Number.isInteger(e?.day) && (e.day < state.day || (e.day === state.day && state.phase === 'result')));
}

function episodePoints(e) { return e.show ? 4 : 1; }

function townReputation(state) { return finishedEpisodes(state).reduce((sum, e) => sum + episodePoints(e), 0); }

function trained(id, job) { return S.economy.skills[id][job] > 0; }

function workYield(id, job) {
  const bonus = trained(id, job) ? 1 : 0;
  if (job === 'field') return 3 + bonus;
  if (job === 'wood') return 2 + bonus + Number(S.economy.project === 'workshop');
  return 3 - bonus - Number(S.economy.project === 'workshop');
}

function jobHint(id, job) {
  if (job === 'wood') return `木材＋${workYield(id, job)}`;
  if (job === 'field') return `食料＋${workYield(id, job)}${S.economy.project === 'market' ? '・売上3コイン' : ''}`;
  if (job === 'chair') return `材料は木材${workYield(id, job)}`;
  return '';
}

function canBuildProject() {
  return S.day === 2 && S.phase === 'day' && !S.economy.project && townReputation(S) >= PROJECT_REPUTATION;
}

function townReport() {
  const rep = townReputation(S);
  const names = S.economy.discoveries;
  return `<section class="town-report"><h3>町の評判 <strong>${rep} 点</strong></h3>
    <progress aria-label="施設を建てられる評判" max="${PROJECT_REPUTATION}" value="${Math.min(rep, PROJECT_REPUTATION)}"></progress>
    <p>${S.economy.project ? `建設済み　${TOWN_PROJECTS[S.economy.project].name}` : rep >= PROJECT_REPUTATION ? '施設の設計図が開きました' : `施設の設計図まで あと${PROJECT_REPUTATION - rep}点`}</p>
    <h3>部屋の発見 <strong>${names.length} / ${Object.keys(ROOM_SEATS).length}</strong></h3>
    <ul class="seat-book">${Object.entries(ROOM_SEATS).map(([id, name]) => `<li class="${names.includes(id) ? 'known' : ''}">${names.includes(id) ? name : '未発見'}</li>`).join('')}</ul></section>`;
}

function projectChoices(planned) {
  if (S.economy.project) return `<div class="built-note"><b>${TOWN_PROJECTS[S.economy.project].name}</b>　${TOWN_PROJECTS[S.economy.project].detail}</div>`;
  if (!canBuildProject()) return '';
  return `<fieldset id="project-plan"><legend>町の空き地に何を建てる？</legend><p>建設費 ${PROJECT_PRICE}コイン ／ 建てられるのは1軒</p>
    ${Object.entries(TOWN_PROJECTS).map(([id, p]) => `<label><input type="radio" name="town-project" value="${id}" ${planned === id ? 'checked' : ''}><span><b>${p.name}</b><small>${p.detail}</small></span></label>`).join('')}
    <button type="button" id="build-project" disabled>選んだ施設を建てる</button></fieldset>`;
}

function bindProjectChoices() {
  const plan = document.getElementById('project-plan');
  if (!plan) return;
  const build = plan.querySelector('#build-project');
  plan.onchange = () => { build.disabled = !plan.querySelector(':checked') || S.res.coin < PROJECT_PRICE; };
  plan.onchange();
  build.onclick = () => {
    const id = plan.querySelector(':checked')?.value;
    if (!Object.hasOwn(TOWN_PROJECTS, id) || !canBuildProject() || S.res.coin < PROJECT_PRICE) return;
    S.res.coin -= PROJECT_PRICE;
    S.economy.project = id;
    journal('町長', `${TOWN_PROJECTS[id].name}を建てた（${PROJECT_PRICE}コイン）`);
    if (!save()) {
      S.res.coin += PROJECT_PRICE;
      S.economy.project = null;
      S.journal.pop();
      return;
    }
    render();
  };
}
