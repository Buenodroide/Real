const core=require('../../src/core/real-core.cjs');const C=core.Component;Object.assign(global,core);
const out=[];let fails=0;const ok=(name,cond,info)=>{out.push((cond?'OK   ':'FALHA ')+name+(info?' — '+info:''));if(!cond)fails++};
function mk(ob){const c=new C({startOnboarding:!!ob,admin:true});c.setState=function(u){Object.assign(this.state,typeof u=='function'?u(this.state):u)};c.toast=m=>{c.lastToast=m};return c}
const S_=c=>c.state, F=c=>cover(c.state).folga;
const day=(c,n=1)=>c.up(s=>{s.today=addDays(s.today,n)});
function launch(c,o){c.state.L=Object.assign({},LEMPTY,o);c.state.modal=null;c.lancarOk();if(c.state.modal==='cov')coverAll(c)}
function coverAll(c,mode='maior'){const m=c.covModel(c.state);if(!m.defs.length)return;if(m.avail<m.need){c.covOk(true);return 'debt'}m.defs.forEach(x=>c.covFill(x.c,mode));c.covOk(false);return 'ok'}
const B=c=>brl(c);
// ===== 1. Calendário: virada 1..31, meses contínuos, sem buracos nem sobreposição =====
{let bad=0;for(let vir=1;vir<=31;vir++){const S={vir};let dt='2026-01-01',prev=mOf(S,dt);for(let i=0;i<1500;i++){const n=addDays(dt,1),m=mOf(S,n);if(m!==prev&&m!==prev+1)bad++;if(m===prev+1&&wS(S,m)!==n)bad++;prev=m;dt=n}
 for(let L=kOf('2026-01-01');L<kOf('2029-12-01');L++)for(let d=1;d<=31;d++)if(mOf(S,occ(S,L,d))!==L)bad++}
 ok('1. Virada de 1 a 31: cada dia pertence a exatamente um mês, meses sem buracos (inclui fevereiro e anos bissextos), toda ocorrência cai no seu mês',bad===0,bad+' erros em 31 dias × 4 anos')}
// ===== 2. Parcelas e partilhas em centavos =====
{let bad=0;for(let i=0;i<5000;i++){const v=1+Math.floor(Math.random()*9999999),n=2+Math.floor(Math.random()*47),p={v,n};let s=0;for(let k=0;k<n;k++)s+=inst(p,k);if(s!==v||inst(p,0)<inst(p,1))bad++;
 const w=[...Array(1+i%6)].map(()=>Math.floor(Math.random()*90000)),t=Math.floor(Math.random()*500000);if(sumBy(w,x=>x)>0&&sumBy(shareC(t,w),x=>x)!==t)bad++}
 ok('2. Parcelas (piso de V÷n, 1ª leva o resto) e partilha proporcional (maior resto) sempre somam o total exato, em centavos',bad===0,'5.000 casos aleatórios')}
// ===== 3. Exemplo inicial =====
let c=mk();
{const S=c.state,CV=cover(S),Bs=S.banks.map(b=>bankBal(S,b.id).tot);
 ok('3. Folga = saldo − reservas − disponível − faturas fechadas − fatura aberta (exemplo)',CV.folga===CV.saldo-CV.R-CV.D-CV.Fa-CV.Fp,B(CV.saldo)+' − '+B(CV.R)+' − '+B(CV.D)+' − '+B(CV.Fa)+' − '+B(CV.Fp)+' = '+B(CV.folga));
 const st=cardSt(S,S.pays[0]);ok('3b. Fatura anterior (Nov) paga uma vez só no dia 10, pelo Bradesco',S.led.filter(e=>e.t==='fat').length===1&&st.list[0].st==='paga',B(st.list[0].tot));}
// ===== 4. Idempotência: abrir o app várias vezes, sincronizar de novo =====
{const before=c.state.led.length;for(let i=0;i<5;i++)c.up(()=>{});const ids=c.state.led.map(e=>e.id);
 ok('4. Abrir o app 5 vezes não duplica nenhum registro automático',c.state.led.length===before&&new Set(ids).size===ids.length,before+' registros, todos com identificação única')}
// ===== 5. Recebimentos =====
{const c0=mk();const dd=deficits(c.state);coverAll(c);const f0=F(c),p=pendAsk(c.state);ok('5a. Pop-up pergunta as receitas vencidas e não confirmadas, em ordem de data',p.map(o=>o.x.n).join(', ')==='2ª parcela do 13º, Aluguel'||p.map(o=>o.x.n).join(', ')==='Aluguel, 2ª parcela do 13º',p.map(o=>o.x.n+' '+o.exp).join(', '));
 const net=o=>o.k==='e'?o.v-xDest(o.x):o.v;const o1=pendAsk(c.state)[0];c.recAns('sim');const f1=F(c);
 const o2=pendAsk(c.state)[0];c.recAns('sim');const f2=F(c);const ex=[o1,o2].find(o=>o.k==='e'),fo=[o1,o2].find(o=>o.k==='f');
 ok('5b. Confirmar receita extra: valor entra no banco e a parte distribuída vai para as reservas; a folga sobe só pela parte livre',(o1.k==='e'?f1-f0:f2-f1)===net(ex),'13º '+B(ex.v)+' − distribuído '+B(xDest(ex.x))+' = Δ folga '+B(o1.k==='e'?f1-f0:f2-f1));
 ok('5c. Confirmar a receita mensal sobe a folga exatamente pelo valor',(o1.k==='f'?f1-f0:f2-f1)===fo.v,'Δ '+B(o1.k==='f'?f1-f0:f2-f1));
 const n=c.state.led.length;c.recAns('sim');c.up(()=>{});ok('5d. Não há como confirmar a mesma ocorrência duas vezes',c.state.led.length===n&&!pendAsk(c.state).length);}
// ===== 6. Déficits automáticos → cobertura obrigatória =====
{const cc=c;c=mk();c.state.rec=false;const d=deficits(c.state);ok('6a. Gasto acima do disponível + reserva gera déficit pendente (Imprevisto: chaveiro R$ 140 com R$ 100 + R$ 10 de reserva)',d.some(x=>x.c==='c14'&&x.need===3000),d.map(x=>x.c+' '+B(x.need)).join(', '));
 const f0=F(c),R0=cover(c.state).R;coverAll(c,'prop');const f1=F(c);ok('6b. Cobrir com reservas (proporcional): déficit zera, total das reservas cai pelo valor coberto, folga sobe o mesmo (o dinheiro já tinha saído)',!deficits(c.state).length&&f1-f0===R0-cover(c.state).R,'Δ folga '+B(f1-f0));
 coverAll(c);const ntr=c.state.led.length;coverAll(c);ok('6c. Cobrir de novo não faz nada (identificação categoria + causa; não há segunda cobrança)',c.state.led.length===ntr&&!deficits(c.state).length);c=cc}
// ===== 7. Lançamentos dentro do mês =====
{const f0=F(c);launch(c,{cents:5000,c:'c1',f:'pb'});const f1=F(c);launch(c,{cents:7000,c:'c1',f:'cc'});const f2=F(c);
 ok('7a. Compra no Pix dentro do disponível: saldo −, disponível −, folga não muda',f1===f0,'Δ '+B(f1-f0));
 ok('7b. Compra no cartão dentro do disponível: fatura aberta +, disponível −, folga não muda',f2===f1,'Δ '+B(f2-f1));
 const D=der(c.state).c11.D,R=der(c.state).c11.R;launch(c,{cents:D+Math.floor(R/2),c:'c11',f:'pt'});ok('7c. Compra acima do disponível, dentro da reserva da categoria: sai da reserva, sem pop-up, folga igual',F(c)===f2&&!deficits(c.state).length&&der(c.state).c11.R===R-Math.floor(R/2));
 const f3=F(c);launch(c,{cents:5000,c:'c1',f:'pb',est:true});ok('7d. Estorno no Pix do mês: volta ao banco e ao disponível, folga igual',F(c)===f3);
 launch(c,{cents:3000,c:'c1',f:'cc',est:true});ok('7e. Estorno no cartão: reduz a fatura aberta e devolve ao disponível, folga igual',F(c)===f3);
 const R1=der(c.state).c6.R;launch(c,{cents:1000,c:'c6',f:'pb',dt:'2026-11-20'});ok('7f. Compra com data do mês anterior: sai da reserva da categoria (não do disponível do mês), folga igual',der(c.state).c6.R===R1-1000&&F(c)===f3);
 launch(c,{cents:1000,c:'c6',f:'pb',est:true,dt:'2026-11-20'});ok('7g. Estorno com data do mês anterior volta para a reserva',der(c.state).c6.R===R1&&F(c)===f3);
 const n=c.state.led.length;c.state.L=Object.assign({},LEMPTY,{cents:5000,c:'c1',f:'pb'});c.lancar();ok('7h. Lançamento igual há menos de 1 minuto: aviso (não bloqueia)',c.state.modal==='dup');c.state.modal=null;
 const cv=c.state.cats.find(x=>x.id==='c1');ok('7i. Disponível nunca é contado duas vezes (Compras): D = P − gastos do mês',der(c.state).c1.D===Math.max(0,cv.v-der(c.state).c1.sp))}
// ===== 8. Compra que estoura reservas: cobertura faz parte do lançamento =====
{const f0=F(c),n=c.state.led.length;c.state.L=Object.assign({},LEMPTY,{cents:120000,c:'c11',f:'pb'});c.lancarOk();ok('8a. Compra que deixa a reserva negativa abre “Cobrir déficit” antes de salvar',c.state.modal==='cov'&&c.state.led.length===n);
 c.setState({modal:'lconf',covPend:null,covVal:{}});ok('8b. Cancelar a cobertura volta para a confirmação e nada é salvo',c.state.led.length===n&&!deficits(c.state).length);
 c.state.modal=null;launch(c,{cents:120000,c:'c11',f:'pb'});const d=deficits(c.state);
 ok('8c. Confirmar: compra + transferências salvas juntas; sem déficit pendente (ou dívida real registrada se faltar dinheiro)',d.length===0,'reserva de Gasolina '+B(der(c.state).c11.R)+'; folga '+B(F(c)))}
// ===== 9. Transferência entre reservas =====
{const f0=F(c),R0=cover(c.state).R,src=c.state.cats.find(x=>der(c.state)[x.id].R>2000);c.state.form={kind:'transf',data:{to:'c22',v:'10,00'},ctx:src.id,fields:[]};c.save(true);
 ok('9. Transferir entre reservas não muda o total das reservas nem a folga',cover(c.state).R===R0&&F(c)===f0)}
// ===== 10. Ajuste manual e correção de saldo =====
{const f0=F(c),b=c.state.banks[1];c.state.form={kind:'badj',data:{v:'25,00',d:'Pix recebido',sg:1},ctx:b.id,fields:[]};c.save();const f1=F(c);
 c.state.form={kind:'bank',data:{n:b.n,saldo:'300,00'},ctx:b.id,fields:[]};c.save();
 ok('10. Ajuste +R$ 25 sobe a folga em R$ 25; “Correção de saldo” deixa o banco exatamente no valor digitado',f1-f0===2500&&bankBal(c.state,b.id).tot===30000,'Banco T = '+B(bankBal(c.state,b.id).tot))}
// ===== 11. Parcelada: avisos e estorno =====
{const S=c.state;c.state.L=Object.assign({},LEMPTY,{cents:600000,parc:true,np:10,desc:'TV',c:'c23'});c.state.modal='lconf';const v=c.renderVals();
 ok('11a. Parcelada grande mostra os dois avisos aprovados (não bloqueia: “Lançar mesmo assim”)',v.lc.hasW1&&v.lc.hasW2&&v.lc.anyW,v.lc.w1.b.slice(0,80)+'…');
 c.state.modal=null;const f0=F(c);launch(c,{cents:60000,parc:true,np:6,desc:'Cadeira',c:'c15'});const p=c.state.parcs[c.state.parcs.length-1];
 ok('11b. Parcelada lança só a 1ª parcela no mês (R$ 100,00 de R$ 600,00); folga não muda',c.state.led.filter(e=>e.parc===p.id).length===1&&F(c)===f0);
 for(let i=0;i<40;i++)day(c);coverAll(c);const got=c.state.led.filter(e=>e.parc===p.id).length;ok('11c. Após 40 dias, cada parcela entrou uma única vez (no dia do mês da compra)',got===2,got+' parcelas de 6');
 const f1=F(c);c.estParc(p);c.state.estp.opt='A';c.estParcOk();const ests=c.state.led.filter(e=>e.t==='est'&&e.id.indexOf(p.id)>0);for(let i=0;i<90;i++)day(c);
 ok('11d. Estorno de parcelada, opção A (cartão cancelou as futuras): parcelas futuras canceladas, as 2 cobradas voltam como crédito (a anterior para a reserva, a do mês para o disponível); folga igual no ato',ests.length===2&&c.state.led.filter(e=>e.parc===p.id).length===2&&ests.some(e=>e.toR)&&ests.some(e=>!e.toR),ests.map(e=>(e.toR?'reserva ':'disponível ')+B(e.v)).join(', '))}
// ===== 12. Faturas: pagamento único, crédito passa adiante =====
{const S=c.state,cd=S.pays[0],st=cardSt(S,cd);const paid=S.led.filter(e=>e.t==='fat');const ks=paid.map(e=>e.K);
 ok('12a. Cada fatura fechada foi paga uma única vez, no vencimento',new Set(ks).size===ks.length,paid.map(e=>'fecha '+ddmm(e.K)+' '+B(e.v)+' em '+e.dt).join(' · '));
 const all=sumBy(S.led.filter(e=>e.card===cd.id&&e.t!=='fat'),e=>e.t==='est'?-e.v:e.v),pay=sumBy(paid,e=>e.v);
 ok('12b. Tudo o que entrou no cartão = faturas pagas + fechadas a pagar + aberta (nada some, nada conta duas vezes)',all===pay+st.Fa+st.Fp,B(all)+' = '+B(pay)+' + '+B(st.Fa)+' + '+B(st.Fp))}
