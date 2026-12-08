// 試作版をスマホやブラウザで確かめるための、小さなローカルサーバー（依存パッケージなし）
// 使い方: node tools/serve.js [フォルダ] [ポート] [--lan]   例: node tools/serve.js prototype 5173
// --lan（または HOST=0.0.0.0）で、同じWi-Fiのスマホから開けるようにし、スマホ用のURLを表示する
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const lan = process.argv.includes('--lan');
const root = path.resolve(args[0] || 'prototype');
const realRoot = fs.realpathSync(root);
const port = +args[1] || 5173;
const host = process.env.HOST || (lan ? '0.0.0.0' : '127.0.0.1');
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
}).listen(port, host, () => {
  console.log(`serving ${root} on http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/`);
  if (host === '0.0.0.0') {
    // スマホで開くURL（同じWi-Fiにつながっていること。初回は Windows のファイアウォールで許可が要ることがある）
    const ips = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
    if (!ips.length) console.log('スマホ用のURLが見つかりません（Wi-Fiにつながっていますか？）');
    else console.log(['スマホで開くURL:', ...ips.map(ip => `  http://${ip}:${port}/`)].join('\n'));
  }
});
