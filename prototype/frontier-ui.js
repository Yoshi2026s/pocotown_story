'use strict';

const valleyDialog = document.getElementById('valley-dialog');
const valleyBody = document.getElementById('valley-body');
let valleyRegion = 'town', valleyTab = 'map', valleyKind = 'orchard', preparingCargo = false;
let completedPlan = false;
function openValley(id='town') {
  valleyRegion = id;
  completedPlan = false;
  valleyTab = 'map';
  preparingCargo = false;
  const r = REGION_BY_ID[id];
  valleyKind = S.frontier.plots[id]?.kind || r.fit || 'orchard';
  valleyDialog.showModal();
  renderValley();
  valleyBody.scrollTop = 0;
  document.getElementById('valley-close').focus({preventScroll:true});
}

function regionPicker() {
  const f=S.frontier;
  return `<div class="valley-atlas"><canvas id="valley-map" aria-hidden="true"></canvas><div class="valley-tiles">${VALLEY_REGIONS.map(r=>{
    const p=f.plots[r.id],status=r.id==='town'?'町の中心':p?`${INDUSTRIES[p.kind].name} Lv.${p.level}`:canReach(f,r)?'開拓できる':'未接続';
    return `<button type="button" data-region="${r.id}" aria-pressed="${r.id===valleyRegion}"><span>${r.name}<small>${status}</small></span></button>`;
  }).join('')}</div></div>`;
}

function regionPanel() {
  const r=REGION_BY_ID[valleyRegion], f=S.frontier, p=f.plots[r.id];
  const tour = '<button type="button" data-act="tour">現地を見る</button>';
  if (r.id === 'town') {
    return `<section class="valley-detail"><h3>雪解けの町 ${tour}</h3><p>東西南北の地区から開拓できます。最初の1地区は無料です。地図から行き先を選んでください。</p></section>`;
  }
  if (!canReach(f,r)) return `<section class="valley-detail"><h3>${r.name} ${tour}</h3><p>隣の地区を開くと街道がつながります。ここでは${INDUSTRIES[r.fit].name}の生産が増えます。</p></section>`;
  if (completedPlan && p) return `<section class="valley-detail"><h3>${r.name} ${tour}</h3><p>${INDUSTRIES[p.kind].name} Lv.${p.level}　毎便 ${INDUSTRIES[p.kind].goods} ×${regionYield(S,r,p.kind,p.level)}</p><button type="button" class="valley-action" data-act="plan">施設の整備案を見る</button></section>`;
  const cost = plotCost(f,r,valleyKind);
  const same = p?.kind === valleyKind, max = same && p.level === 3;
  const level = p ? Math.min(3,p.level+Number(same)) : 1;
  const bonuses = supplyBonuses(S,r,valleyKind);
  const reserve = S.phase !== 'end' && !S.economy.project ? PROJECT_PRICE : 0;
  const affordable = cost === 0 || S.res.coin - cost >= reserve;
  const verb = !p ? '開拓する' : same ? '増築する' : '転業する';
  return `<section class="valley-detail"><h3>${r.name} ${tour}</h3>
    <p>適地は${INDUSTRIES[r.fit].name}${p ? ` ／ 営業中：${INDUSTRIES[p.kind].name} Lv.${p.level}` : ''}</p>
    <div class="valley-kinds" role="group" aria-label="産業を選ぶ">${INDUSTRY_IDS.map(k=>`<button type="button" data-kind="${k}" aria-pressed="${valleyKind===k}">${INDUSTRIES[k].name}</button>`).join('')}</div>
    <p class="yield-preview">Lv.${level}で毎便 ${INDUSTRIES[valleyKind].goods} ×${regionYield(S,r,valleyKind,level)}${bonuses.length ? `（${bonuses.join('・')}）` : ''}</p>
    <p class="trade-tip">隣に${INDUSTRIES[INDUSTRIES[valleyKind].partner].name}があると生産＋1。${p && !same ? '転業しても施設レベルは引き継ぎます。' : ''}</p>
    <button type="button" class="valley-action" data-act="build" ${max || !affordable ? 'disabled' : ''}>${max?'最大レベル':`${cost ? cost+'コインで' : '無料で'}${verb}`}</button>
    ${!affordable && !max ? `<p>資金が足りません。${reserve ? '物語の施設用に4コインを残します。' : '納品や定期便で資金を増やせます。'}</p>` : ''}</section>`;
}

