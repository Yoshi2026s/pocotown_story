'use strict';
const { test, expect } = require('@playwright/test');
const key = 'pocotown_proto_v1';
const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const dialog = page => page.locator('#valley-dialog');
async function startOldTown(page, version=2, coins=100) {
  await page.goto('/index.html');
  await page.locator('#go').click();
  const old = await saved(page);
  old.v=version; old.day=3; old.phase='end'; old.res.coin=coins;
  old.answers={q1:'配信の夜',q2:'木を集めた'}; delete old.frontier;
  if(version===1) delete old.economy;
  const raw=JSON.stringify(old);
  await page.evaluate(([k,v])=>localStorage.setItem(k,v),[key,raw]);
  await page.reload();
  return raw;
}
async function build(page,id,kind) {
  await page.locator('[data-region="'+id+'"]').click();
  await page.locator('[data-kind="'+kind+'"]').click();
  await page.locator('[data-act="build"]').click();
}
const tab = (page,id)=>page.locator('[data-tab="'+id+'"]').click();
async function nextBoat(page) {
  await page.locator('[data-act="prepare"]').click();
  await page.locator('[data-act="advance"]').click();
}

test('地図の描画スクリプトを読み込み中でもカメラをリサイズできる',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/render-frontier.js',async route=>{
    await page.waitForFunction(()=>typeof globalThis.resizeCanvas === 'function');
    await page.evaluate(()=>globalThis.dispatchEvent(new Event('resize')));
    await route.continue();
  });
  await page.goto('/index.html');
  await page.locator('#atlas-toggle').click();
  await expect(dialog(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test('中央と外縁を往復し、未接続地区は現地だけを見られる', async ({page})=>{
  await page.goto('/index.html');
  await page.locator('#atlas-toggle').click();
  await expect(page.locator('[data-region]')).toHaveCount(9);
  await page.locator('[data-region="slate"]').click();
  await expect(dialog(page)).toContainText('隣の地区を開くと');
  await expect(page.locator('[data-act="build"]')).toHaveCount(0);
  await page.locator('[data-act="tour"]').click();
  await expect(page.locator('#map-home')).toBeVisible();
  await page.locator('#atlas-toggle').click();
  await expect(page.locator('[data-region="slate"]')).toHaveAttribute('aria-pressed','true');
  await page.locator('#valley-close').click();
  await page.locator('#map-home').click();
  await expect(page.locator('#map-home')).toBeHidden();
  await expect(page.locator('#go')).toBeVisible();
});

test('v2で所持金ゼロでも初便から取引でき、バックアップ・回答・納品が残る', async ({page})=>{
  const raw=await startOldTown(page,2,0);
  const migrated=await saved(page);
  expect(migrated.v).toBe(3);
  expect(await page.evaluate(k=>localStorage.getItem(k+'_backup_v2'),key)).toBe(raw);
  await page.locator('#continue-valley').click();
  await build(page,'meadow','orchard');
  await tab(page,'cargo');
  await nextBoat(page);
  expect((await saved(page)).frontier.stock.orchard).toBe(2);
  await page.locator('[data-ship="orchard"]').click();
  const first=await saved(page);
  expect(first.res.coin).toBe(12);
  expect(first.frontier.deliveries).toBe(1);
  await expect(page.locator('[data-ship="orchard"]')).toBeDisabled();
  await page.reload();
  expect((await saved(page)).frontier).toEqual(first.frontier);
  expect((await saved(page)).answers).toEqual(migrated.answers);
  await page.locator('#continue-valley').click();
  await tab(page,'map');
  await build(page,'cedar','mill');
  expect((await saved(page)).res.coin).toBe(0);
});

test('連携・増築・転業の収量と物産市が確定し、報酬は一度だけ',async({page})=>{
  await startOldTown(page);
  await page.locator('#continue-valley').click();
  for(const [id,industry] of [['birch','mill'],['slate','quarry'],['meadow','orchard'],['cedar','mill']]) await build(page,id,industry);
  await build(page,'birch','mill');
  await tab(page,'cargo');
  await nextBoat(page);
  const first=await saved(page);
  expect(first.frontier.stock).toEqual({mill:6,quarry:2,orchard:3});
  for(const k of ['orchard','mill','quarry']) await page.locator('[data-ship="'+k+'"]').click();
  const fair=await saved(page);
  expect(fair.frontier.fair).toBe(true);
  expect(fair.res.coin-first.res.coin).toBe(10+6+6+30);
  await tab(page,'map');await build(page,'birch','orchard');
  expect((await saved(page)).frontier.plots.birch).toEqual({kind:'orchard',level:2});
  await tab(page,'cargo');await nextBoat(page);
  const after=await saved(page);
  expect(after.res.coin-fair.res.coin).toBe(0); // 転業8コイン、4地区の便収入8コイン
  expect(after.frontier.filled).toEqual([]);
  await page.reload();expect((await saved(page)).frontier.fair).toBe(true);
});

test('満杯の倉庫では便を進めても収入は増えず、注文で生産が再開する',async({page})=>{
  await startOldTown(page,2,0);
  await page.locator('#continue-valley').click();
  await build(page,'meadow','orchard');
  await tab(page,'cargo');
  for (let i=0;i<5;i++) await nextBoat(page);
  const full=await saved(page);
  expect(full.frontier.stock.orchard).toBe(10);
  await nextBoat(page);
  expect((await saved(page)).res.coin).toBe(full.res.coin);
  expect((await saved(page)).frontier.stock.orchard).toBe(10);
  await page.locator('[data-ship="orchard"]').click();
  const sold=await saved(page);
  expect(sold.frontier.stock.orchard).toBe(8);
  await nextBoat(page);
  expect((await saved(page)).frontier.stock.orchard).toBe(10);
  expect((await saved(page)).res.coin).toBe(sold.res.coin+2);
});

test('v2の退避に失敗したときは旧セーブを上書きしない',async({page})=>{
  await page.goto('/index.html'); await page.locator('#go').click();
  const old=await saved(page); old.v=2; delete old.frontier;
  const raw=JSON.stringify(old);
  await page.evaluate(([k,v])=>localStorage.setItem(k,v),[key,raw]);
  await page.addInitScript(()=>{const set=globalThis.Storage.prototype.setItem;
    globalThis.Storage.prototype.setItem=function(k,v){if(k.endsWith('_backup_v2')) throw new Error('quota'); return set.call(this,k,v);};
  });
  await page.reload();await expect(page.locator('#savewarn')).toContainText('読み込めませんでした');
  await page.locator('#go').click();
  expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBe(raw);
});

test('別タブの開拓と保存失敗で施設や残高を二重確定しない',async({page,context})=>{
  await startOldTown(page);
  await page.locator('#continue-valley').click();
  const other=await context.newPage(); await other.goto('/index.html');
  await other.locator('#continue-valley').click();
  await build(other,'birch','mill');
  const first=await saved(other);
  await build(page,'meadow','orchard');
  await expect(page.locator('#valley-message')).toContainText('保存できません');
  expect(await saved(page)).toEqual(first);
  await page.reload();await page.locator('#continue-valley').click();
  await page.evaluate(()=>{ globalThis.Storage.prototype.setItem=function(){throw new Error('quota');}; });
  await build(page,'pass','quarry');
  await expect(page.locator('#valley-message')).toContainText('保存できません');
  expect(await saved(page)).toEqual(first);
  await other.close();
});
