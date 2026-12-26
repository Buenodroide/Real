// Monta a demonstração (só para gravar o tutorial) em demo-dist/, reaproveitando o index do app.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'demo-dist');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'dist'), out, { recursive: true });
for (const f of ['sw.js', 'instalar-cedo.js', '_headers']) fs.rmSync(path.join(out, f), { force: true });
await build({ entryPoints: [path.join(root, 'src/demo/demo.js')], bundle: true, minify: true, format: 'esm', target: 'es2020', outfile: path.join(out, 'app.js'), logLevel: 'warning' });
let html = fs.readFileSync(path.join(out, 'index.html'), 'utf8').replace(/<script src="instalar-cedo.js"><\/script>\n?/, '').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
fs.writeFileSync(path.join(out, 'index.html'), html);
// tela de entrada de verdade (sem servidor) e a moldura do tutorial
fs.cpSync(path.join(root, 'dist'), path.join(out, 'entrar'), { recursive: true });
fs.copyFileSync(path.join(root, 'scripts/tutorial/moldura.html'), path.join(out, 'moldura.html'));
console.log('demo-dist/ gerado');
