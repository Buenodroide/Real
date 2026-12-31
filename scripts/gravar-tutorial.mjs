// Grava o vídeo tutorial do Real (nível usuário) a partir da demonstração: família de exemplo,
// sem servidor e sem dados de ninguém. Uso: npm run build && node scripts/build-demo.mjs &&
// node scripts/gravar-tutorial.mjs <pasta-de-saída>. Gera tutorial-real.mp4 (vertical, legendado).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const req = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = req('playwright')); } catch { ({ chromium } = createRequire('/usr/lib/node_modules/')('playwright')); }

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const demo = path.join(root, 'demo-dist');
const saida = path.resolve(process.argv[2] || 'tutorial');
fs.mkdirSync(saida, { recursive: true });

// servidor local da demonstração
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => {
  let f = path.join(demo, decodeURIComponent(q.url.split('?')[0]));
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
}).listen(3150, '127.0.0.1');
const BASE = 'http://127.0.0.1:3150/';

const W = 390, H = 1000, Z = 2;
const browser = await chromium.launch();
const ctx = await browser.newContext({
  // a gravação de vídeo não usa a densidade de pixels: a moldura é ampliada 2x (zoom) para ficar nítida
  viewport: { width: W * Z, height: H * Z }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'pt-BR',
  recordVideo: { dir: saida, size: { width: W * Z, height: H * Z } },
});
const page = await ctx.newPage();
const erros = [];
page.on('pageerror', (e) => erros.push(e.message));
await page.goto(BASE + 'moldura.html');
await page.addStyleTag({ content: `body{zoom:${Z}}` });
const f = page.frameLocator('#tela');
const espera = (ms) => page.waitForTimeout(ms);

