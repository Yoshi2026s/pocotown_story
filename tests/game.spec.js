// 試作版の自動テスト：読み込み、1日目の流れ、保存からの再開、壊れた保存データの保護、横向きの案内
const { test, expect } = require('@playwright/test');

const SAVE_KEY = 'pocotown_proto_v1';
const go = page => page.locator('#panel button.primary');

// ページのエラーを集め、テストの最後に「エラーなし」を確かめる
test.beforeEach(async ({ page }, info) => {
  info.errors = [];
  page.on('pageerror', e => info.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') info.errors.push(m.text()); });
});
test.afterEach(async ({}, info) => {
  expect(info.errors, 'ページでエラーが出ていない').toEqual([]);
});

async function readSave(page) {
  return page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), SAVE_KEY);
}

// 1日目を最後まで進めて、2日目の朝まで行く
async function playDay1(page) {
  await page.goto('/index.html');
  await expect(page.locator('#panel h2')).toHaveText('雪解けの谷');
  await go(page).click();                                   // 昼の仕事を決める
  await expect(go(page)).toHaveText('昼を進める');
  await go(page).click();
  await page.locator('#put').click();                       // 椅子を町長宅に置く
  await page.locator('[data-cell]:not([disabled])').first().click();
  await expect(go(page)).toHaveText('夜の配信へ');
  await go(page).click();
  await expect(go(page)).toHaveText('配信を始める');
  await go(page).click();
  await expect(page.locator('#phonewrap')).toBeVisible();
  // 枠ごとにコメントが流れ終わるとボタンが押せるようになる
  while (true) {
    const btn = go(page);
    await expect(btn).toBeEnabled({ timeout: 20_000 });
    const label = await btn.textContent();
    await btn.click();
    if (label.includes('配信を終える')) break;
  }
  await expect(page.locator('#phonewrap')).toBeHidden();
  await expect(go(page)).toHaveText('翌朝へ');
  await go(page).click();
}

test('読み込める：上の帯・町・下のボタンが出る', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('#dayinfo')).toContainText('1');
  await expect(page.locator('#resinfo .pill')).toHaveCount(3);
  await expect(page.locator('#cv')).toBeVisible();
  for (const id of ['#btn-journal', '#btn-res', '#btn-menu']) await expect(page.locator(id)).toBeVisible();
  await expect(page.locator('#rotate')).toBeHidden();
});

test('1日目を遊び切ると、2日目の朝に常連が一度だけ来る', async ({ page }) => {
  await playDay1(page);
  await expect(page.locator('#panel h2')).toContainText('2日目の朝：来訪');
  const s = await readSave(page);
  expect(s.day).toBe(2);
  const todays = s.visits.filter(v => v.day === 2);
  expect(todays.length).toBeGreaterThan(0);
  const coin = s.res.coin;

  // 「次へ」を押す前に再読み込みしても、報酬と日誌は二重に増えない
  const journalLen = s.journal.length;
  await page.reload();
  await expect(page.locator('#panel h2')).toContainText('2日目の朝：来訪');
  const s2 = await readSave(page);
  expect(s2.res.coin).toBe(coin);
  expect(s2.journal.length).toBe(journalLen);

  // 全員の来訪を読み終えると朝のまとめになる
  for (let i = 0; i < todays.length; i++) await page.locator('#next').click();
  await expect(page.locator('#panel h2')).toContainText('2日目の朝');
  await expect(page.locator('#panel')).toContainText('今朝の来訪');
});

test('途中で閉じても、続きから再開できる', async ({ page }) => {
  await page.goto('/index.html');
  await go(page).click();
  await expect(go(page)).toHaveText('昼を進める');
  await page.reload();
  await expect(go(page)).toHaveText('昼を進める');
  expect((await readSave(page)).phase).toBe('day');
});

test('壊れた保存データは消さずに残し、案内を出す', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(k => localStorage.setItem(k, '{こわれたデータ'), SAVE_KEY);
  await page.reload();
  await expect(page.locator('#savewarn')).toBeVisible();
  await expect(page.locator('#savewarn')).toContainText('読み込めませんでした');
  // 操作しても上書きされない
  await go(page).click();
  expect(await page.evaluate(k => localStorage.getItem(k), SAVE_KEY)).toBe('{こわれたデータ');
});

