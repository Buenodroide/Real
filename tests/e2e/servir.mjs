// Serve dist/ em http://127.0.0.1:3000 para o teste de ponta a ponta.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const dist = path.resolve('dist');
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
http.createServer((q, r) => {
  let f = path.join(dist, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(dist)) { r.writeHead(403); return r.end(); }
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, b) => {
    if (e) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' });
    r.end(b);
  });
}).listen(3000, '127.0.0.1', () => console.log('app em http://127.0.0.1:3000/'));
