# ポコタウン物語：開発メモ（Claude向け）

## 決まっていること
- **スマホの縦画面だけで遊ぶ前提で作る。** 確認は 375×812 前後の縦画面を基準にする。横画面やパソコン向けの配置は作らない（パソコンではスマホの大きさで表示、横向きでは縦向きを案内する）。
- タップできるものは 44px 以上。ノッチ・ホームバーの安全領域を避ける。
- 実在の配信アプリの名前・ロゴ・画面は使わない。参考にするのは仕組みだけで、見た目は独自に描く。特定のゲームの見た目を再現しない。
- 試遊者向けの文章（`prototype/あそびかた.md`、ゲーム内の案内・台詞）で、確かめたい仕組み（常連が見た枠を覚えている）を明かさない。

## 動かし方
- 試作版：`node tools/serve.js prototype 5173` → http://localhost:5173/
  - Claude のブラウザ確認は `.claude/launch.json` の「pocotown」を使う
  - 同じWi-Fiのスマホで試すとき：PowerShell で `$env:HOST='0.0.0.0'; node tools/serve.js prototype 5173` を実行し、スマホで `http://<このPCのIPアドレス>:5173/` を開く
- テスト：`npm test`（構文チェック＋Playwright で実ブラウザのテスト。スマホ縦 375×812）。初回だけ `npm ci` と `npx playwright install chromium`
  - テストは `tests/game.spec.js`。遊ぶ流れや保存まわりを変えたら、ここにテストを足す
  - GitHub Actions（`.github/workflows/test.yml`）がプッシュとプルリクエストのたびに同じテストを走らせる
- ゲーム本体は依存なし。`package.json` の依存はテスト用だけ
- 読み込み順：`render.js`（描画）→ `game.js`（進行・保存）。ビルドなし、依存パッケージなし。
- 保存は localStorage の `pocotown_proto_v1`。確認でテスト用データを入れたら、元に戻す（プレイ途中のデータを消さない）。

## Git
- 名義はこのリポジトリのローカル設定（Yoshi2026s / GitHub の noreply アドレス）を使う。
- コミット・プッシュはユーザーに頼まれたときだけ。作業はブランチを切ってプルリクエストで main へ。
- このフォルダは OneDrive の中にある。同期中に `.git` が壊れることがあるので、おかしいときは GitHub から取り直す。

## 環境
- Python は入っていない。スクリプトは Node.js で書く。
