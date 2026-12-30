// Gera o app em dist/: modelo de telas aprovado + motor + Preact, num único arquivo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { splitTemplate } from './tpl-parse.mjs';
import { ajustar } from './app-ajustes.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// os ícones desenhados (ICONFACE, GRIP, PENCIL...) entram no lugar dos marcadores, como no protótipo
const ICONES = JSON.parse(fs.readFileSync(path.join(root, 'prototipo/icones.json'), 'utf8'));
let tpl = fs.readFileSync(path.join(root, 'prototipo/tpl.html'), 'utf8');
for (const [k, v] of Object.entries(ICONES)) tpl = tpl.split(k).join(v);
const { helmet, body } = splitTemplate(tpl);
fs.writeFileSync(path.join(root, 'src/ui/template.gen.json'), JSON.stringify(ajustar(body)));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const ser = (n) => typeof n === 'string' ? n
  : `<${n[0]}${Object.entries(n[1]).map(([k, v]) => ` ${k}="${esc(v)}"`).join('')}>${n[2].map(ser).join('')}${n[0] === 'link' || n[0] === 'meta' ? '' : `</${n[0]}>`}`;
// fontes servidas pelo próprio app: sem chamadas ao Google Fonts (privacidade e funcionamento sem esse serviço)
const semGoogle = helmet.filter((n) => !(typeof n !== 'string' && n[0] === 'link' && /fonts\.(googleapis|gstatic)/.test(n[1].href || '')));
if (semGoogle.length !== helmet.length - 2) throw new Error('links do Google Fonts no modelo mudaram: revise build-app');
const head = semGoogle.map(ser).join('\n');
const FONTES = [['Inter', 'inter', [400, 500, 600]], ['Space Grotesk', 'space-grotesk', [500, 700]]];