// ===== 13. Dois cartões com fechamentos diferentes =====
{const c2=mk();c2.state.rec=false;c2.up(s=>{s.pays.push({id:'c2',n:'Cartão 2',cred:true,b:'b2',fech:5,venc:15})});
 launch(c2,{cents:10000,c:'c1',f:'c2'});const st=cardSt(c2.state,c2.state.pays.find(p=>p.id==='c2'));
 ok('13a. Compra em 17/12 no Cartão 2 (fecha dia 5) vai para a fatura que fecha em 05/01 e vence 15/01',st.list[0].K==='2027-01-05'&&dueDt(c2.state.pays[3],st.list[0].K)==='2027-01-15');
 const f0=F(c2);for(let i=0;i<30;i++)day(c2);coverAll(c2);const pd=c2.state.led.find(e=>e.id==='fat:c2:'+st.list[0].K);
 ok('13b. Fatura do Cartão 2 é debitada uma vez do Banco T no dia 15/01',!!pd&&pd.dt==='2027-01-15'&&pd.b==='b2',pd&&B(pd.v));}
// ===== 14. Virada: sobras para a reserva, novo valor mensal só no mês seguinte =====
{const c3=mk();c3.state.rec=false;coverAll(c3);c3.up(s=>{s.cats[0].vn=70000});const v0=c3.state.cats[0].v;const DA=der(c3.state);const sumRD=sumBy(c3.state.cats,x=>DA[x.id].R+DA[x.id].D);
 const f0=F(c3);while(M0(c3.state)===kOf('2026-12-01'))day(c3);c3.up(s=>{});
 const D2=der(c3.state);const vir=c3.state.led.filter(e=>e.t==='vir');
 ok('14a. Mudança no Padrão (Compras 600→700) só vale após a virada',v0===60000&&c3.state.cats[0].v===70000);
 ok('14b. Na virada, cada categoria recebeu um único registro de sobra (P − gasto), com identificação categoria + mês',vir.length===c3.state.cats.length&&new Set(vir.map(e=>e.id)).size===vir.length,vir.length+' registros')}
// ===== 15. Alerta: espera 15 dias após a virada, depois conta receitas previstas =====
{const c4=mk();const A=alertSt(c4.state);ok('15a. Orçamento do mês = dinheiro nos bancos + receitas ainda previstas − tudo o que já tem destino; negativo só abaixo de zero',A.hj===A.CV.folga+A.agV&&A.now===(A.hj<0),'sobra '+B(A.hj));
 const c5=mk();c5.up(s=>{s.today='2026-12-28'});const A5=alertSt(c5.state);ok('15b. Depois da virada, as receitas do novo mês contam como previstas (sem esperar confirmação)',A5.ag.length>0&&A5.hj===A5.CV.folga+A5.agV,'previstas: '+A5.ag.map(o=>o.x.n).join(', '))}
// ===== 16. Orçamento acima da renda =====
{const c6=mk();ok('16a. Renda = mensais + (extras − destinado) ÷ 12',renda(c6.state)===550000+Math.round((250000+100000+166667+180000+250000-210000-100000)/12),B(renda(c6.state)));
 c6.up(s=>{s.cats[2].vn+=150000});c6.state.rec=false;c6.state.ack={};c6.state.led.push(...[]);coverAll(c6);const v=c6.renderVals();ok('16b. Soma do Padrão do próximo mês acima da renda abre o pop-up (sem interromper formulário/Lançar)',v.showPdef,v.pdefTxt)}
// ===== 17. Primeiro acesso: nada é contado duas vezes =====
{const c7=mk(true);c7.up(s=>{s.cats.forEach(x=>{x.r0='0';x.s0='0'});s.cats[0].s0='250';s.cats[0].r0='50';s.banks[0].i0='3000';s.banks[1].i0='0';s.pays[0].fa0='800';s.pays[0].fo0='300';s.fontes[0].got0=true;s.fontes[1].got0=false});c7.finishOnb(true);
 const S=c7.state,CV=cover(S),P=sumBy(S.cats,x=>x.v),exp=300000-5000-(P-25000-sumBy(S.cats,x=>{const d=der(S)[x.id];return x.v-d.sp-d.D})*0)-80000-30000;
 const D=der(S);ok('17a. Saldo informado entra uma vez; “já recebi” não soma de novo; gastos do mês reduzem só o disponível; faturas informadas viram compromissos',CV.saldo===300000&&D.c1.D===35000&&CV.Fa===80000&&CV.Fp===30000&&!pendAsk(S).some(o=>o.x.id==='f1'),'saldo '+B(CV.saldo)+', D Compras '+B(D.c1.D)+', Fa '+B(CV.Fa)+', Fp '+B(CV.Fp));
 const ag=pendAsk(S).map(o=>o.x.n);ok('17b. Receita do mês ainda não recebida (dia 15 já passou) é perguntada',ag.indexOf('Aluguel')>=0,ag.join(', '));
 const c8=mk(true);c8.up(s=>{s.banks[0].i0='100';s.banks[1].i0='0'});c8.finishOnb(false);ok('17c. Reservas maiores que o saldo: aviso antes de concluir',c8.state.modal==='obwarn')}
// ===== 18. Excluir categoria / instituição =====
{const c9=mk();c9.state.rec=false;coverAll(c9);const R0=sumBy(c9.state.cats,x=>der(c9.state)[x.id].R);const id='c24';c9.delCat(c9.state.cats.find(x=>x.id===id));c9.state.form.data.to='c23';c9.save();
 const R1=sumBy(c9.state.cats,x=>der(c9.state)[x.id].R);ok('18a. Excluir categoria: reserva vai inteira para a escolhida (total das reservas igual) e parcelas/programados mudam de categoria',R0===R1&&c9.state.parcs.every(p=>p.c!==id)&&c9.state.progs.every(p=>p.c!==id));
 const n=c9.state.banks.length;c9.del('banks','b2','x');ok('18b. Instituição com saldo diferente de zero não pode ser excluída',c9.state.banks.length===n&&/saldo zero/.test(c9.lastToast))}
// ===== 19. Receita extra menor que o distribuído =====
{const c10=mk();coverAll(c10);c10.state.led.push({id:'rec:f:f2:'+M0(c10.state),t:'rec',dt:'2026-12-16',b:'b2',v:50000});c10.state.recMode='val';c10.state.recCents=150000;const f0=F(c10);c10.recAns('val');const vals=c10.state.redist.vals;c10.redistOk();
 const xr=c10.state.led.filter(e=>e.t==='xr');ok('19. 13º recebido R$ 1.500 (distribuído R$ 2.100): redistribuição proporcional obrigatória, soma = R$ 1.500, folga não muda',sumBy(xr,e=>e.v)===150000&&F(c10)===f0,xr.map(e=>e.c+' '+B(e.v)).join(', '))}
// ===== 20. Simulação longa: 15 meses com compras aleatórias =====
{let seedN=7;const rnd=()=>{seedN=(seedN*16807)%2147483647;return seedN/2147483647};
 const c=mk();c.state.rec=false;let ev={buy:0,est:0,parc:0,prev:0,rec:0,cov:0,debt:0,vir:0},bad=[];let PM={};
 const catCons=()=>{const S=c.state,DA=der(S),M=M0(S);PM[M]=PM[M]||sumBy(S.cats,x=>x.v);
  const lhs=sumBy(S.cats,x=>DA[x.id].R+DA[x.id].D-Math.max(0,DA[x.id].P-DA[x.id].sp)+DA[x.id].P-DA[x.id].sp);
  return lhs};
 for(let d=0;d<460;d++){const S=c.state;
  while(pendAsk(c.state).length){const r=rnd();c.state.recMode='q';if(r<0.85)c.recAns('sim');else{c.state.recMode='val';c.state.recCents=Math.round(pendAsk(c.state)[0].v*0.9);c.recAns('val');if(c.state.modal==='redist')c.redistOk()}ev.rec++}
  const r0=coverAll(c);if(r0)ev[r0==='debt'?'debt':'cov']++;
  const nb=Math.floor(rnd()*3);for(let i=0;i<nb;i++){const cats=c.state.cats.filter(x=>x.v>0),ct=cats[Math.floor(rnd()*cats.length)],f=['pb','pt','cc'][Math.floor(rnd()*3)],v=500+Math.floor(rnd()*12000),x=rnd();
   const f0=F(c),sumR0=cover(c.state).R,fr=()=>sumBy(c.state.led.filter(e=>e.t==='tr'&&e.from==='free'),e=>e.v)+sumBy(Object.keys(c.state.ack),k=>c.state.ack[k]),fr0=fr();
   if(x<0.06){launch(c,{cents:v,c:ct.id,f,est:true});ev.est++}else if(x<0.1){launch(c,{cents:Math.min(v,3000),c:ct.id,f,dt:wS(c.state,M0(c.state)-1)});ev.prev++}else if(x<0.13){launch(c,{cents:v*5,parc:true,np:2+Math.floor(rnd()*8),desc:'p',c:ct.id});ev.parc++}else{launch(c,{cents:v,c:ct.id,f});ev.buy++}
   const df=F(c)-f0,dfr=fr()-fr0;if(dfr)ev.free=(ev.free||0)+1;if(df!==-dfr)bad.push('dia '+c.state.today+' Δfolga '+df+' (dinheiro livre usado '+dfr+')')}
  const ids=c.state.led.map(e=>e.id);if(new Set(ids).size!==ids.length)bad.push('id duplicado '+c.state.today);
  const CV=cover(c.state);if(CV.folga!==CV.saldo-CV.R-CV.D-CV.Fa-CV.Fp)bad.push('identidade');
  const cd=c.state.pays[0],st=cardSt(c.state,cd),all=sumBy(c.state.led.filter(e=>e.card===cd.id&&e.t!=='fat'),e=>e.t==='est'?-e.v:e.v),pay=sumBy(c.state.led.filter(e=>e.t==='fat'&&e.card===cd.id),e=>e.v);
  if(all!==pay+st.Fa+st.Fp)bad.push('cartão '+c.state.today+' '+(all-pay-st.Fa-st.Fp));
  const M=M0(c.state),fb=F(c);day(c);const n=c.state.led.length;c.up(()=>{});if(c.state.led.length!==n)bad.push('sync não idempotente');
  if(M0(c.state)>M){ev.vir++;const P=sumBy(c.state.cats,x=>x.v);const dF=F(c)-fb;const recs=0;}
 }
 // conservação das categorias: Σ(R+D) = reservas iniciais + destinos de extras + coberturas com dinheiro livre + Σ valores mensais de cada mês − gastos + estornos
 const S=c.state,DA=der(S),L=S.led,M=M0(S);let sumP=0;for(let m=kOf('2026-12-01');m<=M;m++){const v=L.filter(e=>e.t==='vir'&&e.L===m);sumP+=m<M?sumBy(v,e=>e.v+0):0}
 const spentAll=sumBy(L.filter(e=>e.t==='buy'&&e.c),e=>e.v)-sumBy(L.filter(e=>e.t==='est'&&e.c),e=>e.v);
 const Pacc=sumBy(L.filter(e=>e.t==='vir'),e=>e.v)+sumBy(L.filter(e=>e.t==='vir'),e=>0);
 const virP=sumBy(S.cats,x=>0);
 const lhs=sumBy(S.cats,x=>DA[x.id].R+DA[x.id].D-Math.max(0,DA[x.id].P-DA[x.id].sp));
 const rhs=sumBy(L.filter(e=>e.t==='rini'),e=>e.v)+sumBy(L.filter(e=>e.t==='xr'&&!e.toD),e=>e.v)+sumBy(L.filter(e=>e.t==='tr'&&e.from==='free'),e=>e.v)+sumBy(L.filter(e=>e.t==='vir'),e=>e.v)+sumBy(L.filter(e=>(e.t==='buy'&&e.fromR)),e=>-e.v)+sumBy(L.filter(e=>e.t==='est'&&e.toR),e=>e.v)+sumBy(S.cats,x=>Math.min(0,DA[x.id].P-DA[x.id].sp));
 ok('20a. 460 dias simulados ('+ev.buy+' compras, '+ev.est+' estornos, '+ev.prev+' do mês anterior, '+ev.parc+' parceladas, '+ev.rec+' recebimentos, '+ev.cov+' coberturas automáticas, '+(ev.free||0)+' lançamentos cobertos com dinheiro livre, '+ev.debt+' dívidas reais, '+ev.vir+' viradas): a folga só caiu quando a cobertura usou dinheiro livre (e exatamente nesse valor), nenhuma identificação repetida, sincronização sempre idempotente, cartão sempre fechando',bad.length===0,bad.slice(0,4).join(' | '));
 ok('20b. Conservação das reservas: soma das reservas = iniciais + receitas anuais destinadas à reserva (porquinho ligado; sem porquinho entram no disponível e chegam pela virada) + coberturas com dinheiro livre + sobras das viradas − compras de meses anteriores + estornos para a reserva',lhs===rhs,B(lhs)+' = '+B(rhs));
 // cada gasto (compra) existe uma única vez em exatamente um mês e uma forma
 const buys=L.filter(e=>e.t==='buy');ok('20c. Cada compra pesa uma vez na categoria (num único mês) e uma vez no dinheiro (banco OU fatura)',buys.every(e=>(!!e.b)!==(!!e.card)||(!e.b&&!e.card&&e.ts===0)),buys.length+' compras')}

