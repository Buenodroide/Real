// Gera o app em dist/: modelo de telas aprovado + motor + Preact, num único arquivo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { splitTemplate } from './tpl-parse.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// os ícones desenhados (ICONFACE, GRIP, PENCIL...) entram no lugar dos marcadores, como no protótipo
const ICONES = JSON.parse(fs.readFileSync(path.join(root, 'prototipo/icones.json'), 'utf8'));
let tpl = fs.readFileSync(path.join(root, 'prototipo/tpl.html'), 'utf8');
for (const [k, v] of Object.entries(ICONES)) tpl = tpl.split(k).join(v);
const { helmet, body } = splitTemplate(tpl);
fs.writeFileSync(path.join(root, 'src/ui/template.gen.json'), JSON.stringify(body));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const ser = (n) => typeof n === 'string' ? n
  : `<${n[0]}${Object.entries(n[1]).map(([k, v]) => ` ${k}="${esc(v)}"`).join('')}>${n[2].map(ser).join('')}${n[0] === 'link' || n[0] === 'meta' ? '' : `</${n[0]}>`}`;
const head = helmet.map(ser).join('\n');

const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);
await build({
  entryPoints: [path.join(root, 'src/ui/main.js')],
  bundle: true, minify: true, format: 'esm', target: 'es2020',
  outfile: path.join(dist, 'app.js'), logLevel: 'warning',
});
for (const f of ['real-icon.webp', 'real-icon-app.webp']) fs.copyFileSync(path.join(root, 'prototipo', f), path.join(dist, f));
fs.writeFileSync(path.join(dist, 'index.html'), `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Real</title>
<link rel="icon" href="real-icon-app.webp">
${head}
</head>
<body>
<div id="app"></div>
<script type="module" src="app.js"></script>
</body>
</html>
`);
console.log('dist/ gerado');
