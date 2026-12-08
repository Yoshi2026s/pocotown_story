// 試作版の自動テスト（実ブラウザで遊ぶ流れを確かめる）。スマホ縦画面を基準にする。
const { defineConfig } = require('@playwright/test');

// 開発用の 5173 と重ならないようにする。Codex と同時に動かすときは TEST_PORT=5200（AGENTS.md）
const PORT = Number(process.env.TEST_PORT || 5199);

module.exports = defineConfig({
  testDir: 'tests',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    browserName: 'chromium',
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    locale: 'ja-JP',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `node tools/serve.js prototype ${PORT}`,
    url: `http://127.0.0.1:${PORT}/index.html`,
    // 起動済みのサーバーは使い回さない（別の作業フォルダのゲームをテストして合格してしまうのを防ぐ）
    reuseExistingServer: false,
  },
});