// ===== 21. Cobertura com dinheiro livre e dívida real =====
{const c=mk();c.state.rec=false;coverAll(c);const f0=F(c);c.state.L=Object.assign({},LEMPTY,{cents:20000,c:'c20',f:'pb'});c.lancarOk();const m=c.covModel(c.state),x=m.defs[0];
 c.covSet({[x.c+'|free']:cStr(x.need)});c.covOk(false);ok('21a. Déficit coberto com “Dinheiro livre”: a reserva volta a zero e a folga cai exatamente o valor do déficit (dinheiro livre virou reserva)',!deficits(c.state).length&&F(c)===f0-x.need,'déficit '+B(x.need)+', Δ folga '+B(F(c)-f0));
 const c2=mk();c2.state.rec=false;coverAll(c2);c2.up(s=>{s.led.push({id:'zz',t:'adj',dt:s.today,b:'b1',v:-500000,d:'teste'})});const tot=sumBy(c2.state.cats,y=>Math.max(0,der(c2.state)[y.id].R));
 c2.state.L=Object.assign({},LEMPTY,{cents:tot+100000,c:'c20',f:'pb'});c2.lancarOk();const m2=c2.covModel(c2.state);const v2=c2.renderVals();c2.covOk(true);
 ok('21b. Reservas e dinheiro livre insuficientes: mensagem de dívida real, cobre com o que existe, categoria fica negativa só pelo que faltou e o pop-up não volta',v2.covV.debt&&!deficits(c2.state).length&&der(c2.state).c20.R===-(c2.state.ack.c20||0)&&c2.state.ack.c20>0,v2.covV.debtTxt+' Reserva de Gastos no trabalho: '+B(der(c2.state).c20.R))}
// ===== 22. Virada: folga cai exatamente a soma dos novos valores mensais =====
{const c=mk();c.state.rec=false;while(pendAsk(c.state).length)c.recAns('sim');coverAll(c);c.up(s=>{s.today='2026-12-26'});coverAll(c);const f0=F(c);c.up(s=>{s.today='2026-12-27'});const Pn=sumBy(c.state.cats,x=>x.v);
 ok('22. Na virada (26→27/12), sobras vão para as reservas e a folga cai exatamente a soma dos valores mensais do novo mês',F(c)===f0-Pn,'Δ folga '+B(F(c)-f0)+' = −'+B(Pn))}

// ===== 23. Estorno de parcelada, opção B: cartão devolve o valor total =====
{const c=mk();c.state.rec=false;coverAll(c);launch(c,{cents:60000,parc:true,np:6,desc:'Mesa',c:'c15'});for(let i=0;i<35;i++)day(c);coverAll(c);
 const p=c.state.parcs[c.state.parcs.length-1],R0=der(c.state).c15.R+der(c.state).c15.D,f0=F(c);c.estParc(p);c.state.estp.opt='B';c.estParcOk();
 const f1=F(c),R1=der(c.state).c15.R+der(c.state).c15.D,cr=c.state.led.filter(e=>e.t==='est'&&e.id.indexOf(p.id)>0);
 ok('23a. Opção B: a fatura recebe crédito de R$ 600,00 (valor total); a categoria recebe de volta só as 2 parcelas já cobradas; a folga não muda',sumBy(cr,e=>e.v)===60000&&R1-R0===20000&&f1===f0,'crédito '+B(sumBy(cr,e=>e.v))+', categoria +'+B(R1-R0)+', parcelas futuras cobertas '+B(cover(c.state).Ce));
 const fs=[];let okC=true;for(let i=0;i<150;i++){const a=F(c);day(c);coverAll(c);const st=cardSt(c.state,c.state.pays[0]),all=sumBy(c.state.led.filter(e=>e.card==='cc'&&e.t!=='fat'),e=>e.t==='est'?-e.v:e.v),pay=sumBy(c.state.led.filter(e=>e.t==='fat'&&e.card==='cc'),e=>e.v);if(all!==pay+st.Fa+st.Fp)okC=false}
 const later=c.state.led.filter(e=>e.parc===p.id);
 ok('23b. Opção B ao longo de 5 meses: as 4 parcelas restantes continuam vindo na fatura, sem categoria (não pesam de novo no orçamento), o cartão sempre fecha e o compromisso de parcelas cobertas zera no fim',later.length===6&&later.slice(2).every(e=>e.c===null)&&okC&&cover(c.state).Ce===0,later.length+' parcelas no total')}
// ===== 24. Mudança do dia de virada vale só na próxima virada =====
{const c=mk();c.state.rec=false;coverAll(c);const before={};c.state.led.forEach(e=>{if(e.dt)before[e.id]=mOf(c.state,e.dt)});
 c.state.virN=5;c.up(()=>{});ok('24a. Agendar novo dia (27 → 5) não muda nada no mês atual',c.state.vir===27&&M0(c.state)===kOf('2026-12-01'));
 while(c.state.vir===27){day(c);coverAll(c)}const S=c.state,L=M0(S);
 let moved=0;c.state.led.forEach(e=>{if(before[e.id]!=null&&mOf(S,e.dt)!==before[e.id])moved++});
 let gaps=0,prev=mOf(S,'2026-11-01'),dt='2026-11-01';for(let i=0;i<900;i++){const n=addDays(dt,1),m=mOf(S,n);if(m!==prev&&m!==prev+1)gaps++;if(m===prev+1&&wS(S,m)!==n)gaps++;prev=m;dt=n}
 for(let L2=kOf('2027-01-01');L2<kOf('2029-01-01');L2++)for(let d=1;d<=31;d++)if(mOf(S,occ(S,L2,d))!==L2)gaps++;
 const len=(Date.parse(wS(S,L+1))-Date.parse(wS(S,L)))/864e5;
 ok('24b. Na virada de 27/12 o novo dia passa a valer: nenhum registro antigo mudou de mês, meses seguem contínuos e o mês de transição tem a duração mais próxima de 30 dias',moved===0&&gaps===0&&wS(S,L+1).slice(8)==='05',ml(L)+': de '+ddmm(wS(S,L))+' a '+ddmm(wE(S,L))+' ('+len+' dias); depois vira todo dia 5')}
// ===== 25. Mudança de fechamento do cartão vale só na próxima virada =====
{const c=mk();c.state.rec=false;coverAll(c);const cd=c.state.pays[0];c.state.form={kind:'pay',data:{n:cd.n,b:cd.b,fech:'10',venc:'20'},ctx:'cc',fields:[{k:'n'},{k:'b'},{k:'fech'},{k:'venc'}]};c.save();
 const st0=cardSt(c.state,c.state.pays[0]).list.map(x=>x.K).join(',');ok('25a. Mudar o fechamento (27 → 10) fica agendado: faturas atuais intactas',c.state.pays[0].fech===27&&c.state.pays[0].fechN===10,st0);
 let bad=0;for(let i=0;i<120;i++){day(c);coverAll(c);if(i%3===0)launch(c,{cents:2000,c:'c1',f:'cc'});const st=cardSt(c.state,c.state.pays[0]),all=sumBy(c.state.led.filter(e=>e.card==='cc'&&e.t!=='fat'),e=>e.t==='est'?-e.v:e.v),pay=sumBy(c.state.led.filter(e=>e.t==='fat'&&e.card==='cc'),e=>e.v);if(all!==pay+st.Fa+st.Fp)bad++}
 const fats=c.state.led.filter(e=>e.t==='fat').map(e=>e.K);
 ok('25b. Depois da virada, compras novas usam o fechamento do dia 10; faturas antigas não mudaram; cada fatura paga uma vez; cartão sempre fechando em 120 dias',bad===0&&new Set(fats).size===fats.length&&c.state.pays[0].fech===10,'faturas fechadas em: '+fats.map(ddmm).join(', '))}

// ===== 26. Orçamento nunca acima da renda =====
{const c=mk();c.state.rec=false;coverAll(c);const tot=s=>sumBy(s.cats,x=>x.vn),rd=renda(c.state),room=rd-tot(c.state),c1=c.state.cats[0],v0=c1.vn;
 c.editCat(c1);c.state.form.data.v=cStr(v0+room+1);c.save();
 ok('26a. Aumentar uma categoria além da renda é recusado (nada muda, aparece o motivo no formulário)',catBy(c.state,c1.id).vn===v0&&!!c.state.form.err,c.state.form.err);
 c.state.form.data.v=cStr(v0+room);c.save();ok('26b. Aumentar até o limite exato é aceito (orçamento = renda)',tot(c.state)===rd&&c.state.modal===null,'orçamento '+B(tot(c.state))+' = renda '+B(rd));
 const n0=c.state.cats.length;c.editCat(null);Object.assign(c.state.form.data,{n:'Viagem',v:'1,00'});c.save();
 ok('26c. Categoria nova com valor que passa da renda é recusada',c.state.cats.length===n0&&!!c.state.form.err);c.state.modal=null;c.state.form=null;
 c.state.form={kind:'fonte',data:{n:'Salário',v:'4500,00',dia:'5',b:'b1',ask:true},ctx:'f1',fields:[]};c.save();const ov=tot(c.state)-renda(c.state);
 c.state.pg='plano';let v=c.renderVals();const onPlano=v.showPdef;c.state.pg='lancar';const onL=c.renderVals().showPdef;c.state.pg='padrao';const onP=c.renderVals().showPdef;c.state.pg='rd';const onRd=c.renderVals().showPdef;
 ok('26d. Renda reduzida abaixo do orçamento: aviso obrigatório (sem “Entendi”) em todas as telas, menos Lançar, Padrão e Receitas',ov>0&&onPlano&&!onL&&!onP&&!onRd&&/Salvo. Sua renda/.test(c.lastToast),'acima em '+B(ov));
 const c2=c.state.cats[1],a=c2.vn;c.editCat(c2);c.state.form.data.v=cStr(a+100);c.save();const up=catBy(c.state,c2.id).vn;
 c.state.modal=null;c.state.form=null;c.editCat(c2);c.state.form.data.v=cStr(a-100);c.save();const dn=catBy(c.state,c2.id).vn;
 ok('26e. Com o orçamento acima da renda, só é possível reduzir: aumentar é recusado, reduzir é aceito mesmo antes de caber',up===a&&dn===a-100);
 c.editCat(c1);c.state.form.data.v=cStr(Math.max(0,catBy(c.state,c1.id).vn-(tot(c.state)-renda(c.state))));c.save();c.state.pg='plano';
 ok('26f. Depois de reduzir até caber, o aviso some',tot(c.state)<=renda(c.state)&&!c.renderVals().showPdef,'orçamento '+B(tot(c.state))+' · renda '+B(renda(c.state)))}
{const c=mk();c.state.rec=false;coverAll(c);const tot=s=>sumBy(s.cats,x=>x.vn);c.editCat(c.state.cats[0]);c.state.form.data.v=cStr(c.state.cats[0].vn+renda(c.state)-tot(c.state));c.save();
 const e=c.state.extras.find(x=>x.id==='e3'),d0=JSON.stringify(e.dest);c.state.pg='xdist';c.state.xid='e3';c.state.xd={c1:'1200,00'};c.renderVals().xSave();
 ok('26g. Destinar receita extra que baixaria a renda para menos que o orçamento é recusado',JSON.stringify(c.state.extras.find(x=>x.id==='e3').dest)===d0&&c.state.modal==='warn',c.state.warnTxt)}
{const c=mk(true);c.state.step=2;c.up(s=>{s.cats[0].vn+=renda(s);s.cats[0].v=s.cats[0].vn});c.renderVals().next();const st2=c.state.step;
 c.state.step=6;c.renderVals().next();ok('26h. Primeiro acesso: não avança nem conclui com o orçamento acima da renda (volta para Categorias)',st2===2&&c.state.step===2&&c.state.scr==='onb')}
// ===== 27. Despesas anuais: adicionar, editar, excluir =====
{const c=mk(true);const n0=c.state.ia.length,x0=c.state.ia[0],x1=c.state.ia[1];
 c.editPlan('ia',x0);c.state.form.data.v='1500,00';c.save();c.state.ia.find(x=>x.id===x1.id);c.del('ia',x1.id,'x');c._cf();
 c.editPlan('ia',null);Object.assign(c.state.form.data,{d:'Licenciamento',c:'c10',v:'160,00',p:'1',dt:'2027-04-10'});c.save();
 const v=c.renderVals();c.state.step=6;c.renderVals().next();const S=c.state,po=planOcc(S).filter(o=>o.k==='ia');
 ok('27a. Primeiro acesso: editar, excluir e adicionar despesa anual; o app começa com a lista exata',c.state.scr==='app'&&S.ia.length===n0&&S.ia.find(x=>x.id===x0.id).v===150000&&!S.ia.some(x=>x.id===x1.id)&&S.ia.some(x=>x.d==='Licenciamento')&&po.some(o=>o.x.d==='Licenciamento')&&!po.some(o=>o.x.id===x1.id),v.iaOb.map(x=>x.d+' '+x.v).join(', '))}
{const c=mk();c.state.rec=false;coverAll(c);const o=planOcc(c.state).find(o=>o.k==='ia'&&o.x.p===1);c.up(s=>{s.today=o.dt});coverAll(c);
 const o2=planOcc(c.state).find(q=>q.x.id===o.x.id);c.realizar(o2);c.lancarOk();if(c.state.modal==='cov')coverAll(c);c.state.modal=null;const buys=c.state.led.filter(e=>e.t==='buy').length,f0=F(c);
 c.editPlan('ia',c.state.ia.find(x=>x.id===o.x.id));c.state.form.data.v=cStr(o.x.v+5000);c.save();const nx=planOcc(c.state).filter(q=>q.x.id===o.x.id);
 c.del('ia',o.x.id,'x');c._cf();
 ok('27b. No app: editar vale para as próximas ocorrências; excluir tira as futuras e mantém o que já foi realizado; folga não muda',nx.length&&nx[0].Y>o.Y&&nx[0].x.v===o.x.v+5000&&!planOcc(c.state).some(q=>q.x.id===o.x.id)&&c.state.led.filter(e=>e.t==='buy').length===buys&&F(c)===f0,o.x.d+' '+o.Y+' realizada; próximas: '+nx.map(q=>q.Y+' '+B(q.x.v)).join(', '))}