const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);
await build({
  entryPoints: [path.join(root, 'src/ui/main.js')],
  bundle: true, minify: true, format: 'esm', target: 'es2020',
  outfile: path.join(dist, 'app.js'), logLevel: 'warning',
  // endereço do projeto Supabase e chave pública do app (anon): vêm do ambiente de montagem,
  // nunca do repositório. A chave administrativa (service_role) nunca entra no app.
  define: {
    'process.env.REAL_SUPABASE_URL': JSON.stringify(process.env.REAL_SUPABASE_URL || ''),
    'process.env.REAL_SUPABASE_ANON_KEY': JSON.stringify(process.env.REAL_SUPABASE_ANON_KEY || ''),
  },
});
for (const f of ['real-icon.webp', 'real-icon-app.webp']) fs.copyFileSync(path.join(root, 'prototipo', f), path.join(dist, f));
// instalação no aparelho: ícones, manifesto e service worker (só telas e código; nunca dados)
for (const f of ['icone-192.png', 'icone-512.png', 'icone-maskable-512.png', 'apple-touch-icon.png', 'sw.js', 'instalar-cedo.js']) fs.copyFileSync(path.join(root, 'src/pwa', f), path.join(dist, f));
fs.writeFileSync(path.join(dist, 'manifest.webmanifest'), JSON.stringify({
  id: './', name: 'Real', short_name: 'Real', description: 'Finanças da família',
  lang: 'pt-BR', start_url: './', scope: './', display: 'standalone', orientation: 'any',
  background_color: '#000000', theme_color: '#000000',
  icons: [
    { src: 'icone-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}, null, 2));
fs.mkdirSync(path.join(dist, 'fontes'));
let fontCss = '';
for (const [familia, pasta, pesos] of FONTES) for (const w of pesos) {
  const f = `${pasta}-latin-${w}-normal.woff2`;
  fs.copyFileSync(path.join(root, 'node_modules/@fontsource', pasta, 'files', f), path.join(dist, 'fontes', f));
  fontCss += `@font-face{font-family:'${familia}';font-style:normal;font-weight:${w};font-display:swap;src:url(fontes/${f}) format('woff2')}`;
}
// cabeçalhos de segurança servidos pela Cloudflare Pages
fs.writeFileSync(path.join(dist, '_headers'), `/*
  Content-Security-Policy: frame-ancestors 'none'
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), geolocation=(), microphone=(self), payment=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains
/index.html
  Cache-Control: no-cache
/
  Cache-Control: no-cache
/sw.js
  Cache-Control: no-cache
/instalar-cedo.js
  Cache-Control: no-cache
/manifest.webmanifest
  Content-Type: application/manifest+json
  Cache-Control: no-cache
/app.js
  Cache-Control: no-cache
/mom/*
  Cache-Control: no-store
  X-Robots-Tag: noindex, nofollow
`);
// política de conteúdo: o app só carrega o que é dele e só conversa com o próprio Supabase
const sbOrigem = process.env.REAL_SUPABASE_URL ? new URL(process.env.REAL_SUPABASE_URL).origin : '';
const csp = [`default-src 'self'`, `script-src 'self'`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data:`, `font-src 'self'`,
  `connect-src 'self' ${sbOrigem}`.trim(), `base-uri 'none'`, `form-action 'none'`, `object-src 'none'`].join('; ');
fs.writeFileSync(path.join(dist, 'index.html'), `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Real</title>\n<meta name="referrer" content="no-referrer">\n<meta http-equiv="Content-Security-Policy" content="${csp}">
<link rel="icon" href="real-icon-app.webp">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="theme-color" content="#000000">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Real">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<script src="instalar-cedo.js"></script>
${head}
<style>${fontCss}body{margin:0;background:#000;color:#e8eef6;font:14px/1.45 Inter,system-ui,sans-serif}</style>
</head>
<body>
<div id="app"></div>
<script type="module" src="app.js"></script>
</body>
</html>
`);
// página do link do MOM (sem login): dist/mom/index.html + mom.js. Mesma política de conteúdo do app.
fs.mkdirSync(path.join(dist, 'mom'));
await build({
  entryPoints: [path.join(root, 'src/mom/pagina.js')],
  bundle: true, minify: true, format: 'esm', target: 'es2020',
  outfile: path.join(dist, 'mom', 'mom.js'), logLevel: 'warning',
  define: {
    'process.env.REAL_SUPABASE_URL': JSON.stringify(process.env.REAL_SUPABASE_URL || ''),
    'process.env.REAL_SUPABASE_ANON_KEY': JSON.stringify(process.env.REAL_SUPABASE_ANON_KEY || ''),
  },
});
const momCss = fontCss.replace(/url\(fontes\//g, 'url(../fontes/') + `*{box-sizing:border-box;min-width:0;-webkit-tap-highlight-color:transparent}
body{margin:0;background:#0a0e14;color:#e8eef6;font:14px/1.45 Inter,system-ui,sans-serif}
main{max-width:520px;margin:0 auto;padding:18px 14px 40px}
button{cursor:pointer;border:0;background:none;padding:0;color:inherit;font:inherit}
.br{font-family:'Space Grotesk',system-ui;font-weight:700}.num{font-variant-numeric:tabular-nums;white-space:nowrap}.mut{color:#8696aa;font-size:12px}.el{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.card{background:#0e141c;border:1px solid #1e2935;border-radius:14px;padding:12px;margin-top:10px}.rw{display:flex;align-items:center;gap:6px;padding:6px 0;border-bottom:1px solid #161f2a}
.in{padding:0 10px;border-radius:12px;background:#161f2b;border:1px solid #243142;font-size:16px;color:#e8eef6;color-scheme:dark}
.b2{height:42px;padding:0 14px;border-radius:12px;border:1px solid #243142;background:#111821;font-weight:600;font-size:14px}
.op{display:flex;align-items:center;gap:9px;width:100%;text-align:left;min-height:38px;font-size:14px}
.vals{display:flex;flex-direction:column;align-items:flex-end;font-size:11.5px;line-height:1.3;font-variant-numeric:tabular-nums;white-space:nowrap}
.dot{width:20px;height:20px;flex:none;border-radius:50%;border:2px solid #6b7a8e;display:inline-grid;place-items:center}.dot.on{border-color:#3ee0d0}.dot.on::after{content:"";width:10px;height:10px;border-radius:50%;background:#3ee0d0}
.yn{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px}
.y,.n{height:52px;border-radius:14px;font:700 17px 'Space Grotesk',system-ui}.y{background:#22c55e;color:#03210f}.n{background:#ef4444;color:#2a0505}
.toast{position:fixed;left:14px;right:14px;bottom:18px;max-width:500px;margin:0 auto;background:#0f2a26;border:1px solid #3ee0d0;border-radius:14px;padding:12px 14px;font-size:14px}`;
fs.writeFileSync(path.join(dist, 'mom', 'index.html'), `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>MOM</title>
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex, nofollow">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="theme-color" content="#0a0e14">
<style>${momCss}</style>
</head>
<body>
<main id="mom"><p class="mut">Carregando…</p></main>
<script type="module" src="mom.js"></script>
</body>
</html>
`);
console.log('dist/ gerado');
