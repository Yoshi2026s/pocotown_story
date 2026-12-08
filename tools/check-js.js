// 構文チェック：prototype/・tools/・tests/ の .js をすべて node --check にかける（ファイルを足しても設定不要）
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) files.push(p);
  }
})(root + path.sep + 'prototype');
for (const d of ['tools', 'tests']) if (fs.existsSync(path.join(root, d))) (function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) files.push(p);
  }
})(path.join(root, d));

let failed = 0;
for (const f of files) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); }
  catch (e) { failed++; console.error(`構文エラー: ${path.relative(root, f)}\n${e.stderr}`); }
}
console.log(`構文チェック: ${files.length} ファイル、エラー ${failed} 件`);
process.exit(failed ? 1 : 0);