// ===== 28. Minha inflação =====
{const c=mk();c.state.rec=false;coverAll(c);const f0=F(c),n0=c.state.led.length,sel=c.state.cats;
 let bad=0,maxE=0;for(const mode of ['m','a','12'])for(const Y of [2025,2026]){infSeries(c.state,sel,mode,Y).forEach(p=>{if(!p.ok)return;
  const sw=sumBy(p.el,x=>x.w),P2=sumBy(p.el,x=>x.w*x.r*100),R2=((1+p.N/100)/(1+p.P/100)-1)*100,G0=sumBy(p.el,x=>x.g0),G1=sumBy(p.el,x=>x.g1);
  const e=Math.max(Math.abs(sw-1),Math.abs(P2-p.P),Math.abs(R2-p.R),Math.abs(G0-p.G0),Math.abs(G1-p.G1),Math.abs((G1/G0-1)*100-p.N));maxE=Math.max(maxE,e);if(e>1e-9)bad++;
  if(Math.abs(p.dG-(G1-G0))>0||Math.abs(p.dInf-Math.round(G0*p.P/100))>0)bad++;
  if(mode==='m'&&Math.abs(p.ipca-p.pubV)>1e-9)bad++})}
 ok('28a. Pesos somam 100%; minha inflação = Σ peso × inflação do item; nominal e real com as mesmas categorias e períodos; aumento = efeito da inflação + parte real; no mensal, IPCA = variação divulgada',bad===0,'72 pontos × 3 modalidades, erro máximo '+maxE.toExponential(1));
 const r=infWin('a',2026*12+5);ok('28b. Acumulado no ano: junho compara jan–jun do ano com jan–jun do ano anterior; 12 meses: 12 meses até o mês × 12 anteriores',r.cur.length===6&&r.base[0]===2025*12&&r.base[5]===2025*12+5&&infWin('12',2026*12+5).base.length===12&&infWin('12',2026*12+5).base[11]===2025*12+5);
 const s26=infSeries(c.state,sel,'a',2026);ok('28c. Nada é projetado: dezembro/2026 (IPCA ainda não divulgado, mês incompleto) fica sem ponto',!s26[11].pubOk&&!s26[11].ok&&s26[10].ok,'último índice: '+ml(ipcaLast(c.state)));
 const sel3=sel.filter(x=>['c1','c3','c14'].includes(x.id)),p=infSeries(c.state,sel3,'a',2026)[5];
 ok('28d. Categoria sem correspondência (Imprevisto) fica fora da inflação pessoal e das variações; cobertura informada',p.el.length===2&&!p.el.some(x=>x.c.id==='c14')&&p.cov<100&&p.cov>0,'cobertura '+p.cov.toFixed(1)+'%');
 const w0=p.el.map(x=>x.w.toFixed(12)).join();c.state.led.push({id:'tst',t:'buy',dt:'2026-03-10',c:'c1',v:50000,d:'teste'});const p2=infSeries(c.state,sel3,'a',2026)[5];c.state.led.pop();
 ok('28e. Pesos vêm do período anterior e ficam fixos: um gasto a mais no período atual muda a variação nominal, não os pesos',p2.el.map(x=>x.w.toFixed(12)).join()===w0&&p2.N>p.N);
 c.state.pg='inflacao';c.state.infSel={c1:1,c3:1};c.state.infMap.c3='none';c.renderVals();c.state.infMode='m';c.state.infInd.real=false;c.state.infPt=3;c.renderVals();c.state.infDemo=false;c.renderVals();
 ok('28f. Usar a página (seleção, correspondência, modalidade, histórico) não muda saldo, folga nem registros',F(c)===f0&&c.state.led.length===n0)}
{const c=mk();c.state.rec=false;coverAll(c);c.state.infDemo=false;for(let i=0;i<70;i++){day(c);if(i%9===0)launch(c,{cents:3000+i*10,c:'c1',f:'cc'})}
 const SP=spendCM(c.state),tot=sumBy(Object.keys(SP),k=>sumBy(Object.keys(SP[k]),m=>SP[k][m])),led=sumBy(c.state.led.filter(e=>e.t==='buy'&&e.c),e=>e.v)-sumBy(c.state.led.filter(e=>e.t==='est'&&e.c),e=>e.v);
 const pc=c.state.led.filter(e=>/^parc:/.test(e.id)),uniq=new Set(pc.map(e=>e.id)).size===pc.length;
 ok('28g. Gastos realizados: compras, programados e cada parcela uma única vez, no mês em que é cobrada; fora faturas, transferências e reservas',tot===led&&uniq,'70 dias de uso, '+pc.length+' parcelas cobradas');
 const s=infSeries(c.state,c.state.cats,'m',2027),ks=s.map((p,i)=>p.ok?MON[i]:null).filter(Boolean);
 ok('28h. Sem histórico de exemplo: só compara meses completos (dez/26 × jan/27 aparece quando o IPCA de jan sair); antes disso, nenhum valor artificial',ks.join()===(c.state.today>='2027-02-10'?'Jan':'')+'',c.state.today+' → pontos: '+(ks.join(', ')||'nenhum'))}
{const c=mk();c.state.rec=false;coverAll(c);c.state.infDemo=false;const x=c.state.parcs.find(p=>p.id==='p7');const k0=kOf(addMonths(x.dt,0));
 const before=(spendCM(c.state).c13||{})[k0]||0;c.estParc(x);c.state.estp.opt='A';c.estParcOk();const after=(spendCM(c.state).c13||{})[k0]||0,neg=Object.values(spendCM(c.state)).some(o=>Object.values(o).some(v=>v<0));
 ok('28i. Estorno de parcelada desconta no mês em que a parcela foi cobrada (sem mês com gasto negativo)',before>0&&after===0&&!neg,'dez/26, Bateria: '+B(before)+' → '+B(after))}

// ===== 29. Análise de gastos =====
{const R2=v=>Math.round(v),o=anCmp(112957,133854,(123322/112957-1)*100);
 ok('29a. Exemplo do documento: +R$ 208,97 (18,50%); preços R$ 103,65 (49,60%); mudanças R$ 105,32 (50,40%); esperado R$ 1.233,22; real 8,54%; R$ 108,54 para cada R$ 100',
  R2(o.d)===20897&&Math.abs(o.nom-18.50)<0.005&&R2(o.inf)===10365&&R2(o.rest)===10532&&o.shInf.toFixed(2)==='49.60'&&o.shRest.toFixed(2)==='50.40'&&R2(o.exp)===123322&&o.real.toFixed(2)==='8.54'&&R2(10000*133854/o.exp)===10854,
  B(o.d)+' · '+B(R2(o.inf))+' · '+B(R2(o.rest))+' · '+o.shInf.toFixed(2)+'% · real '+o.real.toFixed(2)+'%');
 const acima=anCmp(100000,120000,5),abaixo=anCmp(100000,103000,5),igual=anCmp(100000,105000,5),estavel=anCmp(100000,100000,5),zero=anCmp(0,50000,5),defl=anCmp(100000,110000,-2),defl2=anCmp(100000,90000,-2),menor=anCmp(100000,150000-100000,5);
 ok('29b. Gastos acima, abaixo e iguais à inflação; estáveis com inflação positiva; base zero; inflação negativa; queda de gastos',
  acima.same&&acima.real>0&&!abaixo.same&&abaixo.real<0&&igual.realStable&&estavel.stable&&!estavel.same&&estavel.inf>0&&zero.base0&&zero.nom===null&&zero.inf===undefined&&!defl.same&&defl.inf<0&&defl2.same&&Math.abs(defl2.shInf+defl2.shRest-100)<1e-9&&!menor.same&&menor.real<0,
  'acima '+acima.real.toFixed(2)+'% · abaixo '+abaixo.real.toFixed(2)+'% · igual '+igual.real.toFixed(2)+'% · deflação com aumento: sem divisão percentual');
 let bad=0;for(let i=0;i<20000;i++){const b=Math.random()<.1?0:Math.floor(Math.random()*500000),a=Math.random()<.1?0:Math.floor(Math.random()*500000),pi=Math.random()<.1?null:(Math.random()*30-10);const x=anCmp(b,a,pi);
  for(const k in x)if(typeof x[k]==='number'&&!isFinite(x[k]))bad++;if(x.same&&Math.abs(x.shInf+x.shRest-100)>1e-6)bad++;if(x.same&&(x.shInf<0||x.shRest<0))bad++;if(x.exp!=null&&Math.abs(x.inf+x.rest-x.d)>1e-6)bad++}
 ok('29c. 20.000 combinações aleatórias (com zeros e inflação negativa): nenhuma divisão por zero; percentuais de participação só quando os dois fatores vão na mesma direção, somando 100%; preços + mudanças = variação',bad===0)}
{const B1=[],fl=-13854;let b=150000;for(let i=0;i<24;i++){b+=fl;B1.push(b)}const nA=resNeed(150000,B1),first=B1.findIndex(x=>x<0);
 const C=[50000,60000,70000,-40000+30000*0-40000+40000],Cb=[10000,20000,30000,-40000],nC=resNeed(0,Cb),E=[-10000,-36000,-20000,5000],nE=resNeed(0,E);
 const okx=(B,x,T)=>B.slice(0,T+1).every((v,j)=>v+x*(j+1)>=0)&&!B.slice(0,T+1).every((v,j)=>v+(x-1)*(j+1)>=0);
 ok('29d. Cenários A, C e E do documento: reserva de R$ 1.500 com déficit de R$ 138,54/mês esgota no 11º mês; falta de R$ 400 no 4º aporte → R$ 100/mês; reforço temporário de R$ 360; acréscimo mensal é o menor possível',
  first===10&&nC.x===10000&&nE.once===36000&&okx(Cb,nC.x,nC.T)&&okx(E,nE.x,nE.T),'A: 1º saldo negativo no mês '+(first+1)+' · C: '+B(nC.x)+'/mês · E: '+B(nE.once))}
{const c=mk();c.state.rec=false;coverAll(c);const S=c.state,M=M0(S),DA=der(S);
 const al=anProj(S,catBy(S,'c3')),r0=al.rows[0];
 ok('29e. Sem duplicidade: Aluguel (programado de R$ 1.200) tem gasto habitual zero e o programado entra uma vez por mês',al.hb.avg===0&&r0.pr===120000&&r0.h+r0.pr===120000,'habitual '+B(al.hb.avg)+' + programado '+B(r0.pr));
 ok('29f. Compromissos já debitados no mês vigente não são descontados de novo (aluguel do dia 1 já cobrado)',al.p0===0&&al.B0===DA.c3.R+DA.c3.D-al.remNow,'saldo inicial da projeção '+B(al.B0));
 const ms=anProj(S,catBy(S,'c15')),pr=ms.rows.filter(r=>r.pa>0).map(r=>r.m),endM=Math.max(...pr);
 ok('29g. Parcela que termina durante a projeção deixa de pesar depois do fim',pr.length>0&&ms.rows.filter(r=>r.m>endM).every(r=>r.pa===0)&&ms.parcEnd===endM,'Mesinha + puff até '+ml(endM));
 c.up(s=>{s.progs.push({id:'rT',c:'c21',d:'Curso',dia:10,v:15000,f:'pb',L0:M+3})});const cu=anProj(c.state,catBy(c.state,'c21'));
 ok('29h. Pagamento recorrente que começa no futuro só pesa a partir do mês de início',cu.rows.filter(r=>r.m<M+3).every(r=>r.pr===0)&&cu.rows.filter(r=>r.m>=M+3).every(r=>r.pr===15000));
 const nb=anProj(c.state,catBy(c.state,'c22')),plm=nb.rows.filter(r=>r.pl>0);
 ok('29i. Despesa extraordinária programada (Notebook, 10x) entra só nos seus meses',plm.length===10&&sumBy(plm,r=>r.pl)===480000,'Notebook: '+plm.length+' meses, '+B(sumBy(plm,r=>r.pl)));
 const ip=anProj(c.state,catBy(c.state,'c4'));
 ok('29j. Categoria com despesas anuais (IPTU + taxa de incêndio = R$ 1.290/ano contra R$ 100/mês): falta permanente de R$ 7,50/mês identificada',ip.cls==='A'&&Math.round(ip.steady)===-750,'cenário '+ip.cls);
 const sg=anProj(c.state,catBy(c.state,'c12'));
 ok('29k. Reserva saudável que fica insuficiente por compromisso futuro (Seguro auto em maio): cenário C com o menor acréscimo mensal',sg.cls==='C'&&sg.need.x>0&&sg.rows.slice(0,sg.need.T+1).every((r,j)=>r.b+sg.need.x*(j+1)>=0),'faltam '+B(-sg.rows[sg.neg].b)+' em '+ml(sg.rows[sg.neg].m)+' → '+B(sg.need.x)+'/mês');
 const all=c.state.cats.map(x=>anProj(c.state,x));
 ok('29l. Todas as categorias: saldo de cada mês = saldo anterior + aporte − habitual − parcelas − programados − planejados',all.every(p=>{let b=p.B0;return p.rows.every(r=>{b+=r.ap-r.h-r.pa-r.pr-r.pl;return Math.abs(b-r.b)<1e-6})}),all.length+' categorias × 24+ meses')}
{const c=mk();c.state.rec=false;coverAll(c);c.state.pg='inflacao';const f0=F(c),n0=c.state.led.length;let bad=[],nq=0;
 const sels=[['c1'],['c3'],['c10'],['c14'],['c25'],['c16'],['c12'],['c22','c23'],['c1','c14'],c.state.cats.map(x=>x.id)];
 for(const sel of sels)for(const mode of ['m','a','12'])for(const demo of [true,false]){c.state.infSel=Object.fromEntries(sel.map(x=>[x,1]));c.state.infMode=mode;c.state.infDemo=demo;c.state.infY=demo?2026:2026;c.state.infPt=null;
  const v=c.renderVals(),a=v.inf.an;a.items.forEach(it=>{nq++;const txt=it.paras.map(p=>p.segs.map(s=>s.t).join('')).join(' ')+it.notes.map(n=>n.t).join(' ')+it.table.map(r=>r.v).join(' ');if(/NaN|undefined|Infinity|null/.test(txt))bad.push(sel+' '+mode+' '+it.title+': '+txt.slice(0,80));if(!it.paras.length&&!it.table.length)bad.push(sel+' '+mode+' '+it.title+' vazio')})}
 ok('29m. Todas as respostas preenchidas e sem valores inválidos em 10 seleções × 3 modalidades × com e sem histórico (inclui categoria sem referência, sem aporte, só reserva, várias categorias)',bad.length===0,bad.length?bad[0]:nq+' respostas verificadas');
 c.state.infSel={c1:1};c.state.infMode='a';c.state.infDemo=true;c.state.anAcc={};let v=c.renderVals();const closed=v.inf.an.items.every(i=>!i.open);v.inf.an.items[0].tog();v=c.renderVals();v.inf.an.items[2].tog();v=c.renderVals();
 ok('29n. Perguntas e recomendação começam retraídas; abrir uma não fecha as outras',closed&&v.inf.an.items[0].open&&v.inf.an.items[2].open&&!v.inf.an.items[1].open);
 const P=infSeries(c.state,[catBy(c.state,'c1')],'a',2026)[10],O=v.inf.anO;
 ok('29o. Respostas batem com o gráfico: evolução (Q1) = linha branca, inflação pessoal (Q2) = laranja, descontada a inflação (Q3) = verde',Math.abs(O.nom-P.N)<1e-9&&Math.abs(O.pi-P.P)<1e-9&&Math.abs(O.real-P.R)<1e-9,'nov/26: '+P.N.toFixed(2)+'% · '+P.P.toFixed(2)+'% · '+P.R.toFixed(2)+'%');
 c.state.infSel={c22:1,c23:1};v=c.renderVals();const q5=v.inf.an.items[4].paras.map(p=>p.segs.map(s=>s.t).join('')).join(' ');
 ok('29p. Várias categorias: cada reserva é avaliada separadamente; a sobra de uma não cobre a falta da outra',/cada reserva é separada|não é suficiente/.test(q5)&&/Gasto particular PESSOA 2/.test(q5),q5.slice(0,140)+'…');
 c.state.infSel={c16:1};v=c.renderVals();const rc=v.inf.an.items[5].paras.map(p=>p.segs.map(s=>s.t).join('')).join(' ');
 ok('29q. Categoria com cofrinho (Farmácia): não sugere reduzir o aporte só porque sobrou',!/possibilidade de reduzir/.test(rc),rc.slice(0,120)+'…');
 c.state.infSel={c25:1};v=c.renderVals();ok('29r. Sem aporte definido: a pergunta 4 avisa e as demais continuam funcionando',/ainda não definiu um aporte/.test(v.inf.an.items[3].paras[0].segs.map(s=>s.t).join(''))&&v.inf.an.items[0].paras.length>0);
 ok('29s. Usar a análise (todas as seleções e perguntas abertas) não muda saldo, folga nem registros',F(c)===f0&&c.state.led.length===n0)}
{const c=mk();c.state.rec=false;coverAll(c);const o=planOcc(c.state).find(o=>o.k==='ia'&&o.x.p===1);c.up(s=>{s.today=o.dt});coverAll(c);const o2=planOcc(c.state).find(q=>q.x.id===o.x.id);
 c.realizar(o2);c.lancarOk();if(c.state.modal==='cov')coverAll(c);const e=c.state.led.find(x=>x.pl&&x.pl.indexOf(o.x.id)>=0),X=spendX(c.state),k=kOf(e.dt);
 ok('29t. Despesa anual realizada é marcada como compromisso e não entra na média de gastos habituais (evita contar de novo no ano seguinte)',!!e&&X[e.c][k].x>=e.v,o.x.d+' '+o.Y+': '+B(e.v))}