test('中身の欠けた保存データも、壊れたものとして守る', async ({ page }) => {
  await page.goto('/index.html');
  await go(page).click();
  const broken = await page.evaluate(k => {
    const s = JSON.parse(localStorage.getItem(k));
    s.phase = 'broadcast'; s.slots = [{ residentId: 'mina', theme: '部屋', show: null, no: 1 }]; s.broadcastIdx = 0;
    s.broadcast = { watching: { momo: 0 }, scripts: [[{ who: 'a', text: 'b' }]] };   // ユウの視聴先が欠けている
    const raw = JSON.stringify(s); localStorage.setItem(k, raw); return raw;
  }, SAVE_KEY);
  await page.reload();
  await expect(page.locator('#savewarn')).toContainText('読み込めませんでした');
  expect(await page.evaluate(k => localStorage.getItem(k), SAVE_KEY)).toBe(broken);
});

test('別のタブで先に進んだら、古いタブは保存しない', async ({ page, context }) => {
  await page.goto('/index.html');
  await go(page).click();                                   // 1つ目のタブで昼へ（保存される）
  await expect(go(page)).toHaveText('昼を進める');
  const page2 = await context.newPage();
  await page2.goto('/index.html');
  await expect(go(page2)).toHaveText('昼を進める');
  await go(page2).click();                                  // 2つ目のタブで先に進める
  await expect(page2.locator('#put')).toBeVisible();
  const ahead = await readSave(page2);
  await go(page).click();                                   // 古いタブで操作
  await expect(page.locator('#savewarn')).toContainText('別のタブ');
  const after = await readSave(page);
  expect(after.rev).toBe(ahead.rev);
  expect(after.phase).toBe(ahead.phase);
  await page2.close();
});

test('知らない新しい版の保存データは、読み込まず上書きもしない', async ({ page }) => {
  await page.goto('/index.html');
  await go(page).click();
  const future = await page.evaluate(k => {
    const s = JSON.parse(localStorage.getItem(k)); s.v = 3; s.rev = 99; s.future = true;
    const raw = JSON.stringify(s); localStorage.setItem(k, raw); return raw;
  }, SAVE_KEY);
  await go(page).click();                                   // 開いたままの古いタブで操作しても
  await expect(page.locator('#savewarn')).toBeVisible();
  expect(await page.evaluate(k => localStorage.getItem(k), SAVE_KEY)).toBe(future);
  await page.reload();                                      // 開き直しても
  await expect(page.locator('#savewarn')).toContainText('読み込めませんでした');
  expect(await page.evaluate(k => localStorage.getItem(k), SAVE_KEY)).toBe(future);
});

test('2日目の昼の案内は、確かめたい仕組みを明かさない', async ({ page }) => {
  await playDay1(page);
  const visits = (await readSave(page)).visits.filter(v => v.day === 2).length;
  for (let i = 0; i < visits; i++) await page.locator('#next').click();
  await go(page).click();                                   // 昼の仕事を決める
  await expect(page.locator('#panel h2')).toContainText('昼：仕事を決める');
  const hint = await page.locator('#panel .hint').first().textContent();
  for (const word of ['覚えて', '見た配信', '別の枠']) expect(hint).not.toContain(word);
});

test('配置の発見は場所を戻しても増殖せず、手帳と保存から再開できる', async ({ page }) => {
  await page.goto('/index.html');
  await go(page).click();
  await go(page).click();
  await page.locator('#put').click();
  const at = pos => page.locator('[data-cell="' + pos + '"]');
  await at('2,0').click();
  const first = await readSave(page);
  expect(first.economy.discoveries).toEqual(['window']);
  expect(first.economy.skills.hal.chair).toBe(1);
  for (const pos of ['1,1', '2,0']) {
    await page.locator('#mv').click();
    await at(pos).click();
  }
  await page.reload();
  const after = await readSave(page);
  expect(after.res.coin - first.res.coin).toBe(3);
  await page.locator('#btn-town').click();
  await expect(page.locator('.seat-book .known')).toHaveCount(2);
});