const TOTAL = 12;
let n = 0;
// legenda: tempo de leitura proporcional ao texto (mínimo 2,8 s)
async function leg(etapa, texto, extra = 0) {
  await page.evaluate(([e, t, p]) => window.legenda(e, t, p), [etapa, texto, n / TOTAL]);
  await espera(Math.max(2800, texto.length * 62) + extra);
}
const etapa = (t) => { n++; return `${n} de ${TOTAL} · ${t}`; };
// toque visível e depois o clique
async function toca(loc, pausa = 700) {
  await loc.scrollIntoViewIfNeeded();
  const bb = await loc.boundingBox();
  if (bb) await page.evaluate(([x, y]) => window.toque(x, y), [bb.x + bb.width / 2, bb.y + bb.height / 2]);
  await espera(380);
  // com a moldura ampliada, o clique por coordenadas erra o alvo: aciona o botão direto
  await loc.evaluate((el) => el.click());
  await espera(pausa);
}
const botao = (nome, raiz = f) => raiz.getByRole('button', { name: nome, exact: true }).last();
async function abrir(url) {
  await page.evaluate((u) => { document.getElementById('tela').src = u; }, url);
  await f.locator('#app *').first().waitFor();
  await espera(900);
}
const rola = (y) => f.locator('html').evaluate((el, yy) => el.ownerDocument.defaultView.scrollBy({ top: yy, behavior: 'smooth' }), y);
const rolaAte = async (texto) => { await f.getByText(texto, { exact: false }).first().evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' })); await espera(900); };

try {
  // capa
  await page.evaluate(() => window.capa('Como usar o app', 'Finanças da família, passo a passo', true));
  await page.evaluate(() => window.legenda('Tutorial', 'Neste vídeo você aprende a entrar, lançar gastos e entender cada menu do Real.', 0));
  await espera(4200);
  await abrir(BASE + 'entrar/');
  await page.evaluate(() => window.capa('', '', false));
  await espera(600);

  // 1. entrar
  await leg(etapa('Entrar'), 'O Real é usado só por convite. Você recebe um e-mail, cria a sua senha e entra com o seu e-mail.');
  await f.getByLabel('E-mail', { exact: true }).pressSequentially('maria@exemplo.com', { delay: 45 });
  await f.getByLabel('Senha', { exact: true }).pressSequentially('••••••••••', { delay: 45 });
  await toca(f.getByRole('checkbox', { name: 'Manter conectado neste aparelho' }));
  await leg(etapa('Manter conectado'), 'Marque “Manter conectado neste aparelho” para o Real abrir direto, sem pedir a senha. Não marque em aparelho de outra pessoa.');
  await leg(etapa('Instalar o app'), 'No celular, toque em “Instalar o app”: o Real ganha um ícone e abre em tela cheia, como um aplicativo.', 400);

  // 2. perguntas ao abrir
  await abrir(BASE);
  await leg(etapa('Ao abrir'), 'Ao abrir, o Real pergunta se as receitas previstas chegaram. Toque em “Sim” quando o dinheiro entrou na conta.');
  for (let i = 0; i < 2; i++) { const s = f.locator('.ov').getByRole('button', { name: 'Sim', exact: true }); if (await s.count()) await toca(s.first(), 900); }
  const cob = f.locator('.ov').getByRole('button', { name: 'Cobrir agora', exact: true });
  if (await cob.count()) {
    await leg('Ao abrir', 'Se uma reserva ficou negativa, ele pede para cobrir a diferença com outra reserva. “Da maior reserva” resolve em um toque.');
    await toca(f.locator('.ov').getByRole('button', { name: 'Da maior reserva' }));
    await toca(cob, 1200);
  }
  for (let i = 0; i < 4; i++) { const s = f.locator('.ov').getByRole('button', { name: 'Sim', exact: true }); if (await s.count()) await toca(s.first(), 600); else break; }

  // 3. Plano $
  await leg(etapa('Plano $'), 'O Plano $ é a tela principal: o orçamento do mês, organizado por grupos de gastos.');
  await leg('Plano $', 'Em cada linha: D é o que ainda está disponível no mês, R é a reserva guardada e P é o valor planejado.');
  await toca(f.getByRole('button', { name: /^Moradia/ }).first(), 900);
  await leg('Plano $', 'Toque no nome de um grupo para ver as categorias dele. Toque de novo para fechar.');
  await toca(f.getByRole('button', { name: /^Moradia/ }).first(), 500);

  // 4. Lançar
  await toca(botao('Lançar'));
  await leg(etapa('Lançar um gasto'), 'Para registrar uma compra, toque em Lançar e digite o valor no teclado.');
  for (const d of ['4', '5', '9', '0']) await toca(botao(d), 250);
  await leg('Lançar um gasto', 'Também dá para falar o valor: toque no microfone e diga, por exemplo, “quarenta e cinco e noventa”.');
  await toca(f.getByRole('button', { name: /^Farmácia/ }).first());
  await leg('Lançar um gasto', 'Escolha a categoria e a forma de pagamento. A data já vem com o dia de hoje.');
  await toca(botao('Cartão de crédito'));
  await toca(f.locator('button.go', { hasText: 'Lançar' }).first(), 900);
  await leg('Lançar um gasto', 'Antes de gravar, o Real confirma o valor, a categoria e quanto ainda está disponível. Confira e toque em Sim.');
  await toca(f.locator('.ov').getByRole('button', { name: 'Sim', exact: true }), 1400);
  await leg('Lançar um gasto', 'Pronto: o gasto entra no mês e o disponível da categoria diminui na hora. Para compras parceladas, use a aba “Parcelada”.');

  // 5. abas do Plano $
  await toca(botao('Plano $'));
  await leg(etapa('Receitas, parcelas e programados'), 'Embaixo do Plano $ ficam as abas: Receitas & Despesas, Parcelas, Programados e o botão » (mais opções).');
  await toca(botao('Receitas & Despesas'), 1200);
  await leg('Receitas & Despesas', 'Aqui ficam o salário e as outras receitas do mês, as receitas anuais e as despesas anuais, como IPVA e IPTU.');
  await toca(botao('Plano $')); await toca(botao('Parcelas'), 1200);
  await leg('Parcelamentos', 'Em Parcelas você vê cada compra parcelada, o valor da parcela e quando ela termina.');
  await toca(botao('Plano $')); await toca(botao('Programados'), 1200);
  await leg('Programados', 'Em Programados ficam as contas de todo mês, como aluguel e internet. O Real lança cada uma no dia certo.');

  // 6. Mais
  await toca(botao('Plano $')); await toca(botao('Mais: Reserva, Futuro, Análise de gastos e Evolução patrimonial'), 1000);
  await leg(etapa('Mais opções'), 'No botão » ficam os gráficos dos seus gastos, a reserva, o cenário futuro e a análise de gastos com a inflação.');
  await toca(botao('Reserva'), 1200);
  await leg('Reserva', 'Reserva mostra quanto está guardado em cada grupo: a sobra do mês vira reserva para os meses seguintes.');
  await toca(botao('Plano $')); await toca(botao('Mais: Reserva, Futuro, Análise de gastos e Evolução patrimonial')); await toca(botao('Futuro'), 1200);
  await leg('Cenário futuro', 'O Cenário futuro mostra quanto você terá guardado lá na frente, se continuar no mesmo ritmo.');
  await toca(botao('Plano $')); await toca(botao('Mais: Reserva, Futuro, Análise de gastos e Evolução patrimonial')); await toca(botao('Análise de gastos'), 1200);
  await leg('Análise de gastos', 'A Análise de gastos compara os seus gastos com a inflação oficial (IPCA do IBGE), atualizada todo dia.');

  // 7. Padrão
  await toca(botao('Padrão'), 1000);
  await leg(etapa('Padrão'), 'Padrão é o seu orçamento de todo mês: as categorias e o valor de cada uma. Use “+ Categoria” para criar novas; no lápis, dá para ligar um lembrete mensal de pagamento.');
  await leg('Padrão', 'O cofrinho verde indica que a sobra da categoria vira reserva. Mudanças valem a partir da próxima virada do mês.');

  // 8. Saldo
  await toca(botao('Saldo'), 1000);
  await leg(etapa('Saldo'), 'Saldo mostra o dinheiro nos bancos e a folga: o que sobra depois das reservas, do disponível do mês e das faturas.');
  await rola(420); await espera(1200);
  await leg('Saldo', 'Se a folga ficar baixa, o Real avisa ao abrir. O limite do aviso se ajusta em Config.');

  // 9. Config.
  await toca(botao('Config.'), 1000);
  await leg(etapa('Configurações'), 'Em Config. você escolhe o dia da virada do mês, cadastra bancos e cartões e define as categorias favoritas.');
  await rolaAte('Membros da família');
  await leg(etapa('Membros da família'), 'Em Membros da família, o titular convida quem mora com você: digite o e-mail, escolha o papel e toque em Convidar.');
  await leg('Membros da família', 'Titular pode tudo. Editor lança e altera. Leitura só vê. Cada pessoa entra com o próprio e-mail e senha.');
  await rolaAte('Sua conta');
  await leg('Sua conta', 'Em Sua conta: segurança e verificação em duas etapas, instalar o app, exportar os dados da família e sair.');

  // encerramento
  await page.evaluate(() => window.legenda('Pronto', 'Agora é com você: lance os gastos do dia a dia e acompanhe o Plano $. Bom controle!', 1));
  await espera(3500);
  await page.evaluate(() => window.capa('Bom controle!', 'Dúvidas? Fale com o titular da sua família.', true));
  await espera(3500);
  if (erros.length) throw new Error('erros na página: ' + erros.join('; '));
} finally {
  const video = page.video();
  await ctx.close();
  await browser.close();
  srv.close();
  const webm = await video.path();
  const mp4 = path.join(saida, 'tutorial-real.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-movflags', '+faststart', mp4]);
  fs.rmSync(webm);
  console.log('vídeo:', mp4);
}