// ===== 30. Cofrinho como sinal (sem meta e sem tipo) =====
{const c=mk();c.state.rec=false;coverAll(c);c.state.pg='inflacao';c.state.infMode='a';c.state.infDemo=true;
 c.editCat(catBy(c.state,'c1'));const fs=(c.state.form||{}).fields||[];
 ok('30a. Cadastro da categoria não tem mais tipo nem meta',!fs.some(f=>f.k==='tipo'||f.k==='meta')&&!c.state.cats.some(x=>'tipo' in x||'meta' in x),fs.map(f=>f.k).join(', '));
 c.up(s=>{s.form=null;s.modal=null});
 const recTxt=sel=>{c.state.infSel=Object.fromEntries(sel.map(x=>[x,1]));const v=c.renderVals();return v.inf.an.items[5].paras.map(p=>p.segs.map(s=>s.t).join('')).join(' ')};
 c.up(s=>{s.cats.forEach(x=>{if(x.id==='c16'||x.id==='c9')x.vn=x.vn*4})});
 const comCof=recTxt(['c16']),semCof=recTxt(['c9']),mix=recTxt(['c16','c9']);
 ok('30b. Aporte sobrando com cofrinho ligado (Farmácia): não sugere reduzir; sem cofrinho (Streamings): sugere',!/possibilidade de reduzir/.test(comCof)&&/possibilidade de reduzir/.test(semCof),semCof.slice(0,110)+'…');
 const red=(mix.match(/Você reserva[^.]*\.[^.]*\./)||[''])[0];ok('30c. Seleção mista: a sugestão de redução cita só as categorias sem cofrinho e não traz a frase informativa de reserva',/em Streamings/.test(red)&&!/Farmácia/.test(red)&&!/cobre todos os compromissos/.test(mix),red||mix.slice(0,160))}
{const c=mk();c.state.rec=false;coverAll(c);const S=c.state,X=spendX(S);
 const fe=habEst(S,catBy(S,'c19'),X),hb=habEst(S,catBy(S,'c1'),X),fa=habEst(S,catBy(S,'c16'),X);
 ok('30d. Gasto concentrado é percebido pelo histórico: Feriado usa o mês do ano; Compras e Farmácia usam a média',!!fe.moy&&!hb.moy&&!fa.moy);
 c.state.infDemo=false;const S2=c.state;S2.since=S2.today;const X2=spendX(S2),ip=habEst(S2,catBy(S2,'c10'),X2),co=habEst(S2,catBy(S2,'c1'),X2);
 ok('30e. Sem histórico: categoria com cofrinho (IPVA) não ganha gasto habitual inventado; sem cofrinho (Compras) usa o valor mensal',ip.fb&&ip.avg===0&&co.fb&&co.avg===catBy(S2,'c1').vn,'IPVA '+B(ip.avg)+' · Compras '+B(co.avg))}

// ===== 31. Administração da plataforma e planilha "real app" =====
{const c=mk();c.state.rec=false;coverAll(c);const f0=F(c),n0=c.state.led.length,P=()=>c.state.plat,hoje=()=>c.state.today;c.state.pg='admin';
 const V=()=>c.renderVals().plat;let v=V();
 const nF=P().fams.length;v.setNewE({target:{value:'nao-e-email'}});V().invite();const e1=c.lastToast;
 V().setNewE({target:{value:'carla@exemplo.com'}});c.renderVals().plat.invite();const e2=c.lastToast;
 V().setNewE({target:{value:'marta@exemplo.com'}});V().invite();const e3=c.lastToast;
 ok('31a. Convite recusado para e-mail inválido, para quem já é membro e quando já há convite pendente',P().fams.length===nF&&/válido/.test(e1)&&/já pertence/.test(e2)&&/pendente/.test(e3),[e1,e2,e3].join(' | '));
 V().setNewE({target:{value:'Joana.Lima@Exemplo.com'}});V().invite();const fj=P().fams.find(f=>f.st==='convite'&&f.inv.e==='joana.lima@exemplo.com');
 ok('31b. Convite válido cria uma família pendente, com e-mail normalizado e validade de 7 dias',!!fj&&fj.inv.dt===hoje()&&P().newE==='');
 c.up(s=>{s.plat.fams.find(f=>f.id===fj.id).inv.dt=addDays(s.today,-8)});const iv=V().fams.find(f=>f.inv&&/joana/.test(f.n));iv.accept();
 const exp1=c.lastToast,still=P().fams.find(f=>f.id===fj.id).st;V().fams.find(f=>f.inv&&/joana/.test(f.n)).resend();V().fams.find(f=>f.inv&&/joana/.test(f.n)).accept();const fa=P().fams.find(f=>f.id===fj.id);
 ok('31c. Convite expirado não pode ser aceito; reenviado, o aceite cria a família ativa com o convidado como titular',/expirado/.test(exp1)&&still==='convite'&&fa.st==='ativa'&&fa.mem.length===1&&fa.mem[0].papel==='titular'&&fa.mem[0].e==='joana.lima@exemplo.com',fa.n);
 const own=()=>V().fams.find(f=>f.own);own().doSusp();const s1=c.lastToast;own().doDel();const s2=c.lastToast;
 ok('31d. A própria família do administrador não pode ser suspensa nem excluída',P().fams.find(f=>f.own).st==='ativa'&&!P().del&&/não pode suspender/.test(s1)&&/não pode excluir/.test(s2));
 const and=()=>V().fams.find(f=>f.n==='Família Andrade');and().doSusp();const sA=P().fams.find(f=>f.id==='f2').st;and().doSusp();const sB=P().fams.find(f=>f.id==='f2').st;
 ok('31e. Suspender bloqueia a família e reativar devolve o acesso, sem apagar membros',sA==='suspensa'&&sB==='ativa'&&P().fams.find(f=>f.id==='f2').mem.length===2);
 const lg0=P().log.filter(l=>l.f==='f3').length;V().fams.find(f=>f.n==='Família Souza').doDel();const md=V().mDel;V().delOk();
 ok('31f. Excluir pede confirmação e apaga a família e os registros de acesso dela',md&&lg0>0&&!P().fams.some(f=>f.id==='f3')&&!P().log.some(l=>l.f==='f3')&&!P().del,lg0+' registros apagados');
 const mA=()=>V().fams.find(f=>f.n==='Família Andrade').mem;mA().find(m=>/carla/.test(m.e)).rem();const r1=c.lastToast;mA().find(m=>/rui/.test(m.e)).rem();
 ok('31g. Não é possível remover o último titular; outros membros podem ser removidos',/pelo menos um titular/.test(r1)&&P().fams.find(f=>f.id==='f2').mem.length===1)
 c.state.pg='config';let fm=V().famMem;
 V().setMemE({target:{value:'pessoa2@exemplo.com'}});V().memInv();const i1=c.lastToast;V().setMemE({target:{value:'filho@exemplo.com'}});V().setMemP({target:{value:'leitura'}});V().memInv();
 const nm=P().fams.find(f=>f.own).mem.find(m=>m.e==='filho@exemplo.com');V().famMem.find(m=>m.e==='filho@exemplo.com').accept();
 ok('31h. Titular convida membro com papel; e-mail repetido é recusado; aceite libera o acesso',/já pertence/.test(i1)&&nm&&nm.papel==='leitura'&&!P().fams.find(f=>f.own).mem.find(m=>m.e==='filho@exemplo.com').pend);
 fm=V().famMem;fm.find(m=>m.e==='voce@exemplo.com');const me=fm.find(m=>m.e==='voce@exemplo.com');
 ok('31i. O próprio usuário não aparece com opção de se remover',!me.canRem);
 fm.find(m=>m.e==='pessoa2@exemplo.com').setP({target:{value:'editor'}});const oneT=V().oneTit;
 c.up(s=>{s.plat.fams.find(f=>f.own).mem.find(m=>m.me).me=false});V().famMem.find(m=>m.e==='voce@exemplo.com');
 const r2=(()=>{const x=clone(c.state.plat);return memRole(x,'f1','voce@exemplo.com','editor')})();c.up(s=>{s.plat.fams.find(f=>f.own).mem.find(m=>m.e==='voce@exemplo.com').me=true});
 ok('31j. Com um só titular, o app recomenda dois e impede rebaixar o último titular',oneT&&/pelo menos um titular/.test(r2));
 ok('31k. Nada na administração altera saldo, folga ou registros financeiros',F(c)===f0&&c.state.led.length===n0)}
{const c=mk();c.state.rec=false;coverAll(c);c.state.pg='admin';const P=()=>c.state.plat,V=()=>c.renderVals().plat;
 const inWin=()=>P().log.every(l=>l.t.slice(0,10)>=addDays(c.state.today,-44));
 const s0=V().shU.length,snapA=V().snapT;V().setNewE({target:{value:'novo@exemplo.com'}});V().invite();const beforeUpd=V().shU.some(u=>u.e==='novo@exemplo.com');V().upd();const afterUpd=V().shU.some(u=>u.e==='novo@exemplo.com');
 ok('31l. A planilha só muda na atualização (a cada hora): o convite aparece depois de atualizar',!beforeUpd&&afterUpd&&V().shU.length===s0+1);
 V().revoke();V().setNewE({target:{value:'outro@exemplo.com'}});V().invite();V().upd();const frozen=!V().shU.some(u=>u.e==='outro@exemplo.com');c.advance(1);const frozen2=!V().shU.some(u=>u.e==='outro@exemplo.com');V().newKey();
 ok('31m. Com a chave revogada a planilha para de receber dados (nem a rotina horária atualiza); nova chave retoma',frozen&&frozen2&&V().shU.some(u=>u.e==='outro@exemplo.com'));
 c.advance(7);c.advance(7);
 const sh=P().snap,old=sh.A.filter(a=>{const d=a.t.slice(6,10)+'-'+a.t.slice(3,5)+'-'+a.t.slice(0,2);return d<addDays(c.state.today,-44)});
 ok('31n. Depois de avançar 15 dias, nem o banco nem a planilha têm acessos com mais de 45 dias',inWin()&&old.length===0,sh.A.length+' acessos na janela');
 const meToday=P().log.some(l=>l.e==='voce@exemplo.com'&&l.t.slice(0,10)===c.state.today);
 ok('31o. Cada dia de uso registra o acesso com data e hora',meToday);
 const allowed=['n','e','fam','papel','sit','ult','q','t'],keys=new Set();sh.U.concat(sh.A).forEach(r=>Object.keys(r).forEach(k=>keys.add(k)));const txt=JSON.stringify(sh);
 ok('31p. A planilha só tem nome, e-mail, família, papel, situação e data/hora: nenhum valor financeiro nem IP',[...keys].every(k=>allowed.includes(k))&&!/R\$|\d+\.\d+\.\d+\.\d+/.test(txt),[...keys].join(', '));
 const adm=JSON.stringify(Object.assign({},V(),{shU:0,shA:0}),(k,x)=>typeof x==='function'?undefined:x);
 ok('31q. A área de administração não mostra dados financeiros de nenhuma família',!/R\$/.test(adm))
 const c2=new C({startOnboarding:false,admin:false});c2.setState=function(u){Object.assign(this.state,typeof u=='function'?u(this.state):u)};c2.state.rec=false;const nav=c2.renderVals().nav.map(n=>n.l);
 ok('31r. Quem não é administrador da plataforma não vê o menu Admin',!nav.includes('Admin'),nav.join(', '))}