function cargoPanel() {
  const f=S.frontier, goods=nextCargo(S), n=Object.keys(f.plots).length;
  const rows=INDUSTRY_IDS.map(k=>{
    const order=cargoOrder(f,k), filled=f.filled.includes(k);
    return `<article class="cargo-order"><div><b>${INDUSTRIES[k].order}</b><small>${INDUSTRIES[k].goods}　倉庫 ${f.stock[k]}/${warehouseCapacity(f,k)}<br>注文 ${order.need}個　次便＋${goods[k]}</small></div>
    <button type="button" data-ship="${k}" ${filled||!f.turn||f.stock[k]<order.need?'disabled':''}>${filled?'納品済み':`納品 ＋${order.reward}コイン`}</button></article>`;
  }).join('');
  const next = S.phase === 'end' ? `<button type="button" class="valley-action" data-act="${preparingCargo?'advance':'prepare'}" ${n?'':'disabled'}>${preparingCargo?'この内容で便を迎える':'次の便を準備する'}</button>` : '<p>物語の間は夜の配信が終わると定期便が到着します。</p>';
  return `<section class="valley-detail"><h3>商会の定期便 <small>${f.turn ? '第'+f.turn+'便' : '初便の準備中'}</small></h3>
    <p>次の入荷　${INDUSTRY_IDS.map(k=>`${INDUSTRIES[k].goods} ${goods[k]}`).join(' ／ ')}<br>地区収入　${cargoIncome(f,goods)}コイン</p>${next}
    ${S.phase==='end'&&!n?'<p>地図で最初の地区を開くと出発できます。</p>':''}</section>
    <section class="valley-detail"><h3>注文掲示板</h3><p>今の高値品は${INDUSTRIES[INDUSTRY_IDS[(Math.max(1,f.turn)-1)%3]].goods}。各注文は1便につき1回。倉庫が満杯の産品は納品で空きを作れます。</p>${rows}</section>
    <section class="valley-detail"><h3>谷の物産市 <small>${f.fair?'開催済み':'開催準備'}</small></h3>
    <p>地区 ${Math.min(n,4)}/4　産業 ${new Set(Object.values(f.plots).map(p=>p.kind)).size}/3　納品 ${Math.min(f.deliveries,3)}/3</p><p>${f.fair?'初開催のお祝いを受け取りました。以後は全産品の納品単価が1コイン上がります。':'すべて達成すると物産市が開きます。お祝い30コインに加え、納品単価が1コイン上がります。'}</p></section>`;
}

function renderValley(message='') {
  const n=Object.keys(S.frontier.plots).length;
  document.getElementById('valley-ledger').textContent=`${n} / 8地区 開拓　・　${S.res.coin}コイン`;
  document.getElementById('valley-message').textContent=message;
  for(const b of valleyDialog.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed',String(b.dataset.tab===valleyTab));
  valleyBody.innerHTML=valleyTab==='map'?regionPicker()+regionPanel():cargoPanel();
  if(valleyTab==='map') paintValleyAtlas(document.getElementById('valley-map'),S);
}

function handleValleyAction(event) {
  const b=event.target.closest('button');
  if(!b || b.disabled) return;
  const {tab,region,kind,ship,act}=b.dataset;
  if (!tab && !region && !kind && !ship && !act) return;
  let message='';
  if(tab) { valleyTab=tab; preparingCargo=false; }
  if(region) { completedPlan=false; valleyRegion=region; valleyKind=S.frontier.plots[region]?.kind||REGION_BY_ID[region].fit||'orchard'; }
  if(kind) valleyKind=kind;
  if(act==='tour') {
    valleyDialog.close();
    const r=REGION_BY_ID[valleyRegion];
    cam.target=null; centerCam(r.x+0.5,r.y+0.5);
    return;
  }
  if(act==='prepare') preparingCargo=true;
  if(act==='advance' && preparingCargo) { preparingCargo=false; message=changeFrontier('advance'); }
  if(act==='plan') completedPlan=false;
  if(act==='build') {
    const previous=S;
    message=changeFrontier('build',valleyRegion,valleyKind);
    completedPlan=S!==previous;
  }
  if(ship) message=changeFrontier('deliver',null,ship);
  renderValley(message);
  if(tab) valleyBody.scrollTop=0;
  const attr = region?'region':kind?'kind':ship?'ship':act?'act':null;
  if(attr) {
    const value = ({prepare:'advance',advance:'prepare',plan:'build',build:completedPlan?'plan':'build'})[act] || b.dataset[attr];
    const focus = valleyBody.querySelector(`[data-${attr}="${value}"]:not(:disabled)`) || valleyDialog.querySelector('[data-tab][aria-pressed="true"]');
    focus?.focus({preventScroll:true});
  }
}
valleyDialog.addEventListener('click', handleValleyAction);
document.getElementById('valley-close').onclick = () => valleyDialog.close();
document.getElementById('atlas-toggle').onclick = () => openValley(regionAt(...worldPoint(LW/2,LH/2))?.id || 'town');
document.getElementById('map-home').onclick = () => { cam.target=null; centerCam(6.2,5.2); };
