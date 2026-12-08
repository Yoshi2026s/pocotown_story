// 試作版をスマホやブラウザで確かめるための、小さなローカルサーバー（依存パッケージなし）
// 使い方: node tools/serve.js [フォルダ] [ポート]   例: node tools/serve.js prototype 5173
// 同じWi-Fiのスマホから開くときは HOST=0.0.0.0 を付けて起動する
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(process.argv[2] || 'prototype');
const realRoot = fs.realpathSync(root);
const port = +process.argv[3] || 5173;
const host = process.env.HOST || '127.0.0.1';
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.md': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8',
};
http.createServer((req, res) => {
  let u;
  try { u = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (u.includes('\0')) { res.writeHead(400); return res.end(); }
  if (u.endsWith('/')) u += 'index.html';
  const file = path.resolve(root, '.' + u);
  const inside = f => f === realRoot || f.startsWith(realRoot + path.sep);
  // リンクをたどった先も含めて、配信フォルダの中にあるものだけ返す
  fs.realpath(file, (err, real) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    if (!inside(real)) { res.writeHead(403); return res.end(); }
    fs.readFile(real, (err2, data) => {
      if (err2) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': types[path.extname(real)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  });
}).listen(port, host, () => console.log(`serving ${root} on http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/`));