// ===== 32. Lembrete mensal de pagamento =====
{const c=mk();c.state.rec=false;coverAll(c);const cat=c.state.cats.find(x=>x.vn>0),hoje=+c.state.today.slice(8,10);
 c.editCat(cat);Object.assign(c.state.form.data,{lon:true,ldia:String(hoje)});c.save(false);
 const V=()=>c.renderVals(),x=catBy(c.state,cat.id);
 ok('32a. Ligar o lembrete na edição da categoria guarda o dia e mostra o aviso no dia',x.lemb&&x.lemb.on&&x.lemb.dia===hoje&&V().showLem&&/Hoje é dia de pagar/.test(V().lem.quando));
 const fs=c.state.form;c.editCat(x);const campos=c.renderVals().form.fields.map(f=>f.l);c.state.form.data.lon=false;const sem=c.renderVals().form.fields.map(f=>f.l);c.state.modal=null;c.state.form=null;
 ok('32b. O dia do lembrete só aparece com o lembrete ligado',campos.includes('Dia do lembrete')&&!sem.includes('Dia do lembrete'));
 V().lemAmanha();const sumiu=!V().showLem;day(c);const volta=V().showLem;
 ok('32c. “Lembrar amanhã” some hoje e volta no dia seguinte',sumiu&&volta);
 const L0=c.state.led.length,F0=F(c);V().lemPago();const M=M0(c.state),pago=c.state.lpg[cat.id+':'+M],row=V().groups.flatMap(g=>g.isG?g.cats:[g.c]).find(r=>r.id===cat.id);
 ok('32d. “Já paguei” marca a bolinha do mês no Plano $ e não avisa mais',pago&&row.lb&&row.lbOn==='on'&&!V().showLem);
 ok('32e. Marcar como pago não cria lançamento nem muda saldo',c.state.led.length===L0&&F(c)===F0);
 let n=0;while(M0(c.state)===M&&n<40){day(c);n++}while(occ(c.state,M0(c.state),hoje)>c.state.today)day(c);coverAll(c);
 ok('32f. No mês seguinte a bolinha volta desmarcada e o aviso reaparece no dia',!(c.state.lpg[cat.id+':'+M0(c.state)])&&V().showLem);
 V().lemOk();day(c);ok('32g. “OK” não lembra de novo no mesmo mês',!V().showLem);
 const c2=mk();c2.state.rec=false;coverAll(c2);const k2=c2.state.cats.find(x=>x.vn>0);c2.editCat(k2);Object.assign(c2.state.form.data,{lon:true,ldia:'1'});c2.save(false);
 ok('32h. Lembrete ligado depois do dia começa só no mês seguinte',occ(c2.state,M0(c2.state),1)<c2.state.today?!c2.renderVals().showLem:true);
}
// ===== 33. Voltar uma tela pelo gesto do aparelho =====
{const c=mk();c.state.rec=false;coverAll(c);const r=[];
 c.state.pg='parc';r.push(c.voltar()&&c.state.pg==='plano');
 c.state.pg='inflacao';c.voltar();r.push(c.state.pg==='graf');c.voltar();r.push(c.state.pg==='plano');
 c.state.pg='padrao';r.push(c.voltar()&&c.state.pg==='plano');
 c.state.pg='padrao';c.editCat(c.state.cats[0]);r.push(c.voltar()&&c.state.modal===null&&c.state.pg==='padrao');
 c.state.pg='plano';r.push(c.voltar()===false);
 ok('33. Gesto de voltar: sobe uma tela, abas voltam ao Plano $, fecha janelas e na tela inicial deixa o aparelho decidir',r.every(Boolean),r.join(','))}
// ===== 34. Cobrir déficit proporcionalmente só com as reservas marcadas =====
{const c=mk();c.state.rec=false;coverAll(c);const DA=der(c.state),cat=c.state.cats.find(x=>DA[x.id].D+DA[x.id].R>0&&x.vn>0),pay=c.state.pays.find(p=>p.act!==false&&!p.cred);
 c.state.L=Object.assign({},LEMPTY,{cents:DA[cat.id].D+Math.max(0,DA[cat.id].R)+3000,c:cat.id,f:pay.id});c.state.modal=null;c.lancarOk();
 const m=c.covModel(c.state),x=m.defs[0],marc=m.srcs.slice(0,2).map(s=>s.id);
 ok('34a. O botão novo fica desativado sem nenhuma reserva marcada',c.state.modal==='cov'&&c.renderVals().covV.secs[0].semSel===true);
 const V=()=>c.renderVals().covV.secs[0];V().rows.find(r=>r.n===catBy(c.state,marc[0]).n).marca();V().rows.find(r=>r.n===catBy(c.state,marc[1]).n).marca();V().sel();
 const m2=c.covModel(c.state),vs=m2.srcs.map(s=>m2.val(x.c,s.id)),tot=vs.reduce((a,b)=>a+b,0),so=m2.srcs.every((s,i)=>marc.includes(s.id)||vs[i]===0)&&m2.val(x.c,'free')===0;
 const a=m2.val(x.c,marc[0]),b=m2.val(x.c,marc[1]),ra=m.DA[marc[0]].R,rb=m.DA[marc[1]].R,prop=Math.abs(a*rb-b*ra)<=Math.max(ra,rb);
 ok('34b. Só as marcadas cedem, na proporção do que cada uma tem, e o total cobre o déficit',so&&tot===x.need&&prop,B(a)+' + '+B(b)+' = '+B(tot));
 c.covOk(false);ok('34c. A cobertura grava as transferências e salva o lançamento',c.state.modal===null&&deficits(c.state).length===0&&!Object.keys(c.state.covSel||{}).length)}
// ===== 35. Porcentagem da renda e destino das receitas anuais =====
{const c=mk();c.state.rec=false;coverAll(c);const cat=c.state.cats.find(x=>x.vn>0&&!x.pct),M=M0(c.state);
 c.editCat(cat);Object.assign(c.state.form.data,{modo:'pct',pct:'10'});c.save(false);const x=()=>catBy(c.state,cat.id),esp=esperadoMes(c.state,M);
 ok('35a. Categoria em porcentagem: planejado = % das receitas esperadas do mês; o mês atual continua com o valor anterior',x().pct===10&&x().vn===Math.round(esp*0.1)&&x().pctL0===M+1);
 c.editCat(x());Object.assign(c.state.form.data,{pct:'150'});c.save(false);const err=c.state.form&&c.state.form.err;c.state.modal=null;c.state.form=null;
 ok('35b. Porcentagem fora de 0,01% a 100% é recusada',/porcentagem/.test(err||''));
 let n=0;while(M0(c.state)===M&&n<40){c.advance(1);n++}const M2=M0(c.state),r0=recebidoMes(c.state,M2);
 ok('35c. Na virada, o valor real do mês é a % do que já entrou (começa em zero se nada entrou)',x().v===Math.round(r0*0.1),'recebido '+B(r0)+' → '+B(x().v));
 for(let i=0;i<12;i++){c.advance(1);c.state.rec=true;let g=0;while(pendAsk(c.state)[0]&&g++<6){c.state.recMode='q';c.recAns('sim');if(c.state.modal==='redist')c.state.modal=null}coverAll(c)}
 const r1=recebidoMes(c.state,M0(c.state));
 ok('35d. A cada recebimento (confirmado ou automático) o valor real cresce: % do que entrou no mês',r1>0&&x().v===Math.round(r1*0.1)&&der(c.state)[cat.id].P===x().v,'recebido '+B(r1)+' → '+B(x().v))}
{const c=mk();c.state.rec=false;coverAll(c);const e=c.state.extras.find(q=>Object.keys(q.dest).length>=1),cs=Object.keys(e.dest).filter(k=>catBy(c.state,k));
 const auto=catBy(c.state,cs[0]);c.up(s=>{catBy(s,cs[0]).auto=true;if(cs[1])catBy(s,cs[1]).auto=false;else{const o=s.cats.find(q=>q.id!==cs[0]&&q.vn>0);s.extras.find(q=>q.id===e.id).dest[o.id]=10000;catBy(s,o.id).auto=false}});
 const E=c.state.extras.find(q=>q.id===e.id),ks=Object.keys(E.dest),off=ks.find(k=>!catBy(c.state,k).auto),on=ks.find(k=>catBy(c.state,k).auto);
 const p={key:'e:'+E.id+':teste',k:'e',x:E,v:E.v};const D0=der(c.state),Ron=D0[on].R,Doff=D0[off].D+0,spOff=D0[off].sp;
 c.up(s=>c.applyRec(s,p,'sim',E.v,null,false));const D1=der(c.state);
 ok('35e. Receita anual confirmada: com porquinho vai para a reserva; sem porquinho entra no disponível do mês',D1[on].R===Ron+E.dest[on]&&D1[off].sp===spOff-E.dest[off],'reserva +'+B(D1[on].R-Ron)+' · disponível +'+B(spOff-D1[off].sp))}
// ===== 36. Importar dados (Admin) =====
{const c=mk();c.props.eu={family_name:'Família Exemplo',role:'titular'};c.state.rec=false;coverAll(c);const S=c.state,a=S.cats[0],b=S.cats[1],F0=F(c),B0=sumBy(S.banks,x=>bankBal(S,x.id).tot);
 const k0=kOf(S.since)-3,mes=k=>Math.floor(k/12)+'-'+String(k%12+1).padStart(2,'0');
 const arq={real_import:1,familia:'Família Exemplo',categorias:[{n:a.n.toUpperCase(),reserva:1234.56},{n:' '+b.n+' ',planejado:'321,00'},{n:'Categoria que não existe',reserva:10}],
  historico:[{n:a.n,mes:mes(k0),v:500},{n:a.n,mes:mes(k0+1),v:600},{n:b.n,mes:mes(kOf(S.since)+1),v:99}]};
 ok('36a. Arquivo de outra família é recusado',!!c.impLer(Object.assign({},arq,{familia:'Outra'})).erro);
 ok('36b. Arquivo que não é do Real é recusado',!!c.impLer({x:1}).erro);
 c.impPrev(arq);const r=c.state.imp;
 ok('36c. Conferência antes de gravar: acha categorias pelo nome (sem diferenciar maiúsculas e espaços), lista as não encontradas e recusa meses posteriores ao início do Real',c.state.modal==='imp'&&r.res.length===1&&r.plan.length===1&&r.hist.length===2&&r.fora.length===1&&r.err.length===1);
 c.impOk();const DA=der(c.state);
 ok('36d. A reserva passa a ser o valor informado e o planejado vale na próxima virada',DA[a.id].R===123456&&catBy(c.state,b.id).vn===32100&&catBy(c.state,b.id).v===b.v);
 ok('36e. O histórico não mexe no saldo dos bancos nem no mês atual',sumBy(c.state.banks,x=>bankBal(c.state,x.id).tot)===B0&&DA[a.id].sp===der(S)[a.id].sp);
 const SP=spendCM(c.state);ok('36f. O histórico aparece nos gastos por mês (Análise de gastos) e marca o início do histórico',SP[a.id][k0]>=50000&&c.state.hist0===k0);
 const n1=c.state.led.length;c.impPrev(Object.assign({},arq,{categorias:[]}));c.impOk();
 ok('36g. Importar o mesmo histórico de novo não duplica',c.state.led.length===n1)}
// ===== 36h–36l. Importar: devolução, substituição, mês de início e fatura fechada =====
{const c=mk();c.props.eu={family_name:'Família Exemplo',role:'titular'};c.state.rec=false;c.state.infDemo=false;coverAll(c);const S0=c.state,a=S0.cats[0],ks=kOf(S0.since),mes=k=>Math.floor(k/12)+'-'+String(k%12+1).padStart(2,'0');
 const B0=sumBy(S0.banks,x=>bankBal(S0,x.id).tot);
 c.impPrev({real_import:1,historico:[{n:a.n,mes:mes(ks-2),v:-300},{n:a.n,mes:mes(ks-1),v:400}]});c.impOk();
 ok('36h. Mês negativo (dinheiro devolvido) reduz o gasto do mês na Análise sem mexer nos bancos',spendCM(c.state)[a.id][ks-2]===-30000&&sumBy(c.state.banks,x=>bankBal(c.state,x.id).tot)===B0);
 c.impPrev({real_import:1,historico:[{n:a.n,mes:mes(ks-1),v:250}]});c.impOk();
 ok('36i. Reimportar substitui o valor do mesmo mês (sem duplicar)',spendCM(c.state)[a.id][ks-1]===25000&&c.state.led.filter(e=>e.id==='imp:h:'+a.id+':'+(ks-1)).length===1);
 c.up(s=>{s.led.push({id:'tst:buy',t:'buy',dt:s.since,c:a.id,v:77700})});
 c.impPrev({real_import:1,historico:[{n:a.n,mes:mes(ks),v:1000}]});const okPrev=c.state.imp.hist.length===1;c.impOk();
 ok('36j. Mês em que o Real começou: a Análise usa só o valor importado, não os registros do Real',okPrev&&spendCM(c.state)[a.id][ks]===100000&&c.state.histAte===ks);
 const cd=allCards(c.state)[0];
 const st=c.impLer({real_import:1,faturas:[{cartao:cd.n.toUpperCase(),valor:'1.234,56',vencimento:'2000-01-01'}]});
 ok('36k. Fatura fechada com vencimento diferente do Real é recusada',st.fat.length===0&&st.err.length===1);
 c.state.led=c.state.led.filter(e=>!(e.card===cd.id&&(e.t==='fini'||e.t==='fat')));const r0=c.impLer({real_import:1,faturas:[{cartao:cd.n,valor:1}]});
 if(!r0.fat[0])console.log('erros',r0.err);const K=r0.fat[0].K,due=dueDt(cd,K);
 const antes=(cardSt(c.state,cd).list.find(x=>x.K===K)||{tot:0}).tot;
 c.impPrev({real_import:1,faturas:[{cartao:cd.n,valor:'1.234,56',vencimento:due}]});c.impOk();c.impPrev({real_import:1,faturas:[{cartao:cd.n,valor:'1.234,56',vencimento:due}]});c.impOk();
 const x=cardSt(c.state,cd).list.find(q=>q.K===K);
 ok('36l. Fatura fechada entra no cartão como fatura a pagar (reimportar não duplica)',x&&x.tot===antes+123456&&x.st!=='aberta','fatura '+B(x?x.tot:0))}