for (const project of ['market', 'workshop']) {
  test('2日目の建設と仕事の効果・翌朝の営業：' + project, async ({ page }) => {
    await playDay1(page);
    const start = await readSave(page);
    const guests = start.visits.filter(v => v.day === 2).length;
    for (let i = 0; i < guests; i++) await page.locator('#next').click();
    await go(page).click();
    const before = await readSave(page);
    await page.locator('input[value="' + project + '"]').check();
    await page.locator('#build-project').click();
    await page.reload();
    expect((await readSave(page)).res.coin).toBe(before.res.coin - 4);
    await expect(page.locator('#project-plan')).toHaveCount(0);
    await go(page).click();
    const worked = await readSave(page);
    expect(worked.economy.project).toBe(project);
    expect(worked.economy.skills.mina.field).toBe(2);
    expect(worked.res.food - before.res.food).toBe(4);
    expect(worked.res.wood - before.res.wood).toBe(project === 'workshop' ? 3 : 1);
    expect(worked.res.coin - before.res.coin).toBe(project === 'market' ? -1 : -4);
    await page.locator('#put').click();
    await page.locator('[data-cell="1,0"]').click();
    expect((await readSave(page)).economy.discoveries).toContain('pair');
    await go(page).click();
    await go(page).click();
    await go(page).click();
    await go(page).click();
    const night = await readSave(page);
    expect(night.phase).toBe('result');
    await go(page).click();
    const firstGuest = await readSave(page);
    expect(firstGuest.res.coin - night.res.coin).toBe(project === 'market' ? 7 : 5);
    await page.reload();
    expect((await readSave(page)).res.coin).toBe(firstGuest.res.coin);
    await page.locator('#next').click();
    expect((await readSave(page)).res.coin - firstGuest.res.coin).toBe(5);
    await page.locator('#next').click();
    await expect(page.locator('#q2')).toBeVisible();
  });
}

test('旧版の配信途中から復元し、一度だけ原本を退避する', async ({ page }) => {
  await page.goto('/index.html');
  await go(page).click();
  await go(page).click();
  await page.locator('#put').click();
  await page.locator('[data-cell="2,0"]').click();
  await go(page).click();
  await go(page).click();
  const old = await readSave(page);
  old.v = 1;
  delete old.economy;
  old.answers.q1 = '引き継ぐ回答';
  const raw = JSON.stringify(old);
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [SAVE_KEY, raw]);
  await page.reload();
  await expect(page.locator('#phonewrap')).toBeVisible();
  const upgraded = await readSave(page);
  expect(upgraded.v).toBe(2);
  expect(upgraded.answers).toEqual(old.answers);
  expect(upgraded.res).toEqual(old.res);
  expect(upgraded.broadcast).toEqual(old.broadcast);
  expect(upgraded.economy.skills.soh.wood).toBe(1);
  expect(upgraded.economy.discoveries).toEqual(['window']);
  await page.reload();
  expect((await readSave(page)).rev).toBe(upgraded.rev);
  expect(await page.evaluate(k => localStorage.getItem(k + '_backup_v1'), SAVE_KEY)).toBe(raw);
});

test('スマホを横にすると、縦向きの案内が出る', async ({ page }) => {
  await page.setViewportSize({ width: 812, height: 375 });
  await page.goto('/index.html');
  await expect(page.locator('#rotate')).toBeVisible();
  await expect(page.locator('#rotate')).toContainText('縦向き');
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.locator('#rotate')).toBeHidden();
});

test('下のボタン：住人とメニューの窓が開いて閉じる', async ({ page }) => {
  await page.goto('/index.html');
  await page.locator('#btn-res').click();
  await expect(page.locator('#modal')).toBeVisible();
  await expect(page.locator('#modal-body .rescard')).toHaveCount(3);
  await page.locator('#modal-close').click();
  await expect(page.locator('#modal')).toBeHidden();
  await page.locator('#btn-menu').click();
  await expect(page.locator('#m-reset')).toBeVisible();
});