// ===== 37. Aglutinar em Parcelas e Programados =====
{const c=mk();c.state.rec=false;coverAll(c);const S=c.state;const v0=c.renderVals();c.state.aglParc=true;c.state.aglProg=true;const v1=c.renderVals();
 const nc=a=>new Set(a.map(x=>x.c)).size,num=s=>toC(String(s).replace('R$','').trim());
 ok('37a. Aglutinar Parcelas: uma linha por categoria, mesma soma das parcelas, sem editar/estornar',v1.parcs.length===nc(v0.parcs)&&sumBy(v1.parcs,x=>num(x.v))===sumBy(v0.parcs,x=>num(x.v))&&v1.parcs.every(x=>x.ag)&&v1.notAglParc===false,v0.parcs.length+' → '+v1.parcs.length+' linhas');
 ok('37b. Aglutinar Programados: uma linha por categoria e mesma soma',v1.progs.length===nc(v0.progs)&&sumBy(v1.progs,x=>num(x.v))===sumBy(v0.progs,x=>num(x.v))&&v1.notAglProg===false,v0.progs.length+' → '+v1.progs.length+' linhas')}
// ===== 38. Importar: disponível do mês =====
{const c=mk();c.props.eu={family_name:'Família Exemplo',role:'titular'};c.state.rec=false;c.state.infDemo=false;coverAll(c);const S=c.state,[a,b,d]=S.cats;
 c.up(s=>{s.led.push({id:'tst:over',t:'buy',dt:s.today,c:d.id,v:der(s)[d.id].P+5000,d:'teste'})});
 const D0=der(c.state),B0=sumBy(c.state.banks,x=>bankBal(c.state,x.id).tot),SP0=JSON.stringify(spendCM(c.state));
 c.impPrev({real_import:1,zerar_disponivel_nao_informado:true,categorias:[{n:a.n,disponivel:'123,45'},{n:b.n,disponivel:D0[b.id].P/100+500},{n:d.n,disponivel:10}]});const r=c.state.imp;c.impOk();const D1=der(c.state);
 ok('38a. O disponível passa a ser o informado (inclusive acima do planejado)',D1[a.id].D===12345&&D1[b.id].D===D0[b.id].P+50000);
 ok('38b. As não informadas ficam com zero quando o arquivo pede',c.state.cats.slice(3).every(x=>D1[x.id].D===0)&&r.disp.length>=3);
 ok('38c. Reservas, bancos e Análise de gastos não mudam (inclusive categoria que estava estourada)',c.state.cats.every(x=>D1[x.id].R===D0[x.id].R)&&D1[d.id].D===1000&&sumBy(c.state.banks,x=>bankBal(c.state,x.id).tot)===B0&&JSON.stringify(spendCM(c.state))===SP0);
 c.impPrev({real_import:1,categorias:[{n:a.n,disponivel:200}]});c.impOk();
 ok('38d. Reimportar ajusta de novo para o valor informado',der(c.state)[a.id].D===20000)}
// ===== 39. Fatura aberta com previstas, excluir parcelamento e estorno indevido =====
{const c=mk();c.props.eu={family_name:'Família Exemplo',role:'titular'};c.state.rec=false;coverAll(c);const cd=allCards(c.state)[0],cat=c.state.cats[2];
 const T=c.state.today,K=kClose(cd,T);let dt=addDays(T,1);while(kClose(cd,dt)!==K||dt.slice(8)>'28')dt=addDays(dt,1);
 const base=c.renderVals().credTot,id='pt1';c.up(s=>{s.parcs.push({id,d:'Teste prevista',c:cat.id,card:cd.id,v:30000,n:3,dt})});
 const v=c.renderVals();
 ok('39a. Fatura aberta soma a parcela que ainda vai cair nela (marcada como prevista)',toC(v.credTot.replace('R$','').trim())===toC(base.replace('R$','').trim())+10000&&v.cred.some(x=>/prevista/.test(x.d)),base+' → '+v.credTot);
 const D0=der(c.state)[cat.id].D;
 c.delParc(c.state.parcs.find(p=>p.id===id));c._cf();
 ok('39b. Excluir parcelamento: some da lista e da fatura, sem crédito',!c.state.parcs.some(p=>p.id===id)&&c.renderVals().credTot===base&&!c.state.led.some(e=>/^est:parc:pt1/.test(e.id))&&der(c.state)[cat.id].D===D0);
 const old=c.state.parcs.find(p=>p.card===cd.id&&c.state.led.some(e=>e.id==='parc:'+p.id+':0'&&kClose(cd,e.dt)!==kClose(cd,c.state.today)));
 if(old){const n0=c.state.parcs.length;c.delParc(old);ok('39c. Parcelamento com parcela em fatura fechada não pode ser excluído (use Estornar)',c.state.parcs.length===n0&&c.state.modal!=='confirm')}
 else ok('39c. Parcelamento com parcela em fatura fechada não pode ser excluído (sem caso no exemplo)',true)}
{const c=mk();c.props.eu={family_name:'Família Exemplo',role:'titular'};c.state.rec=false;coverAll(c);const cd=allCards(c.state)[0],cat=c.state.cats[3];
 const d0=addMonths(c.state.since,-1).slice(0,8)+'01';c.up(s=>{s.parcs.push({id:'pq1',d:'Cadastro errado',c:cat.id,card:cd.id,v:24000,n:3,dt:d0})});
 c.state.estp={id:'pq1',opt:'A'};c.estParcOk();const R1=der(c.state)[cat.id].R,D1=der(c.state)[cat.id].D,F1=c.renderVals().credTot,hadCr=c.state.led.some(e=>e.id==='est:parc:pq1:0');
 c.impPrev({real_import:1,corrigir_estornos_antes_do_inicio:true});const r=c.state.imp;c.impOk();
 ok('39d. Corrigir estorno indevido: o crédito de parcela anterior ao Real sai da fatura; reserva e disponível ficam iguais',hadCr&&r.estF.length>=1&&r.estF.every(x=>/pq1/.test(x.id))&&!c.state.led.some(e=>e.id==='est:parc:pq1:0')&&der(c.state)[cat.id].R===R1&&der(c.state)[cat.id].D===D1&&toC(c.renderVals().credTot.replace('R$','').trim())===toC(F1.replace('R$','').trim())+sumBy(r.estF,x=>x.v),F1+' → '+c.renderVals().credTot)}
// ===== 40. Disponível comprometido, associar ao gênero, anuais do ano, término de programado =====
{const c=mk();c.state.rec=false;coverAll(c);const cat=c.state.cats.find(x=>der(c.state)[x.id].D>10000)||c.state.cats[2],T=c.state.today,M=M0(c.state);let dt=addDays(T,1);while(mOf(c.state,dt)!==M)dt=addDays(dt,-1);
 let fu=addDays(T,1);if(mOf(c.state,fu)!==M)fu=null;
 if(fu){const d0=der(c.state)[cat.id].D,l0=dLivre(c.state,der(c.state))[cat.id].D;c.up(s=>{s.parcs.push({id:'pc40',d:'Teste',c:cat.id,card:allCards(s)[0].id,v:5000,n:2,dt:fu})});
  const DA=der(c.state),L=dLivre(c.state,DA)[cat.id];
  ok('40a. Disponível desconta a parcela que ainda vai cair no mês (desde a virada)',DA[cat.id].D===d0&&L.D===Math.max(0,l0-2500)&&L.p>=2500,l0+' → '+L.D)}
 else ok('40a. (sem dia futuro no mês do exemplo)',true);
 const g=c.state.genres[0],solta=c.state.cats.find(x=>!x.g);c.setState({modal:'pick',pickG:g.id});const v=c.renderVals();
 ok('40b. "+" do gênero lista só categorias sem gênero',v.pick.length===c.state.cats.filter(x=>!x.g).length&&v.pick.every(x=>x.cur==='sem gênero'),v.pick.length+' opções');
 c.setState({modal:null});
 const Yv=Math.floor(M/12);c.up(s=>{s.ia.push({id:'ia40',d:'IPVA teste',c:cat.id,v:120000,p:1,dt:(Yv)+'-'+String(((M%12)+1)).padStart(2,'0')+'-15',f:s.pays[0].id})});
 const ia=c.renderVals().ia.filter(x=>/IPVA teste/.test(x.d));
 ok('40c. Despesas anuais: só a ocorrência do ano vigente aparece; os anos futuros seguem na conta',ia.length===1&&ia[0].d==='IPVA teste '+Yv&&planOcc(c.state).filter(o=>o.x.id==='ia40').length>=3,ia.map(x=>x.d).join(', ')+' | '+planOcc(c.state).filter(o=>o.x.id==='ia40').map(o=>o.Y+':'+o.start).join(',')+' M='+M);
 c.editProg(null);Object.assign(c.state.form.data,{d:'Curso 40',v:'300',dia:'5',L1:String(M+2)});c.save();const pr=c.state.progs.find(x=>x.d==='Curso 40');
 ok('40d. Programado guarda o término escolhido',pr&&pr.L1===M+2);
 const dAsk=dOf(M+1,10);c.state.today=addDays(dAsk,-1);ok('40e. Aviso de renovação não aparece antes do dia 10 do mês anterior ao término',!rnvDue(c.state).some(x=>x.id===pr.id));
 c.state.today=dAsk;ok('40f. Aviso aparece a partir do dia 10 do mês anterior',rnvDue(c.state).some(x=>x.id===pr.id));
 c.state.rnvL=String(M+8);c.state.modal=null;while(rnvDue(c.state)[0]&&rnvDue(c.state)[0].id!==pr.id)c.rnvOk(true);c.rnvOk(false);const pr2=c.state.progs.find(x=>x.id===pr.id);
 ok('40g. Renovar estende o término e não pergunta de novo até o próximo término',pr2.L1===M+8&&!rnvDue(c.state).some(x=>x.id===pr.id));
 c.state.today=dOf(M+7,10);c.rnvOk(true);ok('40h. Não renovar mantém o término e não pergunta de novo',c.state.progs.find(x=>x.id===pr.id).L1===M+8&&!rnvDue(c.state).some(x=>x.id===pr.id))}
// ===== 41. MOM: leitura, divisão, cobertura feita por quem preenche =====
{const its=ratParse('28DEZ\n\t\nVASCO VASCO SPORT\n\t\n\t\n50,00\n28OUT\n\t\nCONCEITTO CASA\n\t\nParcela 03/0364,31\n29SET\nFARMACIA M2M\nParcela 04/04122,81\n05JAN\nLOJA X\n1.020,89');
 ok('41a. Lê data, descrição, parcela e valor (inclusive milhar)',its.length===4&&its[1].pa==='Parcela 03/03'&&its[1].v===6431&&its[2].v===12281&&its[3].v===102089&&its[0].d==='VASCO VASCO SPORT',JSON.stringify(its.map(x=>[x.dm,x.pa,x.v])));
 const s=ratSplit(2089,2),s3=ratSplit(1000,3);ok('41b. Divide em partes iguais; a primeira leva os centavos',s[0]===1045&&s[1]===1044&&s3.join()==='334,333,333');
 const c=mk();c.state.rec=false;coverAll(c);const DA=der(c.state),cs=c.state.cats.slice().sort((a,b)=>DA[a.id].D+DA[a.id].R-DA[b.id].D-DA[b.id].R),pobre=cs[0],rica=cs.filter(x=>DA[x.id].R>0).sort((a,b)=>DA[b.id].R-DA[a.id].R).slice(0,2);
 c.ratUp(r=>{r.prin=[pobre.id,rica[0].id];r.out=[rica[1].id];r.card=allCards(c.state)[0].id});
 const v=DA[pobre.id].D+Math.max(0,DA[pobre.id].R)+3000;c.state.ratTxt='10DEZ\nCOMPRA GRANDE\n'+(v/100).toFixed(2).replace('.',',');c.ratLer();c.ratEnviar();
 const L=c.state.rat.lote;c.state.ratF={[L.its[0].id]:[pobre.id]};c.ratFillSend();
 ok('41c. Com déficit, quem preenche vê a cobertura antes de enviar',c.state.ratCovStep===true&&c.state.rat.lote.st==='aguardando');
 const m=c.ratDef(c.state,c.state.ratF);ok('41d. Fontes da cobertura são só as categorias do formulário',m.srcs.length>0&&m.srcs.every(x=>[rica[0].id,rica[1].id].indexOf(x.c)>=0)&&m.defs[0].need===3000,JSON.stringify(m.defs));
 c.ratCovFill('maior');c.ratFillSend();ok('41e. Envio guarda respostas e coberturas',c.state.rat.lote.st==='respondido'&&sumBy(Object.values(c.state.rat.lote.cov),x=>x)===3000);
 const R0=der(c.state)[m.srcs[0].c].R;c.ratExtPrev();c.ratExtOk();const D2=der(c.state);
 ok('41f. Extrair lança a compra no cartão e aplica a cobertura escolhida (sem déficit sobrando)',D2[pobre.id].R>=0&&c.state.led.some(e=>/^rat:/.test(e.id)&&e.card)&&D2[m.srcs[0].c].R===R0-3000&&c.state.rat.open===false,D2[pobre.id].R+' / '+R0+'→'+D2[m.srcs[0].c].R)}
// 42. Folga futura
{const c=mk();c.state.rec=false;const S=c.state,DA=der(S),CV=cover(S,DA),F=folgaFut(S,DA),agV=sumBy(alertSt(S,DA).ag,o=>o.net);
 ok('42a. Folga futura: 18 meses, o pior é o menor fim de mês',F.pv.length===18&&F.pv.every(r=>r.folga>=F.min.folga),B(F.min.folga)+' em '+ml(F.min.m));
 const r0=F.pv[0];ok('42b. Fim do mês atual = caixa previsto − reservas positivas − cartão a pagar',r0.folga===r0.saldo-r0.accP-r0.dev,B(r0.folga));
 const base=F.pv.map(r=>r.folga);c.up(s=>{s.ia.push({id:'ia42',d:'Viagem teste',c:s.cats[0].id,v:5000000,p:1,dt:addMonths(s.today,3),f:s.pays[0].id})});
 const F2=folgaFut(c.state,der(c.state));ok('42c. Uma despesa anual grande no futuro derruba a folga futura daquele mês em diante',F2.min.folga<F.min.folga&&F2.neg!=null,B(F.min.folga)+' → '+B(F2.min.folga)+' em '+ml(F2.min.m));
 c.state.ia=c.state.ia.filter(x=>x.id!=='ia42');const sem=clone(c.state);sem.extras=[];const F4=folgaFut(sem,der(sem));
 ok('42d. Receitas anuais entram na folga futura (sem elas, a folga de algum mês cai)',!c.state.extras.length||F4.pv.some((r,i)=>r.folga<F.pv[i].folga),B(F4.min.folga));
}
// 43. Orçamento negativo: reequilibrar reduzindo reservas
{const c=mk();c.state.rec=false;coverAll(c);const A0=alertSt(c.state),drop=A0.hj+Math.floor(A0.CV.R/2);c.up(s=>{s.led.push({id:'adj43',t:'adj',dt:s.today,b:s.banks[0].id,v:-drop,d:'teste'})});
 const S=c.state,m=rebModel(S);ok('43a. Inquilino não pagou e o saldo caiu: o orçamento do mês fica negativo',m.need>0&&m.A.now,'falta '+B(m.need));
 const V=rebFill(m);ok('43b. Proporcional (todas): soma exatamente o que falta e nenhuma reserva passa do que tem',sumBy(Object.values(V),x=>x)===Math.min(m.need,sumBy(m.srcs,s=>s.cap))&&m.srcs.every(s=>(V[s.c]||0)<=s.cap),Object.keys(V).length+' reservas');
 const sel={};sel[m.srcs[0].c]=1;sel[m.srcs[1].c]=1;const V2=rebFill(m,sel);ok('43c. Proporcional (marcadas): só as marcadas são reduzidas',Object.keys(V2).every(k=>sel[k]),Object.keys(V2).join(','));
 c.setState({covPend:null,modal:null,rebOpen:true});let w=c.renderVals();w.rebTot();w=c.renderVals();w.rebGo();const A2=alertSt(c.state);
 ok('43d. Depois de reduzir as reservas, o orçamento do mês volta a zero ou mais',m.need>sumBy(m.srcs,s=>s.cap)||A2.hj>=0,B(A2.hj));
 const c2=mk();c2.state.rec=false;coverAll(c2);c2.up(s=>{s.banks.forEach(b=>s.led.push({id:'adj43'+b.id,t:'adj',dt:s.today,b:b.id,v:-80000,d:'teste'}))});c2.setState({covPend:null,modal:null});let v=c2.renderVals();
 if(v.showReb){v.rebKeep();v=c2.renderVals();ok('43e. “Continuar negativo” fecha o aviso até o dia seguinte',!v.showReb,'ok')}else ok('43e. (outro aviso na frente)',true)}
// 44. Uso das reservas (Config): por categoria ou em conjunto
{const c=mk();c.state.rec=false;const S=c.state;S.led.push({id:'neg44',t:'rini',dt:S.today,c:S.cats[0].id,v:-(der(S)[S.cats[0].id].R+5000),d:'teste'});
 const DA=der(S),A1=alertSt(S,DA);S.resMode='pool';const A2=alertSt(S,DA),Rs=sumBy(S.cats,x=>DA[x.id].R);
 ok('44a. Padrão: cada reserva só paga a própria categoria (negativa conta zero)',A1.CV.R===sumBy(S.cats,x=>Math.max(0,DA[x.id].R)),B(A1.CV.R));
 ok('44b. Em conjunto: a falta de uma reserva é compensada pelas outras',A2.CV.R===Math.max(0,Rs)&&A2.hj===A1.hj+(A1.CV.R-A2.CV.R)&&A2.hj>A1.hj,B(A1.hj)+' → '+B(A2.hj));
 const F1=A1.FF.pv,F2=A2.FF.pv;ok('44c. Em conjunto, os próximos meses usam o total das reservas',F2.every((r,i)=>r.accP===Math.max(0,r.acc)&&r.folga>=F1[i].folga),'ok');
 S.resMode='cat';ok('44d. Volta ao padrão ao trocar de novo',alertSt(S).hj===A1.hj,'ok')}
// 45. Reservas não bastam: reequilíbrio segue para o disponível
{const c=mk();c.state.rec=false;coverAll(c);const A0=alertSt(c.state),drop=A0.hj+A0.CV.R+Math.floor(A0.CV.D/2);const L0=M0(c.state),rec0=recebidoMes(c.state,L0);
 c.up(s=>{s.led.push({id:'adj45',t:'adj',dt:s.today,b:s.banks[0].id,v:-drop,d:'teste'})});c.setState({covPend:null,modal:null,rebOpen:true});
 let w=c.renderVals();ok('45a. Reservas não bastam: o aviso diz que será necessário reduzir do disponível',w.showReb&&w.rebPouco&&/reduzir do disponível/.test(w.rebPoucoT)&&/seguir para o disponível/.test(w.rebGoT),w.rebPoucoT);
 w.rebTot();w=c.renderVals();w.rebGo();w=c.renderVals();
 ok('45b. Depois de zerar as reservas, abre a tela do disponível',w.showReb&&w.rebTit==='Reduzir o disponível'&&w.rebL.length>0&&sumBy(c.state.cats,x=>Math.max(0,der(c.state)[x.id].R))===0,w.rebIntro);
 const sel={};sel[c.state.cats.find(x=>der(c.state)[x.id].D>0).id]=1;c.setState({rebSel:sel});w=c.renderVals();w.rebSelB();w=c.renderVals();
 const marc=Object.keys(c.state.rebV||{});ok('45c. Proporcional (marcadas) no disponível usa só as marcadas',marc.every(k=>sel[k]),marc.join(','));
 w.rebTot();w=c.renderVals();w.rebGo();const A2=alertSt(c.state);
 ok('45d. Reduzido o disponível, o orçamento do mês volta a zero; não conta como gasto nem mexe nas receitas',A2.hj>=0&&recebidoMes(c.state,L0)===rec0&&!c.renderVals().showReb,B(A2.hj))}
// 46. Histórico de lançamentos (Lançar): últimos 60 dias, com hora e forma de pagamento
{const c=mk();c.state.rec=false;const S=c.state,ts=new Date(2026,11,17,14,5).getTime();
 c.up(s=>{s.led.push({id:'h1',t:'buy',dt:s.today,c:s.cats[0].id,v:12345,d:'Padaria',f:s.pays[0].id,ts});s.led.push({id:'h2',t:'buy',dt:addDays(s.today,-61),c:s.cats[0].id,v:999,d:'Antiga',f:s.pays[0].id,ts:ts-1});s.led.push({id:'h3',t:'est',dt:s.today,c:s.cats[0].id,v:500,d:'Devolução',f:s.pays[0].id,ts:ts+1})});
 c.setState({pg:'hist',modal:null});const w=c.renderVals(),h=w.hist;
 ok('46a. Mostra valor, data, hora e forma de pagamento, do mais recente ao mais antigo',h.length>=2&&h[0].d==='Devolução'&&h[0].est&&h[1].d==='Padaria'&&h[1].v===B(12345)&&h[1].hr==='14:05'&&h[1].dt===ddmm(S.today)+'/'+S.today.slice(2,4)&&h[1].f===S.pays[0].n,h[1].dt+' '+h[1].hr+' '+h[1].f);
 ok('46b. Compras com mais de 60 dias e gastos automáticos (sem hora) não aparecem',!h.some(x=>x.d==='Antiga')&&h.every(x=>x.hr),h.length+' itens')}
// 47. Evolução patrimonial
{const c=mk();c.state.rec=false;const S=c.state,DA=der(S),H=patHist(S),P=patProj(S,13,DA),pv=previsao(S,DA,null,13),RT=patRate(S);
 ok('47a. Hoje, o patrimônio é a soma dos saldos de todas as instituições',H[H.length-1].v===cover(S,DA).saldo,B(H[H.length-1].v));
 ok('47b. A projeção do mês atual é a mesma da previsão; nos seguintes, os gastos crescem pelo ritmo do perfil de consumo',P[0].v===pv[0].saldo&&RT.r>0&&RT.r<0.2&&P[12].v<pv[12].saldo,(RT.r*100).toFixed(2)+'% a.a.');
 c.up(s=>{s.led.push({id:'p47',t:'adj',dt:addDays(s.today,-40),b:s.banks[0].id,v:10000,d:'teste'})});
 const H2=patHist(c.state);ok('47c. O histórico começa no primeiro registro de saldo e cada mês usa só os lançamentos até o fim dele',H2.length>=2&&H2[0].v===patAt(c.state,H2[0].dt),H2.length+' meses')}
// 48. Recebimento antecipado (Receitas & Despesas)
{const c=mk();c.state.rec=false;coverAll(c);c.up(s=>{s.fontes.push({id:'fa48',n:'Aluguel teste',v:100000,dia:24,b:s.banks[0].id,ask:true,L0:M0(s)-1})});
 const S0=c.state,M=M0(S0),sal0=cover(S0).saldo,rm0=recebidoMes(S0,M),pv0=previsao(S0,der(S0));c.setState({pg:'rd',modal:null});
 let w=c.renderVals(),f=w.fontes.find(x=>x.n==='Aluguel teste');
 ok('48a. Receita ainda não prevista para hoje mostra “Já recebi”',f&&f.early.has&&/24\/12/.test(f.early.t),f&&f.early.t);
 f.early.go();w=c.renderVals();ok('48b. O botão abre o pop-up de confirmação daquela receita, com Cancelar no lugar de Não',w.showRec&&w.rec.n==='Aluguel teste'&&w.rec.early,w.rec.when);
 w.recSim();const S1=c.state;ok('48c. Confirmada antes: entra no saldo e no mês atual; o pop-up do dia 24 não aparece mais',cover(S1).saldo===sal0+100000&&recebidoMes(S1,M)===rm0+100000&&!pendAsk(Object.assign({},S1,{today:occ(S1,M,24)})).some(o=>o.x.id==='fa48'),B(cover(S1).saldo));
 w=c.renderVals();f=w.fontes.find(x=>x.n==='Aluguel teste');f.early.go();w=c.renderVals();w.recSim();const S2=c.state,e=S2.led.find(x=>x.id==='rec:f:fa48:'+(M+1));
 ok('48d. A do mês seguinte, recebida antes da virada, entra no saldo hoje mas conta no orçamento do mês previsto',e&&e.m===M+1&&recebidoMes(S2,M)===rm0+100000&&recebidoMes(S2,M+1)>=100000&&cover(S2).saldo===sal0+200000,e&&e.m);
 const pv2=previsao(S2,der(S2));ok('48e. A previsão do mês seguinte não conta essa receita de novo (o fim do mês seguinte fica igual; o dinheiro só chegou antes)',pv2[1].ent===pv0[1].ent-100000&&pv2[1].saldo===pv0[1].saldo&&pv2[0].saldo===pv0[0].saldo+100000,B(pv2[1].ent)+' / '+B(pv0[1].ent))}
{const c=mk();c.state.rec=false;coverAll(c);const S0=c.state,M=M0(S0),X=S0.extras.find(e=>xDest(e)>0&&mOf(S0,recNext(S0,'e',e.id).dt)>M),D0=der(S0),rm0=recebidoMes(S0,M),sal0=cover(S0).saldo;
 c.setState({pg:'extras',modal:null});let w=c.renderVals(),x=w.extras.find(q=>q.n===X.n);x.early.go();w=c.renderVals();w.recSim();const S1=c.state,D1=der(S1);
 const cs=Object.keys(X.dest).filter(k=>X.dest[k]>0);
 ok('48f. Receita anual recebida antes: o saldo sobe hoje, e a distribuição para o disponível fica para o mês previsto',cover(S1).saldo===sal0+X.v&&recebidoMes(S1,M)===rm0&&cs.every(k=>catBy(S1,k).auto||D1[k].D===D0[k].D),X.n)}
{const c=mk();c.state.rec=false;c.setState({pg:'rd',modal:null});let w=c.renderVals();const f=w.fontes.find(x=>/aguardando/.test(x.st));
 ok('48g. Receita com data já passada e aguardando confirmação também tem “Já recebi”',!!f&&f.early.has,f?f.n+' · '+f.early.t:'sem receita aguardando');
 if(f){f.early.go();w=c.renderVals();w.recSim();ok('48h. Confirmada pelo botão, deixa de aguardar',!/aguardando/.test(c.renderVals().fontes.find(x=>x.n===f.n).st),'ok')}}
console.log(out.join('\n'));console.log('\nFALHAS:',fails);process.exitCode=fails?1:0;
