// ARQUIVO GERADO por scripts/build-core.cjs — não edite à mão.
function makeCore(DCLogic){
// ===== Real · motor de cálculo v3: histórico fixo de registros, centavos inteiros, datas completas =====
const MON=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const MNM=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const pad2=x=>String(x).padStart(2,'0');
const ymd=(y,m0,d)=>y+'-'+pad2(m0+1)+'-'+pad2(d);
const kOf=dt=>(+dt.slice(0,4))*12+(+dt.slice(5,7))-1;
const lastD=k=>new Date(Date.UTC(Math.floor(k/12),k%12+1,0)).getUTCDate();
const dOf=(k,d)=>ymd(Math.floor(k/12),k%12,Math.min(d,lastD(k)));
const addDays=(dt,x)=>new Date(Date.UTC(+dt.slice(0,4),+dt.slice(5,7)-1,+dt.slice(8,10)+x)).toISOString().slice(0,10);
const addMonths=(dt,x)=>dOf(kOf(dt)+x,+dt.slice(8,10));
const toC=v=>{if(typeof v==='number')return Math.round(v);const s=String(v==null?'':v).trim();const x=s.indexOf(',')>=0?+s.replace(/\./g,'').replace(',','.'):+s;return Math.round((x||0)*100)};
const cStr=c=>(c/100).toFixed(2).replace('.',',');
const fmtC=c=>(Math.abs(c)/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const brl=c=>(c<0?'−':'')+'R$ '+fmtC(c);
const kk=c=>(c<=-50?'−':'')+Math.round(Math.abs(c)/100).toLocaleString('pt-BR');
const ml=L=>MON[((L%12)+12)%12]+'/'+String(Math.floor(L/12)).slice(2);
const ddmm=dt=>dt?dt.slice(8,10)+'/'+dt.slice(5,7):'';
const sumBy=(a,f)=>a.reduce((s,x)=>s+f(x),0);
let UID=100;const uid=p=>p+(++UID)+'_'+Math.random().toString(36).slice(2,8)+Math.random().toString(36).slice(2,8);

// ----- mês do Real: começa no dia de virada (1 a 31; em meses mais curtos, no último dia) -----
// Mudança do dia de virada só vale a partir da próxima virada: cada troca abre um novo regime (S.vh) a partir do 1º dia do mês seguinte.
// O mês de transição termina na fronteira do novo dia que deixa o mês mais perto de 30 dias.
const SHv=v=>v>15?1:0;
const nat=(v,dt)=>{const k=kOf(dt),d=+dt.slice(8,10);return (d>=Math.min(v,lastD(k))?k+1:k)+SHv(v)-1};
const SH=S=>SHv(S.vir);
const vir0=S=>S.vir0!=null?S.vir0:S.vir;
const regD=(S,dt)=>{let r=null;(S.vh||[]).forEach(x=>{if(x.d<=dt)r=x});return r};
const regL=(S,L)=>{let r=null;(S.vh||[]).forEach(x=>{if(x.L0<=L)r=x});return r};
const mOf=(S,dt)=>{const r=regD(S,dt);if(!r)return nat(vir0(S),dt);const n=nat(r.vir,dt);return n<r.n1?r.L0:r.L0+1+(n-r.n1)};
const wS=(S,L)=>{const r=regL(S,L);if(!r){const v=vir0(S);return dOf(L-SHv(v),v)}if(L===r.L0)return r.d;const n=r.n1+(L-r.L0-1);return dOf(n-SHv(r.vir),r.vir)};
const wE=(S,L)=>addDays(wS(S,L+1),-1);
const occ=(S,L,day)=>{const k0=kOf(wS(S,L));for(let k=k0;k<=k0+2;k++){const dt=dOf(k,day);if(dt>=wS(S,L)&&mOf(S,dt)===L)return dt}return wS(S,L)};
function switchVir(S,L,v){const d=wS(S,L),n0=nat(v,d),len=n=>(Date.parse(dOf(n-SHv(v),v))-Date.parse(d))/864e5;
 const n1=Math.abs(len(n0+1)-30.5)<=Math.abs(len(n0+2)-30.5)?n0+1:n0+2;if(S.vir0==null)S.vir0=S.vir;S.vh=(S.vh||[]).concat([{d,L0:L,vir:v,n1}]);S.vir=v}
const M0=S=>mOf(S,S.today);

// ----- cadastros -----
const catBy=(S,id)=>S.cats.find(c=>c.id===id);
const payBy=(S,id)=>S.pays.find(p=>p.id===id);
const allCards=S=>S.pays.filter(p=>p.cred);
const cards=S=>allCards(S).filter(p=>p.act!==false);
// Cada fatura é identificada pela data de fechamento. Mudança de fechamento vale para compras a partir da próxima virada (cd.fh).
const fechAt=(cd,dt)=>{let f=cd.fech;if(cd.fh){cd.fh.forEach(r=>{if(r.d<=dt)f=r.fech})}return f};
const kClose=(cd,dt)=>{const f=fechAt(cd,dt),k=kOf(dt),c=dOf(k,f);return dt>=c?dOf(k+1,f):c};
const prevClose=(cd,K)=>dOf(kOf(K)-1,fechAt(cd,addDays(K,-1)));
const closeDt=(cd,K)=>K;
const dueDt=(cd,K)=>{const k=kOf(K),c=dOf(k,cd.venc);return c>K?c:dOf(k+1,cd.venc)};
const inst=(p,k)=>{const b=Math.floor(p.v/p.n);return k===0?p.v-b*(p.n-1):b};

// ----- histórico de registros (nunca editado; cada registro tem identificação única) -----
const has=(S,id)=>S.led.some(e=>e.id===id);
function put(S,e){if(has(S,e.id))return false;S.led.push(e);return true}
function payCopy(S,f){const p=payBy(S,f);return p?(p.cred?{f,card:f}:{f,b:p.b}):{f}}

// disponível (D) e reserva (R) de cada categoria no mês L
function der(S,L){if(L==null)L=M0(S);const o={};S.cats.forEach(c=>{o[c.id]={P:c.v,sp:0,Rb:0}});
 S.led.forEach(e=>{const x=o[e.c];
  if(e.t==='buy'&&x){if(e.fromR)x.Rb-=e.v;else if(mOf(S,e.dt)===L)x.sp+=e.v}
  else if(e.t==='est'&&x){if(e.toR)x.Rb+=e.v;else if(mOf(S,e.dt)===L)x.sp-=e.v}
  else if(e.t==='xr'&&x){if(e.toD){if(recM(S,e)===L)x.sp-=e.v}else x.Rb+=e.v}
  else if((e.t==='rini'||e.t==='vir')&&x)x.Rb+=e.v;
  else if(e.t==='tr'){if(o[e.to])o[e.to].Rb+=e.v;if(o[e.from])o[e.from].Rb-=e.v}});
 for(const id in o){const x=o[id],r=x.P-x.sp;x.D=Math.max(0,r);x.R=x.Rb+Math.min(0,r)}return o}
function deficits(S,DA){DA=DA||der(S);return S.cats.map(c=>({c:c.id,need:-DA[c.id].R-(S.ack[c.id]||0)})).filter(x=>x.need>0)}

// saldo de cada instituição = soma dos registros
function bankBal(S,b){const r={ini:0,rec:0,deb:0,est:0,fat:0,adj:0,rows:[]};
 S.led.forEach(e=>{if(e.b!==b)return;
  if(e.t==='bini')r.ini+=e.v;else if(e.t==='rec')r.rec+=e.v;else if(e.t==='buy')r.deb+=e.v;else if(e.t==='est')r.est+=e.v;else if(e.t==='fat')r.fat+=e.v;else if(e.t==='adj'){r.adj+=e.v;r.rows.push(e)}});
 r.tot=r.ini+r.rec-r.deb+r.est-r.fat+r.adj;return r}

// faturas de cada cartão (crédito de uma fatura passa para a seguinte)
function cardSt(S,cd){const m={};
 S.led.forEach(e=>{if(e.card!==cd.id)return;let K=null,v=0;
  if(e.t==='buy'){K=kClose(cd,e.dt);v=e.v}else if(e.t==='est'){K=kClose(cd,e.dt);v=-e.v}else if(e.t==='fini'){K=e.K;v=e.v}
  if(K!=null)m[K]=(m[K]||0)+v});
 const Ks=Object.keys(m).sort();let carry=0,Fa=0,Fp=0;const list=[];
 Ks.forEach(K=>{const tot=m[K]+carry,closed=S.today>=closeDt(cd,K),pay=S.led.find(e=>e.t==='fat'&&e.card===cd.id&&e.K===K);
  if(!closed){Fp+=tot;carry=0;list.push({K,tot,st:'aberta',close:closeDt(cd,K),due:dueDt(cd,K)});return}
  if(pay){carry=tot-pay.v;list.push({K,tot:pay.v,st:'paga',due:pay.dt});return}
  Fa+=Math.max(0,tot);carry=Math.min(0,tot);list.push({K,tot,st:'fechada',due:dueDt(cd,K)})});
 if(carry&&!list.some(x=>x.st==='aberta'))Fp+=carry;
 return {m,Fa,Fp,list}}

// ----- ocorrências de receitas (uma por mês por receita mensal; uma por ano por receita anual) -----
const xDest=e=>sumBy(Object.keys(e.dest),k=>e.dest[k]||0);
function incOcc(S){const out=[],M=M0(S);
 S.fontes.forEach(f=>{if(f.act===false)return;for(let L=f.L0;L<=M+1;L++){const key='f:'+f.id+':'+L,dt=occ(S,L,f.dia);
   if(has(S,'rec:'+key)||S.skip[key])continue;if(dt<S.since&&!S.snz[key])continue;const exp=S.snz[key]||dt;if(mOf(S,exp)>M)continue;
   out.push({key,k:'f',x:f,L,dt,exp,v:f.v,net:f.v,ask:f.ask})}});
 S.extras.forEach(e=>{for(let Y=e.y0;Y<=Math.floor(M/12)+1;Y++){const dt=Y+'-'+e.md,key='e:'+e.id+':'+Y;
   if(has(S,'rec:'+key)||S.skip[key])continue;if(dt<S.since&&!S.snz[key])continue;const exp=S.snz[key]||dt;if(mOf(S,exp)>M)continue;
   out.push({key,k:'e',x:e,Y,L:mOf(S,dt),dt,exp,v:e.v,net:e.v-xDest(e),ask:true})}});
 return out}
// próxima ocorrência ainda não recebida de uma receita (mensal: até o mês seguinte; anual: até o ano seguinte), para confirmar antes da data
function recNext(S,k,id){const M=M0(S);
 if(k==='f'){const f=S.fontes.find(x=>x.id===id);if(!f||f.act===false)return null;for(let L=f.L0;L<=M+1;L++){const key='f:'+f.id+':'+L,dt=occ(S,L,f.dia);
   if(has(S,'rec:'+key)||S.skip[key])continue;if(dt<S.since&&!S.snz[key])continue;const exp=S.snz[key]||dt;return {key,k:'f',x:f,L,dt,exp,v:f.v,net:f.v,ask:true}}return null}
 const e=S.extras.find(x=>x.id===id);if(!e)return null;for(let Y=e.y0;Y<=Math.floor(M/12)+1;Y++){const dt=Y+'-'+e.md,key='e:'+e.id+':'+Y;
   if(has(S,'rec:'+key)||S.skip[key])continue;if(dt<S.since&&!S.snz[key])continue;const exp=S.snz[key]||dt;return {key,k:'e',x:e,Y,L:mOf(S,dt),dt,exp,v:e.v,net:e.v-xDest(e),ask:true}}return null}
// mês do orçamento de um recebimento: o previsto, quando entrou antes da virada (campo m)
const recM=(S,e)=>e.m!=null?e.m:mOf(S,e.dt);
// lembretes mensais de pagamento: um por categoria com lembrete ligado, no mês do Real (a partir do dia em que foi ligado)
const lembDue=S=>{const M=M0(S);return S.cats.filter(c=>c.lemb&&c.lemb.on).map(c=>({c,L:M,dt:occ(S,M,c.lemb.dia)}))
 .filter(o=>{const k=o.c.id+':'+M,sn=S.lsn&&S.lsn[k];return o.dt<=S.today&&o.dt>=(o.c.lemb.desde||'')&&!(S.lpg&&S.lpg[k])&&!(sn&&(sn==='ok'||sn>S.today))})
 .sort((a,b)=>a.dt.localeCompare(b.dt))};
const pendAsk=S=>incOcc(S).filter(o=>o.ask&&o.exp<=S.today).sort((a,b)=>a.exp.localeCompare(b.exp));
const aguard=S=>{const M=M0(S);return incOcc(S).filter(o=>mOf(S,o.exp)===M)};

// ----- acontecimentos automáticos (identificação fixa: item + mês) -----
function gen(S,L){const end=S.today<wE(S,L)?S.today:wE(S,L),ok=dt=>dt>=S.since&&dt<=end&&mOf(S,dt)===L;
 S.progs.forEach(p=>{if(p.act===false||L<p.L0||(p.L1!=null&&L>p.L1))return;const dt=occ(S,L,p.dia);if(ok(dt))put(S,Object.assign({id:'prog:'+p.id+':'+L,t:'buy',dt,c:p.c,v:p.v,d:p.d+' · programado',auto:1},payCopy(S,p.f)))});
 S.parcs.forEach(p=>{for(let k=0;k<p.n;k++){if(p.stopK!=null&&k>=p.stopK)break;const dt=addMonths(p.dt,k);if(ok(dt))put(S,{id:'parc:'+p.id+':'+k,t:'buy',dt,c:p.estB?null:p.c,f:p.card,card:p.card,v:inst(p,k),d:p.d+' · '+(k+1)+'/'+p.n+(p.estB?' (compra estornada: paga pelo crédito)':''),auto:1,parc:p.id})}});
 S.fontes.forEach(f=>{if(f.act===false||f.ask||L<f.L0)return;const key='f:'+f.id+':'+L;if(S.skip[key])return;const dt=S.snz[key]||occ(S,L,f.dia);if(ok(dt))put(S,{id:'rec:'+key,t:'rec',dt,b:f.b,v:f.v,d:f.n+' (automática)'})})}
function payFats(S){allCards(S).forEach(cd=>{cardSt(S,cd).list.forEach(x=>{if(x.st==='fechada'&&x.due<=S.today&&x.due>=S.since)put(S,{id:'fat:'+cd.id+':'+x.K,t:'fat',dt:x.due,card:cd.id,K:x.K,b:cd.b,v:Math.max(0,x.tot),d:'Fatura '+cd.n+' fechada em '+ddmm(x.K)})})})}
// virada: toda sobra (ou excesso) do disponível vai para a reserva; o novo valor mensal passa a valer
function virada(S,L){S.cats.forEach(c=>{if(c.pct>0&&L>=(c.pctL0||0))c.v=pctDe(c,recebidoMes(S,L))});const DA=der(S,L),d=wS(S,L+1),RN=recebidoMes(S,L+1);S.cats.forEach(c=>{put(S,{id:'vir:'+c.id+':'+L,t:'vir',dt:d,c:c.id,v:DA[c.id].P-DA[c.id].sp,L});c.v=c.pct>0&&L+1>=(c.pctL0||0)?pctDe(c,RN):c.vn});
 allCards(S).forEach(cd=>{if(cd.fechN!=null&&cd.fechN!==cd.fech){if(!cd.fh)cd.fh=[{d:'0000-01-01',fech:cd.fech}];cd.fh.push({d,fech:cd.fechN});cd.fech=cd.fechN}if(cd.vencN!=null)cd.venc=cd.vencN;cd.fechN=null;cd.vencN=null});
 if(S.virN!=null&&S.virN!==S.vir)switchVir(S,L+1,S.virN);S.virN=null}
function sync(S){const M=M0(S);let L=S.lastL;while(true){gen(S,L);payFats(S);if(L>=M)break;virada(S,L);L++;S.lastL=L}S.lastL=M;payFats(S);return S}

// ----- planejamento -----
function planOcc(S){const out=[],M=M0(S),Y0=Math.floor(M/12);
 S.gp.forEach(x=>{if(!x.done)out.push({k:'gp',x,Y:null,start:mOf(S,x.dt),dt:x.dt})});
 S.ia.forEach(x=>{const y1=+x.dt.slice(0,4);for(let Y=y1;Y<=Y0+3;Y++){if(x.once&&Y>y1)break;if(x.done&&x.done[Y])continue;const dt=Y+x.dt.slice(4);if(mOf(S,dt)+Math.max(1,x.p)-1<M)continue;out.push({k:'ia',x,Y,start:mOf(S,dt),dt})}});
 return out}
const planIn=(o,m)=>{const p=Math.max(1,o.x.p),b=Math.floor(o.x.v/p);if(m<o.start||m>=o.start+p)return 0;return m===o.start?o.x.v-b*(p-1):b};
const plannedAt=(S,c,m,PO)=>sumBy((PO||planOcc(S)).filter(o=>o.x.c===c),o=>planIn(o,m));
const progMonth=(S,c,m)=>sumBy(S.progs.filter(p=>p.act!==false&&p.c===c&&m>=p.L0&&(p.L1==null||m<=p.L1)),p=>p.v);
const parcMonth=(S,c,m,extra)=>sumBy(S.parcs.concat(extra||[]).filter(p=>p.c===c&&!p.estB),p=>{let s=0;for(let k=0;k<p.n;k++){if(p.stopK!=null&&k>=p.stopK)break;if(mOf(S,addMonths(p.dt,k))===m)s+=inst(p,k)}return s});
// compromissos do mês atual ainda não cobrados (programados, parcelas e planejados com data futura)
function pend0(S,c,PO,extra){const M=M0(S);let s=plannedAt(S,c,M,PO);
 S.progs.forEach(p=>{if(p.act===false||p.c!==c||M<p.L0||(p.L1!=null&&M>p.L1))return;if(occ(S,M,p.dia)>S.today&&!has(S,'prog:'+p.id+':'+M))s+=p.v});
 S.parcs.concat(extra||[]).forEach(p=>{if(p.c!==c||p.estB)return;for(let k=0;k<p.n;k++){if(p.stopK!=null&&k>=p.stopK)break;const dt=addMonths(p.dt,k);if(mOf(S,dt)===M&&dt>S.today)s+=inst(p,k)}});
 return s}
// disponível livre: o disponível do mês menos o que já está comprometido (parcelas, programados e planejados ainda a cobrar)
function dLivre(S,DA,PO){PO=PO||planOcc(S);const o={};S.cats.forEach(c=>{const p=pend0(S,c.id,PO);o[c.id]={D:Math.max(0,DA[c.id].D-p),p}});return o}
// programados a renovar: término definido, a partir do dia 10 do mês anterior ao último pagamento, uma vez por término
const rnvDue=S=>S.progs.filter(p=>p.act!==false&&p.L1!=null&&p.rnvAt!==p.L1&&S.today>=dOf(p.L1-1,10));
// ----- rateio de gastos (admin) -----
// lê o texto copiado da fatura no site do banco: data (28DEZ), descrição e valor (com "Parcela NN/NN" antes, se parcelado)
function ratParse(txt){const L=String(txt||'').split(/\r?\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(x=>x),out=[];
 const MO=['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];
 for(let i=0;i<L.length;i++){const m=/^(\d{1,2})\s*([A-Za-zÇç]{3})$/.exec(L[i]);if(!m)continue;const mo=MO.indexOf(m[2].toUpperCase());if(mo<0)continue;
  let d='',j=i+1;for(;j<L.length&&j<=i+3;j++){const vm=/^(?:Parcela\s*(\d{2})\/(\d{2}))?\s*(?:R\$\s*)?(-?\s*[\d.]+,\d{2})$/i.exec(L[j]);
   if(vm&&d){const v=Math.round(parseFloat(vm[3].replace(/\s/g,'').replace(/\./g,'').replace(',','.'))*100);
    const dd=String(+m[1]).padStart(2,'0'),mm=String(mo+1).padStart(2,'0'),pa=vm[1]?'Parcela '+vm[1]+'/'+vm[2]:'';
    out.push({dm:dd+'/'+mm,d,pa,v,k:dd+mm+'|'+d.toUpperCase()+'|'+pa+'|'+v});i=j;break}
   if(!d&&!/^\d{1,2}\s*[A-Za-z]{3}$/.test(L[j]))d=L[j]}}
 return out}
// divide em partes iguais; a primeira fica com os centavos que sobram
const ratSplit=(v,n)=>{const s=v<0?-1:1,a=Math.abs(v),b=Math.floor(a/n);return [...Array(n)].map((_,i)=>s*(i===0?a-b*(n-1):b))};
function xAt(S,m,f){let s=0;S.extras.forEach(e=>{for(let Y=Math.floor(m/12)-1;Y<=Math.floor(m/12)+1;Y++){if(Y<e.y0)continue;const dt=Y+'-'+e.md;if(mOf(S,dt)!==m||dt<S.since)continue;if(has(S,'rec:e:'+e.id+':'+Y)||S.skip['e:'+e.id+':'+Y])continue;s+=f(e)}});return s}
const xdestAt=(S,c,m)=>xAt(S,m,e=>e.dest[c]||0);
const xincAt=(S,m)=>xAt(S,m,e=>e.v);
// reserva projetada da categoria no fim do mês T
function proj(S,DA,c,T,delta,extra,PO){PO=PO||planOcc(S);const M=M0(S),d=DA[c.id],p0=pend0(S,c.id,PO,extra);let b=d.R+(delta||0)+xdestAt(S,c.id,M);
 b+=c.auto?d.D-p0:-Math.max(0,p0-d.D);
 for(let m=M+1;m<=T;m++){const o=progMonth(S,c.id,m)+parcMonth(S,c.id,m,extra)+plannedAt(S,c.id,m,PO);b+=xdestAt(S,c.id,m)+(c.auto?c.vn-o:-Math.max(0,o-c.vn))}
 return b}
// projeção de 18 meses. Saldo = caixa previsto (inclui o dinheiro das reservas); itens no cartão saem no mês do pagamento da fatura
function previsao(S,DA,extra,N){N=N||18;const PO=planOcc(S),M=M0(S),CV=cover(S,DA);let saldo=CV.saldo;const out=[];
 const isC=f=>{const p=payBy(S,f);return !!(p&&p.cred)};
 const split=(c,m)=>{let card=0,cash=0;
  const add=(v,cr)=>{if(cr)card+=v;else cash+=v};
  if(m===M){S.progs.forEach(p=>{if(p.act!==false&&p.c===c&&M>=p.L0&&occ(S,M,p.dia)>S.today)add(p.v,isC(p.f))});
   S.parcs.concat(extra||[]).forEach(p=>{if(p.c!==c||p.estB)return;for(let k=0;k<p.n;k++){if(p.stopK!=null&&k>=p.stopK)break;const dt=addMonths(p.dt,k);if(mOf(S,dt)===M&&dt>S.today)card+=inst(p,k)}})}
  else{S.progs.forEach(p=>{if(p.act!==false&&p.c===c&&m>=p.L0&&(p.L1==null||m<=p.L1))add(p.v,isC(p.f))});card+=parcMonth(S,c,m,extra)}
  PO.forEach(o=>{if(o.x.c===c)add(planIn(o,m),isC(o.x.f))});return {card,cash}};
 let prevCard=0;
 for(let m=M;m<M+N;m++){let ent,cus=0,acc=0,card=0;
  // receitas de meses futuros já recebidas antes (estão no saldo): saem da previsão daquele mês
  ent=m===M?sumBy(aguard(S),o=>o.v):sumBy(S.fontes.filter(f=>f.act!==false),f=>f.v)+xincAt(S,m)-sumBy(S.led.filter(e=>e.t==='rec'&&e.m===m&&e.pv),e=>e.pv);
  S.cats.forEach(c=>{const sp=split(c.id,m),o=sp.card+sp.cash,P=m===M?DA[c.id].D:c.vn;card+=sp.card;cus+=sp.cash+(c.auto?0:Math.max(0,P-o))});
  card+=estBFut(S,m);cus+=m===M?CV.Fa:m===M+1?CV.Fp+prevCard:prevCard;prevCard=card;
  let accP=0;S.cats.forEach(c=>{const v=proj(S,DA,c,m,0,extra,PO);acc+=v;accP+=Math.max(0,v)});if(S.resMode==='pool')accP=Math.max(0,acc);saldo+=ent-cus;
  // folga no fim do mês: caixa previsto − reservas (por categoria: só servem às próprias despesas, negativas contam zero; em conjunto: o total) − cartão ainda a pagar
  const dev=card+(m===M?CV.Fp:0);out.push({m,ent,cus,acc,saldo,accP,dev,folga:saldo-accP-dev})}return out}
// ----- evolução patrimonial: dinheiro em todas as instituições -----
// saldo somado dos bancos no fim do dia dt (só lançamentos até essa data)
function patAt(S,dt){let v=0;S.led.forEach(e=>{if(!e.b||e.dt>dt)return;
 if(e.t==='bini'||e.t==='rec'||e.t==='est'||e.t==='adj')v+=e.v;else if(e.t==='buy'||e.t==='fat')v-=e.v});return v}
// histórico mês a mês (mês do Real), do primeiro mês no Real até hoje
function patHist(S){const M=M0(S);let d0=S.since||S.today;S.led.forEach(e=>{if(e.b&&e.dt<d0)d0=e.dt});const m0=mOf(S,d0),out=[];for(let m=Math.min(m0,M);m<=M;m++){const dt=m===M?S.today:wE(S,m);out.push({m,dt,v:patAt(S,dt)})}return out}
// ritmo anual de aumento dos preços do seu perfil de consumo: média dos últimos 3 anos do IPCA de cada categoria, pesada pelo valor mensal
function patRate(S){const kL=ipcaLast(S),n=Math.min(36,kL-IK0);if(n<12)return {r:0,n:0};let w=0,acc=0;
 S.cats.forEach(c=>{const v=c.vn||c.v||0;if(v<=0)return;const it=infItem(S,c.id)||'geral',a=ipcaLvl(it,kL)/ipcaLvl(it,kL-n);acc+=v*(Math.pow(a,12/n)-1);w+=v});
 return {r:w?acc/w:0,n}}
// projeção do fim de cada mês: receitas e gastos previstos (programados, parcelas, planejados, anuais) com os gastos corrigidos por esse ritmo
function patProj(S,N,DA){DA=DA||der(S);const pv=previsao(S,DA,null,N),R=patRate(S).r;let extra=0;
 return pv.map((x,i)=>{extra+=x.cus*(Math.pow(1+R,i/12)-1);return {m:x.m,v:Math.round(x.saldo-extra)}})}
// folga futura: o pior fim de mês dos próximos 18 (receitas e despesas anuais, programados, parcelas e planejados incluídos)
function folgaFut(S,DA){const pv=previsao(S,DA);let w=pv[0];pv.forEach(r=>{if(r.folga<w.folga)w=r});const neg=pv.find(r=>r.folga<0)||null;return {pv,min:w,neg}}

// parcelas ainda por vir de compras estornadas em que o cartão devolveu o valor total (já pagas pelo crédito na fatura)
function estBFut(S,m){let s=0;S.parcs.forEach(p=>{if(!p.estB)return;for(let k=0;k<p.n;k++){const dt=addMonths(p.dt,k);if(dt<=S.today)continue;if(m==null||mOf(S,dt)===m)s+=inst(p,k)}});return s}
// ----- folga e alerta -----
// Folga = saldo nas instituições − reservas (negativas contam zero) − disponível do mês − faturas fechadas não pagas − fatura aberta − parcelas futuras já cobertas por crédito de estorno
function cover(S,DA){DA=DA||der(S);const M=M0(S);const saldo=sumBy(S.banks,b=>bankBal(S,b.id).tot);
 let R=0,Rs=0,D=0,pp=0,ppD=0;S.cats.forEach(c=>{const x=DA[c.id];R+=Math.max(0,x.R);Rs+=x.R;D+=x.D;
  const p=sumBy(S.progs.filter(q=>q.act!==false&&q.c===c.id&&M>=q.L0&&occ(S,M,q.dia)>S.today),q=>q.v);pp+=p;ppD+=Math.min(x.D,p)});
 // reservas em conjunto (Config): a reserva negativa de uma categoria é compensada pelas outras
 if(S.resMode==='pool')R=Math.max(0,Rs);
 let Fa=0,Fp=0;allCards(S).forEach(cd=>{const s=cardSt(S,cd);Fa+=s.Fa;Fp+=s.Fp});
 const Ce=estBFut(S),P=sumBy(S.cats,c=>c.v),folga=saldo-R-D-Fa-Fp-Ce,pct=P>0?folga/P*100:100;
 return {saldo,R,D,Fa,Fp,Ce,pp,ppD,ppR:pp-ppD,P,folga,pct}}
// saúde do orçamento: este mês (dinheiro nos bancos + receitas ainda previstas − tudo o que já tem destino) e os próximos 18 meses
function alertSt(S,DA){DA=DA||der(S);const CV=cover(S,DA),ag=aguard(S),agV=sumBy(ag,o=>o.net),hj=CV.folga+agV,FF=folgaFut(S,DA),now=hj<0,fut=!now&&FF.neg?FF.neg:null;
 return {CV,ag,agV,hj,FF,now,fut,show:now||!!fut,wait:false,pctW:CV.P>0?hj/CV.P*100:100}}
// reequilíbrio: de quais reservas sai o que falta (proporcional a todas ou só às marcadas); nunca passa do que cada reserva tem
// etapa 'res': reduz reservas; etapa 'disp' (quando as reservas não bastam): reduz o disponível do mês
function rebModel(S,DA,st){DA=DA||der(S);const A=alertSt(S,DA),need=Math.max(0,-A.hj),k=st==='disp'?'D':'R';
 const srcs=S.cats.filter(c=>DA[c.id][k]>0).map(c=>({c:c.id,cap:DA[c.id][k]})).sort((a,b)=>b.cap-a.cap);return {need,srcs,A,st:st==='disp'?'disp':'res'}}
function rebFill(m,sel){const L=sel?m.srcs.filter(s=>sel[s.c]):m.srcs,tot=sumBy(L,s=>s.cap),take=Math.min(m.need,tot),V={};let acc=0;
 L.forEach((s,i)=>{const v=i===L.length-1?take-acc:Math.floor(take*s.cap/(tot||1));if(v>0){V[s.c]=Math.min(v,s.cap);acc+=V[s.c]}});return V}
// renda considerada no orçamento: receitas mensais + (receitas anuais − parte já destinada) ÷ 12
const renda=S=>sumBy(S.fontes.filter(f=>f.act!==false),f=>f.v)+Math.round(sumBy(S.extras,e=>e.v-xDest(e))/12);
// categorias com valor mensal em porcentagem da renda do mês:
// - planejamento (Padrão): porcentagem das receitas esperadas para o mês;
// - valor real do mês (P, que dá o disponível): porcentagem do que já entrou — recebimentos confirmados (com o valor
//   informado em "recebi um valor diferente") e receitas sem confirmação, que entram sozinhas no dia. Começa em zero
//   e cresce a cada recebimento. Receitas anuais contam só pela parte não destinada às categorias.
// Parte destinada de receita anual (após confirmar o recebimento): com reserva automática (porquinho) vai para a
// reserva; sem, entra no disponível do mês (o que sobrar vai para a reserva na virada).
const numPct=s=>{const x=+String(s==null?'':s).trim().replace('%','').replace(',','.');return isFinite(x)?Math.round(x*100)/100:NaN};
const pctTxt=p=>String(p).replace('.',',')+'%';
const recebidoMes=(S,L)=>sumBy(S.led.filter(e=>e.t==='rec'&&recM(S,e)===L),e=>e.v)-sumBy(S.led.filter(e=>e.t==='xr'&&!e.cut&&recM(S,e)===L),e=>e.v);
const esperadoMes=(S,L)=>sumBy(S.fontes.filter(f=>f.act!==false),f=>f.v)+sumBy(S.extras,e=>{const Y=Math.floor(L/12);return [Y-1,Y,Y+1].some(y=>y>=e.y0&&mOf(S,y+'-'+e.md)===L)?e.v-xDest(e):0});
const pctDe=(c,base)=>Math.round(base*c.pct/100);
function aplicaPct(S){const M=M0(S),esp=esperadoMes(S,M),rec=recebidoMes(S,M);S.cats.forEach(c=>{if(!(c.pct>0))return;c.vn=pctDe(c,esp);if(M>=(c.pctL0||0))c.v=pctDe(c,rec)})}

// ----- layout de gêneros -----
function fixTop(S){const top=S.top.filter(k=>{const t=k.split(':');if(t[0]==='g')return S.genres.some(g=>g.id===t[1]);const c=catBy(S,t[1]);return c&&!c.g});
 S.genres.forEach(g=>{if(top.indexOf('g:'+g.id)<0)top.push('g:'+g.id)});
 S.cats.forEach(c=>{if(!c.g&&top.indexOf('c:'+c.id)<0)top.push('c:'+c.id)});return top}
function layout(S){return S.top.map(k=>{const t=k.split(':');if(t[0]==='g'){const g=S.genres.find(x=>x.id===t[1]);return g?{g,cats:S.cats.filter(c=>c.g===g.id)}:null}const c=catBy(S,t[1]);return c&&!c.g?{c}:null}).filter(Boolean)}
const flat=S=>layout(S).reduce((a,e)=>a.concat(e.g?e.cats:[e.c]),[]);
function hist(c,y,mm){const x=Math.sin((+c.id.replace(/\D/g,''))*12.9898+y*78.233+mm*37.719)*43758.5453;return Math.round(c.v*(0.7+0.6*(x-Math.floor(x))))}

// ----- dados de exemplo -----
function seed(){
 const C=[['Compras',600,'g1'],['Condomínio',350,'g1'],['Aluguel',1200,'g1'],['Iptu+TX estado/prefeitura',100,'g1',1],
 ['Telefone',80,'g2'],['Luz',180,'g2'],['Internet',100,'g2'],['Água',70,'g2'],['Streamings',70,'g2'],
 ['IPVA',120,'g3',1],['Gasolina/transporte/uber',450,'g3'],['Seguro veicular',180,'g3',1],['Manutenção Veicular',100,'g3',1],
 ['Imprevisto',100,'g4',1],['Manutenção da casa',80,'g4',1],['Farmácia',100,'g4',1],['Festas de fim de ano',60,'g4',1],['Eventos recorrentes',60,'g4',1],['Feriado',50,'g4',1],['Gastos no trabalho',50,'g4',1],
 ['Gasto particular PESSOA 1',200,null],['Gasto particular PESSOA 2',200,null],['Lazer da família',300,null],['Academia / Esportes',200,null],['Anuidade cartão de crédito',0,'g2',1]];
 const S={scr:'onb',step:0,pg:'plano',vir:27,today:'2026-12-17',since:'2026-11-27',alertPct:10,resMode:'cat',
  genres:[{id:'g1',n:'Moradia'},{id:'g2',n:'Contas'},{id:'g3',n:'Transporte'},{id:'g4',n:'Fundo de reserva'}],
  open:{},openOb:{},openL:{},
  cats:C.map((c,i)=>(DEMO_VN['c'+(i+1)]=c[1]*100,{id:'c'+(i+1),n:c[0],v:c[1]*100,vn:c[1]*100,g:c[2],auto:!!c[3],r0:String(c[1]/10).replace('.',','),s0:'0'})),
  top:['g:g1','g:g2','g:g3','g:g4','c:c21','c:c22','c:c23','c:c24'],
  banks:[{id:'b1',n:'Bradesco',i0:'2000'},{id:'b2',n:'Banco T',i0:'400'}],
  pays:[{id:'cc',n:'Cartão de crédito',cred:true,b:'b1',fech:27,venc:10,fa0:'2184,37',fo0:'0'},{id:'pb',n:'Pixb',cred:false,b:'b1'},{id:'pt',n:'Pixbt',cred:false,b:'b2'}],
  fontes:[{id:'f1',n:'Salário',v:500000,dia:5,b:'b1',ask:true,L0:0,got0:true},{id:'f2',n:'Aluguel',v:50000,dia:15,b:'b2',ask:true,L0:0,got0:false}],
  extras:[{id:'e1',n:'2ª parcela do 13º',v:250000,md:'12-15',y0:2026,b:'b1',dest:{c17:80000,c10:90000,c23:40000}},
   {id:'e5',n:'Bônus de fim de ano',v:100000,md:'12-28',y0:2026,b:'b1',dest:{}},{id:'e2',n:'Férias (1/3)',v:166667,md:'02-10',y0:2027,b:'b1',dest:{c19:100000}},
   {id:'e3',n:'Restituição de IR',v:180000,md:'06-30',y0:2027,b:'b1',dest:{}},{id:'e4',n:'1ª parcela do 13º',v:250000,md:'11-30',y0:2027,b:'b1',dest:{}}],
  progs:[{id:'r1',c:'c3',d:'Aluguel',dia:1,v:120000,f:'pb'},{id:'r2',c:'c2',d:'Condomínio',dia:5,v:35000,f:'pb'},{id:'r3',c:'c24',d:'Mensalidade academia',dia:5,v:12000,f:'pb'},{id:'r4',c:'c9',d:'Netflix + Spotify',dia:12,v:6700,f:'cc'},{id:'r5',c:'c7',d:'Fibra 500 MB',dia:15,v:10000,f:'pt'},{id:'r6',c:'c5',d:'Plano celular',dia:20,v:8000,f:'cc'}],
  parcs:[{id:'p1',c:'c15',card:'cc',v:7160*5,n:5,dt:'2026-10-01',d:'Mesinha + puff'},{id:'p2',c:'c23',card:'cc',v:12000*8,n:8,dt:'2026-09-01',d:'Bicicleta'},{id:'p3',c:'c21',card:'cc',v:5950*4,n:4,dt:'2026-10-01',d:'Tênis'},{id:'p4',c:'c1',card:'cc',v:10931*6,n:6,dt:'2026-10-01',d:'Jogo de panelas'},{id:'p5',c:'c24',card:'cc',v:7800*10,n:10,dt:'2026-09-01',d:'Kimono + faixa'},{id:'p6',c:'c17',card:'cc',v:15000*3,n:3,dt:'2026-12-01',d:'Ceia de Natal'},{id:'p7',c:'c13',card:'cc',v:8990*6,n:6,dt:'2026-12-01',d:'Bateria'}],
  gp:[{id:'q1',d:'Notebook',c:'c22',v:480000,p:10,dt:'2027-01-15',f:'cc'},{id:'q2',d:'Pneus',c:'c13',v:160000,p:4,dt:'2027-03-05',f:'cc'},{id:'q3',d:'Viagem de férias',c:'c19',v:750000,p:1,dt:'2027-02-01',f:'pb'}],
  ia:[{id:'i1',d:'IPVA',c:'c10',v:144000,p:3,dt:'2027-01-20',f:'pb',done:{}},{id:'i2',d:'IPTU',c:'c4',v:120000,p:10,dt:'2027-02-10',f:'pb',done:{}},{id:'i3',d:'Seguro auto',c:'c12',v:216000,p:1,dt:'2027-05-10',f:'cc',done:{}},{id:'i4',d:'Taxa de incêndio',c:'c4',v:9000,p:1,dt:'2027-03-15',f:'pb',done:{}},{id:'i5',d:'Material escolar',c:'c18',v:80000,p:2,dt:'2027-01-25',f:'cc',done:{}}],
  sugIA:[{k:'IPTU',on:true,v:'1200'},{k:'IPVA',on:true,v:'1440'},{k:'Seguro automotivo',on:true,v:'2160'},{k:'Taxa de incêndio',on:false,v:'90'},{k:'Material escolar',on:false,v:'800'}],
  led:[],snz:{},skip:{},ack:{},lastL:0,hist:[],
  ordParc:'venc',ordProg:'venc',credDesc:true,aglut:false,aglParc:false,aglProg:false,credCard:'cc',
  favs:['c1','c11','c23','c16','c6'],ordOut:'padrao',recent:[],
  colW:{plano:[140,66,66,66],parc:[100,70,46,100,34],prog:[96,104,30,74,54],proj:[62,100,100,100],cred:[46,200,86]},
  graf:{},grafOpen:false,
  infSel:{},infOpen:false,infQ:'',infInd:{ipca:true,minha:true,nom:true,real:true},infY:2026,infMode:'a',infPt:null,infFull:false,infMap:Object.assign({},IPCA_MAP0),infDemo:true,infMapOpen:false,anAcc:{},
  L:{cents:0,parc:false,est:false,np:2,desc:'',c:null,other:false,q:'',f:null,card:null,dt:''},
  rec:false,recMode:'q',recCents:0,recDef:false,recNo:false,recDate:'2026-12-22',alertOn:false,pdefOn:false,
  modal:null,form:null,toast:null,drag:null,over:null};
 S.infY=+S.today.slice(0,4);
 const M=mOf(S,S.today);S.lastL=M;S.fM=M+12;S.fontes.forEach(f=>f.L0=M);S.progs.forEach(p=>p.L0=M);
 // situação de partida do exemplo: saldos, reservas (10% do valor mensal) e fatura fechada anterior
 S.led.push({id:'bini:b1',t:'bini',dt:S.since,b:'b1',v:200000,d:'Saldo inicial'},{id:'bini:b2',t:'bini',dt:S.since,b:'b2',v:40000,d:'Saldo inicial'});
 S.cats.forEach(c=>{if(c.v)S.led.push({id:'rini:'+c.id,t:'rini',dt:S.since,c:c.id,v:Math.round(c.v/10),d:'Reserva inicial'})});
 S.led.push({id:'fini:cc:a',t:'fini',dt:S.since,card:'cc',K:kClose(S.pays[0],'2026-11-26'),v:218437,d:'Fatura anterior'});
 S.led.push({id:'rec:f:f1:'+M,t:'rec',dt:'2026-12-05',b:'b1',v:500000,d:'Salário'});
 const L=[['2026-11-28','c1',18740,'cc','Mercado'],['2026-11-30','c11',21000,'cc','Posto'],['2026-12-01','c16',4590,'pb','Drogaria'],['2026-12-02','c21',8900,'cc','Livraria'],['2026-12-03','c1',9630,'pb','Hortifruti'],['2026-12-05','c23',12000,'cc','Cinema + jantar'],['2026-12-06','c11',9500,'pt','Uber'],['2026-12-08','c6',16530,'pb','Conta de luz'],['2026-12-09','c1',13630,'cc','Mercado'],['2026-12-11','c22',6400,'cc','Presente'],['2026-12-12','c8',6820,'pb','Conta de água'],['2026-12-13','c23',6000,'pt','Parque'],['2026-12-14','c11',7500,'cc','Posto'],['2026-12-15','c17',3500,'cc','Enfeites'],['2026-12-16','c14',14000,'cc','Chaveiro'],['2026-12-16','c20',2250,'pt','Almoço']];
 L.forEach((l,i)=>S.led.push(Object.assign({id:'l'+i,t:'buy',dt:l[0],c:l[1],v:l[2],d:l[4],ts:0},payCopy(S,l[3]))));
 S.plat=platSeed(S.today);
 return sync(S);
}

// ===== Minha inflação =====
// estrutura simplificada do IPCA (grupos/itens/subitens). No protótipo, as variações mensais são SIMULADAS;
// o app real consulta o IBGE (SIDRA, tabela 7060: variação mensal e peso por grupo, item e subitem).
const IPCA_IT=[['geral','IPCA geral (sem item específico)','Índice geral',.38,.14],
 ['alimdom','Alimentação no domicílio','Alimentação e bebidas',.42,.45],['alimfora','Alimentação fora do domicílio','Alimentação e bebidas',.48,.12],
 ['aluguel','Aluguel residencial','Habitação',.55,.10],['cond','Condomínio','Habitação',.50,.12],['reparos','Reparos','Habitação',.40,.15],
 ['energia','Energia elétrica residencial','Habitação',.45,1.6],['agua','Água e esgoto','Habitação',.48,.35],['gas','Gás de botijão','Habitação',.30,.5],
 ['artres','Artigos de residência','Artigos de residência',.10,.35],['vest','Vestuário','Vestuário',.25,.45],
 ['gasolina','Gasolina','Transportes',.35,1.5],['app','Transporte por aplicativo','Transportes',.60,2.2],['seguro','Seguro voluntário de veículo','Transportes',.40,.5],
 ['conserto','Conserto de automóvel','Transportes',.45,.2],['emplac','Emplacamento e licença','Transportes',.50,.3],
 ['farma','Produtos farmacêuticos','Saúde e cuidados pessoais',.42,.35],['plano','Plano de saúde','Saúde e cuidados pessoais',.55,.05],
 ['recre','Recreação','Despesas pessoais',.38,.35],['banco','Serviços bancários','Despesas pessoais',.40,.25],
 ['educ','Educação','Educação',.45,.15],['comun','Comunicação','Comunicação',.18,.25],['celular','Telefone móvel','Comunicação',.15,.35]];
const IPCA_BY={};IPCA_IT.forEach(x=>IPCA_BY[x[0]]={id:x[0],n:x[1],g:x[2],mu:x[3],vol:x[4]});
const IK0=2023*12;
const hsh=(a,b)=>{const x=Math.sin(a*12.9898+b*78.233)*43758.5453;return x-Math.floor(x)};
const IPCA_REAL={dados:null};
const ipcaKey=k=>Math.floor(k/12)+'-'+String(k%12+1).padStart(2,'0');
function setIpca(d){IPCA_REAL.dados=d;for(const x in IPL)delete IPL[x]}
function ipcaRate(it,k){if(IPCA_REAL.dados){const v=(IPCA_REAL.dados[it]||{})[ipcaKey(k)];return v==null?0:v/100}const o=IPCA_BY[it],m=k%12,i=IPCA_IT.findIndex(x=>x[0]===it)+1;let r=o.mu+o.vol*(hsh(i,k)*2-1);
 if(it==='educ')r+=m===1?3.5:-.3;if(it==='farma')r+=m===3?1.6:-.13;if(it==='emplac')r+=m===0?2:-.18;if(it==='energia')r+=Math.sin(k/2.3)*.8;
 return r/100}
const IPL={};function ipcaLvl(it,k){const key=it+k;if(IPL[key]!=null)return IPL[key];let v=1;for(let j=IK0;j<=k;j++)v*=1+ipcaRate(it,j);return IPL[key]=v}
// índice do mês k é divulgado por volta do dia 10 do mês seguinte; nada é projetado
const ipcaOut=(S,k)=>IPCA_REAL.dados?k>=IK0&&(IPCA_REAL.dados.geral||{})[ipcaKey(k)]!=null:k>=IK0&&dOf(k+1,10)<=S.today;
const ipcaLast=S=>{let k=kOf(S.today);while(k>=IK0&&!ipcaOut(S,k))k--;return k};
// correspondência padrão do exemplo
const IPCA_MAP0={c1:'alimdom',c2:'cond',c3:'aluguel',c4:'none',c5:'celular',c6:'energia',c7:'comun',c8:'agua',c9:'comun',c10:'emplac',c11:'gasolina',c12:'seguro',c13:'conserto',
 c14:'none',c15:'reparos',c16:'farma',c17:'none',c18:'none',c19:'none',c20:'alimfora',c21:'none',c22:'none',c23:'recre',c24:'recre',c25:'banco'};
const infItem=(S,c)=>{const m=(S.infMap||{})[c];return m&&m!=='none'&&IPCA_BY[m]?m:null};
// histórico de exemplo (só no protótipo): gastos de jan/2024 até a véspera do início no Real
const DEMO_SPIKE={c17:11,c19:1,c18:5};
function demoSp(S,c,k,Mn){Mn=Mn!=null?Mn:M0(S);if(k<2024*12)return 0;const tipo=DEMO_TIPO[c.id]||'hab',id=+c.id.replace(/\D/g,'');
 const base=Math.max(0,(DEMO_VN[c.id]!=null?DEMO_VN[c.id]:(c.vn||c.v))-progMonth(S,c.id,Mn)-parcMonth(S,c.id,Mn)-sumBy(S.ia.filter(x=>x.c===c.id),x=>x.v)/12);if(!base)return 0;
 const it=infItem(S,c.id)||'geral',kr=2026*12+10,pr=ipcaLvl(it,k)/ipcaLvl(it,kr),tr=(hsh(id,3)-.4)*.16,q=1+tr*(k-kr)/12,nz=.85+.3*hsh(id+7,k);
 let v;if(tipo==='saz')v=DEMO_SPIKE[c.id]!=null?(k%12===DEMO_SPIKE[c.id]?base*12*.9:0):base*.9;
 else if(tipo==='res')v=hsh(id+11,k)<.5?0:base*1.4*nz;else v=base*.93*nz;
 return Math.max(0,Math.round(v*pr*q))}
// gasto realizado por categoria e mês do calendário (o IPCA mede meses do calendário, não o mês do Real)
// conta: compras, programados e parcelas (cada parcela no mês em que é cobrada). Desconta: estornos, no mês do gasto estornado.
// fora: receitas, transferências e coberturas entre reservas, faturas pagas, ajustes de saldo, reservas iniciais.
function spendX(S){const out={},add=(c,k,v,w)=>{if(!c)return;const o=(out[c]=out[c]||{}),z=(o[k]=o[k]||{h:0,x:0});z[w]+=v};
 // meses cobertos pelo histórico importado (S.histAte): valem só os valores importados, não os registros do Real
 S.led.forEach(e=>{if(e.aj)return;if(S.histAte!=null&&!e.hist&&(e.t==='buy'||e.t==='est')&&kOf(e.dt)<=S.histAte)return;if(e.t==='buy')add(e.c,kOf(e.dt),e.v,/^(parc|prog):/.test(e.id||'')||e.pl?'x':'h');
  else if(e.t==='est'&&e.c){let dt=e.dt,w='h';const m=/^est:parc:(\w+):(\d+)$/.exec(e.id||'');if(m){w='x';const p=S.parcs.find(x=>x.id===m[1]);if(p)dt=addMonths(p.dt,+m[2])}add(e.c,kOf(dt),-e.v,w)}});
 if(S.infDemo){const ks=kOf(S.since),fr=(+S.since.slice(8,10)-1)/lastD(ks),Mn=M0(S);
  S.cats.forEach(c=>{const it=infItem(S,c.id)||'geral',kr=2026*12+10;
   for(let k=2024*12;k<=ks;k++){const h=demoSp(S,c,k,Mn);add(c.id,k,k<ks?h:Math.round(h*fr),'h');
    S.progs.forEach(p=>{if(p.c!==c.id||p.act===false)return;const dt=dOf(k,p.dia);if(dt<S.since)add(c.id,k,Math.round(p.v*ipcaLvl(it,k)/ipcaLvl(it,kr)),'x')})}});
  S.parcs.forEach(p=>{if(p.estB)return;for(let j=0;j<p.n;j++){const dt=addMonths(p.dt,j);if(dt<S.since&&kOf(dt)>=2024*12)add(p.c,kOf(dt),inst(p,j),'x')}})
  S.ia.forEach(x=>{const it=infItem(S,x.c)||'geral';for(let Y=2024;Y<=2026;Y++){const dt=Y+x.dt.slice(4);if(dt<S.since)for(let j=0;j<Math.max(1,x.p);j++){const d2=addMonths(dt,j);if(d2<S.since)add(x.c,kOf(d2),Math.round(planIn({x,start:0},j)*ipcaLvl(it,kOf(d2))/ipcaLvl(it,2026*12+10)),'x')}}})}
 return out}
function spendCM(S){const X=spendX(S),out={};for(const c in X){out[c]={};for(const k in X[c])out[c][k]=X[c][k].h+X[c][k].x}return out}
// mês completo: já terminou e há registro do mês inteiro (usuário já usava o Real no 1º dia, ou histórico de exemplo)
// histórico importado (S.hist0): meses anteriores ao início do uso também contam como completos
const mFull=(S,k)=>dOf(k,lastD(k))<S.today&&(S.infDemo?k>=2024*12:dOf(k,1)>=S.since||(S.hist0!=null&&k>=S.hist0&&k<=(S.histAte!=null?S.histAte:kOf(S.since)-1)));
function infWin(mode,k){const r=(a,b)=>{const o=[];for(let j=a;j<=b;j++)o.push(j);return o};
 if(mode==='m')return {cur:[k],base:[k-1]};if(mode==='a'){const y0=Math.floor(k/12)*12;return {cur:r(y0,k),base:r(y0-12,k-12)}}return {cur:r(k-11,k),base:r(k-23,k-12)}}
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const relW=(it,W)=>mean(W.cur.map(k=>ipcaLvl(it,k)))/mean(W.base.map(k=>ipcaLvl(it,k)));
// um ponto do gráfico: mesmas categorias e mesmos períodos para os quatro indicadores
function infPoint(S,SP,sel,mode,k){const W=infWin(mode,k),all=W.cur.concat(W.base);
 const pubOk=W.cur.every(j=>ipcaOut(S,j)),dataOk=all.every(j=>mFull(S,j));
 const st={k,W,pubOk,dataOk};if(!pubOk)return st;
 const ipca=(relW('geral',W)-1)*100,pubV=(mode==='m'?ipcaRate('geral',k):W.cur.reduce((a,j)=>a*(1+ipcaRate('geral',j)),1)-1)*100;Object.assign(st,{ipca,pubV});
 if(!dataOk)return st;
 const g=(c,ws)=>sumBy(ws,j=>(SP[c.id]||{})[j]||0);
 const rows=sel.map(c=>{const it=infItem(S,c.id),g0=g(c,W.base),g1=g(c,W.cur);return {c,it,g0,g1,r:it?relW(it,W)-1:null}});
 const el=rows.filter(x=>x.it),G0=sumBy(el,x=>x.g0),G1=sumBy(el,x=>x.g1),G0all=sumBy(rows,x=>x.g0),G1all=sumBy(rows,x=>x.g1);
 Object.assign(st,{rows,el,G0,G1,G0all,G1all,n:W.cur.length,cov:G0all>0?G0/G0all*100:0});
 if(G0<=0)return Object.assign(st,{noBase:true});
 el.forEach(x=>{x.w=x.g0/G0;x.imp=x.w*x.r*100});
 const P=sumBy(el,x=>x.imp),N=(G1/G0-1)*100,R=((1+N/100)/(1+P/100)-1)*100;
 return Object.assign(st,{ok:true,P,N,R,dG:G1-G0,dInf:Math.round(G0*P/100)})}
function infSeries(S,sel,mode,Y){const SP=spendCM(S);return [...Array(12)].map((_,m)=>infPoint(S,SP,sel,mode,Y*12+m))}
// meses completos de histórico disponíveis (para marcar estimativa preliminar)
function infHistN(S){let n=0;for(let k=2020*12;k<kOf(S.today);k++)if(mFull(S,k))n++;return n}

// ===== Análise de gastos: perguntas, projeção das reservas e recomendação =====
// valor mensal original do exemplo: o histórico simulado não muda quando o usuário edita a categoria
const DEMO_VN={};
// perfil do histórico de exemplo (só no protótipo; o app não pede tipo ao usuário)
const DEMO_TIPO={c4:'saz',c10:'saz',c12:'saz',c17:'saz',c18:'saz',c19:'saz',c25:'saz',c13:'res',c14:'res',c15:'res',c16:'res'};
// comparação de médias mensais (centavos); pi = inflação pessoal em % (null sem referência)
function anCmp(b,a,pi){const d=a-b,o={b,a,d,nom:b>0?(a/b-1)*100:null,stable:b>0?Math.abs(d)<b*0.01:Math.abs(d)<100,base0:b<=0};
 if(pi==null||b<=0)return o;const exp=b*(1+pi/100),inf=exp-b,rest=a-exp;
 Object.assign(o,{pi,exp,inf,rest,real:(a/exp-1)*100,realStable:Math.abs(a/exp-1)<0.01,infNil:Math.abs(inf)<b*0.001});
 o.same=!o.stable&&!o.infNil&&Math.sign(inf)===Math.sign(d)&&Math.sign(rest)===Math.sign(d);
 if(o.same){o.shInf=inf/d*100;o.shRest=rest/d*100}return o}
// histórico de gastos habituais da categoria: últimos 12 meses completos
function habEst(S,c,X){X=X||spendX(S);const ks=[],k1=kOf(S.today)-1;for(let k=k1;k>k1-36&&ks.length<12;k--)if(mFull(S,k))ks.push(k);
 const H=k=>((X[c.id]||{})[k]||{h:0}).h,n=ks.length,M=M0(S);
 const now=sumBy(S.led.filter(e=>e.c===c.id&&!e.aj&&mOf(S,e.dt)===M&&((e.t==='buy'&&!/^(parc|prog):/.test(e.id)&&!e.pl)||(e.t==='est'&&!/^est:parc:/.test(e.id||'')))),e=>e.t==='est'?-e.v:e.v);
 // sem histórico: categoria com cofrinho (intenção de acumular) só gasta o que está registrado como compromisso
 if(!n)return {n:0,avg:c.auto?0:Math.max(0,c.vn-progMonth(S,c.id,M+1)),moy:null,now,pre:true,fb:true};
 const avg=sumBy(ks,H)/n;let moy=null;const tot=sumBy(ks,H);
 // gasto concentrado em poucos meses (o maior mês tem 40% ou mais do ano): usa o mês do ano em vez da média
 if(n>=12&&tot>0&&Math.max(...ks.map(H))>=tot*0.4){moy=[];ks.forEach(k=>moy[k%12]=H(k))}
 return {n,avg,moy,now,pre:n<6}}
// simulação mês a mês da reserva de uma categoria (regras do Real: na virada, valor mensal − gastos vai para a reserva)
function anProj(S,c,PO,H,X){PO=PO||planOcc(S);const M=M0(S),DA=der(S),d=DA[c.id],hb=habEst(S,c,X);
 const hm=m=>hb.moy?hb.moy[m%12]:hb.avg,remNow=Math.max(0,hm(M)-hb.now),p0=pend0(S,c.id,PO);
 let last=M+24;S.parcs.forEach(p=>{if(p.c===c.id&&!p.estB)last=Math.max(last,mOf(S,addMonths(p.dt,p.n-1)))});PO.forEach(o=>{if(o.x.c===c.id&&o.k==='gp')last=Math.max(last,o.start+o.x.p-1)});
 H=H||Math.min(60,last-M);
 const B0=d.R+d.D+xdestAt(S,c.id,M)-remNow-p0,rows=[];let b=B0;
 for(let m=M+1;m<=M+H;m++){const pa=parcMonth(S,c.id,m),pr=progMonth(S,c.id,m),pl=plannedAt(S,c.id,m,PO),xd=xdestAt(S,c.id,m),h=hm(m),f=c.vn+xd-h-pa-pr-pl;b+=f;rows.push({m,ap:c.vn+xd,h,pa,pr,pl,f,b})}
 const iaY=sumBy(S.ia.filter(x=>x.c===c.id&&!x.once),x=>x.v),xY=sumBy(S.extras,e=>e.dest[c.id]||0);
 const steady=c.vn+xY/12-hb.avg-sumBy(S.progs.filter(p=>p.act!==false&&p.c===c.id&&p.L1==null),p=>p.v)-iaY/12;
 const need=resNeed(B0,rows.map(r=>r.b)),neg=rows.findIndex(r=>r.b<0),nowF=rows.length?rows[0].f:0;
 const plUp=neg>=0?sumBy(rows.slice(0,neg+1),r=>r.pl):0;let cls='D';if(steady<0)cls='A';else if(neg>=0)cls=plUp>0?'C':'E';else if(B0<0)cls='E0';else if(nowF<0)cls='B';
 const parcEnd=(()=>{let e=null;S.parcs.forEach(p=>{if(p.c!==c.id||p.estB)return;const lm=mOf(S,addMonths(p.dt,p.n-1));if(lm>M&&(e==null||lm>e))e=lm});return e})();
 return {c,hb,B0,R:d.R,D:d.D,remNow,p0,rows,steady,need,neg,nowF,cls,parcEnd,H,minB:Math.min(B0,...rows.map(r=>r.b))}}
// menor acréscimo mensal constante (até o último mês negativo) e menor reforço único que evitam saldo negativo
function resNeed(B0,B){let T=-1;B.forEach((b,i)=>{if(b<0)T=i});let x=0;for(let j=0;j<=T;j++)if(B[j]<0)x=Math.max(x,Math.ceil(-B[j]/(j+1)));
 const mn=Math.min(B0,...B);return {T,x,once:mn<0?Math.ceil(-mn):0,now:B0<0?Math.ceil(-B0):0}}

// ===== Plataforma (protótipo): famílias, membros, convites e registros de acesso =====
// No app real isto fica no Supabase, protegido por RLS; o administrador da plataforma
// vê quem usa o app e quando, mas não os dados financeiros das famílias.
const PAPEIS=[['titular','Titular'],['editor','Editor'],['leitura','Leitura']];
const PAPEL_N={titular:'Titular',editor:'Editor',leitura:'Leitura'};
const PAPEL_TXT={titular:'convida e remove membros, muda papéis, exporta e exclui a família',editor:'lança, edita e responde às perguntas do app',leitura:'só vê'};
const LOG_DIAS=45,INV_DIAS=7;
const emailOk=e=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((e||'').trim());
const capN=e=>(e||'').split('@')[0].replace(/[._-]+/g,' ').split(' ').filter(Boolean).map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
const hm=(a,b)=>String(7+Math.floor(hsh(a,b)*15)).padStart(2,'0')+':'+String(Math.floor(hsh(b+3,a)*60)).padStart(2,'0');
const logMin=today=>addDays(today,-(LOG_DIAS-1));
function platSeed(today){
 const fams=[
  {id:'f1',n:'Sua família',st:'ativa',own:true,mem:[{n:'Você',e:'voce@exemplo.com',papel:'titular',me:true},{n:'Pessoa 2',e:'pessoa2@exemplo.com',papel:'titular'},{n:'Pessoa 3',e:'pessoa3@exemplo.com',papel:'leitura'}]},
  {id:'f2',n:'Família Andrade',st:'ativa',mem:[{n:'Carla',e:'carla@exemplo.com',papel:'titular'},{n:'Rui',e:'rui@exemplo.com',papel:'editor'}]},
  {id:'f3',n:'Família Souza',st:'suspensa',mem:[{n:'Lia',e:'lia@exemplo.com',papel:'titular'},{n:'Davi',e:'davi@exemplo.com',papel:'editor'},{n:'Téo',e:'teo@exemplo.com',papel:'leitura'}]},
  {id:'f4',n:'',st:'convite',inv:{e:'marta@exemplo.com',dt:addDays(today,-2)},mem:[]}];
 const log=[];
 fams.forEach((f,fi)=>f.mem.forEach((m,mi)=>{for(let d=60;d>=0;d--){if(f.st==='suspensa'&&d<12)continue;if(d===0&&!m.me)continue;
  if(m.me||hsh(fi*7+mi+1,d)<(m.papel==='leitura'?.3:.65))log.push({e:m.e,n:m.n,f:f.id,t:addDays(today,-d)+' '+hm(fi*5+mi+2,d)})}}));
 const P={fams,log,newE:'',open:{},memE:'',memP:'editor',key:true,snap:null,snapT:null,del:null,tab:'u',more:false,seq:5};
 platPrune(P,today);platSnap(P,today);return P}
// o banco guarda os registros de acesso por 45 dias no piloto (Marco Civil: 6 meses quando virar atividade econômica)
function platPrune(P,today){const m=logMin(today);P.log=P.log.filter(x=>x.t.slice(0,10)>=m)}
const famOf=(P,id)=>P.fams.find(f=>f.id===id);
const memAll=P=>[].concat(...P.fams.map(f=>f.mem.map(m=>Object.assign({f},m))));
function platErrEmail(P,e){e=(e||'').trim().toLowerCase();if(!emailOk(e))return 'Informe um e-mail válido.';
 if(memAll(P).some(m=>m.e===e))return 'Este e-mail já pertence a uma família do Real.';
 if(P.fams.some(f=>f.st==='convite'&&f.inv.e===e))return 'Já existe um convite pendente para este e-mail.';return ''}
function platInvite(P,e,today){const err=platErrEmail(P,e);if(err)return err;P.fams.push({id:'f'+(++P.seq),n:'',st:'convite',inv:{e:e.trim().toLowerCase(),dt:today},mem:[]});P.newE='';return ''}
const invExp=(f,today)=>f.st==='convite'&&addDays(f.inv.dt,INV_DIAS)<today;
function platAccept(P,id,today){const f=famOf(P,id);if(!f||f.st!=='convite')return 'Convite não encontrado.';if(invExp(f,today))return 'Convite expirado: reenvie antes.';
 const e=f.inv.e;Object.assign(f,{st:'ativa',n:'Família de '+capN(e),mem:[{n:capN(e),e,papel:'titular'}]});delete f.inv;
 P.log.push({e,n:capN(e),f:f.id,t:today+' '+hm(P.seq,9)});return ''}
function platResend(P,id,today){const f=famOf(P,id);if(f&&f.st==='convite')f.inv.dt=today}
function platCancel(P,id){P.fams=P.fams.filter(f=>!(f.id===id&&f.st==='convite'))}
function platSusp(P,id){const f=famOf(P,id);if(!f||f.st==='convite')return 'Família não encontrada.';
 if(f.own)return 'Você não pode suspender a própria família: perderia o acesso ao app e à administração.';
 f.st=f.st==='ativa'?'suspensa':'ativa';return ''}
function platDel(P,id){const f=famOf(P,id);if(!f)return 'Família não encontrada.';if(f.own)return 'Você não pode excluir a própria família por aqui.';
 P.fams=P.fams.filter(x=>x.id!==id);P.log=P.log.filter(x=>x.f!==id);return ''}
const titCount=f=>f.mem.filter(m=>m.papel==='titular'&&!m.pend).length;
function memRem(P,fid,e){const f=famOf(P,fid),m=f&&f.mem.find(x=>x.e===e);if(!m)return 'Membro não encontrado.';
 if(m.me)return 'Você não pode remover a si mesmo.';if(m.papel==='titular'&&!m.pend&&titCount(f)<=1)return 'A família precisa de pelo menos um titular.';
 f.mem=f.mem.filter(x=>x!==m);return ''}
function memInvite(P,fid,e,papel){const err=platErrEmail(P,e);if(err)return err;const f=famOf(P,fid);e=e.trim().toLowerCase();
 f.mem.push({n:capN(e),e,papel:papel||'editor',pend:true});P.memE='';return ''}
function memAccept(P,fid,e,today){const f=famOf(P,fid),m=f&&f.mem.find(x=>x.e===e&&x.pend);if(!m)return 'Convite não encontrado.';m.pend=false;P.log.push({e,n:m.n,f:fid,t:today+' '+hm(P.seq+3,7)});return ''}
function memRole(P,fid,e,papel){const f=famOf(P,fid),m=f&&f.mem.find(x=>x.e===e);if(!m)return 'Membro não encontrado.';
 if(m.papel==='titular'&&papel!=='titular'&&!m.pend&&titCount(f)<=1)return 'A família precisa de pelo menos um titular. Promova outro membro antes.';
 if(m.me&&papel!=='titular')return 'Para deixar de ser titular, peça a outro titular que mude o seu papel.';
 m.papel=papel;return ''}
const fmtT=t=>t.slice(8,10)+'/'+t.slice(5,7)+'/'+t.slice(0,4)+' '+t.slice(11);
// conteúdo da planilha "real app": só nome, e-mail, família, papel, situação e data/hora (nenhum dado financeiro, nenhum IP)
function sheetRows(P,today){const m=logMin(today),L=P.log.filter(x=>x.t.slice(0,10)>=m).sort((a,b)=>b.t.localeCompare(a.t));
 const fn=id=>{const f=famOf(P,id);return f?f.n:'(família excluída)'};
 const U=[];P.fams.forEach(f=>{if(f.st==='convite')U.push({n:'—',e:f.inv.e,fam:'(nova família)',papel:'Titular',sit:invExp(f,today)?'Convite expirado':'Convite pendente',ult:'—',q:0});
  else f.mem.forEach(x=>{const mine=L.filter(l=>l.e===x.e);U.push({n:x.n,e:x.e,fam:f.n,papel:PAPEL_N[x.papel],sit:x.pend?'Convite pendente':f.st==='suspensa'?'Suspenso':'Ativo',ult:mine.length?fmtT(mine[0].t):'—',q:mine.length})})});
 return {U,A:L.map(l=>({n:l.n,e:l.e,fam:fn(l.f),t:fmtT(l.t)}))}}
function platSnap(P,today,hhmm){P.snap=sheetRows(P,today);P.snapT=fmtT(today+' '+(hhmm||'09:00'))}
function platDay(P,today){const me=memAll(P).find(m=>m.me);if(me&&!P.log.some(l=>l.e===me.e&&l.t.slice(0,10)===today))P.log.push({e:me.e,n:me.n,f:me.f.id,t:today+' '+hm(3,+today.slice(8,10))});
 platPrune(P,today);if(P.key)platSnap(P,today,'09:00')}

const PAYCOL={cc:'#22c55e',pb:'#3b82f6',pt:'#e0218a'};
const PG={
 lancar:{tab:'lancar',t:'Lançar'},hist:{tab:'lancar',t:'Histórico de lançamentos',up:'lancar'},
 plano:{tab:'plano',t:'Plano $',row:[['rd','Receitas & Despesas'],['parc','Parcelas'],['prog','Programados'],['graf','»','Mais: Reserva, Futuro, Análise de gastos e Evolução patrimonial']]},
 rd:{tab:'plano',t:'Receitas & Despesas',up:'plano',row:[['extras','Receitas anuais'],['ia','Despesas anuais']]},
 extras:{tab:'plano',t:'Receitas anuais',up:'rd'},xdist:{tab:'plano',t:'Distribuir receita anual',up:'extras'},ia:{tab:'plano',t:'Despesas anuais',up:'rd'},
 parc:{tab:'plano',t:'Parcelamentos',up:'plano'},prog:{tab:'plano',t:'Programados',up:'plano'},
 graf:{tab:'plano',t:'Mais · Gráficos',up:'plano',row:[['reserva','Reserva'],['futuro','Futuro'],['inflacao','Análise de gastos'],['patrimonio','Evolução patrimonial']]},
 inflacao:{tab:'plano',t:'Análise de gastos',up:'graf'},patrimonio:{tab:'plano',t:'Evolução patrimonial',up:'graf'},
 reserva:{tab:'plano',t:'Reserva',up:'graf'},futuro:{tab:'plano',t:'Cenário futuro',up:'graf',row:[['gp','Gastos planejados'],['proj','Projeção']]},
 gp:{tab:'plano',t:'Gastos planejados',up:'futuro'},proj:{tab:'plano',t:'Projeção · 18 meses',up:'futuro'},
 padrao:{tab:'padrao',t:'Padrão'},saldo:{tab:'saldo',t:'Saldo',row:[['cred','Cartões']]},cred:{tab:'saldo',t:'Cartões de crédito',up:'saldo'},
 config:{tab:'config',t:'Configurações'},admin:{tab:'admin',t:'Administração da plataforma'},rat:{tab:'admin',t:'MOM',up:'admin'}
};
const ICO={lancar:'M5 19L15 9M13 11l2-6h4v4l-6 2',plano:'M4 19V10M10 19V5M16 19v-7M21 19H3',padrao:'M4 6h16M4 12h10M4 18h13',saldo:'M3 7h18v12H3zM3 11h18M16 15h2',admin:'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',config:'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2'};
const clone=o=>JSON.parse(JSON.stringify(o));
const LEMPTY={cents:0,parc:false,est:false,np:2,desc:'',c:null,other:false,q:'',f:null,card:null,dt:''};
const virt=(S,P)=>P?Object.assign({},S,{led:S.led.concat(P.entries),parcs:S.parcs.concat(P.parcs)}):S;
// partilha em centavos pelo maior resto
function shareC(total,weights){const W=sumBy(weights,w=>w);if(W<=0)return weights.map(()=>0);const raw=weights.map(w=>total*w/W),fl=raw.map(Math.floor);let r=total-sumBy(fl,x=>x);
 raw.map((x,i)=>[x-fl[i],i]).sort((a,b)=>b[0]-a[0]).forEach(([_,i])=>{if(r>0){fl[i]++;r--}});return fl}
class Component extends DCLogic {
 state=(()=>{const s=seed();if(this.props.startOnboarding===false)Object.assign(s,{scr:'app',rec:true,alertOn:true,pdefOn:true});return s})();
 componentDidMount(){this._iv=setInterval(()=>{const s=this.state;if(s.scr==='app'&&!s.modal&&s.pg!=='lancar')this.setState({pdefOn:true})},180000)}
 componentWillUnmount(){clearInterval(this._iv)}
 up(f){this.setState(s=>{const c=clone(s);f(c);aplicaPct(c);c.top=fixTop(c);sync(c);return c})}
 pd(fn,ok){const err=fn(clone(this.state.plat),this.state);if(err)return this.toast(err);this.up(s=>{fn(s.plat,s)});if(ok)this.toast(ok)}
 // voltar uma tela (gesto de voltar do aparelho). Devolve false na tela inicial, onde o aparelho decide.
 voltar(){const S=this.state;
  if(S.modal){if(S.modal==='cov'||S.modal==='redist')return true;if(S.modal==='warn')this.setState({modal:'form'});else this.setState({modal:null,form:null});return true}
  if(this._pergunta)return true;
  if(S.scr==='onb'){if(S.step>0){this.setState({step:S.step-1});return true}return false}
  if(S.scr!=='app')return false;
  const P=PG[S.pg]||PG.plano;if(P.up){this.setState({pg:P.up});return true}
  if(S.pg!=='plano'){this.setState({pg:'plano'});return true}
  return false}
 // ----- importar dados (Admin): arquivo preparado na conversa; grava só na família de quem está usando -----
 impNorm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toLowerCase()}
 impLer(o,S){S=S||this.state;const err=[];if(!o||o.real_import!==1)return {erro:'Este arquivo não é uma importação do Real.'};
  const fam=(this.props.eu&&this.props.eu.family_name)||'';if(o.familia&&fam&&this.impNorm(o.familia)!==this.impNorm(fam))return {erro:'Este arquivo foi preparado para a família “'+o.familia+'”, não para “'+fam+'”.'};
  const byN={};S.cats.forEach(c=>{byN[this.impNorm(c.n)]=c});const acha=x=>(x.id&&catBy(S,x.id))||byN[this.impNorm(x.n)];
  const DA=der(S),num=v=>typeof v==='number'?Math.round(v*100):toC(v),res=[],plan=[],hist=[],fora=[],disp=[],dispV={};
  (o.categorias||[]).forEach(x=>{const c=acha(x);if(!c){fora.push(x.n||x.id);return}
   if(x.reserva!=null){const alvo=num(x.reserva);res.push({c:c.id,n:c.n,de:DA[c.id].R,para:alvo})}
   if(x.planejado!=null)plan.push({c:c.id,n:c.n,de:c.vn,para:num(x.planejado)});
   if(x.disponivel!=null){const v=num(x.disponivel);if(v<0)err.push(c.n+': disponível negativo');else dispV[c.id]=v}});
  // disponível do mês atual: o informado; com zerar_disponivel_nao_informado, as demais categorias ficam com zero
  if(Object.keys(dispV).length||o.zerar_disponivel_nao_informado)S.cats.forEach(c=>{const v=dispV[c.id]!=null?dispV[c.id]:o.zerar_disponivel_nao_informado?0:null;if(v==null)return;const r=DA[c.id].P-DA[c.id].sp;if(r!==v)disp.push({c:c.id,n:c.n,de:DA[c.id].D,para:v})});
  // histórico: até o mês em que o Real começou (nesse mês, o importado substitui os registros do Real na Análise); negativo = dinheiro devolvido
  (o.historico||[]).forEach(x=>{const c=acha(x);if(!c){fora.push(x.n||x.id);return}if(!/^\d{4}-\d{2}$/.test(x.mes||''))return err.push('mês inválido: '+x.mes);
   const k=kOf(x.mes+'-01');if(k>kOf(S.since))return err.push(c.n+' '+x.mes+': mês posterior ao início do uso do Real');const v=num(x.v);if(v)hist.push({c:c.id,n:c.n,k,v})});
  // fatura fechada de cartão (a última fechada, ainda não paga)
  const fat=[];(o.faturas||[]).forEach(x=>{const cd=allCards(S).find(p=>this.impNorm(p.n)===this.impNorm(x.cartao));if(!cd)return err.push('cartão não encontrado: '+x.cartao);
   const K=prevClose(cd,kClose(cd,S.today)),v=num(x.valor);if(x.fechamento&&x.fechamento!==K)return err.push(cd.n+': a última fatura fechada é a de '+ddmm(K)+', não '+ddmm(x.fechamento));
   if(x.vencimento&&x.vencimento!==dueDt(cd,K))return err.push(cd.n+': o vencimento dessa fatura no Real é '+ddmm(dueDt(cd,K))+', não '+ddmm(x.vencimento));
   if(S.led.some(e=>e.t==='fat'&&e.card===cd.id&&e.K===K))return err.push(cd.n+': a fatura de '+ddmm(K)+' já foi paga no Real');
   if(S.led.some(e=>e.t==='fini'&&e.card===cd.id&&e.K===K&&!/^fini:imp:/.test(e.id)))return err.push(cd.n+': a fatura de '+ddmm(K)+' já foi informada no cadastro inicial');
   if(v>0)fat.push({cd:cd.id,n:cd.n,K,due:dueDt(cd,K),v})});
  // créditos de estorno de parcelas anteriores ao início do Real (nunca lançadas aqui)
  const estF=o.corrigir_estornos_antes_do_inicio?S.led.filter(e=>{const m=/^est:parc:(\w+):(\d+)$/.exec(e.id||'');if(!m)return false;const p=S.parcs.find(q=>q.id===m[1]);return p&&addMonths(p.dt,+m[2])<S.since&&!has(S,'parc:'+m[1]+':'+m[2])}).map(e=>({id:e.id,d:e.d,v:e.v,c:e.c,toR:!!e.toR})):[];
  return {res,plan,hist,fat,disp,estF,fora:[...new Set(fora)],err,mesAtual:!!o.aplicar_no_mes_atual}}
 // ----- rateio de gastos -----
 ratS(S){return S.rat||{prin:[],out:[],card:(cards(S)[0]||{}).id||null,open:false,sent:{},last:null,lote:null}}
 ratUp(f){this.up(s=>{s.rat=this.ratS(s);f(s.rat,s)})}
 ratLer(){const S=this.state,R=this.ratS(S),its=ratParse(S.ratTxt);if(!its.length)return this.toast('Nenhum gasto encontrado no texto. Cole a lista copiada da fatura do banco.');
  this.setState({ratPrev:its.map((x,i)=>Object.assign({},x,{id:'i'+i,dup:!!R.sent[x.k],on:!R.sent[x.k]}))})}
 ratEnviar(){const S=this.state,R=this.ratS(S),its=(S.ratPrev||[]).filter(x=>x.on);if(!its.length)return this.toast('Marque pelo menos um gasto.');
  const add=R.lote&&R.lote.st==='aguardando'&&!R.lote.resp;
  const go=()=>{let n0=0;this.ratUp((r,s)=>{const nv=its.map(({dm,d,pa,v,k})=>({dm,d,pa,v,k}));
    if(add){const ks=r.lote.its.map(x=>x.k);n0=r.lote.its.length;nv.filter(x=>ks.indexOf(x.k)<0).forEach(x=>r.lote.its.push(x))}else r.lote={id:'L'+Date.now().toString(36),its:nv,resp:null,quando:null,st:'aguardando'};
    r.lote.its.forEach((x,i)=>{x.id='i'+i});r.open=true;s.ratPrev=null;s.ratTxt=''});
   const T=add?R.lote.its.length+its.filter(x=>R.lote.its.every(y=>y.k!==x.k)).length:its.length;this.toast(add?(T-n0)+' gasto(s) somado(s) ao link · '+T+' no total.':T+' gasto(s) no link. O link está aberto.')};
  if(R.lote&&R.lote.resp&&R.lote.st!=='extraido')return this.ask('Há respostas ainda não extraídas no link. Enviar novos gastos descarta essas respostas. Continuar?',go,'Substituir');go()}
 ratBuys(S,L,resp,dt){const R=this.ratS(S),out=[];L.its.forEach(it=>{const cs=resp[it.id]||[];if(!cs.length)return;const ps=ratSplit(it.v,cs.length);cs.forEach((c,j)=>out.push(Object.assign({id:'rat:'+L.id+':'+it.id+':'+j,t:ps[j]<0?'est':'buy',dt,c,v:Math.abs(ps[j]),d:it.d+(it.pa?' · '+it.pa:'')+' (MOM)'},payCopy(S,R.card))))});return out}
 // déficits que as respostas causam e de onde a pessoa pode cobrir (só categorias do MOM)
 ratDef(S,resp){const R=this.ratS(S),L=R.lote,b=clone(S);this.ratBuys(S,L,resp,S.today).forEach(e=>put(b,e));const DA=der(b),DLb=dLivre(b,DA),mine=R.prin.concat(R.out),hit={};
  this.ratBuys(S,L,resp,S.today).forEach(e=>{hit[e.c]=1});const defs=Object.keys(hit).map(c=>({c,need:DLb[c].p-DA[c].D-DA[c].R})).filter(x=>x.need>0);
  const srcs=mine.filter(c=>!hit[c]||DA[c].R>0).filter(c=>DA[c]&&DA[c].R>0&&!defs.some(x=>x.c===c)).sort((a,b)=>DA[b].R-DA[a].R).map(c=>({c,cap:DA[c].R}));return {defs,srcs,DA}}
 ratCovFill(mode){const S=this.state,m=this.ratDef(S,S.ratF||{}),V={},left={};m.srcs.forEach(s=>left[s.c]=s.cap);
  m.defs.forEach(x=>{let r=x.need;if(mode==='prop'){const tot=sumBy(m.srcs,s=>left[s.c]),take=Math.min(r,tot);let acc=0;m.srcs.forEach((s,i)=>{const t=i===m.srcs.length-1?take-acc:Math.floor(take*left[s.c]/(tot||1));if(t>0){V[x.c+'|'+s.c]=t;acc+=t}});m.srcs.forEach(s=>{left[s.c]-=V[x.c+'|'+s.c]||0})}
   else m.srcs.slice().sort((a,b)=>left[b.c]-left[a.c]).forEach(s=>{const t=Math.min(r,left[s.c]);if(t>0){V[x.c+'|'+s.c]=t;left[s.c]-=t;r-=t}})});this.setState({ratCV:V})}
 ratExtPrev(){const S=this.state,R=this.ratS(S),L=R.lote;if(!L||!L.resp)return;const rows=[];L.its.forEach(it=>{const cs=L.resp[it.id]||[];if(!cs.length)return;const ps=ratSplit(it.v,cs.length);cs.forEach((c,j)=>rows.push({it,c,v:ps[j]}))});this.setState({modal:'ratx',ratX:rows})}
 ratExtOk(){const S=this.state,R=this.ratS(S),L=R.lote,rows=S.ratX||[],dt=L.quando||S.today;
  this.ratUp((r,s)=>{this.ratBuys(s,L,L.resp,dt).forEach(e=>put(s,e));
   if(L.cov){const DA=der(s),DL=dLivre(s,DA),need={},cap={};Object.keys(L.cov).forEach(k=>{const [to,from]=k.split('|');if(need[to]==null)need[to]=Math.max(0,DL[to].p-DA[to].D-DA[to].R);if(cap[from]==null)cap[from]=Math.max(0,DA[from].R);const v=Math.min(L.cov[k],need[to],cap[from]);if(v>0){put(s,{id:uid('t'),t:'tr',dt:s.today,from,to,v,def:1,d:'Cobertura de déficit (MOM)',ts:Date.now()});need[to]-=v;cap[from]-=v}})}
   const done=L.its.filter(it=>(L.resp[it.id]||[]).length);done.forEach(it=>{r.sent[it.k]=1});if(done.length){const t=done[0];r.last={dm:t.dm,d:t.d+(t.pa?' · '+t.pa:''),v:t.v}}
   r.lote.st='extraido';r.open=false;s.modal=null;s.ratX=null});this.toast(rows.length+' lançamento(s) no cartão. Link fechado.')}
 // simulação: o que a pessoa vê no link
 ratFillTog(it,c){this.setState(s=>{const a=Object.assign({},s.ratF||{}),l=(a[it]||[]).slice(),i=l.indexOf(c);if(i>=0)l.splice(i,1);else{if(l.length>=3)return null;l.push(c)}a[it]=l;return {ratF:a}})}
 ratFillSend(){const S=this.state;if(!S.ratCovStep){const m=this.ratDef(S,S.ratF||{});if(m.defs.length){this.setState({ratCovStep:true,ratCV:{}});return}}
  const V=S.ratCV||{};this.ratUp((r,s)=>{r.lote.resp=Object.assign({},s.ratF||{});r.lote.cov=S.ratCovStep?Object.assign({},V):null;s.ratCovStep=false;s.ratCV=null;r.lote.quando=s.today;r.lote.st='respondido';s.ratFill=false;s.ratF=null});this.toast('Respostas recebidas. Toque em “Extrair respostas”, no alto da tela.');try{window.scrollTo(0,0);document.querySelectorAll('*').forEach(e=>{if(e.scrollTop)e.scrollTop=0})}catch(_){}}
 impPrev(o){const r=this.impLer(o);if(r.erro)return this.toast(r.erro);if(!r.res.length&&!r.plan.length&&!r.hist.length&&!r.fat.length&&!r.disp.length&&!(r.estF||[]).length)return this.toast('Nada para importar neste arquivo.');this.setState({modal:'imp',imp:r})}
 impOk(){const S=this.state,r=S.imp;if(!r)return;const ts=Date.now(),hoje=S.today;
  this.up(s=>{const DA=der(s);
   r.res.forEach(x=>{const d=x.para-DA[x.c].R;if(d)put(s,{id:'imp:r:'+x.c+':'+ts,t:'rini',dt:hoje,c:x.c,v:d,d:'Reserva informada (importação)',ts})});
   r.plan.forEach(x=>{const c=catBy(s,x.c);c.vn=x.para;c.pct=null;if(r.mesAtual)c.v=x.para});
   // reimportar o histórico substitui o valor do mesmo mês e categoria
   r.hist.forEach(x=>{const e={id:'imp:h:'+x.c+':'+x.k,t:x.v>0?'buy':'est',dt:dOf(x.k,15),c:x.c,v:Math.abs(x.v),d:x.v>0?'Histórico importado':'Histórico importado (valor devolvido)',hist:1},i=s.led.findIndex(q=>q.id===e.id);if(i>=0){if(s.led[i].hist)s.led[i]=e}else s.led.push(e)});
   if(r.hist.length){const k0=Math.min(...r.hist.map(x=>x.k)),k1=Math.max(...r.hist.map(x=>x.k));s.hist0=s.hist0==null?k0:Math.min(s.hist0,k0);s.histAte=s.histAte==null?k1:Math.max(s.histAte,k1)}
   // estorno indevido: some o crédito no cartão; reserva e disponível ficam como estão
   (r.estF||[]).forEach(x=>{s.led=s.led.filter(e=>e.id!==x.id);if(x.c){if(x.toR)put(s,{id:'imp:er:'+x.id,t:'rini',dt:hoje,c:x.c,v:x.v,d:'Correção de estorno indevido (reserva mantida)',ts});else put(s,{id:'imp:ed:'+x.id,t:'est',dt:hoje,c:x.c,v:x.v,d:'Correção de estorno indevido (disponível mantido)',aj:1,ts})}});
   // disponível: ajuste no mês atual, sem banco (não é gasto nem receita); a reserva fica como estava
   (r.disp||[]).forEach(x=>{const D1=der(s),d=D1[x.c],rr=d.P-d.sp,dl=rr-x.para;if(!dl)return;
    put(s,{id:'imp:d:'+x.c+':'+ts,t:dl>0?'buy':'est',dt:hoje,c:x.c,v:Math.abs(dl),d:'Ajuste do disponível (importação)',aj:1,ts});
    if(rr<0)put(s,{id:'imp:dr:'+x.c+':'+ts,t:'rini',dt:hoje,c:x.c,v:rr,d:'Ajuste do disponível (importação)',ts})});
   r.fat.forEach(x=>{const e={id:'fini:imp:'+x.cd+':'+x.K,t:'fini',dt:hoje,card:x.cd,K:x.K,v:x.v,d:'Fatura fechada (importação)'},i=s.led.findIndex(q=>q.id===e.id);if(i>=0)s.led[i]=e;else s.led.push(e)});
   s.modal=null;s.imp=null});
  this.toast('Importação concluída: '+r.res.length+' reserva(s), '+r.plan.length+' valor(es) planejado(s), '+r.hist.length+' mês(es) de histórico'+(r.fat.length?', '+r.fat.length+' fatura(s) fechada(s)':'')+((r.disp||[]).length?', '+r.disp.length+' disponível(is) ajustado(s)':'')+((r.estF||[]).length?', '+r.estF.length+' crédito(s) de estorno removido(s)':'')+'.')}
 toast(t){this.setState({toast:t});clearTimeout(this._t);this._t=setTimeout(()=>this.setState({toast:null}),3200)}
 ask(msg,fn,yes){this._cf=fn;this.setState({modal:'confirm',cfMsg:msg,cfYes:yes||'Excluir'})}
 openForm(kind,title,fields,data,ctx,note){this.setState({modal:'form',form:{kind,title,fields,data,ctx,note:note||''}})}
 catOpts(S,ex){return flat(S).filter(c=>c.id!==ex).map(c=>({v:c.id,n:c.n}))}
 payOpts(S){return S.pays.filter(p=>p.act!==false).map(p=>({v:p.id,n:p.n}))}
 cardOpts(S){return cards(S).map(p=>({v:p.id,n:p.n}))}
 bankOpts(S){return S.banks.map(b=>({v:b.id,n:b.n}))}
 editCat(c){const S=this.state;this.openForm('cat',c?'Editar categoria':'Nova categoria',[{k:'n',l:'Descrição',t:'text'},{k:'modo',l:'Como definir o valor mensal',t:'sel',o:[{v:'rs',n:'Valor em R$'},{v:'pct',n:'Porcentagem da renda mensal'}]},{k:'v',l:'Valor mensal (vale a partir do próximo mês)',t:'num',when:'modo=rs'},{k:'pct',l:'Porcentagem da renda mensal (%)',t:'num',when:'modo=pct'},{k:'calc',t:'calc',when:'modo=pct'},{k:'g',l:'Gênero',t:'sel',o:[{v:'',n:'— sem gênero —'}].concat(S.genres.map(g=>({v:g.id,n:g.n})))},{k:'auto',l:'Reserva automática (cofrinho)',t:'dot'},{k:'lon',l:'Lembrete mensal de pagamento',t:'dot'},{k:'ldia',l:'Dia do lembrete',t:'sel',when:'lon',o:Array.from({length:31},(_,i)=>({v:String(i+1),n:'Dia '+(i+1)}))}],
  c?{n:c.n,v:cStr(c.vn),modo:c.pct>0?'pct':'rs',pct:c.pct>0?String(c.pct).replace('.',','):'',g:c.g||'',auto:c.auto,lon:!!(c.lemb&&c.lemb.on),ldia:String(c.lemb?c.lemb.dia:10)}:{n:'',v:'',modo:'rs',pct:'',g:'',auto:false,lon:false,ldia:'10'},c&&c.id,(c?'Este mês continua com '+brl(c.v)+'. O novo valor mensal passa a valer na próxima virada.':'A categoria nova começa com valor zero neste mês e recebe o valor mensal a partir da próxima virada.')+' '+this.roomTxt(S,c?c.vn:0))}
 roomTxt(S,own){const room=renda(S)-sumBy(S.cats,x=>x.vn)+own;return room>=0?'O orçamento não pode passar da renda mensal ('+brl(renda(S))+'): esta categoria pode ter até '+brl(room)+(renda(S)>0?' ('+pctTxt(Math.floor(room/renda(S)*10000)/100)+' da renda)':'')+'.':'O orçamento já está '+brl(-room+own)+' acima da renda mensal: só é possível reduzir.'}
 editGenre(g){this.openForm('genre',g?'Renomear gênero':'Novo gênero',[{k:'n',l:'Nome do gênero',t:'text'}],{n:g?g.n:''},g&&g.id)}
 editFonte(f){const S=this.state;this.openForm('fonte',f?'Editar receita':'Nova receita mensal',[{k:'n',l:'Descrição',t:'text'},{k:'v',l:'Valor mensal',t:'num'},{k:'dia',l:'Dia de pagamento',t:'num'},{k:'b',l:'Destino do recurso',t:'sel',o:this.bankOpts(S)},{k:'ask',l:'Pedir confirmação de recebimento',t:'dot'}],
  f?{n:f.n,v:cStr(f.v),dia:String(f.dia),b:f.b,ask:f.ask}:{n:'',v:'',dia:'5',b:S.banks[0]&&S.banks[0].id,ask:true},f&&f.id,'Mudanças valem para os próximos meses. Recebimentos já registrados não mudam. Sem confirmação, a receita entra sozinha no dia.')}
 editExtra(e){const S=this.state;this.openForm('extra',e?'Editar receita anual':'Nova receita anual',[{k:'n',l:'Descrição',t:'text'},{k:'v',l:'Valor',t:'num'},{k:'dt',l:'Data de pagamento (repete todo ano)',t:'date'},{k:'b',l:'Destino do recurso',t:'sel',o:this.bankOpts(S)}],
  e?{n:e.n,v:cStr(e.v),dt:e.y0+'-'+e.md,b:e.b}:{n:'',v:'',dt:'2027-01-10',b:S.banks[0]&&S.banks[0].id},e&&e.id)}
 newParc(){const S=this.state;this.openForm('parcnew','Novo parcelamento',[{k:'c',l:'Categoria',t:'sel',o:this.catOpts(S)},{k:'card',l:'Cartão',t:'sel',o:this.cardOpts(S)},{k:'v',l:'Valor total da compra',t:'num'},{k:'n',l:'Quantidade de parcelas',t:'num'},{k:'dt',l:'Data da 1ª parcela',t:'date'},{k:'d',l:'Descrição',t:'text'}],
  {c:flat(S)[0].id,card:(cards(S)[0]||{}).id,v:'',n:'2',dt:S.today,d:''},null,'Parcelas anteriores ao início do uso do Real não são lançadas de novo: só as que vencem a partir de agora.')}
 editParc(p){const S=this.state;this.openForm('parc','Editar parcelamento',[{k:'d',l:'Descrição',t:'text'},{k:'c',l:'Categoria das próximas parcelas',t:'sel',o:this.catOpts(S)}],{d:p.d,c:p.c},p.id,'Valor e quantidade de parcelas não mudam. Para desfazer a compra, use Estornar.')}
 editProg(p){const S=this.state;this.openForm('prog',p?'Editar programado':'Novo gasto programado',[{k:'c',l:'Categoria',t:'sel',o:this.catOpts(S)},{k:'d',l:'Descrição',t:'text'},{k:'dia',l:'Dia de pagamento',t:'num'},{k:'v',l:'Valor',t:'num'},{k:'f',l:'Forma de pagamento',t:'sel',o:this.payOpts(S)},{k:'L1',l:'Término (último pagamento)',t:'sel',o:this.fimOpts(S,p)}],
  p?{c:p.c,d:p.d,dia:String(p.dia),v:cStr(p.v),f:p.f,L1:p.L1!=null?String(p.L1):''}:{c:flat(S)[0].id,d:'',dia:'10',v:'',f:S.pays[0].id,L1:''},p&&p.id,'Vale para as próximas ocorrências. As já cobradas ficam como estão. Com término, o app pergunta a partir do dia 10 do mês anterior se você quer renovar.')}
 fimOpts(S,p){const M=M0(S),a=p&&p.L0>M?p.L0:M;return [{v:'',n:'Sem término'}].concat([...Array(72)].map((_,i)=>({v:String(a+i),n:ml(a+i)})))}
 rnvOk(no){const S=this.state,p=rnvDue(S)[0];if(!p)return;const v=+S.rnvL;this.up(s=>{const q=s.progs.find(x=>x.id===p.id);if(!no&&v>q.L1)q.L1=v;q.rnvAt=q.L1;s.rnvL=''});this.toast(no?'“'+p.d+'” termina em '+ml(p.L1)+'.':'“'+p.d+'” renovado até '+ml(Math.max(v,p.L1))+'.')}
 editPlan(kind,x){const S=this.state;const fl=[{k:'d',l:'Descrição',t:'text'},{k:'c',l:'Categoria de alocação',t:'sel',o:this.catOpts(S)},{k:'v',l:'Valor total estimado',t:'num'},{k:'p',l:'Quantidade de parcelas',t:'num'},{k:'dt',l:'Data da compra',t:'date'},{k:'f',l:'Forma de pagamento',t:'sel',o:this.payOpts(S)}];
  if(kind==='ia')fl.push({k:'once',l:'Somente este ano (não repetir)',t:'dot'});
  this.openForm(kind,(x?'Editar ':'Novo ')+(kind==='gp'?'gasto planejado':'despesa anual'),fl,x?{d:x.d,c:x.c,v:cStr(x.v),p:String(x.p),dt:x.dt,f:x.f,once:!!x.once}:{d:'',c:flat(S)[0].id,v:'',p:'1',dt:'2027-01-10',f:S.pays[0].id,once:false},x&&x.id,kind==='ia'?(x?'A mudança vale para as próximas ocorrências. O que já foi realizado continua no histórico.':'Repete todo ano na mesma data. “Realizar” fecha só a ocorrência do ano.'):'')}
 editPay(p){const S=this.state,used=p&&S.led.some(e=>e.f===p.id||e.card===p.id);const fl=[{k:'n',l:'Nome',t:'text'},{k:'b',l:'Instituição que paga / é debitada',t:'sel',o:this.bankOpts(S)}];
  if(!used)fl.push({k:'cred',l:'É cartão de crédito (vai para a fatura)',t:'dot'});if(!used||p.cred)fl.push({k:'fech',l:'Dia de fechamento da fatura (melhor dia de compra)',t:'num'},{k:'venc',l:'Dia de vencimento da fatura',t:'num'});
  this.openForm('pay',p?'Editar forma de pagamento':'Nova forma de pagamento',fl,p?{n:p.n,b:p.b,cred:!!p.cred,fech:String(p.fechN!=null?p.fechN:(p.fech||27)),venc:String(p.vencN!=null?p.vencN:(p.venc||10))}:{n:'',b:S.banks[0]&&S.banks[0].id,cred:false,fech:String(S.vir),venc:'10'},p&&p.id,used&&p.cred?'Hoje: fecha dia '+p.fech+' e vence dia '+p.venc+'. Como já há compras neste cartão, uma mudança passa a valer na próxima virada ('+ddmm(wS(S,M0(S)+1))+'): compras a partir dela usam o novo fechamento, e as faturas já existentes não mudam.':'')}
 editBank(b){const S=this.state;this.openForm('bank',b?'Editar instituição':'Nova instituição / local de guarda',[{k:'n',l:'Nome',t:'text'},{k:'saldo',l:b?'Saldo correto hoje':'Saldo atual',t:'num'}],b?{n:b.n,saldo:cStr(bankBal(S,b.id).tot)}:{n:'',saldo:'0'},b&&b.id,b?'Se o saldo digitado for diferente do calculado, o app registra uma “Correção de saldo” com a diferença.':'')}
 bAdj(b,sg){this.openForm('badj',(sg>0?'Adicionar valor em ':'Subtrair valor de ')+b.n,[{k:'v',l:'Valor (R$)',t:'num'},{k:'d',l:'Descrição (opcional)',t:'text'}],{v:'',d:sg>0?'Entrada avulsa':'Saída avulsa',sg},b.id)}
 transf(c){const S=this.state,R=der(S)[c.id].R;this.openForm('transf','Transferir reserva de “'+c.n+'”',[{k:'to',l:'Para a categoria',t:'sel',o:this.catOpts(S,c.id)},{k:'v',l:'Valor a transferir (até '+brl(Math.max(0,R))+')',t:'num'}],{to:flat(S).find(x=>x.id!==c.id).id,v:''},c.id,'Transferir entre reservas não muda o total das reservas nem o que sobra no orçamento.')}
 delCat(c){const S=this.state,DA=der(S),R=DA[c.id].R,busy=R!==0||S.parcs.some(p=>p.c===c.id&&(p.stopK==null))||S.progs.some(p=>p.c===c.id&&p.act!==false)||S.gp.some(x=>x.c===c.id)||S.ia.some(x=>x.c===c.id);
  if(!busy)return this.ask('Excluir a categoria “'+c.n+'”?',()=>this.up(s=>{s.cats=s.cats.filter(x=>x.id!==c.id);s.favs=s.favs.filter(x=>x!==c.id)}));
  this.openForm('catdel','Excluir “'+c.n+'”',[{k:'to',l:'Para onde vão a reserva, as parcelas, os programados e os planejados',t:'sel',o:this.catOpts(S,c.id)}],{to:flat(S).find(x=>x.id!==c.id).id},c.id,'Reserva atual: '+brl(R)+'. Tudo o que pertence a esta categoria passa para a categoria escolhida. Os registros antigos continuam no histórico.')}
 save(force){const S=this.state,F=S.form,d=F.data,id=F.ctx,M=M0(S),DA=der(S);
  if(F.kind==='transf'){const c=catBy(S,id),v=toC(d.v);if(v<=0)return this.toast('Informe um valor.');if(v>DA[id].R)return this.toast('A reserva de “'+c.n+'” tem só '+brl(Math.max(0,DA[id].R))+'.');
   if(!force){let bad=null;for(let m=M;m<M+18&&bad==null;m++)if(proj(S,DA,c,m,-v)<0)bad=m;if(bad!=null){this.setState({modal:'warn',warnTxt:'Com essa transferência, a reserva de “'+c.n+'” fica negativa em '+ml(bad)+' por causa de parcelas, programados ou gastos planejados. Quando isso acontecer, o app pedirá que você cubra a diferença na hora.'});return}}}
  if(F.kind==='cat'&&d.modo==='pct'){const p=numPct(d.pct);if(!(p>0&&p<=100))return this.setState({form:Object.assign({},F,{err:'Informe uma porcentagem entre 0,01% e 100%.'})})}
  if(F.kind==='cat'){const old=id?catBy(S,id).vn:0,nv=d.modo==='pct'?Math.round(esperadoMes(S,M)*numPct(d.pct)/100):toC(d.v),tot=sumBy(S.cats,x=>x.vn)-old+nv,rd=renda(S);
   if(nv>old&&tot>rd)return this.setState({form:Object.assign({},F,{err:'Não é possível salvar: o orçamento ficaria '+brl(tot-rd)+' acima da sua renda mensal ('+brl(rd)+'). Reduza este valor ou o de outras categorias.'})})}
  if(F.kind==='pay'&&(d.cred||F.fields.some(f=>f.k==='fech'))&&(+d.fech<1||+d.fech>31||+d.venc<1||+d.venc>31))return this.toast('Dias de fechamento e vencimento: de 1 a 31.');
  const ts=Date.now();
  this.up(s=>{const L=(k,mk)=>{if(id){const o=s[k].find(x=>x.id===id);Object.assign(o,mk(o))}else s[k].push(Object.assign({id:uid('x')},mk(null)))};
   if(F.kind==='cat'){const o=id?catBy(s,id):null,ol=o&&o.lemb,dia=Math.min(31,Math.max(1,+d.ldia||10)),
     lemb=d.lon?{on:true,dia,desde:ol&&ol.on&&ol.dia===dia?ol.desde:s.today}:(ol?Object.assign({},ol,{on:false}):null);
    const pct=d.modo==='pct'?numPct(d.pct):null,vn=pct?Math.round(esperadoMes(s,M0(s))*pct/100):toC(d.v),pctL0=pct?(o&&o.pct>0?o.pctL0:M0(s)+1):null;
    if(o)Object.assign(o,{n:d.n||'Categoria',vn,pct,pctL0,g:d.g||null,auto:!!d.auto,lemb});else s.cats.push({id:uid('c'),n:d.n||'Nova categoria',v:0,vn,pct,pctL0,g:d.g||null,auto:!!d.auto,lemb,r0:'0',s0:'0'})}
   if(F.kind==='genre')L('genres',()=>({n:d.n||'Novo gênero'}));
   if(F.kind==='fonte'){const dia=Math.min(31,Math.max(1,+d.dia||1));L('fontes',o=>({n:d.n||'Receita',v:toC(d.v),dia,b:d.b,ask:!!d.ask,L0:o?o.L0:(occ(s,M,dia)>=s.today?M:M+1)}))}
   if(F.kind==='extra')L('extras',o=>({n:d.n||'Receita anual',v:toC(d.v),md:d.dt.slice(5),y0:o?o.y0:+d.dt.slice(0,4),b:d.b,dest:o?o.dest:{}}));
   if(F.kind==='parcnew')s.parcs.push({id:uid('p'),c:d.c,card:d.card,v:toC(d.v),n:Math.max(2,+d.n||2),dt:d.dt||s.today,d:d.d||'Compra parcelada'});
   if(F.kind==='parc')Object.assign(s.parcs.find(x=>x.id===id),{d:d.d,c:d.c});
   if(F.kind==='prog'){const dia=Math.min(31,Math.max(1,+d.dia||1));L('progs',o=>{const L0=o?o.L0:(occ(s,M,dia)>s.today?M:M+1),L1=d.L1===''||d.L1==null?null:Math.max(+d.L1,L0);return {c:d.c,d:d.d||'Programado',dia,v:toC(d.v),f:d.f,L0,L1,rnvAt:o&&o.L1===L1?o.rnvAt:undefined}})}
   if(F.kind==='gp'||F.kind==='ia')L(F.kind,o=>({d:d.d||'Gasto',c:d.c,v:toC(d.v),p:Math.max(1,+d.p||1),dt:d.dt,f:d.f,once:!!d.once,done:o?o.done:(F.kind==='ia'?{}:false)}));
   if(F.kind==='pay'){const used=id&&s.led.some(e=>e.f===id||e.card===id);L('pays',o=>Object.assign({n:d.n||'Pagamento',b:d.b},F.fields.some(f=>f.k==='cred')?{cred:!!d.cred,fech:+d.fech,venc:+d.venc}:{},used&&o.cred?{fechN:+d.fech!==o.fech?+d.fech:null,vencN:+d.venc!==o.venc?+d.venc:null}:{}))}
   if(F.kind==='bank'){if(id){const o=s.banks.find(x=>x.id===id);o.n=d.n||o.n;const diff=toC(d.saldo)-bankBal(s,id).tot;if(diff)put(s,{id:uid('a'),t:'adj',dt:s.today,b:id,v:diff,d:'Correção de saldo',ts})}
    else{const nid=uid('b');s.banks.push({id:nid,n:d.n||'Banco',i0:d.saldo});put(s,{id:'bini:'+nid,t:'bini',dt:s.today,b:nid,v:toC(d.saldo),d:'Saldo inicial'})}}
   if(F.kind==='badj')put(s,{id:uid('a'),t:'adj',dt:s.today,b:id,v:d.sg*Math.abs(toC(d.v)),d:d.d||(d.sg>0?'Entrada avulsa':'Saída avulsa'),ts});
   if(F.kind==='transf')put(s,{id:uid('t'),t:'tr',dt:s.today,from:id,to:d.to,v:toC(d.v),d:'Transferência entre reservas',ts});
   if(F.kind==='catdel'){const R=der(s)[id].R;if(R)put(s,{id:uid('t'),t:'tr',dt:s.today,from:id,to:d.to,v:R,d:'Reserva de categoria excluída',ts});
    ['parcs','progs','gp','ia'].forEach(k=>s[k].forEach(x=>{if(x.c===id)x.c=d.to}));s.cats=s.cats.filter(x=>x.id!==id);s.favs=s.favs.filter(x=>x!==id);delete s.ack[id]}
   s.modal=null;s.form=null});
  if((F.kind==='fonte'||F.kind==='extra')&&sumBy(this.state.cats,x=>x.vn)>renda(this.state))return this.toast('Salvo. Sua renda mensal ficou abaixo do orçamento: reduza as categorias no Padrão.');
  this.toast(F.kind==='transf'?'Reserva transferida.':F.kind==='badj'?'Saldo da instituição atualizado.':F.kind==='catdel'?'Categoria excluída. Tudo foi passado para a categoria escolhida.':F.kind==='cat'&&id?'Salvo. O novo valor mensal vale a partir da próxima virada.':'Salvo.')}
 del(k,id,what){const S=this.state;
  if(k==='banks'){const b=S.banks.find(x=>x.id===id);if(bankBal(S,id).tot!==0)return this.toast('Só é possível excluir uma instituição com saldo zero. Saldo de '+b.n+': '+brl(bankBal(S,id).tot)+'.');
   if(S.pays.some(p=>p.act!==false&&p.b===id))return this.toast('Mude antes as formas de pagamento ligadas a '+b.n+'.')}
  this.ask('Excluir '+what+'?',()=>{this.up(s=>{
   if(k==='fontes'||k==='progs')s[k].find(x=>x.id===id).act=false;
   else if(k==='pays'){if(s.led.some(e=>e.f===id||e.card===id))s.pays.find(x=>x.id===id).act=false;else s.pays=s.pays.filter(x=>x.id!==id)}
   else{s[k]=s[k].filter(x=>x.id!==id);if(k==='genres')s.cats.forEach(c=>{if(c.g===id)c.g=null})}});
   this.toast(k==='fontes'||k==='progs'||k==='pays'?'Desativado. O que já foi registrado continua no histórico.':'Excluído.')})}
 // excluir parcelamento cadastrado por engano: some com as parcelas já lançadas, sem estorno (só se nenhuma estiver em fatura fechada)
 delParc(p){const S=this.state,cd=payBy(S,p.card),L=S.led.filter(e=>(e.id||'').startsWith('parc:'+p.id+':'));
  if(cd&&L.some(e=>kClose(cd,e.dt)!==kClose(cd,S.today)))return this.toast('“'+p.d+'” já tem parcela em fatura fechada. Use Estornar.');
  const tot=sumBy(L,e=>e.v);this.ask('Excluir o parcelamento “'+p.d+'”? '+(tot?'As parcelas já lançadas ('+brl(tot)+') saem da fatura aberta e das categorias. ':'')+'Não haverá estorno: nenhum crédito será gerado. Use só para cadastro feito por engano.',()=>this.up(s=>{s.parcs=s.parcs.filter(q=>q.id!==p.id);s.led=s.led.filter(e=>!(e.id||'').startsWith('parc:'+p.id+':')&&!(e.id||'').startsWith('est:parc:'+p.id+':'))}))}
 estParc(p){const cd=payBy(this.state,p.card);this.setState({modal:'estp',estp:{id:p.id,opt:(cd&&cd.estPref)||'A'}})}
 estParcOk(){const S=this.state,E=S.estp,opt=E.opt;this.up(s=>{const x=s.parcs.find(q=>q.id===E.id),M=M0(s);let k=0,rest=0;
   for(;k<x.n;k++){const dt=addMonths(x.dt,k);if(dt>s.today)break;const e=s.led.find(q=>q.id==='parc:'+x.id+':'+k),v=e?e.v:inst(x,k);
    put(s,{id:'est:parc:'+x.id+':'+k,t:'est',dt:s.today,c:e?e.c:x.c,f:x.card,card:x.card,v,toR:mOf(s,dt)<M,d:'Estorno · '+x.d+' '+(k+1)+'/'+x.n})}
   if(opt==='A')x.stopK=k;else{for(let j=k;j<x.n;j++)rest+=inst(x,j);x.estB=true;if(rest)put(s,{id:'est:parc:'+x.id+':fut',t:'est',dt:s.today,c:null,f:x.card,card:x.card,v:rest,d:'Estorno · '+x.d+' · parcelas futuras (crédito do valor total)'})}
   const cd=s.pays.find(q=>q.id===x.card);if(cd)cd.estPref=opt;s.modal=null;s.estp=null});
  this.toast(opt==='A'?'Estorno registrado: parcelas futuras canceladas.':'Estorno registrado: crédito do valor total na fatura; as próximas parcelas serão pagas por ele.')}
 drop(to){const from=this.state.drag;this.setState({drag:null,over:null});if(!from||!to||from===to)return;this.up(s=>{const ft=from.split(':'),tt=to.split(':');
  if(ft[0]==='c'&&tt[0]==='c'){const a=catBy(s,ft[1]),b=catBy(s,tt[1]);const was=a.g;a.g=b.g;s.cats.splice(s.cats.indexOf(a),1);s.cats.splice(s.cats.indexOf(b),0,a);
   if(!b.g){s.top=s.top.filter(k=>k!==from);s.top.splice(s.top.indexOf(to),0,from)}else if(!was)s.top=s.top.filter(k=>k!==from)}
  else if(s.top.indexOf(from)>=0&&s.top.indexOf(to)>=0){s.top.splice(s.top.indexOf(from),1);s.top.splice(s.top.indexOf(to),0,from)}})}
 // ----- recebimentos -----
 recOcc(S){return S.recEarly?recNext(S,S.recEarly.k,S.recEarly.id):pendAsk(S)[0]}
 recAns(kind){const S=this.state,p=this.recOcc(S);if(!p)return;const no=S.recEarly?false:S.recNo;
  if(S.recEarly&&(kind==='nao'||kind==='skip'))return this.setState({recEarly:null,recMode:'q'});
  if(kind==='nao'&&S.recMode!=='nao')return this.setState({recMode:'nao',recDate:addDays(S.today,3)});
  if(kind==='val'&&S.recMode!=='val')return this.setState({recMode:'val',recCents:p.v});
  if(kind==='nao'&&!(S.recDate>S.today))return this.toast('Escolha uma data depois de hoje.');
  const v=kind==='val'?S.recCents:p.v;
  if(p.k==='e'&&(kind==='sim'||kind==='val')&&v<xDest(p.x)){const keys=Object.keys(p.x.dest).filter(c=>p.x.dest[c]>0&&catBy(S,c)),sh=shareC(v,keys.map(c=>p.x.dest[c])),vals={};keys.forEach((c,i)=>vals[c]=cStr(sh[i]));
   return this.setState({modal:'redist',redist:{key:p.key,v,def:S.recDef,vals}})}
  this.up(s=>{this.applyRec(s,p,kind,v,null,no);s.recEarly=null});
  this.toast(kind==='nao'?'Vou perguntar de novo em '+ddmm(S.recDate)+'.':kind==='skip'?'Registrado: esta receita não entra neste mês.':'Recebimento registrado.')}
 applyRec(s,p,kind,v,dest,no){const ts=Date.now(),pm=p.dt?mOf(s,p.dt):M0(s),ad=pm>M0(s)?{m:pm}:{};
  // recebida antes da virada: o dinheiro entra hoje no saldo, mas conta no orçamento do mês previsto (m); pv = valor que estava previsto
  if(kind==='sim'||kind==='val'){put(s,Object.assign({id:'rec:'+p.key,t:'rec',dt:s.today,b:p.x.b,v,d:p.x.n,ts},ad.m!=null?{m:pm,pv:p.x.v}:{}));
   if(p.k==='e'){const ds=dest||p.x.dest;Object.keys(ds).forEach(c=>{if(ds[c]>0&&catBy(s,c))put(s,Object.assign({id:'xr:'+p.key+':'+c,t:'xr',dt:s.today,c,v:ds[c],toD:catBy(s,c).auto?undefined:1,d:'Receita anual · '+p.x.n},ad))})}
   if(kind==='val'&&s.recDef){const o=(p.k==='f'?s.fontes:s.extras).find(x=>x.id===p.x.id);o.v=v}}
  if(kind==='nao')s.snz[p.key]=s.recDate;
  if(kind==='skip')s.skip[p.key]=true;
  if(no&&p.k==='f')s.fontes.find(x=>x.id===p.x.id).ask=false;
  s.recMode='q';s.recNo=false;s.recDef=false;s.modal=null;s.redist=null}
 redistOk(){const S=this.state,R=S.redist,p=incOcc(S).find(o=>o.key===R.key)||(S.recEarly&&(this.recOcc(S)||{}).key===R.key?this.recOcc(S):null);if(!p)return;const dest={};Object.keys(R.vals).forEach(c=>dest[c]=toC(R.vals[c]));
  if(sumBy(Object.keys(dest),c=>dest[c])>R.v)return this.toast('A soma passa do valor recebido.');
  this.up(s=>{s.recDef=R.def;this.applyRec(s,p,'val',R.v,dest,false)});this.toast('Recebimento registrado com a nova distribuição.')}
 // ----- lançar -----
 lEntries(S){const L=S.L,M=M0(S),dt=L.parc?S.today:(L.dt||S.today),v=L.cents,prev=mOf(S,dt)<M,ts=Date.now();
  if(L.parc){const card=L.card||cards(S)[0].id,p={id:uid('p'),c:L.c,card,v,n:L.np,dt,d:L.desc||'Compra parcelada'};
   return {entries:[{id:'parc:'+p.id+':0',t:'buy',dt,c:L.c,f:card,card,v:inst(p,0),d:p.d+' · 1/'+p.n,auto:1,parc:p.id,ts}],parcs:[p]}}
  const e=Object.assign({id:uid('l'),dt,c:L.c,v,ts,d:L.desc||(L.est?'Estorno':'Lançamento')},payCopy(S,L.f));
  if(L.est){e.t='est';if(prev)e.toR=true}else{e.t='buy';if(prev)e.fromR=true}
  return {entries:[e],parcs:[]}}
 lancar(){const S=this.state,L=S.L,now=Date.now(),t=L.est?'est':'buy';
  if(!L.parc){const last=S.led.slice().reverse().find(e=>e.ts&&now-e.ts<60000&&e.t===t&&e.v===L.cents&&e.c===L.c&&e.f===L.f);
   if(last)return this.setState({modal:'dup',dupS:Math.max(1,Math.round((now-last.ts)/1000))})}
  this.setState({modal:'lconf'})}
 lancarOk(){const S=this.state,P=this.lEntries(S),V=virt(S,P),before=deficits(S),after=deficits(V);
  const worse=after.some(a=>{const b=before.find(x=>x.c===a.c);return !b||a.need>b.need});
  if(worse)return this.setState({modal:'cov',covPend:P,covVal:{},covSel:{}});
  this.commit(P,[],{})}
 commit(P,trs,ack){const S=this.state,c=S.L.c,rz=S.realize;
  this.up(s=>{if(P){P.entries.forEach(e=>put(s,rz?Object.assign({},e,{pl:rz.k+':'+rz.id+':'+(rz.Y||'')}):e));P.parcs.forEach(p=>s.parcs.push(p))}trs.forEach(t=>put(s,t));Object.keys(ack).forEach(k=>s.ack[k]=(s.ack[k]||0)+ack[k]);
   if(P&&rz){const x=s[rz.k].find(q=>q.id===rz.id);if(x){if(rz.k==='gp')x.done=true;else{x.done=x.done||{};x.done[rz.Y]=true}}}
   if(P){s.recent=[c].concat(s.recent.filter(x=>x!==c)).slice(0,40);s.L=Object.assign({},LEMPTY);s.realize=null}
   s.modal=null;s.covPend=null;s.covVal={};s.covSel={}});
  this.toast(P?(S.L.est?'Estorno lançado ✓':'Lançado em '+ml(M0(S))+' ✓')+(trs.length?' Déficit coberto.':''):'Déficit coberto.')}
 // evolução patrimonial: histórico (linha cheia) e projeção (curva clara, opcional)
 patView(S){const set=x=>this.setState(x),mode=S.patM||'m',proj=S.patP!==false,M=M0(S),H=patHist(S),Y=+S.today.slice(0,4);
  const RT=patRate(S),pct=v=>(v*100).toFixed(1).replace('.',',')+'%';
  let hist=[],pj=[];
  if(mode==='a'){const ys={};H.forEach(x=>{const y=+x.dt.slice(0,4);ys[y]=x});hist=Object.keys(ys).sort().map(y=>({l:+y===Y?'hoje':String(y),v:ys[y].v}));
   const N=mOf(S,(Y+3)+'-12-31')-M+1,P=patProj(S,N);[1,2,3].forEach(k=>{const m=mOf(S,(Y+k)+'-12-31'),x=P.find(q=>q.m===m);if(x)pj.push({l:String(Y+k),v:x.v})})}
  else{const src=mode==='m'?H.slice(-13):H;hist=src.map(x=>({l:x.m===M?'hoje':ml(x.m),v:x.v}));pj=patProj(S,13).slice(0,13).map(x=>({l:ml(x.m),v:x.v}))}
  if(!proj)pj=[];
  // gráfico
  const W=340,Hh=190,pl=46,pr=10,pt=12,pb=26,all=hist.concat(pj),vs=all.map(x=>x.v);let lo=Math.min(0,...vs),hi=Math.max(1,...vs);
  const raw=(hi-lo)/4,mag=Math.pow(10,Math.floor(Math.log10(raw||1))),step=[1,2,2.5,5,10].find(s=>s*mag>=raw)*mag;lo=Math.floor(lo/step)*step;hi=Math.ceil(hi/step)*step;if(hi===lo)hi=lo+step;
  const n=all.length,X=i=>pl+(n<2?0:(W-pl-pr)*i/(n-1)),Yp=v=>pt+(Hh-pt-pb)*(hi-v)/(hi-lo),f=v=>v.toFixed(1);
  const kfmt=v=>{const a=Math.abs(v)/100;return (v<0?'−':'')+(a>=1e6?(a/1e6).toFixed(1).replace('.',',')+' mi':a>=1e3?Math.round(a/1e3)+' mil':Math.round(a))};
  const ticks=[];for(let v=lo;v<=hi+1e-6;v+=step)ticks.push({y:f(Yp(v)),ty:f(Yp(v)+3),t:kfmt(v)});
  const line=(pts)=>pts.map((p,i)=>(i?'L':'M')+f(p[0])+' '+f(p[1])).join(' ');
  const hp=hist.map((x,i)=>[X(i),Yp(x.v)]),pp=pj.length&&hist.length?[hp[hp.length-1]].concat(pj.map((x,i)=>[X(hist.length+i),Yp(x.v)])):[];
  const area=hp.length>1?line(hp)+' L'+f(hp[hp.length-1][0])+' '+f(Yp(Math.max(lo,0)))+' L'+f(hp[0][0])+' '+f(Yp(Math.max(lo,0)))+' Z':'';
  const every=Math.max(1,Math.ceil(n/6)),hi0=hist.length-1,xl=all.map((x,i)=>({x:f(X(i)),t:x.l,show:(i-hi0)%every===0})).filter(x=>x.show);
  const dots=hp.map(p=>({x:f(p[0]),y:f(p[1])}));
  // resumo
  const last=hist.length?hist[hist.length-1].v:0,prev=hist.length>1?hist[hist.length-2].v:null,first=H.length?H[0].v:0;
  const dif=mode==='i'?last-first:prev!=null?last-prev:null;
  const difT=dif==null?'Ainda sem período anterior para comparar.':(dif>=0?'+ ':'− ')+brl(Math.abs(dif))+(mode==='m'?' em relação ao fim do mês anterior':mode==='a'?' em relação ao fim do ano anterior':' desde o primeiro registro ('+(H.length?ml(H[0].m):'')+')');
  const pEnd=pj.length?pj[pj.length-1]:null;
  return {patM:mode,patMm:mode==='m'?'on':'',patMa:mode==='a'?'on':'',patMi:mode==='i'?'on':'',setPatM:()=>set({patM:'m'}),setPatA:()=>set({patM:'a'}),setPatI:()=>set({patM:'i'}),
   patProjOn:proj?'on':'',togPatProj:()=>set({patP:!proj}),patHoje:brl(last),patDif:difT,patDifC:dif==null?'#8696aa':dif>=0?'#22c55e':'#ff5a5a',
   patW:W,patH:Hh,patTicks:ticks,patXl:xl,patXly:Hh-8,patLine:hp.length>1?line(hp):'',patArea:area,patDots:dots,patProj:pp.length?line(pp):'',hasPatProj:pp.length>0,patProjDots:pp.slice(1).map(p=>({x:f(p[0]),y:f(p[1])})),
   patZero:f(Yp(0)),patL:pl,patR:W-pr,
   patPend:pEnd?'Projeção para '+pEnd.l+': '+brl(pEnd.v)+'.':'',hasPatPend:!!pEnd,
   patNota:'A projeção parte do saldo de hoje e soma as receitas previstas (mensais e anuais) menos os gastos previstos: planejados, programados, parcelas, despesas anuais e faturas do cartão. Os gastos crescem '+pct(RT.r)+' ao ano, a média dos últimos '+(RT.n/12)+' anos do IPCA das categorias do seu perfil de consumo. As receitas não são corrigidas.',
   patInfo:'Soma do saldo de todas as instituições (bancos e contas) no fim de cada '+(mode==='a'?'ano':'mês')+'. Faturas do cartão em aberto não são descontadas até serem pagas.'}}
 realizar(o){const S=this.state,p=payBy(S,o.x.f),cr=!!(p&&p.cred),parc=o.x.p>1&&cr;
  this.setState({pg:'lancar',modal:null,realize:{k:o.k,id:o.x.id,Y:o.Y},L:Object.assign({},LEMPTY,{cents:o.x.v,parc,np:parc?o.x.p:2,desc:o.x.d,c:o.x.c,other:S.favs.indexOf(o.x.c)<0,f:cr&&parc?null:o.x.f,card:cr?o.x.f:null})});
  this.toast('Confira os dados e toque em Lançar. O item planejado será encerrado.')}
 // ----- cobertura de déficit -----
 covModel(S){const base=virt(S,S.covPend),DA=der(base),defs=deficits(base,DA),CV=cover(base,DA),M=M0(S);
  const dset=defs.map(x=>x.c),srcs=S.cats.filter(c=>DA[c.id].R>0&&dset.indexOf(c.id)<0).sort((a,b)=>DA[b.id].R-DA[a.id].R);
  const need=sumBy(defs,x=>x.need),freeCap=Math.max(0,CV.folga+need),V=S.covVal||{},val=(c,src)=>toC(V[c+'|'+src]||'');
  const cap=src=>src==='free'?freeCap:DA[src].R,used=src=>sumBy(defs,x=>val(x.c,src));
  const avail=sumBy(srcs,c=>DA[c.id].R)+freeCap;
  return {base,DA,defs,srcs,need,freeCap,val,cap,used,avail,M,V}}
 covSet(upd){this.setState(s=>({covVal:Object.assign({},s.covVal||{},upd)}))}
 covFill(c,mode){const S=this.state,m=this.covModel(S),x=m.defs.find(d=>d.c===c);if(!x)return;const upd={};
  const left=src=>m.cap(src)-(m.used(src)-m.val(c,src));
  const list=m.srcs.map(s=>s.id);list.forEach(s=>upd[c+'|'+s]='');upd[c+'|free']='';
  let rest=x.need;
  const sel=S.covSel||{},soSel=mode==='sel';
  if(soSel){const marc=list.concat(['free']).filter(s=>sel[c+'|'+s]),w=marc.map(s=>Math.max(0,left(s))),tot=sumBy(w,a=>a),take=Math.min(rest,tot),sh=shareC(take,w);marc.forEach((s,i)=>{if(sh[i])upd[c+'|'+s]=cStr(sh[i])});rest=0}
  else if(mode==='prop'){const w=list.map(s=>Math.max(0,left(s))),tot=sumBy(w,a=>a),take=Math.min(rest,tot),sh=shareC(take,w);list.forEach((s,i)=>{if(sh[i])upd[c+'|'+s]=cStr(sh[i])});rest-=take}
  else{list.slice().sort((a,b)=>left(b)-left(a)).forEach(s=>{const t=Math.min(rest,Math.max(0,left(s)));if(t>0){upd[c+'|'+s]=cStr(t);rest-=t}})}
  if(rest>0){const t=Math.min(rest,Math.max(0,left('free')));if(t>0){upd[c+'|free']=cStr(t);rest-=t}}
  this.covSet(upd)}
 covOk(debt){const S=this.state,m=this.covModel(S),trs=[],ack={},ts=Date.now();let V=Object.assign({},m.V);
  if(debt){V={};const capL={};m.srcs.forEach(s=>capL[s.id]=m.cap(s.id));capL.free=m.freeCap;
   m.defs.forEach(x=>{let r=x.need;m.srcs.map(s=>s.id).concat(['free']).forEach(s=>{const t=Math.min(r,capL[s]);if(t>0){V[x.c+'|'+s]=cStr(t);capL[s]-=t;r-=t}});if(r>0)ack[x.c]=r})}
  m.defs.forEach(x=>{m.srcs.map(s=>s.id).concat(['free']).forEach(s=>{const v=toC(V[x.c+'|'+s]||'');if(v>0)trs.push({id:uid('t'),t:'tr',dt:S.today,from:s,to:x.c,v,def:1,d:'Cobertura de déficit',ts})})});
  this.commit(S.covPend,trs,ack)}
 // ----- primeiro acesso -----
 finishOnb(force){const S=this.state;const sumR=sumBy(S.cats,c=>toC(c.r0)),sumB=sumBy(S.banks,b=>toC(b.i0));
  if(!force&&sumR>sumB)return this.setState({modal:'obwarn'});
  this.up(s=>{s.vh=[];s.vir0=null;s.virN=null;const M=M0(s);s.since=s.today;s.led=[];s.snz={};s.skip={};s.ack={};s.lastL=M;s.fM=M+12;
   s.banks.forEach(b=>s.led.push({id:'bini:'+b.id,t:'bini',dt:s.today,b:b.id,v:toC(b.i0),d:'Saldo inicial'}));
   s.cats.forEach(c=>{c.v=c.vn;const r=toC(c.r0),sp=toC(c.s0);if(r)s.led.push({id:'rini:'+c.id,t:'rini',dt:s.today,c:c.id,v:r,d:'Reserva inicial'});if(sp)s.led.push({id:'s0:'+c.id,t:'buy',dt:s.today,c:c.id,v:sp,d:'Gasto no mês antes do Real',ts:0})});
   allCards(s).forEach(cd=>{const K=kClose(cd,s.today),fa=toC(cd.fa0),fo=toC(cd.fo0);cd.fh=null;cd.fechN=null;cd.vencN=null;if(fa)s.led.push({id:'fini:'+cd.id+':a',t:'fini',dt:s.today,card:cd.id,K:prevClose(cd,K),v:fa,d:'Fatura fechada'});if(fo)s.led.push({id:'fini:'+cd.id+':o',t:'fini',dt:s.today,card:cd.id,K,v:fo,d:'Fatura aberta'})});
   s.fontes.forEach(f=>{f.L0=M;const key='f:'+f.id+':'+M,dt=occ(s,M,f.dia);if(f.got0){if(dt>=s.today)s.led.push({id:'rec:'+key,t:'rec',dt:s.today,b:f.b,v:0,d:f.n+' (recebida antes do Real)'})}else if(dt<s.today)s.snz[key]=s.today});
   s.progs.forEach(p=>p.L0=M);
   s.ia.forEach(x=>x.done={});
   Object.assign(s,{scr:'app',onbDt:this.state.today,rec:true,alertOn:true,pdefOn:true,pg:'plano',modal:null})})}
 advance(n){const S=this.state,before=S.led.length,M=M0(S);
  this.up(s=>{const d0=s.today;for(let i=1;i<=n;i++)platDay(s.plat,addDays(d0,i));s.today=addDays(s.today,n);s.recDate=addDays(s.today,3);Object.assign(s,{rec:true,alertOn:true,pdefOn:true,recMode:'q'})});
  setTimeout(()=>{const T=this.state,news=T.led.length-before,M2=M0(T);this.toast('Hoje é '+ddmm(T.today)+'/'+T.today.slice(2,4)+'. '+(M2>M?'O mês virou para '+ml(M2)+': as sobras foram para as reservas. ':'')+news+' registro(s) automático(s) criados.')},0)}
 renderVals(){
  const S=this.state,set=o=>this.setState(o),DA=der(S),M=M0(S),onb=S.scr==='onb',app=!onb,DL=dLivre(S,DA);
  const rd=renda(S),allocN=sumBy(S.cats,c=>c.vn),falta=rd-allocN;
  const LAY=layout(S),FL=flat(S);
  const isOpen=id=>onb?S.openOb[id]!==false:!!S.open[id];
  const grab=key=>e=>{e.preventDefault();this.setState({drag:key,over:key})};
  const ov=key=>S.drag&&S.over===key&&S.drag!==key?'#3ee0d0':'transparent';
  const fut=S.pg==='futuro',PO=planOcc(S);
  const catRow=c=>{const d=DA[c.id],key='c:'+c.id,pv=fut?proj(S,DA,c,S.fM,0,null,PO):0,neg=d.R<0;
   const lb=c.lemb&&c.lemb.on,pago=lb&&!!(S.lpg&&S.lpg[c.id+':'+M]);
   return {key,id:c.id,n:c.n,Pm:kk(c.pct>0&&M>=(c.pctL0||0)?c.v:c.vn),pctL:c.pct>0?pctTxt(c.pct)+(M>=(c.pctL0||0)?' · real '+kk(c.v):''):'',hasPct:c.pct>0,lb:!!lb,lbOn:pago?'on':'',lbT:pago?'Pago neste mês: toque para desmarcar':'Ainda não pago neste mês: toque para marcar como pago',lbDia:lb?'dia '+c.lemb.dia:'',
    lbPad:lb?'0':'19px',lbTog:()=>this.up(s=>{s.lpg=s.lpg||{};const k=c.id+':'+M;if(s.lpg[k])delete s.lpg[k];else s.lpg[k]=true}),P:kk(c.vn),D:kk(DL[c.id].D),R:kk(d.R),Rs:d.R!==0?'/ '+kk(d.R):'',adj:neg,ok:!neg,resB:brl(d.R),
    pig:c.auto?'#39ff14':'#4b5563',pigT:c.auto?'Reserva automática ligada: toque para desligar':'Reserva automática desligada: toque para ligar',
    tog:()=>this.up(s=>{const x=catBy(s,c.id);x.auto=!x.auto}),edit:()=>this.editCat(c),del:()=>this.delCat(c),
    out:()=>this.up(s=>{catBy(s,c.id).g=null}),grab:grab(key),ov:ov(key),sw:()=>this.transf(c),
    fv:brl(pv),fcol:pv<0?'#ff5a5a':c.auto?'#39ff14':'#c7cdd6',fnote:c.auto?'':'mantém a reserva atual',
    vRaw:c.vs!=null?c.vs:cStr(c.vn),setV:e=>{const v=e.target.value;this.up(s=>{const x=catBy(s,c.id);x.vs=v;x.pct=null;x.vn=toC(v);x.v=x.vn})},
    rRaw:c.r0,setR:e=>{const v=e.target.value;this.up(s=>{catBy(s,c.id).r0=v})},sRaw:c.s0,setS:e=>{const v=e.target.value;this.up(s=>{catBy(s,c.id).s0=v})},
    ex:S.xd&&S.xd[c.id]!=null?S.xd[c.id]:'',setX:e=>{const v=e.target.value;this.setState(s=>({xd:Object.assign({},s.xd,{[c.id]:v})}))}}};
  const groups=LAY.map(e=>{if(e.g){const g=e.g,open=isOpen(g.id),cs=e.cats.map(catRow),key='g:'+g.id;
    return {isG:true,isC:false,key,id:g.id,n:g.n,open,chev:open?'rotate(90deg)':'none',cats:cs,count:cs.length+' cat.',
     D:kk(sumBy(e.cats,c=>DL[c.id].D)),R:kk(sumBy(e.cats,c=>DA[c.id].R)),P:kk(sumBy(e.cats,c=>c.vn)),Rb:brl(sumBy(e.cats,c=>DA[c.id].R)),
     F:fut?brl(sumBy(e.cats,c=>proj(S,DA,c,S.fM,0,null,PO))):'',
     tog:()=>this.up(s=>{if(s.scr==='onb')s.openOb[g.id]=s.openOb[g.id]===false;else s.open[g.id]=!s.open[g.id]}),ren:()=>this.editGenre(g),del:()=>this.del('genres',g.id,'o gênero “'+g.n+'” (as categorias ficam soltas)'),
     add:()=>set({modal:'pick',pickG:g.id}),grab:grab(key),ov:ov(key),c:{}}}
   return {isG:false,isC:true,key:'c:'+e.c.id,c:catRow(e.c),cats:[]}});
  // páginas e navegação
  const pg=S.pg,P=PG[pg]||PG.plano,tab=P.tab;
  const row=P.row?P.row.map(r=>({l:r[1],ic:!!r[2],tx:!r[2],aria:r[2]||r[1],fx:r[2]?'0 0 46px':'1',go:()=>set({pg:r[0]})})):[];
  const NAV=['lancar','plano','padrao','saldo','config'].concat((this.props.admin??true)?['admin']:[]);
  const nav=NAV.map(k=>({l:k==='config'?'Config.':k==='admin'?'Admin':PG[k].t,d:ICO[k],col:tab===k?'#3ee0d0':'#8696aa',bg:tab===k?'#3ee0d014':'transparent',go:()=>set({pg:k,modal:null})}));
  const W=S.colW,tpl=(k,act)=>'minmax('+W[k][0]+'px, 1fr) '+W[k].slice(1).map(x=>x+'px').join(' ')+(act?' '+act+'px':'');
  const hdr=(k,labels)=>labels.map((l,i)=>({l,al:i===0||l==='Descrição'||l==='Categoria'||l==='Forma'||l==='Mês'||l==='Data'?'left':'right',rz:e=>{e.preventDefault();e.stopPropagation();this._rz={k,i,x:e.clientX,w:W[k][i]}}}));
  const cn=id=>{const c=catBy(S,id);return c?c.n:'—'},pn=id=>{const p=payBy(S,id);return p?p.n:'—'},pc=id=>PAYCOL[id]||'#a78bfa',bn=id=>{const b=S.banks.find(x=>x.id===id);return b?b.n:'—'};
  const catIdx=id=>FL.findIndex(c=>c.id===id);
  const srt=(a,o,f)=>a.slice().sort(o==='asc'?(x,y)=>x.v-y.v:o==='desc'?(x,y)=>y.v-x.v:o==='cat'?(x,y)=>catIdx(x.c)-catIdx(y.c):f);
  // parcelamentos: parcelas que ainda vão vencer
  const parcInfo=p=>{let rest=0,next=null,last=null,cur=0;for(let k=0;k<p.n;k++){if(p.stopK!=null&&k>=p.stopK)break;const dt=addMonths(p.dt,k);if(mOf(S,dt)===M)cur+=inst(p,k);if(dt>S.today){rest++;if(!next)next=dt}last=dt}return {rest,next,last,cur,pv:Math.floor(p.v/p.n)}};
  const parcAct=S.parcs.map(p=>Object.assign({p},parcInfo(p))).filter(x=>x.rest>0||x.cur>0);
  const parcs=srt(parcAct.map(x=>Object.assign({},x,{c:x.p.c,v:x.pv})),S.ordParc,(a,b)=>(a.last||'').localeCompare(b.last||'')).map(x=>({c:cn(x.p.c),v:brl(x.pv),ult:x.last?ml(mOf(S,x.last)):'—',d:x.p.d+(x.p.estB?' (estornada: paga pelo crédito)':'')+(cards(S).length>1?' · '+pn(x.p.card):''),r:x.rest,edit:()=>this.editParc(x.p),del:()=>this.delParc(x.p),est:()=>x.p.estB?this.toast('Compra já estornada: as parcelas restantes são pagas pelo crédito na fatura.'):this.estParc(x.p)}));
  // aglutinar: uma linha por categoria, na ordem do Padrão
  const aglu=(rows,f)=>{const m={};rows.forEach(x=>{(m[x.c]=m[x.c]||[]).push(x)});return Object.keys(m).sort((a,b)=>catIdx(a)-catIdx(b)).map(c=>f(c,m[c]))};
  const parcsAg=aglu(parcAct.map(x=>Object.assign({},x,{c:x.p.c})),(c,L)=>{const last=L.map(x=>x.last).filter(Boolean).sort().slice(-1)[0];
   return {c:cn(c),v:brl(sumBy(L,x=>x.pv)),ult:last?ml(mOf(S,last)):'—',d:L.length+(L.length>1?' compras':' compra'),r:Math.max(...L.map(x=>x.rest)),ag:true}});
  const progA=S.progs.filter(p=>p.act!==false&&(p.L1==null||p.L1>=M));
  const progs=srt(progA,S.ordProg,(x,y)=>occ(S,M,x.dia).localeCompare(occ(S,M,y.dia))).map(p=>{const dt=occ(S,M,p.dia),paid=has(S,'prog:'+p.id+':'+M);return {c:cn(p.c),d:p.d+(p.L1!=null?' · até '+ml(p.L1):''),dia:p.dia,v:brl(p.v),f:pn(p.f),fc:pc(p.f),st:paid?'pago':dt>S.today?'a pagar':'—',edit:()=>this.editProg(p),del:()=>this.del('progs',p.id,'o programado “'+p.d+'” (para de ser cobrado; o histórico fica)')}});
  const progsAg=aglu(progA,(c,L)=>{const ds=L.map(p=>p.dia).sort((a,b)=>a-b),pg=L.filter(p=>has(S,'prog:'+p.id+':'+M)).length;
   return {c:cn(c),d:L.length+(L.length>1?' programados':' programado'),dia:ds[0]===ds[ds.length-1]?ds[0]:ds[0]+'–'+ds[ds.length-1],v:brl(sumBy(L,p=>p.v)),f:pg+'/'+L.length,fc:'#8696aa',st:'pago'+(L.length>1?'s':''),ag:true}});
  // receitas
  const fontes=S.fontes.filter(f=>f.act!==false).map(f=>{const key='f:'+f.id+':'+M,r=S.led.find(e=>e.id==='rec:'+key),dt=occ(S,M,f.dia);
   const st=r?'recebido '+brl(r.v):S.skip[key]?'não vai receber neste mês':S.snz[key]?'adiado para '+ddmm(S.snz[key]):(dt<S.since&&M===f.L0)?'antes do início':dt>S.today?'previsto para '+ddmm(dt):'aguardando confirmação';
   const adi=S.led.find(e=>e.id==='rec:f:'+f.id+':'+(M+1));
   const nx=recNext(S,'f',f.id),early=nx&&nx.exp>S.today?{has:true,t:'Já recebi a de '+ddmm(nx.dt),go:()=>set({recEarly:{k:'f',id:f.id},recMode:'q'})}:{has:false,t:'',go:()=>{}};
   return {early,n:f.n,v:brl(f.v),meta:'dia '+f.dia+' · → '+bn(f.b)+(f.ask?'':' · entra sozinha')+(adi?' · '+ml(M+1)+' já recebida ('+brl(adi.v)+')':''),st,stc:r?'#22c55e':S.skip[key]?'#8696aa':'#f5b942',on:f.ask?'on':'',
   tog:()=>this.up(s=>{const x=s.fontes.find(q=>q.id===f.id);x.ask=!x.ask}),edit:()=>this.editFonte(f),del:()=>this.del('fontes',f.id,'a receita “'+f.n+'”')}});
  const Y=+S.today.slice(0,4);
  // em ordem da próxima data (as já recebidas ou puladas este ano vão para o ano seguinte)
  const exKey=e=>((has(S,'rec:e:'+e.id+':'+Y)||S.skip['e:'+e.id+':'+Y]||Y+'-'+e.md<S.today)?Y+1:Y)+'-'+e.md;
  const extras=S.extras.slice().sort((a,b)=>exKey(a)<exKey(b)?-1:exKey(a)>exKey(b)?1:0).map(e=>{const dist=xDest(e),falta=e.v-dist,y=has(S,'rec:e:'+e.id+':'+Y)?Y:(Y+'-'+e.md<S.today?Y+1:Y),k='e:'+e.id+':'+Y,rec=S.led.find(x=>x.id==='rec:'+k);
   const nx=recNext(S,'e',e.id),early=nx&&nx.exp>S.today?{has:true,t:'Já recebi a de '+ddmm(nx.dt)+'/'+nx.dt.slice(2,4),go:()=>set({recEarly:{k:'e',id:e.id},recMode:'q'})}:{has:false,t:'',go:()=>{}};
   return {early,n:e.n,v:brl(e.v),meta:'todo ano em '+e.md.slice(3)+'/'+e.md.slice(0,2)+' · próxima '+ddmm(y+'-'+e.md)+'/'+String(y).slice(2)+' · → '+bn(e.b),dist:'distribuído '+brl(dist)+' de '+brl(e.v)+(falta>0?' · falta '+brl(falta):''),dc:falta>0?'#f5b942':'#3ee0d0',vc:falta>0?'#f5b942':'',st:rec?'recebido '+brl(rec.v):S.skip[k]?'não recebido este ano':'previsto',stc:rec?'#22c55e':'#8696aa',
   open:()=>{const xd={};Object.keys(e.dest).forEach(c=>{if(e.dest[c])xd[c]=cStr(e.dest[c])});set({pg:'xdist',xid:e.id,xd})},edit:()=>this.editExtra(e),del:()=>this.del('extras',e.id,'a receita anual “'+e.n+'”')}});
  const X=S.extras.find(e=>e.id===S.xid),xSum=sumBy(Object.keys(S.xd||{}),k=>toC(S.xd[k])),xRest=X?X.v-xSum:0;
  // cartões
  const CDS=allCards(S).filter(cd=>cd.act!==false||cardSt(S,cd).list.some(x=>x.st!=='paga')),cdSel=CDS.find(c=>c.id===S.credCard)||CDS[0];
  let cred=[],credTot=0,fatAnt=0,fatSt='',credHead='';
  if(cdSel){const st=cardSt(S,cdSel),openK=kClose(cdSel,S.today),its=S.led.filter(e=>e.card===cdSel.id&&(e.t==='buy'||e.t==='est')&&kClose(cdSel,e.dt)===openK).map(e=>({dt:e.dt,c:e.c,d:e.d,v:e.t==='est'?-e.v:e.v}));
   // previstas: parcelas e programados no cartão que ainda vão cair nesta fatura (entram na categoria só no dia)
   const pvs=[];S.parcs.filter(p=>p.card===cdSel.id).forEach(p=>{for(let k=0;k<p.n;k++){if(p.stopK!=null&&k>=p.stopK)break;const dt=addMonths(p.dt,k);
     if(dt>S.today&&dt>=S.since&&kClose(cdSel,dt)===openK&&!has(S,'parc:'+p.id+':'+k))pvs.push({dt,c:p.estB?null:p.c,d:p.d+' · '+(k+1)+'/'+p.n+' · prevista',v:inst(p,k),pv:1})}});
   S.progs.filter(p=>p.act!==false&&p.f===cdSel.id).forEach(p=>{[M,M+1].forEach(L=>{if(L<p.L0||(p.L1!=null&&L>p.L1))return;const dt=occ(S,L,p.dia);
     if(dt>S.today&&dt>=S.since&&kClose(cdSel,dt)===openK&&!has(S,'prog:'+p.id+':'+L))pvs.push({dt,c:p.c,d:p.d+' · programado · previsto',v:p.v,pv:1})})});
   its.push(...pvs);
   its.sort((a,b)=>S.credDesc?b.dt.localeCompare(a.dt):a.dt.localeCompare(b.dt));
   const op=st.list.find(x=>x.st==='aberta'),pvT=sumBy(pvs,x=>x.v);credTot=(op?op.tot:0)+pvT;credHead='fecha '+ddmm(closeDt(cdSel,openK))+' · vence '+ddmm(dueDt(cdSel,openK))+(pvT?' · inclui '+brl(pvT)+' previstos':'');
   cred=its.map(x=>({a:ddmm(x.dt),b:cn(x.c),d:x.d,v:brl(x.v),vc:x.pv?'#8696aa':'#e8eef6'}));
   if(S.aglut){const m={};its.forEach(x=>{m[x.c]=m[x.c]||{n:0,v:0};m[x.c].n++;m[x.c].v+=x.v});cred=Object.keys(m).sort((a,b)=>catIdx(a)-catIdx(b)).map(k=>({a:m[k].n+'x',b:cn(k),d:'aglutinado',v:brl(m[k].v),vc:'#e8eef6'}))}
   const prev=st.list.filter(x=>x.st!=='aberta').slice(-1)[0];if(prev){fatAnt=prev.tot;fatSt=prev.st==='paga'?'paga em '+ddmm(prev.due)+' por '+bn(cdSel.b):'fechada · vence '+ddmm(prev.due)+' · '+bn(cdSel.b)}else fatSt='nenhuma'}
  const cardTabs=CDS.map(cd=>({n:cd.n,on:cdSel&&cd.id===cdSel.id?'#3ee0d0':'#243142',p:()=>set({credCard:cd.id})}));
  // futuro
  const futAuto=fut?sumBy(S.cats.filter(c=>c.auto),c=>proj(S,DA,c,S.fM,0,null,PO)):0;
  const years=[2026,2027,2028,2029,2030].map(y=>({v:String(y),n:String(y)})),months=MNM.map((m,i)=>({v:String(i),n:m[0].toUpperCase()+m.slice(1)}));
  const Yv=Math.floor(M/12),inY=o=>o.k!=='ia'||(o.start<=Yv*12+11&&o.start+Math.max(1,o.x.p)-1>=Yv*12);
  const plan=k=>PO.filter(o=>o.k===k&&inY(o)).sort((a,b)=>a.dt<b.dt?-1:a.dt>b.dt?1:0).map(o=>{const x=o.x;return {pend:true,feito:false,d:x.d+(o.Y?' '+o.Y:''),c:cn(x.c),v:brl(x.v),pp:x.p+'x de '+brl(Math.floor(x.v/Math.max(1,x.p))),dt:ddmm(o.dt)+'/'+o.dt.slice(2,4),f:pn(x.f),fc:pc(x.f),ini:'na categoria: '+ml(o.start)+(x.p>1?' a '+ml(o.start+x.p-1):'')+(k==='ia'&&!x.once?' · repete todo ano':''),real:()=>this.realizar(o),edit:()=>this.editPlan(k,x),del:()=>this.del(k,x.id,k==='ia'?'a despesa anual “'+x.d+'” (deixa de repetir; o que já foi realizado continua no histórico)':'“'+x.d+'”')}});
  const prev=S.pg==='proj'?previsao(S,DA).map(r=>({m:ml(r.m),c:kk(r.cus),a:kk(r.acc),s:kk(r.saldo),neg:r.saldo<0,pos:r.saldo>=0})):[];
  // gráfico
  const sel=FL.filter(c=>S.graf[c.id]);
  const gOpts=LAY.map(e=>({h:e.g?e.g.n:'',hasH:!!e.g,cs:(e.g?e.cats:[e.c]).map(c=>({n:c.n,on:S.graf[c.id]?'on':'',t:()=>this.up(s=>{s.graf[c.id]=!s.graf[c.id]})}))}));
  const gLabel=sel.length===0?'Escolher categorias':sel.length===1?sel[0].n:sel.length+' categorias selecionadas';
  let gr={has:sel.length>0,none:sel.length===0};
  if(sel.length){const Wd=354,H=230,pl=8,pr=58,pt=24,pb=26;
   const cur=i=>sumBy(sel,c=>i===11?DA[c.id].sp:hist(c,2026,i)),av2=i=>sumBy(sel,c=>(hist(c,2024,i)+hist(c,2025,i))/2);
   const vals=[...Array(12)].map((_,i)=>cur(i)),ya=[],ymag=[...Array(12)].map((_,i)=>av2(i));
   let acc=0;vals.forEach((v,i)=>{acc+=v;ya.push(acc/(i+1))});
   const mx=Math.max(1,...vals,...ymag)*1.15,Xc=i=>pl+i*(Wd-pl-pr)/11,Yy=v=>pt+(H-pt-pb)*(1-v/mx);
   const Pth=a=>a.map((v,i)=>(i?'L':'M')+Xc(i).toFixed(1)+' '+Yy(v).toFixed(1)).join(' ');
   gr=Object.assign(gr,{dm:Pth(ymag),dg:Pth(ya),dw:Pth(vals),pts:vals.map((v,i)=>({x:Xc(i).toFixed(1),y:Yy(v).toFixed(1),ty:(Yy(v)-7).toFixed(1),t:kk(v)})),
    xl:MON.map((m,i)=>({x:Xc(i).toFixed(1),t:m})),xy:H-8,lm:kk(ymag[11]),lmy:(Yy(ymag[11])+4).toFixed(1),lg:kk(ya[11]),lgy:(Yy(ya[11])+4).toFixed(1),lx:Xc(11)+6,
    grid:[0.25,0.5,0.75,1].map(f=>({y:Yy(mx*f/1.15).toFixed(1)}))})}
  // ----- Minha inflação -----
  let inf={};
  if(pg==='inflacao'){const IND=[['ipca','Inflação brasileira','Quanto os preços aumentaram, em média, no Brasil?','#3d8ef0','ipca','5 4'],['minha','Inflação pessoal','Quanto meus gastos aumentariam se eu mantivesse o mesmo padrão de consumo?','#e27a24','P',''],
    ['nom','Evolução dos gastos','Quanto passei a gastar a mais ou a menos?','#e8eef6','N',''],['real','Gastos descontada a inflação','Quanto meus gastos aumentaram ou diminuíram além da inflação?','#25ad69','R','']];
   const pct=v=>(v>0.004?'+':v<-0.004?'−':'')+Math.abs(v).toFixed(2).replace('.',',')+'%',pctA=v=>Math.abs(v).toFixed(2).replace('.',',')+'%';
   const selC=FL.filter(c=>S.infSel[c.id]),q=(S.infQ||'').toLowerCase().trim(),mode=S.infMode,Y=S.infY,MNL=MNM;
   const iOpts=LAY.map(e=>{const cs=(e.g?e.cats:[e.c]),vis=cs.filter(c=>!q||c.n.toLowerCase().indexOf(q)>=0),allOn=cs.every(c=>S.infSel[c.id]);
    return {h:e.g?e.g.n:'',hasH:!!e.g&&vis.length>0,allL:allOn?'desmarcar gênero':'todas do gênero',all:()=>this.up(s=>{cs.forEach(c=>{s.infSel[c.id]=!allOn})}),
     cs:vis.map(c=>({n:c.n,on:S.infSel[c.id]?'on':'',warn:!infItem(S,c.id),t:()=>this.up(s=>{s.infSel[c.id]=!s.infSel[c.id]})}))}}).filter(o=>o.cs.length);
   const label=selC.length===0?'Selecionar categorias':selC.length===FL.length?'Todas as categorias ('+FL.length+')':selC.length===1?selC[0].n:selC.length+' categorias selecionadas';
   const has=selC.length>0,SER=has?infSeries(S,selC,mode,Y):[],val=(p,f)=>f==='ipca'?(p.pubOk?p.ipca:null):(p.ok?p[f]:null);
   // escala vertical automática pelos indicadores visíveis
   const Wd=354,H=236,pl=40,pr=60,pt=14,pb=26,X=i=>pl+i*(Wd-pl-pr)/11;
   let vs=[0];IND.forEach(d=>{if(S.infInd[d[0]])SER.forEach(p=>{const v=val(p,d[4]);if(v!=null)vs.push(v)})});
   let lo=Math.min(...vs),hi=Math.max(...vs);if(hi-lo<0.5){hi+=0.5;lo-=0.5}
   const raw=(hi-lo)/4,mag=Math.pow(10,Math.floor(Math.log10(raw))),step=[1,2,2.5,5,10].find(s=>s*mag>=raw)*mag;lo=Math.floor(lo/step)*step;hi=Math.ceil(hi/step)*step;
   const Yv=v=>pt+(H-pt-pb)*(hi-v)/(hi-lo),ticks=[];for(let v=lo;v<=hi+1e-9;v+=step)ticks.push({y:Yv(v).toFixed(1),ty:(Yv(v)+3).toFixed(1),t:(v>0?'+':v<0?'−':'')+(+Math.abs(v).toFixed(2)).toString().replace('.',',')+'%'});
   // curva suave sem criar picos falsos (cúbica monótona), interrompida onde não há dado
   const smooth=pts=>{if(pts.length===1)return 'M'+pts[0][0].toFixed(1)+' '+pts[0][1].toFixed(1);const n=pts.length,d=[],m=[];for(let i=0;i<n-1;i++)d.push((pts[i+1][1]-pts[i][1])/(pts[i+1][0]-pts[i][0]));
    m[0]=d[0];m[n-1]=d[n-2];for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:(d[i-1]+d[i])/2;for(let i=0;i<n-1;i++){if(d[i]===0){m[i]=0;m[i+1]=0;continue}const a=m[i]/d[i],b=m[i+1]/d[i],s=a*a+b*b;if(s>9){const t=3/Math.sqrt(s);m[i]=t*a*d[i];m[i+1]=t*b*d[i]}}
    let o='M'+pts[0][0].toFixed(1)+' '+pts[0][1].toFixed(1);for(let i=0;i<n-1;i++){const h=(pts[i+1][0]-pts[i][0])/3;o+=' C'+(pts[i][0]+h).toFixed(1)+' '+(pts[i][1]+m[i]*h).toFixed(1)+' '+(pts[i+1][0]-h).toFixed(1)+' '+(pts[i+1][1]-m[i+1]*h).toFixed(1)+' '+pts[i+1][0].toFixed(1)+' '+pts[i+1][1].toFixed(1)}return o};
   const ends=[];
   const series=IND.map(d=>{const on=!!S.infInd[d[0]],segs=[];let cur=[];const pts=[];
    SER.forEach((p,i)=>{const v=val(p,d[4]);if(v==null){if(cur.length)segs.push(cur);cur=[];return}const xy=[X(i),Yv(v)];cur.push(xy);pts.push({x:xy[0].toFixed(1),y:xy[1].toFixed(1)})});if(cur.length)segs.push(cur);
    const li=SER.map((p,i)=>val(p,d[4])!=null?i:-1).filter(i=>i>=0).pop();if(on&&li!=null)ends.push({v:val(SER[li],d[4]),y:Yv(val(SER[li],d[4])),col:d[3],x:X(li)+7});
    return {k:d[0],col:d[3],dash:d[5]||'none',op:on?1:0,d:segs.map(smooth).join(' ')||'M0 0',pts}});
   // rótulos finais sem sobreposição
   ends.sort((a,b)=>a.y-b.y);for(let i=1;i<ends.length;i++)if(ends[i].y-ends[i-1].y<12)ends[i].y=ends[i-1].y+12;
   const over=ends.length?ends[ends.length-1].y-(H-pb):0;if(over>0)ends.forEach(e=>e.y-=over);ends.forEach((e,i)=>{if(i===0&&e.y<pt+4){const sh=pt+4-e.y;ends.forEach(x=>x.y+=sh)}});
   const endL=ends.map(e=>({x:e.x.toFixed(1),y:(e.y+3.5).toFixed(1),t:pct(e.v),col:e.col}));
   const lastOk=SER.map((p,i)=>p.ok||p.pubOk?i:-1).filter(i=>i>=0).pop(),lastFull=SER.map((p,i)=>p.ok?i:-1).filter(i=>i>=0).pop();
   const pi=S.infPt!=null&&SER[S.infPt]&&(SER[S.infPt].ok||SER[S.infPt].pubOk)?S.infPt:null;
   let tip={show:false};if(pi!=null){const p=SER[pi],rows=IND.filter(d=>S.infInd[d[0]]).map(d=>({n:d[1],col:d[3],v:val(p,d[4])}));
    tip={show:true,x:X(pi).toFixed(1),y1:pt,y2:H-pb,t:MNL[pi].charAt(0).toUpperCase()+MNL[pi].slice(1)+' de '+Y,
     rows:rows.map(r=>({col:r.col,n:r.n,v:r.v==null?'sem dado':pct(r.v),has:r.v!=null,y:r.v==null?0:Yv(r.v).toFixed(1)}))}}
   const mv=e=>{const r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*Wd,i=Math.max(0,Math.min(11,Math.round((x-pl)/((Wd-pl-pr)/11))));if(i!==this.state.infPt)this.setState({infPt:i})};
   // resumo do ponto escolhido (ou do último mês disponível)
   const sp=pi!=null?pi:lastFull,P0=sp!=null?SER[sp]:null,kMon=sp!=null?Y*12+sp:null;
   const perL=!P0?'':mode==='m'?MNL[sp]+' de '+Y+' em relação a '+MNL[(sp+11)%12]+(sp===0?' de '+(Y-1):''):mode==='a'?'de janeiro a '+MNL[sp]+' de '+Y+' em relação ao mesmo período de '+(Y-1):'nos 12 meses até '+MNL[sp]+' de '+Y+' em relação aos 12 meses anteriores';
   const txt=[];if(P0&&P0.ok){const N=P0.N,Pp=P0.P,R=P0.R,dG=P0.dG,dI=P0.dInf,rest=dG-dI;
    txt.push(Math.abs(N)<0.5?'Seus gastos ficaram praticamente estáveis ('+pct(N)+') '+perL+'.':'Seus gastos '+(N>0?'aumentaram ':'diminuíram ')+pctA(N)+' '+perL+'.');
    txt.push('Sua inflação pessoal estimada foi de '+pct(Pp)+', enquanto a inflação oficial brasileira (IPCA), na mesma base de comparação, foi de '+pct(P0.ipca)+(Math.abs(Pp-P0.ipca)<0.1?'.':': a sua ficou '+(Pp>P0.ipca?'acima':'abaixo')+' da média do país.'));
    if(dG>0&&rest>=0)txt.push('Dos '+brl(dG)+' de aumento nas suas despesas, '+brl(dI)+' correspondem ao efeito estimado da inflação e '+brl(rest)+' representam gastos acima da correção inflacionária.');
    else if(dG>0)txt.push('Seus gastos subiram '+brl(dG)+', menos que os '+brl(dI)+' que a inflação exigiria para manter o mesmo consumo: na prática, você consumiu '+brl(-rest)+' a menos.');
    else if(dG<0)txt.push('Seus gastos caíram '+brl(-dG)+'. '+(dI>0?'Como a inflação teria elevado seus gastos em '+brl(dI)+', a redução descontada a inflação foi de '+brl(-rest)+'.':'Os preços das suas categorias '+(dI<0?'caíram '+brl(-dI)+' no período; o restante da redução, '+brl(Math.max(0,-rest))+', veio de consumir menos.':'ficaram estáveis.')));
    else txt.push('O valor gasto foi o mesmo do período anterior'+(dI>0?'; como os preços subiram, você consumiu um pouco menos.':'.'));
    txt.push(Math.abs(R)<0.5?'Isso significa que, descontada a sua inflação, seus gastos ficaram praticamente estáveis ('+pct(R)+').':'Isso significa que seus gastos apresentaram '+(R>0?'um crescimento real de ':'uma redução real de ')+pctA(R)+'.')}
   const out=P0&&P0.ok?P0.rows.filter(x=>!x.it).map(x=>x.c.n):selC.filter(c=>!infItem(S,c.id)).map(c=>c.n);
   const hN=infHistN(S),prelim=has&&hN<12;
   let why='';if(has&&lastFull==null){const fk=(()=>{let k=kOf(S.since);if(dOf(k,1)<S.since)k++;return k})();
    why=selC.every(c=>!infItem(S,c.id))?'Nenhuma categoria selecionada tem correspondência com o IPCA. Associe ao menos uma em “Correspondência com o IPCA”, abaixo.':
     'Ainda não há meses completos suficientes para esta comparação em '+Y+'. Meses incompletos ou sem registro não são tratados como gasto zero'+(fk!=null?'; o primeiro mês completo é '+MNL[fk%12]+' de '+Math.floor(fk/12)+', e a comparação mensal fica disponível quando o IPCA do mês seguinte for divulgado.':'.')}
   const pubLast=ipcaLast(S),yrs=[];for(let y=S.infDemo?2025:Math.floor(kOf(S.since)/12);y<=+S.today.slice(0,4);y++)yrs.push({v:String(y),n:String(y)});
   const mapRows=(selC.length?selC:FL).map(c=>({n:c.n,val:S.infMap[c.id]||'none',warn:!infItem(S,c.id),ch:e=>{const v=e.target.value;this.up(s=>{s.infMap[c.id]=v})}}));
   const itOpts=[{v:'none',n:'— sem correspondência —'}].concat(IPCA_IT.map(x=>({v:x[0],n:x[2]===x[1]||x[0]==='geral'?x[1]:x[2]+' › '+x[1]})));
   inf={label,open:S.infOpen,tog:()=>set({infOpen:!S.infOpen}),q:S.infQ,setQ:e=>set({infQ:e.target.value}),opts:iOpts,noOpt:iOpts.length===0,
    all:()=>this.up(s=>{FL.forEach(c=>s.infSel[c.id]=true)}),clear:()=>set({infSel:{}}),
    ind:IND.map(d=>({n:d[1],qq:d[2],col:d[3],bg:S.infInd[d[0]]?d[3]:'transparent',pr:S.infInd[d[0]]?'true':'false',t:()=>set({infInd:Object.assign({},S.infInd,{[d[0]]:!S.infInd[d[0]]})})})),
    years:yrs,y:String(Y),setY:e=>set({infY:+e.target.value,infPt:null}),
    modes:[['m','Mensal'],['a','Acumulado no ano'],['12','Últimos 12 meses']].map(o=>({l:o[1],on:mode===o[0]?'on':'',p:()=>set({infMode:o[0],infPt:null})})),
    has,none:!has,why,hasWhy:!!why,showChart:has,vb:'0 0 '+Wd+' '+H,grid:ticks,gx1:pl,gx2:Wd-pr,zy:Yv(0).toFixed(1),series,endL,xl:MON.map((m,i)=>({x:X(i).toFixed(1),t:m})),xy:H-8,tip,
    mv,down:mv,noTip:!tip.show,leave:e=>{if(e.pointerType==='mouse')this.setState({infPt:null})},
    full:S.infFull,svgSt:S.infFull?'max-height: 78vh':'max-width: 620px',wrap:S.infFull?'position: fixed; inset: 0; z-index: 60; background: #0b1016; padding: 16px; display: flex; flex-direction: column; justify-content: center':'',
    fullL:S.infFull?'Fechar tela cheia':'Tela cheia',togFull:()=>set({infFull:!S.infFull}),
    sum:txt.map(t=>({t})),hasSum:txt.length>0,sumH:P0&&P0.ok?(pi!=null?'Mês escolhido: ':'Último mês disponível: ')+MON[sp]+'/'+Y:'',
    cov:P0&&P0.ok?'Cobertura da sua inflação: '+P0.cov.toFixed(0)+'% dos gastos selecionados têm correspondência no IPCA.':'',hasCov:!!(P0&&P0.ok),
    outT:out.length?'Sem correspondência no IPCA (ficam fora dos três cálculos pessoais, para que todos usem as mesmas categorias): '+out.join(', ')+'.':'',hasOut:has&&out.length>0,
    pubT:P0&&P0.ok?'IPCA divulgado pelo IBGE '+(mode==='m'?'em '+MNL[sp]+': ':mode==='a'?'no acumulado do ano até '+MNL[sp]+': ':'em 12 meses até '+MNL[sp]+': ')+pct(P0.pubV)+(mode==='m'?'.':'. No gráfico, o IPCA compara a média dos preços dos mesmos meses usados nos seus gastos, por isso pode diferir desse número.'):'',
    prelim,prelimT:'Estimativa preliminar: '+(hN===0?'ainda não há nenhum mês completo de histórico.':'há só '+hN+(hN===1?' mês completo':' meses completos')+' de histórico (menos de 12).'),
    weights:P0&&P0.ok?P0.el.filter(x=>x.g0>0).sort((a,b)=>b.w-a.w).map(x=>({n:x.c.n,it:IPCA_BY[x.it].n,w:(x.w*100).toFixed(1).replace('.',',')+'%',r:pct(x.r*100),imp:(x.imp>=0?'':'−')+Math.abs(x.imp).toFixed(2).replace('.',',')+' p.p.'})):[],
    hasW:!!(P0&&P0.ok),totImp:P0&&P0.ok?pct(P0.P).replace('%',' p.p.'):'',
    mapOpen:S.infMapOpen,togMap:()=>set({infMapOpen:!S.infMapOpen}),mapRows,itOpts,mapHint:selC.length?'Categorias selecionadas':'Todas as categorias',
    demoOn:S.infDemo?'on':'',togDemo:()=>this.up(s=>{s.infDemo=!s.infDemo;if(!s.infDemo)s.infY=+s.today.slice(0,4)}),
    srcT:'Índices: IPCA até '+MNL[pubLast%12]+' de '+Math.floor(pubLast/12)+' (o de cada mês sai por volta do dia 10 do mês seguinte; nada é projetado). '+(IPCA_REAL.dados?'Fonte: IBGE (SIDRA, tabela 7060), consultado uma vez por dia.':'No protótipo, os índices e o histórico de exemplo são simulados; o app real consulta o IBGE (SIDRA, tabela 7060) e guarda os índices já baixados.')}
   // ----- Entenda seus gastos -----
   const segs=(...xs)=>({segs:xs.filter(x=>x!=null&&x!=='').map(x=>typeof x==='string'?{t:x,w:400}:{t:x.b,w:700})}),Bv=v=>({b:brl(Math.round(v))}),Bp=v=>({b:Math.abs(v).toFixed(2).replace('.',',')+'%'});
   const pctS=v=>Math.abs(v).toFixed(2).replace('.',',')+'%',mn=k=>MNL[k%12]+' de '+Math.floor(k/12),Mc=s=>s.charAt(0).toUpperCase()+s.slice(1);
   const items=[],mk=(key,title,o)=>items.push(Object.assign({key,title,paras:[],table:[],notes:[],bar:null},o));
   const kP=sp!=null?Y*12+sp:null,cmpL=mode==='m'?'ao mês anterior':mode==='a'?'ao mesmo período do ano anterior':'aos 12 meses anteriores';
   const hdr=!has?'':sp==null?'Ainda não há um período completo para comparar.':mode==='a'?Mc(sp===0?'janeiro de '+Y:'janeiro a '+MNL[sp]+' de '+Y)+' em comparação com o mesmo período de '+(Y-1)+'. Valores em média mensal.':mode==='m'?Mc(mn(kP))+' em comparação com '+mn(kP-1)+'.':'12 meses até '+mn(kP)+' em comparação com os 12 meses anteriores. Valores em média mensal.';
   const perN=P0&&P0.W?[mode==='m'?Mc(mn(P0.W.base[0])):mode==='a'?Mc((sp===0?'janeiro':'janeiro a '+MNL[sp])+' de '+(Y-1)):Mc(MON[P0.W.base[0]%12]+'/'+Math.floor(P0.W.base[0]/12)+' a '+MON[P0.W.base[11]%12]+'/'+Math.floor(P0.W.base[11]/12)),
     mode==='m'?Mc(mn(kP)):mode==='a'?Mc((sp===0?'janeiro':'janeiro a '+MNL[sp])+' de '+Y):Mc(MON[P0.W.cur[0]%12]+'/'+Math.floor(P0.W.cur[0]/12)+' a '+MON[P0.W.cur[11]%12]+'/'+Math.floor(P0.W.cur[11]/12))]:['',''];
   const ok1=!!(P0&&P0.dataOk&&P0.rows),useEl=ok1&&P0.el.length>0,nn=ok1?P0.n:1;
   const bAvg=ok1?(useEl?P0.G0:P0.G0all)/nn:0,aAvg=ok1?(useEl?P0.G1:P0.G1all)/nn:0,O=ok1?anCmp(bAvg,aAvg,useEl&&P0.G0>0?P0.P:null):null;
   const outNames=ok1?P0.rows.filter(x=>!x.it).map(x=>x.c.n):[],outNote=useEl&&outNames.length?'Sem referência de inflação, ficaram fora desta resposta: '+outNames.join(', ')+'.':'';
   // 1
   mk('q1','Quanto meus gastos aumentaram ou diminuíram?');
   {const it=items[0];if(!ok1)it.paras.push(segs('Ainda não temos informações suficientes do período anterior para comparar seus gastos.'));
    else if(O.base0)it.paras.push(segs('No período anterior não há gastos registrados nestas categorias, por isso não há percentual de comparação. No período atual, você gastou, em média, ',Bv(aAvg),' por mês.'));
    else{if(O.stable)it.paras.push(segs('Seus gastos permaneceram estáveis: em média ',Bv(aAvg),' por mês, contra ',Bv(bAvg),' no período anterior ('+(O.nom>=0?'+':'−')+pctS(O.nom)+').'));
     else it.paras.push(segs('Você passou a gastar, em média, ',Bv(Math.abs(O.d)),O.d>0?' a mais por mês, representando um aumento de ':' a menos por mês, representando uma redução de ',Bp(O.nom),' em relação '+cmpL+'.'));
     it.table=[{l:perN[0],v:brl(Math.round(bAvg)),w:400},{l:perN[1],v:brl(Math.round(aAvg)),w:400},{l:O.stable?'Diferença mensal':O.d>0?'Aumento mensal':'Redução mensal',v:brl(Math.round(Math.abs(O.d))),w:700}]}
    if(outNote)it.notes.push({t:outNote})}
   // 2
   mk('q2','O que explica essa variação?');
   {const it=items[1];if(!ok1)it.paras.push(segs('Ainda não temos informações suficientes do período anterior para comparar seus gastos.'));
    else if(!useEl)it.paras.push(segs(selC.length>1?'As categorias selecionadas ainda não têm uma referência de inflação associada. Por isso, não conseguimos estimar quanto da variação decorre do aumento dos preços.':'Esta categoria ainda não possui uma referência de inflação associada. Por isso, não conseguimos estimar quanto da variação decorre do aumento dos preços.'));
    else if(O.base0)it.paras.push(segs('Sem gastos no período anterior, não há como separar o efeito dos preços.'));
    else{const I=O.inf,R=O.rest,D=O.d;
     if(O.same){it.paras.push(segs('Dos ',Bv(Math.abs(D)),D>0?' que você passou a gastar a mais mensalmente, identificamos dois fatores principais.':' que você passou a gastar a menos mensalmente, identificamos dois fatores principais.'));
      it.paras.push(segs({b:brl(Math.round(Math.abs(I)))+' — '+(I>0?'Aumento dos preços':'Queda dos preços')}));
      it.paras.push(segs('Aproximadamente ',Bp(O.shInf),D>0?' do aumento das suas despesas é explicado pela inflação estimada para os produtos e serviços que você costuma consumir.':' da redução é explicada pela queda estimada dos preços do que você costuma consumir.'));
      it.paras.push(segs({b:brl(Math.round(Math.abs(R)))+' — Mudanças nos seus gastos'}));
      it.paras.push(segs('Os outros ',Bp(O.shRest),D>0?' podem estar relacionados à compra de maiores quantidades, mudanças de hábitos, escolha de produtos mais caros ou diferenças nos preços que você efetivamente pagou.':' podem estar relacionados a compras menores, mudanças de hábitos, escolha de produtos mais baratos ou preços melhores que você encontrou.'));
      it.bar={w1:O.shInf.toFixed(1)+'%',w2:O.shRest.toFixed(1)+'%'};
      it.paras.push(segs(O.shInf>=60?'Em outras palavras, a maior parte da variação é explicada pelos preços.':O.shInf<=40?'Em outras palavras, a maior parte da variação pode estar ligada a mudanças no seu consumo ou aos preços que você encontrou.':O.shInf>55?'Em outras palavras, um pouco mais da metade da variação é explicada pelos preços; o restante pode estar ligado a mudanças no seu consumo ou aos preços que você encontrou.':O.shInf<45?'Em outras palavras, um pouco menos da metade da variação é explicada pelos preços; o restante pode estar ligado a mudanças no seu consumo ou aos preços que você encontrou.':'Em outras palavras, aproximadamente metade da variação é explicada pelos preços; a outra metade pode estar ligada a mudanças no seu consumo ou aos preços que você encontrou.'))}
     else if(O.infNil)it.paras.push(segs('Os preços do que você consome praticamente não mudaram no período. Por isso, a variação de ',Bv(Math.abs(D)),' por mês pode estar ligada a mudanças no seu consumo ou aos preços que você encontrou.'));
     else if(I>0&&D<=0&&O.stable)it.paras.push(segs('O aumento dos preços poderia ter elevado suas despesas em aproximadamente ',Bv(I),' mensais. Entretanto, seus gastos ficaram estáveis. Isso indica que você conseguiu compensar aproximadamente ',Bv(I-D),' do impacto da inflação.'));
     else if(I>0&&D>0&&D<I)it.paras.push(segs('O aumento dos preços poderia ter elevado suas despesas em aproximadamente ',Bv(I),' mensais. Entretanto, seus gastos aumentaram apenas ',Bv(D),'. Isso indica que você conseguiu compensar aproximadamente ',Bv(I-D),' do impacto da inflação.'));
     else if(I>0&&D<0)it.paras.push(segs('O aumento dos preços poderia ter elevado suas despesas em aproximadamente ',Bv(I),' mensais. Mesmo assim, seus gastos diminuíram ',Bv(-D),'. Isso indica uma redução de aproximadamente ',Bv(I-D),' em relação ao que você gastaria mantendo o mesmo consumo.'));
     else if(I>0&&O.stable)it.paras.push(segs('O aumento dos preços poderia ter elevado suas despesas em aproximadamente ',Bv(I),' mensais. Entretanto, seus gastos ficaram estáveis, o que indica que você compensou aproximadamente ',Bv(I-D),'.'));
     else if(I<0&&D>=0)it.paras.push(segs('Os preços do que você consome caíram, o que reduziria suas despesas em aproximadamente ',Bv(-I),' mensais. Mesmo assim, seus gastos '+(O.stable?'ficaram estáveis':'aumentaram '+brl(Math.round(D)))+'. A diferença de aproximadamente ',Bv(D-I),' pode estar ligada a mudanças no seu consumo ou aos preços que você encontrou.'));
     else if(I<0&&D<0)it.paras.push(segs('A queda dos preços explicaria uma redução de aproximadamente ',Bv(-I),' mensais, mas seus gastos caíram apenas ',Bv(-D),'. A diferença de ',Bv(D-I),' pode estar ligada a mudanças no seu consumo.'));
     it.notes.push({t:(P0.ipca>=0?'Enquanto os preços aumentaram, em média, ':'Enquanto os preços caíram, em média, ')+pctS(P0.ipca)+' no Brasil, os preços associados ao seu perfil de consumo '+(P0.P>=0?'aumentaram':'caíram')+' aproximadamente '+pctS(P0.P)+'.'});
     it.notes.push({t:'Esta divisão é uma estimativa: o app conhece os valores gastos, não as quantidades nem os preços de cada produto.'});
     it.w=P0.el.filter(x=>x.g0>0).sort((a,b)=>b.w-a.w).map(x=>({n:x.c.n,it:IPCA_BY[x.it].n,w:(x.w*100).toFixed(1).replace('.',',')+'%',r:pct(x.r*100),imp:(x.imp>=0?'':'−')+Math.abs(x.imp).toFixed(2).replace('.',',')+' p.p.'}));it.wt=pct(P0.P).replace('%',' p.p.')}
    if(outNote)it.notes.push({t:outNote})}
   // 3
   mk('q3','Estou gastando mais ou menos, mesmo descontando a inflação?');
   {const it=items[2];if(!ok1)it.paras.push(segs('Ainda não temos informações suficientes do período anterior para comparar seus gastos.'));
    else if(!useEl)it.paras.push(segs('Sem uma referência de inflação associada, não conseguimos descontar o efeito dos preços.'));
    else if(O.base0)it.paras.push(segs('Sem gastos no período anterior, não há base para descontar a inflação.'));
    else if(O.realStable)it.paras.push(segs('Seus gastos acompanharam aproximadamente a variação dos preços. Isso indica que seu nível de despesas permaneceu relativamente estável depois de descontarmos a inflação: o esperado era ',Bv(O.exp),' por mês, e você gasta, em média, ',Bv(aAvg),'.'));
    else{const up=O.real>0;it.paras.push(segs({b:up?'Sim, você está gastando mais.':'Você está gastando menos, mesmo considerando a inflação.'}));
     it.paras.push(segs('Para manter o mesmo padrão de consumo do período anterior, considerando a variação dos preços, seria esperado que você gastasse aproximadamente ',Bv(O.exp),' por mês.'));
     it.paras.push(segs(up?'Atualmente, você gasta, em média, ':'Entretanto, seus gastos atuais são de ',Bv(aAvg),'.'));
     it.paras.push(up?segs('Isso significa que seus gastos estão ',Bv(O.rest),' acima do esperado, representando um aumento real de ',Bp(O.real),'.'):segs('Isso representa uma redução de ',Bv(-O.rest),' mensais, equivalente a ',Bp(O.real),' abaixo do valor esperado.'));
     it.paras.push(segs('Para cada R$ 100,00 que seriam necessários hoje para manter seu antigo padrão de consumo, você está gastando ',{b:brl(Math.round(10000*aAvg/O.exp))},'.'));
     if(up)it.notes.push({t:'Gastar mais do que a inflação não é necessariamente um problema: pode ser uma escolha consciente, como mais conforto ou qualidade de vida.'})}
    if(outNote)it.notes.push({t:outNote})}
   // projeções (usadas em 4, 5 e na recomendação)
   const PO2=planOcc(S),XS=spendX(S),PJ=selC.map(c=>anProj(S,c,PO2,null,XS)),ap=sumBy(selC,c=>c.vn),M=M0(S);
   const pj12=sumBy(PJ,p=>sumBy(p.rows.slice(0,12),r=>r.h+r.pa+r.pr+r.pl))/12,pjNoParc=sumBy(PJ,p=>sumBy(p.rows.slice(0,12),r=>r.h+r.pr+r.pl))/12;
   const hist12=sumBy(PJ,p=>p.hb.avg)+sumBy(selC,c=>{const ks=[];for(let k=kOf(S.today)-1;ks.length<12&&k>kOf(S.today)-37;k--)if(mFull(S,k))ks.push(k);return ks.length?sumBy(ks,k=>((XS[c.id]||{})[k]||{x:0}).x)/ks.length:0});
   const p12=has&&kP!=null?infPoint(S,spendCM(S),selC,'12',kP):null,ok12=!!(p12&&p12.dataOk&&p12.rows);
   const corr12=ok12?(sumBy(p12.rows,x=>x.it?x.g0*(1+x.r):x.g0))/12:null,un12=ok12?p12.rows.filter(x=>!x.it&&x.g0>0).map(x=>x.c.n):[];
   const one=selC.length===1,catW=one?'essa categoria':'essas categorias';
   // 4
   mk('q4','Quanto devo reservar mensalmente?');
   {const it=items[3];if(ap<=0)it.paras.push(segs(one?'Você ainda não definiu um aporte mensal para essa categoria. Por isso, não conseguimos avaliar se seu planejamento é suficiente.':'Você ainda não definiu aportes mensais para essas categorias. Por isso, não conseguimos avaliar se seu planejamento é suficiente.'));
    it.table=[{l:'Seu aporte atual',v:brl(ap),w:700},{l:'Para manter o padrão de consumo do ano anterior',v:corr12!=null?brl(Math.round(corr12)):'sem dados',w:400},{l:'Para manter seu padrão de gastos atual',v:brl(Math.round(pj12)),w:400}];
    if(ap>0)it.paras.push(segs('Atualmente, você reserva ',Bv(ap),' por mês para '+catW+'.'));
    if(corr12!=null)it.paras.push(segs('Para manter o padrão de consumo do ano anterior, considerando o aumento dos preços, seria necessário reservar aproximadamente ',Bv(corr12),' mensais.'));
    else it.paras.push(segs('Ainda não temos 24 meses completos de histórico para calcular o padrão do ano anterior corrigido pela inflação.'));
    it.paras.push(segs('Caso pretenda continuar gastando como nos últimos meses, o aporte mensal estimado seria de ',Bv(pj12),', já considerando as parcelas, os programados e as despesas planejadas dos próximos 12 meses.'));
    const pe=Math.max(...PJ.map(p=>p.parcEnd||0));
    if(ap>0&&hist12>ap&&pjNoParc<=ap&&pe>M)it.paras.push(segs('Seus gastos atuais são superiores ao valor que você reserva mensalmente. Entretanto, parte desse aumento está relacionada a compras parceladas que terminam em ',{b:mn(pe)},'. Depois disso, seus gastos mensais deverão ficar em aproximadamente ',Bv(pjNoParc),', valor compatível com seu aporte atual de ',Bv(ap),'.'));
    it.notes.push({t:'Usamos sempre 12 meses nesta pergunta, para incluir despesas que acontecem uma vez por ano (como IPVA e festas).'+(un12.length?' Sem referência de inflação, entram sem correção: '+un12.join(', ')+'.':'')})}
   // 5
   mk('q5','Por quanto tempo minha reserva conseguirá sustentar meus gastos?');
   const nar=p=>{const c=p.c,h=p.H,cur=p.R+p.D,rs=[],mN=i=>mn(p.rows[i].m),habT='gastos habituais estimados em '+brl(Math.round(p.hb.avg))+' por mês';
    if(p.cls==='A'){const out=p.vn;rs.push(segs('Você possui atualmente ',Bv(cur),' em reserva'+(one?' para essa categoria':' em '+c.n)+'. Todos os meses, você reserva ',Bv(c.vn),' e seus gastos e compromissos somam, em média, ',Bv(c.vn-p.steady),'.'));
     rs.push(segs('Isso significa que aproximadamente ',Bv(-p.steady),' da sua reserva são utilizados mensalmente para complementar seus gastos.'));
     rs.push(p.neg>=0?segs('Mantendo esse comportamento, sua reserva poderá se esgotar em ',{b:mN(p.neg)},' ('+(p.neg+1)+'º mês).'):segs('Nos próximos '+h+' meses ela não chega a zerar, mas continua diminuindo.'))}
    else if(p.cls==='B'){const pa=p.rows[0].pa,left=S.parcs.filter(q=>q.c===c.id&&!q.estB).reduce((a,q)=>{for(let k=0;k<q.n;k++)if(mOf(S,addMonths(q.dt,k))>M0(S)){a.n++;a.v+=inst(q,k)}return a},{n:0,v:0});
     rs.push(segs('Sua reserva'+(one?'':' de '+c.n)+' está diminuindo atualmente porque você possui parcelas de ',Bv(pa),' mensais. Restam '+left.n+' parcelas, que representam um compromisso total de ',Bv(left.v),'.'));
     rs.push(segs('Após o encerramento, em ',{b:mn(p.parcEnd)},', seu aporte mensal deverá voltar a cobrir seus gastos. A projeção indica que sua reserva será suficiente para atravessar esse período, sem necessidade de aumentar permanentemente seu aporte.'))}
    else if(p.cls==='C'){const r=p.rows[p.neg],big=PO2.filter(o=>o.x.c===c.id&&planIn(o,r.m)>0).map(o=>o.x.d).join(', ');
     rs.push(segs('Atualmente, seus aportes'+(one?'':' em '+c.n)+' são suficientes para cobrir seus gastos. Entretanto, você tem ',{b:big||'uma despesa planejada'},' de ',Bv(r.pl),' em ',{b:mn(r.m)},', que poderá reduzir significativamente seu saldo.'));
     rs.push(segs('Mantendo o planejamento atual, faltarão aproximadamente ',Bv(-r.b),' para realizar esse pagamento.'));
     rs.push(segs('Como ainda restam '+(p.need.T+1)+' aportes até '+mn(p.rows[p.need.T].m)+', você poderá evitar essa falta reservando ',Bv(p.need.x),' adicionais por mês até lá.'))}
    else if(p.cls==='E'){rs.push(segs(p.parcEnd?'Embora seus gastos'+(one?'':' em '+c.n)+' devam diminuir após o encerramento das parcelas em '+mn(p.parcEnd)+', sua reserva poderá se esgotar em ':'Sua reserva'+(one?'':' de '+c.n)+' poderá se esgotar em ',{b:mN(p.neg)},'.'));
     rs.push(segs('Para atravessar esse período sem comprometer seu planejamento, será necessário um reforço temporário de aproximadamente ',Bv(p.need.once),' na reserva (ou ',Bv(p.need.x),' a mais por mês até '+mn(p.rows[p.need.T].m)+').'))}
    else if(p.cls==='E0')rs.push(segs('Neste mês, os gastos'+(one?'':' em '+c.n)+' já passaram do disponível e da reserva em aproximadamente ',Bv(-p.B0),'. O app vai pedir que você cubra essa diferença com outras reservas ou com o dinheiro livre. Depois disso, a projeção não indica falta nos próximos '+h+' meses.'));
    else rs.push(segs('Seu aporte mensal'+(one?'':' em '+c.n)+' é suficiente para cobrir seus gastos habituais, suas parcelas e seus pagamentos programados. ',Math.abs(p.steady)<500?'Mantendo o planejamento atual, sua reserva deverá se manter estável.':'Mantendo o planejamento atual, sua reserva deverá continuar crescendo aproximadamente ',Math.abs(p.steady)<500?'':Bv(p.steady),Math.abs(p.steady)<500?'':' por mês.',' Não identificamos risco de esgotamento da reserva nos próximos '+h+' meses.'));
    return rs};
   {const it=items[4];if(!selC.length);else if(one){it.paras=nar(PJ[0])}
    else{const tot=PJ[0]?PJ[0].rows.map((_,i)=>sumBy(PJ,p=>p.rows[i]?p.rows[i].b:0)):[],totOk=tot.every(b=>b>=0)&&sumBy(PJ,p=>p.B0)>=0,bad=PJ.filter(p=>['A','C','E','E0'].includes(p.cls)&&(p.neg>=0||p.B0<0)),good=PJ.filter(p=>bad.indexOf(p)<0);
     it.paras.push(segs(totOk?'O saldo total das categorias selecionadas é suficiente para cobrir os compromissos previstos.':'O saldo total das categorias selecionadas não é suficiente para cobrir todos os compromissos previstos.',bad.length?(totOk?' Entretanto, cada reserva é separada: a sobra de uma não cobre a falta de outra automaticamente.':''):' Nenhuma reserva deve se esgotar no período analisado.'));
     bad.forEach(p=>{it.paras.push(segs({b:p.c.n+':'}));nar(p).forEach(x=>it.paras.push(x))});
     if(bad.length&&good.length)it.notes.push({t:'Continuam com saldo positivo: '+good.map(p=>p.c.n).join(', ')+'.'})}
    const pre=PJ.filter(p=>p.hb.pre);if(pre.length)it.notes.push({t:'Esta projeção é preliminar, pois ainda temos poucos meses de histórico disponíveis'+(one?'':' para: '+pre.map(p=>p.c.n).join(', '))+'.'});
    if(one&&PJ[0])it.notes.push({t:'Projeção de '+PJ[0].H+' meses. Considera '+(PJ[0].hb.fb?'o valor mensal como gasto habitual (ainda sem histórico)':'gastos habituais de '+brl(Math.round(PJ[0].hb.avg))+' por mês (média dos últimos '+PJ[0].hb.n+' meses, sem parcelas, programados e despesas planejadas, que entram separadamente nos seus meses)')+', o que já foi gasto neste mês e o aporte que vale a partir da próxima virada.'})}
   // recomendação
   mk('rec','Recomendação para o seu planejamento',{bulb:true});
   {const it=items[5],need=pj12-ap,anyA=PJ.some(p=>p.cls==='A'),tmp=PJ.filter(p=>['B','C','E','E0'].includes(p.cls)),room=renda(S)-sumBy(S.cats,c=>c.vn);
    if(!selC.length);else if(ap<=0)it.paras.push(segs('Defina um aporte mensal para '+catW+' em Padrão. Com ele, poderemos avaliar seu planejamento.'));
    else{if(anyA&&need>0){it.paras.push(segs('Caso pretenda manter seu padrão de gastos atual, considere aumentar seu aporte mensal de ',Bv(ap),' para ',Bv(pj12),'. Isso representa um acréscimo de ',Bv(need),' por mês.'));
      it.paras.push(segs('Caso prefira manter o orçamento atual, procure reduzir seus gastos mensais em aproximadamente ',Bp(need/pj12*100),'.'));
      if(need>room)it.notes.push({t:'Seu orçamento não pode passar da sua renda mensal. Hoje sobram '+brl(Math.max(0,room))+' para alocar; para aumentar '+brl(Math.round(need))+', seria preciso reduzir outra categoria em '+brl(Math.round(need-Math.max(0,room)))+'.'})}
     else if(anyA){const p=PJ.filter(q=>q.cls==='A');it.paras.push(segs('No longo prazo, o aporte de '+p.map(q=>q.c.n).join(', ')+' não cobre os gastos e despesas anuais. Considere aumentá-lo em ',Bv(-sumBy(p,q=>q.steady)),' por mês.'))}
     tmp.forEach(p=>{if(p.cls==='B')it.paras.push(segs('Não identificamos necessidade de aumentar permanentemente o aporte'+(one?'':' de '+p.c.n)+'. A redução atual da reserva está relacionada a parcelas que terminam em '+mn(p.parcEnd)+', e o saldo disponível deverá ser suficiente até lá.'));
      else if(p.cls==='C')it.paras.push(segs('Para '+(p.rows[p.neg]?'a despesa planejada de '+mn(p.rows[p.neg].m):'a despesa planejada')+(one?'':' em '+p.c.n)+', reserve ',Bv(p.need.x),' a mais por mês até lá (aumento temporário).'));
      else if(p.cls==='E')it.paras.push(segs('Faça um reforço temporário de ',Bv(p.need.once),(one?'':' em '+p.c.n)+' para atravessar o período até o fim dos compromissos. Não é preciso aumentar o aporte de forma permanente.'));
      else if(p.cls==='E0')it.paras.push(segs('Cubra a falta de ',Bv(-p.B0),' deste mês'+(one?'':' em '+p.c.n)+' quando o app pedir.'))});
     if(useEl&&O&&!O.base0&&!O.stable&&O.d>0&&O.same&&O.shInf>=70)it.paras.push(segs('A maior parte do aumento dos seus gastos está relacionada ao aumento dos preços. Seu padrão de consumo permaneceu relativamente estável.',need>0?' Para preservar esse padrão, considere reajustar seu aporte mensal em aproximadamente '+brl(Math.round(need))+'.':' Seu aporte atual já comporta esse aumento.'));
     else if(useEl&&O&&!O.base0&&O.real>=1&&!O.realStable)it.paras.push(need>0?segs('Seus gastos cresceram acima do aumento estimado dos preços. Antes de aumentar permanentemente seu aporte, vale verificar se houve alguma mudança nos seus hábitos de consumo. Caso pretenda retornar ao padrão anterior, procure reduzir seus gastos em aproximadamente ',Bv(O.rest),' mensais.'):segs('Seus gastos cresceram ',Bv(O.rest),' por mês acima do aumento estimado dos preços, mas seu aporte atual ainda comporta esse padrão. Se a mudança foi uma escolha, não é preciso fazer nada.'));
     // reduzir aporte: só em categorias sem cofrinho (cofrinho ligado = intenção de acumular)
     const risk=PJ.some(p=>p.neg>=0||p.B0<0||p.cls==='A'),NA=PJ.filter(p=>!p.c.auto),apNA=sumBy(NA,p=>p.c.vn),pjNA=sumBy(NA,p=>sumBy(p.rows.slice(0,12),r=>r.h+r.pa+r.pr+r.pl))/12,sobra=apNA-pjNA;
     if(!risk&&!anyA&&NA.length&&sobra>=Math.max(2000,apNA*0.1))it.paras.push(segs('Você reserva ',Bv(apNA),' mensalmente'+(NA.length<PJ.length?' em '+NA.map(p=>p.c.n).join(', '):'')+', mas seus gastos previstos são de aproximadamente ',Bv(pjNA),'. Considerando também seus compromissos futuros, existe a possibilidade de reduzir esse aporte em até ',Bv(sobra),' e direcionar o valor para outras prioridades.'));
     if(!it.paras.length)it.paras.push(segs('Seu planejamento está adequado ao seu comportamento de gastos atual. Os aportes previstos são suficientes para cobrir suas despesas habituais e seus compromissos futuros durante o período analisado. No momento, não identificamos necessidade de alteração.'));
     it.notes.push({t:'Recomendações apenas informativas: nenhum aporte ou reserva é alterado automaticamente.'})}}
   const acc=S.anAcc||{};
   const an={hdr,has,items:items.map(x=>({title:x.title,bulb:!!x.bulb,open:!!acc[x.key],rot:acc[x.key]?'rotate(180deg)':'none',rows:acc[x.key]?'1fr':'0fr',tog:()=>set({anAcc:Object.assign({},S.anAcc,{[x.key]:!(S.anAcc||{})[x.key]})}),
     paras:x.paras,table:x.table,hasTable:x.table.length>0,notes:x.notes,bar:x.bar||{w1:'0',w2:'0'},hasBar:!!x.bar,w:x.w||[],hasW:!!(x.w&&x.w.length),wt:x.wt||''}))};
   inf.an=an;inf.anPJ=PJ;inf.anO=O;inf.anV={ap,pj12,pjNoParc,corr12,hist12,bAvg,aAvg};
  }
  // saldo, folga e alerta
  const banks=S.banks.map(b=>{const bb=bankBal(S,b.id),rows=[['Saldo inicial',bb.ini],['Receitas recebidas',bb.rec],['Pix / débitos',-bb.deb]];if(bb.est)rows.push(['Estornos',bb.est]);rows.push(['Faturas de cartão pagas',-bb.fat]);
   bb.rows.forEach(a=>rows.push([(a.v>=0?'+ ':'− ')+a.d+' ('+ddmm(a.dt)+')',a.v]));
   return {add:()=>this.bAdj(b,1),sub:()=>this.bAdj(b,-1),edit:()=>this.editBank(b),n:b.n,tot:brl(bb.tot),neg:bb.tot<0,pos:bb.tot>=0,pays:S.pays.filter(p=>p.b===b.id&&p.act!==false).map(p=>p.n).join(', ')||'nenhuma forma ligada',rows:rows.map(r=>({l:r[0],v:brl(r[1])}))}});
  const AL=alertSt(S,DA),CV=AL.CV,lim=+S.alertPct,low=AL.pctW<lim;
  const fmtP=x=>x.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
  const cov={nec:brl(CV.P),folga:brl(CV.folga),pct:fmtP(CV.pct),pctW:fmtP(AL.pctW),lim:lim+'%',col:low?'#ff5a5a':'#22c55e',
   rows:[['Saldo atual nas instituições',CV.saldo],['− Reservas acumuladas (negativas contam zero)',-CV.R],['− Disponível ainda a gastar no mês'+(CV.pp?' (inclui '+brl(CV.ppD)+' de programados a pagar)':''),-CV.D],['− Faturas fechadas ainda não pagas',-CV.Fa],['− Fatura aberta (compras no cartão até hoje)',-CV.Fp]].concat(CV.Ce?[['− Parcelas futuras de compras estornadas (já cobertas pelo crédito na fatura)',-CV.Ce]]:[]).map(r=>({l:r[0],v:brl(r[1])})),
   ...(()=>{if(S.pg!=='saldo')return {};const hj=AL.hj,G='#22c55e',Rd='#ff5a5a',FF=AL.FF;
    const hjC=hj<0?Rd:G,hjT=hj<0?'Acima do orçamento: faltam '+brl(-hj):'Dentro do orçamento'+(hj>0?': sobram '+brl(hj)+' sem destino':'');
    const futC=FF.neg?Rd:G,futT=FF.neg?'Vai faltar dinheiro a partir de '+ml(FF.neg.m):'Saudável: os planos cabem em todos os meses';
    const worst=hj<0||FF.neg?Rd:G;
    return {col:worst,hjC,hjT,hjV:brl(Math.abs(hj)),hjL:hj<0?'Falta este mês':'Sobra este mês (sem destino)',futC,futT,redHj:hj<0,reb:()=>this.setState({rebOpen:true,rebV:{},rebSel:{}}),
     dica:hj<0?'Você prometeu mais do que tem. Reduza reservas para reequilibrar.':FF.neg?'Seus planos passam do que você vai receber. Reduza valores planejados, despesas anuais ou parcelas antes de '+ml(FF.neg.m)+'.':'Tudo certo: seus gastos e planos cabem no que você tem e vai receber.',
     rows:[['Dinheiro nos bancos',CV.saldo]].concat(AL.agV?[['+ Receitas ainda previstas este mês',AL.agV]]:[],[['− Reservas das categorias',-CV.R],['− Disponível ainda a gastar no mês',-CV.D],['− Faturas dos cartões',-(CV.Fa+CV.Fp)]],CV.Ce?[['− Parcelas já cobertas por estorno',-CV.Ce]]:[]).map(r=>({l:r[0],v:brl(r[1])})),
     futRows:FF.pv.map(r=>({m:ml(r.m),v:(r.folga<0?'falta ':'sobra ')+brl(Math.abs(r.folga)),c:r.folga<0?Rd:'#9aa8ba'})),
     resTxt:S.resMode==='pool'?'As reservas valem em conjunto (Config).':'A reserva de cada categoria só paga as despesas dela (Config).',
     detOn:!!S.covDet,detT:S.covDet?'Ocultar detalhes':'Ver detalhes',detTg:()=>this.setState({covDet:!S.covDet}),goProj:()=>this.setState({pg:'proj'})}})()};
  const agL=AL.ag.map(o=>({n:o.x.n,v:brl(o.v),q:ddmm(o.exp)+(o.k==='e'&&o.net!==o.v?' · '+brl(o.net)+' livres':'')}));
  const waitUntil=addDays(wS(S,M),15);
  // pop-ups (ordem: receitas → déficit → orçamento acima da renda → alerta → planejados vencidos)
  const P0=app&&(S.recEarly||S.rec)?this.recOcc(S):null,showRec=!!P0&&!S.modal;
  const CM=app?this.covModel(S):null,showCov=!!CM&&CM.defs.length>0&&!showRec&&(S.modal==='cov'||(!S.modal&&!S.covPend));
  const LD=app?lembDue(S):[],L0=LD[0],showLem=!!L0&&!S.modal&&!showRec&&!showCov;
  const RN=app?rnvDue(S)[0]:null,showRnv=!!RN&&!S.modal&&!showRec&&!showCov&&!showLem;
  const rnv=RN?{d:RN.d,v:brl(RN.v),c:cn(RN.c),fim:ml(RN.L1),opts:[...Array(36)].map((_,i)=>({v:String(RN.L1+1+i),n:ml(RN.L1+1+i)})),val:S.rnvL||String(RN.L1+12),
   ch:e=>{const v=e.target.value;this.setState({rnvL:v})},sim:()=>{if(!S.rnvL)this.state.rnvL=String(RN.L1+12);this.rnvOk(false)},nao:()=>this.rnvOk(true)}:{opts:[]};
  this._pergunta=showRec||showCov||showLem||showRnv;
  const over=allocN-rd,showPdef=app&&over>0&&!S.modal&&!showRec&&!showCov&&!showLem&&['lancar','padrao','rd','extras','xdist'].indexOf(pg)<0;
  // orçamento negativo neste mês: reequilibrar reduzindo reservas (dá para continuar negativo; volta a pedir no dia seguinte ou se piorar)
  const rebNeed=Math.max(0,-AL.hj),rebAcked=S.rebAck&&S.rebAck.d===S.today&&rebNeed<=S.rebAck.need;
  const showReb=app&&rebNeed>0&&(S.rebOpen||!rebAcked&&S.onbDt!==S.today)&&!S.modal&&!showRec&&!showCov&&!showLem&&!showPdef;
  const showAlert=app&&S.alertOn&&S.onbDt!==S.today&&!!AL.fut&&!showReb&&!S.modal&&!showRec&&!showCov&&!showLem&&!showPdef;
  const planDue=app?PO.find(o=>o.dt<S.today&&!(S.planSn&&S.planSn[o.k+o.x.id+(o.Y||'')]>=S.today)):null;
  const showPlan=!!planDue&&!S.modal&&!showRec&&!showCov&&!showLem&&!showPdef&&!showAlert&&!showReb&&pg!=='lancar';
  let covV={secs:[],falta:'',canGo:false,noGo:true,debt:false,debtTxt:'',cancel:false,title:''};
  if(showCov){const m=CM;const secs=m.defs.map(x=>{const c=catBy(S,x.c),tot=sumBy(m.srcs.map(s=>s.id).concat(['free']),s=>m.val(x.c,s)),f=x.need-tot;
    const mk=(src,n,capV)=>{const usedO=m.used(src)-m.val(x.c,src),left=capV-usedO,v=m.val(x.c,src),overC=m.used(src)>capV;let warn='';
     if(src!=='free'&&v>0){const sc=catBy(S,src);for(let mm=M;mm<M+18;mm++){if(proj(m.base,m.DA,sc,mm,-m.used(src))<0){warn='A reserva de '+sc.n+' ficará negativa em '+ml(mm)+'.';break}}}
     const sk=x.c+'|'+src,mc=!!(S.covSel&&S.covSel[sk]);
     return {n,avail:'disponível '+brl(Math.max(0,left)),mc:mc?'on':'',mT:(mc?'Desmarcar ':'Marcar ')+n+' para ceder valor',marca:()=>this.setState(s=>{const o=Object.assign({},s.covSel||{});if(o[sk])delete o[sk];else o[sk]=true;return {covSel:o}}),val:m.V[x.c+'|'+src]||'',ch:e=>this.covSet({[x.c+'|'+src]:e.target.value}),over:overC,warn,hasW:!!warn,bc:overC?'#ef4444':'#243142'}};
    const rows=m.srcs.map(s=>mk(s.id,s.n,m.DA[s.id].R)).concat([mk('free','Dinheiro livre',m.freeCap)]);
    const nm=rows.filter(r=>r.mc).length;
    return {n:c.n,need:brl(x.need),falta:brl(f),fcol:f===0?'#22c55e':'#f5b942',rows,maior:()=>this.covFill(x.c,'maior'),prop:()=>this.covFill(x.c,'prop'),
     sel:()=>this.covFill(x.c,'sel'),semSel:nm===0,selL:nm?'Proporcional entre as marcadas ('+nm+')':'Proporcional entre as marcadas',f}});
   const faltaT=sumBy(secs,s=>s.f),overAny=m.defs.length&&m.srcs.map(s=>s.id).concat(['free']).some(s=>m.used(s)>m.cap(s)),allExact=secs.every(s=>s.f===0);
   const debt=m.avail<m.need;
   covV={secs,falta:brl(faltaT),fcol:faltaT===0?'#22c55e':'#f5b942',canGo:allExact&&!overAny,noGo:!(allExact&&!overAny),debt,debtTxt:debt?'Suas reservas e seu dinheiro livre não cobrem '+brl(m.need-m.avail)+'. Esse valor é uma dívida real.':'',cancel:!!S.covPend,
    title:secs.length>1?'Cobrir déficits':'Cobrir déficit de '+secs[0].n,sub:S.covPend?'Este lançamento deixa a reserva negativa. Escolha agora de onde vem a diferença: o lançamento só é salvo junto com a cobertura.':'Um gasto automático (programado, parcela ou fatura) deixou a reserva negativa. Escolha de onde vem a diferença.'}}
  // lançar (igual ao Lança)
  const L=S.L,setL=o=>this.setState(s=>({L:Object.assign({},s.L,o)}));
  const pad=['1','2','3','4','5','6','7','8','9','mic','0','del'].map(k=>({k,num:k!=='mic'&&k!=='del',mic:k==='mic',del:k==='del',
   pd:()=>{if(k==='del'){clearTimeout(this._dl);this._dl=setTimeout(()=>{this._dlDone=true;setL({cents:0})},600)}},pu:()=>clearTimeout(this._dl),
   p:()=>{if(this._dlDone){this._dlDone=false;return}if(k==='mic'){set({modal:'voz'});return}setL({cents:k==='del'?Math.floor(L.cents/10):Math.min(L.cents*10+ +k,99999999)})}}));
  const rpad=['1','2','3','4','5','6','7','8','9','mic','0','del'].map(k=>({k,num:k!=='mic'&&k!=='del',mic:k==='mic',del:k==='del',
   p:()=>{if(k==='mic'){set({recCents:512000});this.toast('Ditado (simulação): “cinco mil cento e vinte”.');return}set({recCents:k==='del'?Math.floor(S.recCents/10):Math.min(S.recCents*10+ +k,99999999)})}}));
  const favs=S.favs.filter(id=>catBy(S,id)).map(id=>{const c=catBy(S,id);return {n:c.n,sel:L.c===id&&!L.other?'sel':'',meta:brl(DL[id].D),p:()=>setL({c:id,other:false})}});
  const othersBase=FL.filter(c=>S.favs.indexOf(c.id)<0);
  const oRow=c=>({n:c.n,sel:L.c===c.id&&L.other?'sel':'',meta:brl(DL[c.id].D),p:()=>setL({c:c.id,other:true})});
  const q=(L.q||'').toLowerCase(),grouped=S.ordOut==='padrao'&&!q;
  let oFlat=othersBase.filter(c=>c.n.toLowerCase().indexOf(q)>=0);
  if(S.ordOut==='alfa')oFlat=oFlat.slice().sort((a,b)=>a.n.localeCompare(b.n,'pt-BR'));
  if(S.ordOut==='recentes')oFlat=oFlat.slice().sort((a,b)=>{const ia=S.recent.indexOf(a.id),ib=S.recent.indexOf(b.id);return (ia<0?1e4:ia)-(ib<0?1e4:ib)});
  const oGroups=grouped?LAY.map(e=>{const cs=(e.g?e.cats:[e.c]).filter(c=>S.favs.indexOf(c.id)<0);if(!cs.length)return null;const id=e.g?e.g.id:null,open=id?S.openL[id]!==false:true;
   return {hasH:!!e.g,h:e.g?e.g.n:'',open,show:open,chev:open?'rotate(90deg)':'none',tog:()=>this.up(s=>{s.openL[id]=s.openL[id]===false}),cs:cs.map(oRow)}}).filter(Boolean):[{hasH:false,show:true,cs:oFlat.map(oRow)}];
  const lPays=S.pays.filter(p=>p.act!==false).map(p=>({n:p.n,sel:L.f===p.id?'sel':'',col:pc(p.id),p:()=>setL({f:p.id})}));
  const lCards=cards(S).map(p=>({n:p.n,sel:(L.card||cards(S)[0].id)===p.id?'sel':'',col:pc(p.id),p:()=>setL({card:p.id})}));
  const quick=[2,3,4,5,6,10,12].map(k=>({l:k+'x',a:L.np===k?'#3ee0d0':'#243142',ac:L.np===k?'#3ee0d0':'#e8eef6',p:()=>setL({np:k})}));
  const canGo=L.cents>0&&!!L.c&&(L.parc?!!L.desc.trim()&&cards(S).length>0:!!L.f);
  const dtMin=wS(S,M-1),lDt=L.dt||S.today,lPrev=mOf(S,lDt)<M;
  const tog=(on)=>({bg:on?'#3ee0d0':'#243142',k:on?'19px':'3px',kc:on?'#0a0e14':'#e8eef6',bc:on?'#3ee0d0':'#243142',c:on?'#3ee0d0':'#e8eef6'});
  let lc={ws:[],w1:{opts:[]},w2:{}};if(S.modal==='lconf'&&L.c){const c=catBy(S,L.c),d=DA[L.c],v=L.cents,cat=c.n.toUpperCase(),ws=[];
   if(!L.parc&&!L.est){const base=lPrev?0:DL[L.c].D,cm=DL[L.c].p;if(v>base){const fr=v-base,rr=Math.max(0,d.R);
     ws.push(lPrev?'Compra do mês anterior: '+brl(v)+' sai da reserva da categoria'+(fr>rr?' e '+brl(fr-rr)+' precisará ser coberto por outras reservas ou pelo dinheiro livre (você escolhe a seguir).':'.'):
      (cm&&v<=d.D?'Este mês já tem '+brl(cm)+' comprometidos em parcelas e programados ainda a cobrar. ':'')+(rr>=fr?'Valor acima do disponível no mês: '+brl(fr)+' sairá da reserva da categoria.':'Valor acima do disponível e da reserva da categoria: '+brl(fr-rr)+' precisará ser coberto por outras reservas ou pelo dinheiro livre (você escolhe a seguir).'))}}
   let w1=null,w2=null;
   if(L.parc){const card=L.card||(cards(S)[0]||{}).id,ex={id:'tmp',c:L.c,card,v,n:L.np,dt:S.today,d:L.desc},lastM=mOf(S,addMonths(S.today,L.np-1));
    let from=null,amt=0;for(let m=M+1;m<=lastM;m++){const o=progMonth(S,c.id,m)+parcMonth(S,c.id,m,[ex])+plannedAt(S,c.id,m,PO);if(o>c.vn){from=m;amt=o;break}}
    if(from!=null){let minR=Infinity,parcOnly=false;for(let m=M;m<=lastM;m++)minR=Math.min(minR,proj(S,DA,c,m,0,[ex],PO));
     for(let m=M+1;m<=lastM;m++){const pa=parcMonth(S,c.id,m,[ex]);if(pa>c.vn||progMonth(S,c.id,m)+plannedAt(S,c.id,m,PO)<=c.vn)parcOnly=true}
     w1={t:'Atenção: esta compra aperta o orçamento de '+c.n,b:'A partir de '+ml(from)+', as parcelas e os programados de '+c.n+' somam '+brl(amt)+' por mês, acima do valor mensal de '+brl(c.vn)+'. A diferença de '+brl(amt-c.vn)+' sairá da reserva da categoria e, se ela não bastar, de outras reservas que você escolher.',
      opts:['aumentar o valor mensal de '+c.n+' em Padrão;'].concat(parcOnly&&minR<0?['transferir '+brl(-minR)+' de outra reserva para '+c.n+', o que cobre a diferença até a última parcela, em '+ml(lastM)+';']:[]).concat(['ou reduzir a compra.']).map(t=>({t}))}}
    const pv=previsao(S,DA,[ex]).filter(r=>r.m<=lastM),neg=pv.find(r=>r.saldo<0);
    if(neg)w2={t:'Atenção: esta compra deixa seu saldo projetado negativo',b:'Com estas parcelas, o saldo previsto fica negativo em '+ml(neg.m)+' ('+brl(neg.saldo)+'). Seu cartão aceita a compra, mas sua renda prevista não cobre todos os compromissos até a última parcela.'}}
   lc={parc:L.parc,av:!L.parc&&!L.est,est:L.est,v:brl(v),cat,np:L.np+'X',desc:(L.desc||'').toUpperCase(),pay:pn(L.f),pcol:pc(L.f),card:cards(S).length>1?' no '+pn(L.card||cards(S)[0].id):'',
    dtTxt:lDt!==S.today?' com data de '+ddmm(lDt)+(lPrev?' (mês anterior)':''):'',ws:ws.map(t=>({t})),hasW:ws.length>0,w1:w1||{opts:[]},hasW1:!!w1,w2:w2||{},hasW2:!!w2,anyW:!!(w1||w2),noW:!(w1||w2),D:brl(d.D),R:brl(d.R),
    estNote:L.est?(lPrev?'O valor volta para a reserva da categoria, pelo mesmo caminho do pagamento.':'O valor volta para o disponível da categoria, pelo mesmo caminho do pagamento.'):''}}
  // lembrete de pagamento
  const lem=L0?{n:L0.c.n,quando:L0.dt===S.today?'Hoje é dia de pagar':'Estava previsto para '+ddmm(L0.dt)+' o pagamento de',kind:'Lembrete mensal · dia '+L0.c.lemb.dia,mais:LD.length>1?'Mais '+(LD.length-1)+' lembrete(s) depois deste.':''}:{};
  const lemAns=k=>{if(!L0)return;const key=L0.c.id+':'+L0.L;this.up(s=>{s.lsn=s.lsn||{};s.lpg=s.lpg||{};
    if(k==='pago'){s.lpg[key]=true;delete s.lsn[key]}else if(k==='amanha')s.lsn[key]=addDays(s.today,1);else s.lsn[key]='ok'});
   this.toast(k==='pago'?'“'+L0.c.n+'” marcada como paga neste mês.':k==='amanha'?'Vou lembrar de novo amanhã.':'Certo. A bolinha de “'+L0.c.n+'” continua desmarcada no Plano $.')};
  // recebimento
  const rec=P0?{early:!!S.recEarly,n:P0.x.n,v:brl(P0.v),when:'previsto para '+ddmm(P0.exp)+(S.recEarly&&mOf(S,P0.dt)>M0(S)?' · conta no orçamento de '+ml(mOf(S,P0.dt)):''),kind:P0.k==='f'?'Receita mensal':'Receita anual',isF:P0.k==='f',dest:P0.k==='e'&&xDest(P0.x)?brl(xDest(P0.x))+' já distribuídos irão para as categorias.':'',hasDest:P0.k==='e'&&xDest(P0.x)>0}:{};
  const RD=S.redist,redist=RD?{v:brl(RD.v),rows:Object.keys(RD.vals).map(c=>({n:cn(c),val:RD.vals[c],ch:e=>{const v=e.target.value;this.setState(s=>({redist:Object.assign({},s.redist,{vals:Object.assign({},s.redist.vals,{[c]:v})})}))}})),
   rest:brl(RD.v-sumBy(Object.keys(RD.vals),c=>toC(RD.vals[c]))),bad:RD.v-sumBy(Object.keys(RD.vals),c=>toC(RD.vals[c]))<0}:{rows:[]};
  // formulário
  const F=S.form,form=F?{title:F.title,note:F.note,hasNote:!!F.note,err:F.err||'',hasErr:!!F.err,fields:F.fields.filter(f=>{if(!f.when)return true;const w=f.when.split('=');return w.length>1?(F.data[w[0]]||'rs')===w[1]:!!F.data[f.when]}).map(f=>({l:f.l,calc:f.t==='calc',calcTxt:f.t==='calc'?(()=>{const p=numPct(F.data.pct),es=esperadoMes(S,M),rc=recebidoMes(S,M);return p>0&&p<=100?'Planejado (Padrão): '+brl(Math.round(es*p/100))+' = '+pctTxt(p)+' de '+brl(es)+' esperados em '+ml(M)+'. Valor real do mês: começa em zero e cresce a cada recebimento ('+pctTxt(p)+' de '+brl(rc)+' já recebidos = '+brl(Math.round(rc*p/100))+'). Passa a valer na próxima virada.':'Digite a porcentagem (ex.: 10 ou 12,5). Receitas esperadas em '+ml(M)+': '+brl(es)+'.'})():'',val:F.data[f.k]==null?'':F.data[f.k],txt:f.t==='text'||f.t==='num'||f.t==='date',sel:f.t==='sel',dot:f.t==='dot',it:f.t==='date'?'date':'text',im:f.t==='num'?'decimal':'text',o:f.o||[],on:F.data[f.k]?'on':'',
   ch:e=>{const v=e.target.value;this.setState(s=>({form:Object.assign({},s.form,{err:'',data:Object.assign({},s.form.data,{[f.k]:v})})}))},
   tg:()=>this.setState(s=>({form:Object.assign({},s.form,{data:Object.assign({},s.form.data,{[f.k]:!s.form.data[f.k]})})}))}))}:{fields:[]};
  const pick=S.modal==='pick'?S.cats.filter(c=>!c.g||!S.genres.some(g=>g.id===c.g)).map(c=>({n:c.n,cur:'sem gênero',p:()=>{this.up(s=>{catBy(s,c.id).g=s.pickG});this.toast('“'+c.n+'” associada.')}})):[];
  // primeiro acesso
  const ST=['Boas-vindas','Receitas mensais','Categorias e gêneros','Virada do mês','Instituições e cartões','Reservas e gastos do mês','Despesas anuais'],NS=ST.length;
  const updF=(id,o)=>this.up(s=>{Object.assign(s.fontes.find(q=>q.id===id),o)});
  const obF=S.fontes.filter(f=>f.act!==false).map(f=>({n:f.n,v:f.vs!=null?f.vs:cStr(f.v),dia:String(f.dia),got:f.got0?'on':'',
   sn:e=>updF(f.id,{n:e.target.value}),sv:e=>{const v=e.target.value;updF(f.id,{vs:v,v:toC(v)})},sd:e=>updF(f.id,{dia:Math.min(31,Math.max(1,+e.target.value||1))}),tg:()=>updF(f.id,{got0:!f.got0}),
   del:()=>this.up(s=>{s.fontes=s.fontes.filter(x=>x.id!==f.id)})}));
  const obB=S.banks.map(b=>({n:b.n,v:b.i0,sn:e=>{const v=e.target.value;this.up(s=>{s.banks.find(q=>q.id===b.id).n=v})},sv:e=>{const v=e.target.value;this.up(s=>{s.banks.find(q=>q.id===b.id).i0=v})},del:()=>this.up(s=>{s.banks=s.banks.filter(x=>x.id!==b.id)})}));
  const updC=(id,o)=>this.up(s=>{Object.assign(s.pays.find(q=>q.id===id),o)});
  const obC=allCards(S).map(cd=>({n:cd.n,fech:String(cd.fech),venc:String(cd.venc),b:cd.b,fa:cd.fa0||'0',fo:cd.fo0||'0',sf:e=>updC(cd.id,{fech:+e.target.value}),sv:e=>updC(cd.id,{venc:+e.target.value}),sb:e=>updC(cd.id,{b:e.target.value}),sa:e=>{const v=e.target.value;updC(cd.id,{fa0:v})},so:e=>{const v=e.target.value;updC(cd.id,{fo0:v})}}));
  const iaOb=S.ia.slice().sort((a,b)=>a.dt.slice(5)<b.dt.slice(5)?-1:a.dt.slice(5)>b.dt.slice(5)?1:0).map(x=>({d:x.d,v:brl(x.v),meta:(catBy(S,x.c)||{n:'—'}).n+' · '+ddmm(x.dt)+' · '+(x.p>1?x.p+'x de '+brl(Math.floor(x.v/x.p)):'à vista')+(x.once?' · só este ano':' · todo ano'),edit:()=>this.editPlan('ia',x),del:()=>this.del('ia',x.id,'a despesa anual “'+x.d+'”')}));
  const days31=[...Array(31)].map((_,i)=>({v:String(i+1),n:'Dia '+(i+1)}));
  const obSumR=sumBy(S.cats,c=>toC(c.r0)),obSumB=sumBy(S.banks,b=>toC(b.i0));
  const is=k=>!onb&&pg===k;

  const PL=S.plat,AD=PL.snap||{U:[],A:[]},hojeT=S.today;
  const pset=o=>this.up(s=>Object.assign(s.plat,o));
  const famRows=PL.fams.map(f=>{const inv=f.st==='convite',exp=inv&&invExp(f,hojeT),open=!!PL.open[f.id];
   const lastF=PL.log.filter(l=>l.f===f.id).map(l=>l.t).sort().pop();
   return {n:inv?'Convite para '+f.inv.e:f.n,inv,act:!inv,
    st:inv?(exp?'Convite expirado':'Convite enviado em '+ddmm(f.inv.dt)+' · vale '+INV_DIAS+' dias'):f.st==='ativa'?'Ativa':'Suspensa',
    stc:inv?(exp?'#ff5a5a':'#f5b942'):f.st==='ativa'?'#22c55e':'#ff5a5a',
    sub:inv?'O titular cria a conta, dá nome à família e convida os membros.':f.mem.length+' membro(s) · titular: '+f.mem.filter(m=>m.papel==='titular').map(m=>m.e).join(', ')+' · último acesso: '+(lastF?fmtT(lastF):'—'),
    own:!!f.own,susp:f.st==='suspensa',suspL:f.st==='ativa'?'Suspender':'Reativar',open,chev:open?'rotate(180deg)':'none',
    tog:()=>pset({open:Object.assign({},PL.open,{[f.id]:!open})}),
    doSusp:()=>this.pd(P=>platSusp(P,f.id),f.st==='ativa'?'Família suspensa: o acesso de todos os membros foi bloqueado na hora.':'Família reativada.'),
    doDel:()=>{if(f.own)return this.toast('Você não pode excluir a própria família por aqui.');pset({del:f.id})},
    accept:()=>this.pd(P=>platAccept(P,f.id,hojeT),'Convite aceito: a família foi criada com o titular.'),
    resend:()=>this.pd(P=>{platResend(P,f.id,hojeT)},'Convite reenviado. Vale por mais '+INV_DIAS+' dias.'),
    cancel:()=>this.pd(P=>{platCancel(P,f.id)},'Convite cancelado.'),
    mem:f.mem.map(m=>{const ul=PL.log.filter(l=>l.e===m.e).map(l=>l.t).sort().pop();return {n:m.n+(m.me?' (você)':''),e:m.e,papel:PAPEL_N[m.papel]+(m.pend?' · convite pendente':''),ult:ul?fmtT(ul):'—',canRem:!m.me,
     rem:()=>this.pd(P=>memRem(P,f.id,m.e),'Membro removido: o acesso dele foi encerrado.')}})}});
  const delF=PL.del&&famOf(PL,PL.del);
  const shU=AD.U.map(x=>Object.assign({},x,{q:String(x.q)})),shAall=AD.A,shA=PL.more?shAall:shAall.slice(0,25);
  const own=PL.fams.find(f=>f.own),meM=own.mem.find(m=>m.me),iTit=meM&&meM.papel==='titular';
  const famMem=own.mem.map(m=>({n:m.n+(m.me?' (você)':''),e:m.e,papel:m.papel,pend:!!m.pend,pTxt:m.pend?'Convite enviado · aguardando o cadastro':PAPEL_TXT[m.papel],canRem:iTit&&!m.me,canEd:iTit&&!m.pend,
   setP:e=>this.pd(P=>memRole(P,own.id,m.e,e.target.value),'Papel atualizado.'),
   rem:()=>this.pd(P=>memRem(P,own.id,m.e),'Membro removido: o acesso dele foi encerrado.'),
   accept:()=>this.pd(P=>memAccept(P,own.id,m.e,hojeT),'Convite aceito: '+m.n+' já pode entrar com o próprio e-mail e senha.')}));
  return {
   frameH:this.props.frameH??'100vh',
   pmove:e=>{if(this._rz){const r=this._rz,w=Math.max(28,Math.round(r.w+e.clientX-r.x));if(w!==this.state.colW[r.k][r.i])this.setState(s=>{const cw=Object.assign({},s.colW);cw[r.k]=cw[r.k].slice();cw[r.k][r.i]=w;return {colW:cw}});return}
    if(this.state.drag){const el=document.elementFromPoint(e.clientX,e.clientY),t=el&&el.closest&&el.closest('[data-k]'),k=t&&t.getAttribute('data-k');if(k&&k!==this.state.over)this.setState({over:k})}},
   pup:()=>{if(this._rz){this._rz=null;return}if(this.state.drag)this.drop(this.state.over)},
   onb,app,stepNo:'Passo '+(S.step+1)+' de '+NS,
   s0:S.step===0,s1:S.step===1,s2:S.step===2,s3:S.step===3,s4:S.step===4,s5:S.step===5,s6:S.step===6,notS0:S.step>0,
   dots:ST.map((_,i)=>({c:i<=S.step?'#3ee0d0':'#243142'})),
   next:()=>{if(S.step>=2&&falta<0){if(S.step!==2)set({step:2});return this.toast('O orçamento está '+brl(-falta)+' acima da renda mensal. Reduza as categorias para continuar.')}if(S.step<NS-1)set({step:S.step+1});else this.finishOnb(false)},obForce:()=>this.finishOnb(true),mObWarn:S.modal==='obwarn',obWarnTxt:'Suas reservas somam '+brl(obSumR)+', mais que o saldo nas instituições ('+brl(obSumB)+'). Revise antes de concluir.',
   obRB:'Reservas: '+brl(obSumR)+' · saldo nas instituições: '+brl(obSumB),obRBcol:obSumR>obSumB?'#ff5a5a':'#8696aa',
   back:()=>set({step:Math.max(0,S.step-1)}),skip:()=>{this.setState(Object.assign(seed(),{scr:'app',onbDt:S.today,today:S.today,rec:true,alertOn:true,pdefOn:true}));this.toast('Usando a configuração de exemplo. Você pode ajustar tudo depois.')},
   nextL:S.step===NS-1?'Concluir':'Avançar',obF,obB,obC,addF:()=>this.up(s=>{s.fontes.push({id:uid('f'),n:'Nova receita',v:0,dia:10,b:s.banks[0]&&s.banks[0].id,ask:true,L0:M,got0:false})}),
   addB:()=>this.up(s=>{s.banks.push({id:uid('b'),n:'Nova instituição',i0:'0'})}),bankOpts:this.bankOpts(S),days31,
   iaOb,iaObNone:!S.ia.length,newIaOb:()=>this.editPlan('ia',null),vir:String(S.vir),setVir:e=>set({vir:+e.target.value}),virNv:String(S.virN!=null?S.virN:S.vir),setVirN:e=>{const v=+e.target.value;set({virN:v===S.vir?null:v});this.toast(v===S.vir?'Sem mudança no dia de virada.':'O novo dia de virada ('+v+') passa a valer na próxima virada, em '+ddmm(wS(S,M+1))+'.')},virNote:S.virN!=null?'Mudança agendada: a partir da próxima virada ('+ddmm(wS(S,M+1))+'), o mês passa a virar no dia '+S.virN+'. O mês de transição termina na data do novo dia que deixa esse mês mais perto de 30 dias; os registros anteriores não mudam de mês.':'Uma mudança passa a valer na próxima virada ('+ddmm(wS(S,M+1))+'); os registros anteriores não mudam de mês.',
   fonteTot:brl(rd),falta:brl(Math.abs(falta)),faltaCol:falta<0?'#ff5a5a':falta===0?'#22c55e':'#f5b942',faltaL:falta<0?'Acima da renda':'Falta alocar',faltaNeg:falta<0,faltaMsg:falta<0?'Reduza as categorias em '+brl(-falta)+' para o orçamento caber na renda.':'',
   showFalta:(onb&&S.step===2)||is('padrao'),
   month:ml(M),virL:'vira dia '+S.vir,today:'hoje '+ddmm(S.today),
   nav,row,hasRow:row.length>0,title:P.t,hasUp:!!P.up,upL:P.up?'‹ '+PG[P.up].t:'',goUp:()=>set({pg:P.up}),isTop:!P.up,
   tLancar:is('lancar'),tPadrao:is('padrao'),tSaldo:is('saldo'),tConfig:is('config'),tAdmin:is('admin'),pRat:is('rat'),pHist:is('hist'),goHist:()=>set({pg:'hist'}),...(()=>{if(!is('hist'))return {hist:[],histNone:false};
    // lançamentos feitos no app (têm hora): compras e estornos dos últimos 60 dias, do mais recente ao mais antigo
    const lim=addDays(S.today,-60),pad=n=>String(n).padStart(2,'0'),hm=ts=>{const d=new Date(ts);return pad(d.getHours())+':'+pad(d.getMinutes())};
    const P=S.parcs,L=S.led.filter(e=>e.ts>0&&(e.t==='buy'||e.t==='est')&&e.dt>=lim&&!e.aj).sort((a,b)=>b.ts-a.ts);
    const hist=L.map(e=>{const pp=e.parc?P.find(x=>x.id===e.parc):null,est=e.t==='est',f=e.f||e.card;
     return {d:pp?pp.d:e.d,c:cn(e.c),v:(est?'+ ':'')+brl(pp?pp.v:e.v),vc:est?'#22c55e':'',parc:pp?pp.n+'x de '+brl(Math.floor(pp.v/pp.n)):'',hasParc:!!pp,est,
      dt:ddmm(e.dt)+'/'+e.dt.slice(2,4),hr:hm(e.ts),f:f?pn(f):'—',fc:f?pc(f):'#8696aa'}});
    return {hist,histNone:!hist.length}})(),
   pHome:is('plano'),pRd:is('rd'),pExtras:is('extras'),pX:is('xdist'),pParc:is('parc'),pProg:is('prog'),
   pCred:is('cred'),pRes:is('reserva'),pFut:is('futuro'),pGp:is('gp'),pProj:is('proj'),pIa:is('ia'),pGraf:is('graf'),pInf:is('inflacao'),pPat:is('patrimonio'),...(is('patrimonio')?this.patView(S):{}),inf,
   groups,allD:kk(sumBy(S.cats,c=>DL[c.id].D)),allR:kk(sumBy(S.cats,c=>DA[c.id].R)),allP:kk(sumBy(S.cats,c=>c.v)),
   tPlano:tpl('plano'),hPlano:hdr('plano',['Categoria','D','R','P']),
   newGenre:()=>this.editGenre(null),newCat:()=>this.editCat(null),
   fontes,newFonte:()=>this.editFonte(null),rendaTxt:'inclui '+brl(rd-sumBy(S.fontes.filter(f=>f.act!==false),f=>f.v))+'/mês das receitas anuais não destinadas (÷ 12)',
   extras,newExtra:()=>this.editExtra(null),xN:X?X.n:'',xV:X?brl(X.v):'',xRest:brl(xRest),xCol:xRest<0?'#ff5a5a':xRest===0?'#22c55e':'#f5b942',xBad:xRest<0,xDate:X?'todo ano em '+X.md.slice(3)+'/'+X.md.slice(0,2)+' · vai para as categorias quando o recebimento for confirmado':'',
   xSave:()=>{if(xRest<0)return this.toast('A soma passa do valor da receita. Reduza antes de salvar.');
    {const T=clone(S),e=T.extras.find(q=>q.id===S.xid),d={};Object.keys(S.xd||{}).forEach(c=>{const v=toC(S.xd[c]);if(v>0)d[c]=v});e.dest=d;const r2=renda(T);
     if(r2<allocN&&r2<rd)return this.setState({modal:'warn',warnTxt:'Destinar esse valor reduz sua renda mensal considerada para '+brl(r2)+', abaixo do orçamento ('+brl(allocN)+'). Destine menos ou reduza antes as categorias no Padrão.'})}this.up(s=>{const e=s.extras.find(q=>q.id===s.xid),d={};Object.keys(s.xd||{}).forEach(c=>{const v=toC(s.xd[c]);if(v>0)d[c]=v});e.dest=d;s.pg='extras'});this.toast('Distribuição salva.')},
   parcs:S.aglParc?parcsAg:parcs,aglParcOn:S.aglParc?'on':'',togAglParc:()=>set({aglParc:!S.aglParc}),notAglParc:!S.aglParc,newParc:()=>this.newParc(),parcTot:brl(sumBy(parcAct,x=>x.cur)),tParc:tpl('parc',118),hParc:hdr('parc',['Categoria','Parcela','Últ.','Descrição','Rest.']),
   progs:S.aglProg?progsAg:progs,aglProgOn:S.aglProg?'on':'',togAglProg:()=>set({aglProg:!S.aglProg}),notAglProg:!S.aglProg,newProg:()=>this.editProg(null),progTot:brl(sumBy(progA,p=>p.v)),tProg:tpl('prog',64),hProg:hdr('prog',['Categoria','Descrição','Dia','Valor','Forma']),
   cred,credTot:brl(credTot),credHead,fatAnt:brl(fatAnt),fatSt,cardTabs,multiCard:CDS.length>1,
   ordL:S.credDesc?'Mais recentes primeiro':'Mais antigos primeiro',togOrd:()=>set({credDesc:!S.credDesc}),aglOn:S.aglut?'on':'',togAgl:()=>set({aglut:!S.aglut}),tCred:tpl('cred'),hCred:hdr('cred',['Data','Categoria · descrição','Valor']),
   resTot:brl(sumBy(S.cats,c=>DA[c.id].R)),
   futAuto:brl(futAuto),fMonth:String(S.fM%12),fYear:String(Math.floor(S.fM/12)),months,years,
   setFM:e=>set({fM:Math.max(M,Math.floor(S.fM/12)*12+ +e.target.value)}),setFY:e=>set({fM:Math.max(M,+e.target.value*12+S.fM%12)}),fLabel:'fim de '+MNM[S.fM%12]+' de '+Math.floor(S.fM/12),
   gp:plan('gp'),ia:plan('ia').concat(S.ia.filter(x=>x.done&&x.done[Yv]).sort((a,b)=>a.dt.slice(5)<b.dt.slice(5)?-1:1).map(x=>({pend:false,feito:true,d:x.d+' '+Yv,c:cn(x.c),v:brl(x.v),pp:x.p+'x de '+brl(Math.floor(x.v/Math.max(1,x.p))),dt:ddmm(x.dt)+'/'+String(Yv).slice(2),f:pn(x.f),fc:pc(x.f),ini:'realizada em '+Yv+(x.once?'':' · repete todo ano'),real:()=>{},edit:()=>this.editPlan('ia',x),del:()=>this.del('ia',x.id,'a despesa anual “'+x.d+'” (deixa de repetir; o que já foi realizado continua no histórico)')}))),iaAno:String(Yv),newGp:()=>this.editPlan('gp',null),newIa:()=>this.editPlan('ia',null),prev,tProj:tpl('proj'),hProj:hdr('proj',['Mês','Custos previstos','Total acumulado','Saldo']),
   gOpts,gLabel,grafOpen:S.grafOpen,togGraf:()=>set({grafOpen:!S.grafOpen}),gClear:()=>set({graf:{}}),gr,
   banks,saldoTot:brl(CV.saldo),saldoNeg:CV.saldo<0,saldoPos:CV.saldo>=0,cov,covLow:low,
   agL,hasAg:agL.length>0,agTot:brl(sumBy(AL.ag,o=>o.v)),agWait:AL.wait,agLate:!AL.wait,waitTxt:'Até '+ddmm(addDays(waitUntil,-1))+' (15 dias após a virada) o alerta espera a confirmação de todas as receitas do mês.',lateTxt:'Desde '+ddmm(waitUntil)+' o alerta não espera mais: a porcentagem considera o que sobra mais as receitas ainda previstas para este mês.',
   amt:(L.cents/100).toLocaleString('pt-BR',{minimumFractionDigits:2}),pad,
   tgP:tog(L.parc),tgE:tog(L.est),togParc:()=>setL({parc:!L.parc,est:false}),togEst:()=>setL({est:!L.est,parc:false}),isParc:L.parc,notParc:!L.parc,np:L.np+'x',quick,showEst:!L.parc,showParcT:!L.est,
   multiCardL:L.parc&&cards(S).length>1,lCards,
   lDt,dtMin,dtMax:S.today,setDt:e=>{const v=e.target.value;if(v&&(v<dtMin||v>S.today))return this.toast('Escolha uma data entre '+ddmm(dtMin)+' e hoje.');setL({dt:v})},dtNote:lPrev?'Mês anterior: '+(L.est?'o estorno volta para a reserva da categoria.':'o valor sai da reserva da categoria e entra na fatura daquele período.'):'',hasDtNote:lPrev,
   npm:()=>setL({np:Math.max(2,L.np-1)}),npp:()=>setL({np:Math.min(48,L.np+1)}),desc:L.desc,setDesc:e=>setL({desc:e.target.value}),
   favs,oSel:L.other?'sel':'',oMeta:L.other&&L.c?cn(L.c):'',togOther:()=>{const o=!L.other,fv=!!L.c&&S.favs.indexOf(L.c)>=0;setL({other:o,c:o===fv?null:L.c})},showOther:L.other,
   oq:L.q,setOq:e=>setL({q:e.target.value}),oGroups,
   lPays,noGo:!canGo,lancar:()=>this.lancar(),lc,mLconf:S.modal==='lconf',lSim:()=>this.lancarOk(),lNao:()=>set({modal:null}),goLabel:L.est?'Lançar estorno':'Lançar',
   mDup:S.modal==='dup',dupTxt:'Lançamento igual há '+(S.dupS||0)+' segundos. Lançar mesmo assim?',dupYes:()=>set({modal:'lconf'}),
   mVoz:S.modal==='voz',vozOk:()=>{setL({cents:4590});set({modal:null})},
   whereM:ml(M),whereN:MNM[(M%12+12)%12]+' · de '+ddmm(wS(S,M))+' a '+ddmm(wE(S,M)),
   banksCfg:S.banks.map(b=>({n:b.n,pays:S.pays.filter(p=>p.b===b.id&&p.act!==false).map(p=>p.n).join(', ')||'—',edit:()=>this.editBank(b),del:()=>this.del('banks',b.id,'a instituição “'+b.n+'”')})),newBank:()=>this.editBank(null),
   paysCfg:S.pays.filter(p=>p.act!==false).map(p=>({n:p.n,meta:p.cred?'Crédito · fecha dia '+p.fech+' · vence dia '+p.venc+(p.fechN!=null||p.vencN!=null?' (na próxima virada: fecha '+(p.fechN!=null?p.fechN:p.fech)+', vence '+(p.vencN!=null?p.vencN:p.venc)+')':'')+' · paga por '+bn(p.b):'Débito imediato em '+bn(p.b),col:pc(p.id),edit:()=>this.editPay(p),del:()=>this.del('pays',p.id,'a forma de pagamento “'+p.n+'”')})),newPay:()=>this.editPay(null),
   ordP:[['venc','Última parcela mais próxima'],['asc','Valor da parcela · crescente'],['desc','Valor da parcela · decrescente'],['cat','Categoria (ordem do Padrão)']].map(o=>({l:o[1],on:S.ordParc===o[0]?'on':'',p:()=>set({ordParc:o[0]})})),
   ordG:[['venc','Próximo dia de pagamento'],['asc','Valor · crescente'],['desc','Valor · decrescente'],['cat','Categoria (ordem do Padrão)']].map(o=>({l:o[1],on:S.ordProg===o[0]?'on':'',p:()=>set({ordProg:o[0]})})),
   ordO:[['padrao','Mesma ordem do Padrão (com gêneros)'],['alfa','Ordem alfabética'],['recentes','Usadas mais recentemente']].map(o=>({l:o[1],on:S.ordOut===o[0]?'on':'',p:()=>set({ordOut:o[0]})})),
   favCount:S.favs.length+' de 5 escolhidas — aparecem primeiro na tela de lançamento.',
   favList:FL.map(c=>{const on=S.favs.indexOf(c.id)>=0;return {n:c.n,on:on?'on':'',p:()=>this.up(s=>{if(on)s.favs=s.favs.filter(x=>x!==c.id);else if(s.favs.length<5)s.favs.push(c.id)})}}),
   favOpen:!!S.favOpen,togFav:()=>set({favOpen:!S.favOpen}),
   alertPct:String(S.alertPct),setAlert:e=>set({alertPct:e.target.value}),
   resCat:S.resMode!=='pool'?'on':'',resPool:S.resMode==='pool'?'on':'',setResCat:()=>this.up(s=>{s.resMode='cat'}),setResPool:()=>this.up(s=>{s.resMode='pool'}),
   redo:()=>set({scr:'onb',step:0}),adv1:()=>this.advance(1),adv7:()=>this.advance(7),demoDate:'Data simulada: '+ddmm(S.today)+'/'+S.today.slice(0,4)+' · mês '+ml(M),
   plat:{newE:PL.newE,setNewE:e=>pset({newE:e.target.value}),invite:()=>this.pd(P=>platInvite(P,PL.newE,hojeT),'Convite enviado para '+(PL.newE||'').trim().toLowerCase()+'. Vale por '+INV_DIAS+' dias.'),
    fams:famRows,nAtivas:PL.fams.filter(f=>f.st==='ativa').length+' ativa(s) · '+PL.fams.filter(f=>f.st==='suspensa').length+' suspensa(s) · '+PL.fams.filter(f=>f.st==='convite').length+' convite(s)',
    mDel:!!delF,delN:delF?delF.n:'',delOk:()=>{const id=PL.del;this.pd(P=>{const e=platDel(P,id);P.del=null;return e},'Família excluída: dados, contas e registros de acesso apagados.')},delNo:()=>pset({del:null}),
    tabU:PL.tab==='u',tabA:PL.tab==='a',tUc:PL.tab==='u'?'on':'',tAc:PL.tab==='a'?'on':'',goU:()=>pset({tab:'u'}),goA:()=>pset({tab:'a'}),
    shU,shA,nA:shAall.length+' acesso(s) nos últimos '+LOG_DIAS+' dias',hasMore:!PL.more&&shAall.length>25,more:()=>pset({more:true}),
    snapT:PL.snapT,key:PL.key,noKey:!PL.key,keyC:PL.key?'#8696aa':'#ff5a5a',keyTxt:PL.key?'Chave da planilha ativa (só leitura deste relatório).':'Chave revogada: a planilha parou de ser atualizada até você gerar uma nova chave.',
    upd:()=>{if(!PL.key)return this.toast('A chave da planilha está revogada. Gere uma nova chave para voltar a atualizar.');this.up(s=>platSnap(s.plat,s.today,'10:00'));this.toast('Planilha atualizada.')},
    revoke:()=>{pset({key:false});this.toast('Chave revogada. A planilha não recebe mais dados.')},newKey:()=>{this.up(s=>{s.plat.key=true;platSnap(s.plat,s.today,'10:00')});this.toast('Nova chave gerada e colocada na planilha. Atualização retomada.')},
    famMem,iTit,oneTit:titCount(own)<2,memE:PL.memE,setMemE:e=>pset({memE:e.target.value}),memP:PL.memP,setMemP:e=>pset({memP:e.target.value}),papeis:PAPEIS.map(x=>({v:x[0],n:x[1]})),
    memInv:()=>this.pd(P=>memInvite(P,own.id,PL.memE,PL.memP),'Convite enviado para '+(PL.memE||'').trim().toLowerCase()+'.'),
    papTxt:PAPEIS.map(x=>({n:x[1],t:PAPEL_TXT[x[0]]}))},
   showRnv,rnv,showLem,lem,lemOk:()=>lemAns('ok'),lemPago:()=>lemAns('pago'),lemAmanha:()=>lemAns('amanha'),
   showRec,rec,recNotEarly:!S.recEarly,recAskNo:!!(P0&&P0.k==='f'&&!S.recEarly),recQ:S.recMode==='q',recNao:S.recMode==='nao',recVal:S.recMode==='val',recAmt:(S.recCents/100).toLocaleString('pt-BR',{minimumFractionDigits:2}),rpad,
   recSim:()=>this.recAns('sim'),recNaoB:()=>this.recAns('nao'),recSkip:()=>this.recAns('skip'),recValB:()=>this.recAns('val'),recBack:()=>set({recMode:'q'}),
   recDate:S.recDate,setRecDate:e=>set({recDate:e.target.value}),recNoOn:S.recNo?'on':'',togRecNo:()=>set({recNo:!S.recNo}),recDefOn:S.recDef?'on':'',togRecDef:()=>set({recDef:!S.recDef}),
   mRedist:S.modal==='redist',redist,redistOk:()=>this.redistOk(),redistBack:()=>set({modal:null,redist:null}),
   showCov,covV,covGo:()=>this.covOk(false),covDebt:()=>this.covOk(true),covCancel:()=>set({modal:'lconf',covPend:null,covVal:{},covSel:{}}),
   showPdef,pdefTxt:'Seu orçamento supera sua renda mensal em '+brl(Math.max(0,over))+'.',pdefSub:'Os valores mensais das categorias somam '+brl(allocN)+' e sua renda mensal considerada é '+brl(rd)+'. O orçamento não pode passar da renda: reduza as categorias no Padrão (ou corrija as receitas, se estiverem erradas). Até lá, só Lançar, Padrão e Receitas ficam disponíveis.',
   pdefFix:()=>set({pg:'padrao'}),pdefOk:()=>set({pg:'rd'}),
   showAlert,alertOk:()=>set({alertOn:false}),alertSaldo:()=>set({alertOn:false,pg:'saldo'}),alertM:AL.fut?ml(AL.fut.m):'',alertF:AL.fut?brl(-AL.fut.folga):'',alertProj:()=>set({alertOn:false,pg:'proj'}),
   showReb,...(()=>{if(!showReb)return {};const m0=rebModel(S,DA,'res'),st=S.rebStage==='disp'||!m0.srcs.length?'disp':'res',m=st==='res'?m0:rebModel(S,DA,'disp');
    const V=S.rebV||{},sel=S.rebSel||{},used=sumBy(m.srcs,s=>V[s.c]||0),avail=sumBy(m.srcs,s=>s.cap),falta=Math.max(0,m.need-used),pouco=avail<m.need,ok=falta===0||used>=avail,nSel=Object.keys(sel).filter(k=>sel[k]).length,isR=st==='res';
    const dispAll=isR?sumBy(S.cats,c=>DA[c.id].D):0;
    return {rebTit:isR?'Orçamento negativo':'Reduzir o disponível',rebIntro:isR?'Você prometeu '+brl(m.need)+' a mais do que tem e vai receber neste mês. Reduza reservas para reequilibrar.':'As reservas não bastaram. Faltam '+brl(m.need)+': escolha de quais categorias sai a redução do disponível deste mês.',
     rebNeed:brl(m.need),rebFalta:brl(falta),rebFc:falta?'#ff5a5a':'#22c55e',rebOk:ok,rebNo:!ok,rebPouco:pouco,
     rebPoucoT:isR?'Mesmo zerando todas as reservas ('+brl(avail)+'), ainda faltam '+brl(m.need-avail)+': será necessário reduzir do disponível. Ao confirmar, a próxima tela mostra o disponível de cada categoria.':'Mesmo zerando todo o disponível ('+brl(avail)+'), ainda faltam '+brl(m.need-avail)+'. O orçamento continuará negativo.',
     rebGoT:isR?(pouco&&dispAll>0?'Reduzir reservas e seguir para o disponível':'Reduzir reservas'):'Reduzir o disponível',rebCapC:isR?'#4ade80':'#7dd3fc',
     rebTot:()=>this.setState({rebV:rebFill(m)}),rebSelB:()=>{if(!nSel)return this.toast('Marque as bolinhas das categorias que podem ser reduzidas.');this.setState({rebV:rebFill(m,sel)})},
     rebHelp:'Para usar só algumas '+(isR?'reservas':'categorias')+', marque as bolinhas e toque em “Proporcional (marcadas)”. Também dá para digitar os valores.',
     rebL:m.srcs.map(s=>({n:cn(s.c),cap:(isR?'reserva ':'disponível ')+brl(s.cap),on:sel[s.c]?'on':'',tg:()=>this.setState(x=>({rebSel:Object.assign({},x.rebSel,{[s.c]:!sel[s.c]})})),val:V[s.c]?cStr(V[s.c]):'',ch:e=>{const v=Math.max(0,Math.min(toC(e.target.value),s.cap));this.setState(x=>({rebV:Object.assign({},x.rebV,{[s.c]:v})}))}})),
     rebGo:()=>{if(!ok)return;const ts=Date.now(),next=isR&&pouco&&dispAll>0;this.up(s=>{Object.keys(V).forEach(c=>{if(V[c]>0)put(s,isR?{id:uid('rb'),t:'rini',dt:s.today,c,v:-V[c],d:'Reequilíbrio do orçamento',ts}:{id:uid('rd'),t:'xr',toD:1,cut:1,dt:s.today,c,v:-V[c],d:'Reequilíbrio do orçamento (disponível)',ts})});s.rebV=null;s.rebSel=null;s.rebStage=next?'disp':null;s.rebOpen=next});
      this.toast((isR?'Reservas reduzidas':'Disponível reduzido')+' em '+brl(used)+'.'+(next?' Agora, o disponível.':''));if(next)setTimeout(()=>{try{document.querySelectorAll('.sh').forEach(e=>{e.scrollTop=0})}catch(_){}},50)},
     rebKeep:()=>this.setState({rebOpen:false,rebV:null,rebSel:null,rebStage:null,rebAck:{d:S.today,need:m.need}})}})(),
   showPlan,planTxt:planDue?'“'+planDue.x.d+'” estava previsto para '+ddmm(planDue.dt)+'. Aconteceu?':'',planYes:()=>planDue&&this.realizar(planDue),planNo:()=>{const k=planDue.k+planDue.x.id+(planDue.Y||'');this.up(s=>{s.planSn=s.planSn||{};s.planSn[k]=addDays(s.today,7)})},
   mEstp:S.modal==='estp',estpN:S.estp?(S.parcs.find(q=>q.id===S.estp.id)||{}).d:'',estA:S.estp&&S.estp.opt==='A'?'sel':'',estB:S.estp&&S.estp.opt==='B'?'sel':'',pickA:()=>this.setState(s=>({estp:Object.assign({},s.estp,{opt:'A'})})),pickB:()=>this.setState(s=>({estp:Object.assign({},s.estp,{opt:'B'})})),estpOk:()=>this.estParcOk(),
   mImp:S.modal==='imp',impV:(()=>{const r=S.imp;if(!r)return {res:[],plan:[],hist:'',estF:[],hasEstF:false,estFT:'',disp:[],hasDisp:false,dispQ:'',fat:[],hasFat:false,histNeg:'',histSub:'',fora:'',hasFora:false,err:'',hasErr:false};const g={};r.hist.forEach(x=>{g[x.n]=(g[x.n]||0)+1});
    return {fam:(this.props.eu&&this.props.eu.family_name)||'sua família',res:r.res.map(x=>({n:x.n,de:brl(x.de),para:brl(x.para)})),hasRes:r.res.length>0,plan:r.plan.map(x=>({n:x.n,de:brl(x.de),para:brl(x.para)})),hasPlan:r.plan.length>0,
     planQ:r.mesAtual?'Valem já neste mês e nos próximos.':'Valem a partir da próxima virada.',hist:r.hist.length?r.hist.length+' lançamento(s) de histórico em '+Object.keys(g).length+' categoria(s), de '+ml(Math.min(...r.hist.map(x=>x.k)))+' a '+ml(Math.max(...r.hist.map(x=>x.k)))+'. Entram só na Análise de gastos e nos gráficos: não mexem em saldo, reservas nem no mês atual. Importar de novo substitui os mesmos meses.':'',hasHist:r.hist.length>0,
     estF:(r.estF||[]).map(x=>({n:x.d,v:brl(x.v)})),hasEstF:!!(r.estF&&r.estF.length),estFT:brl(sumBy(r.estF||[],x=>x.v)),
     disp:(r.disp||[]).map(x=>({n:x.n,de:brl(x.de),para:brl(x.para)})),hasDisp:!!(r.disp&&r.disp.length),dispQ:'Mês atual ('+ml(M0(S))+'). O disponível passa a ser o valor informado; saldo dos bancos e reservas não mudam, e a Análise de gastos não conta o ajuste.',
     fat:(r.fat||[]).map(x=>({n:x.n,q:'fechou em '+ddmm(x.K)+' · vence em '+ddmm(x.due),v:brl(x.v)})),hasFat:!!(r.fat&&r.fat.length),
     histNeg:r.hist.filter(x=>x.v<0).length?r.hist.filter(x=>x.v<0).length+' mês(es) com valor negativo (dinheiro devolvido) reduzem o gasto daquele mês.':'',
     histSub:r.hist.some(x=>x.k===kOf(S.since))?'Em '+ml(kOf(S.since))+', mês em que o Real começou, a Análise passa a usar só os valores importados.':'',
     fora:r.fora.join(', '),hasFora:r.fora.length>0,err:r.err.slice(0,5).join(' · '),hasErr:r.err.length>0}})(),
   ...(()=>{const RT=this.ratS(S),L=RT.lote,st=L?L.st:null,FC=flat(S),inP=c=>RT.prin.indexOf(c)>=0,inO=c=>RT.out.indexOf(c)>=0,nRes=L&&L.resp?L.its.filter(it=>(L.resp[it.id]||[]).length).length:0;
    const setCat=(c,k)=>this.ratUp(r=>{r.prin=r.prin.filter(x=>x!==c);r.out=r.out.filter(x=>x!==c);if(k==='p')r.prin.push(c);if(k==='o')r.out.push(c)});
    const opt=(id,F)=>FC.filter(c=>F(c.id)).map(c=>{const on=((S.ratF||{})[id]||[]).indexOf(c.id)>=0;return {n:c.n,on:on?'on':'',tg:()=>this.ratFillTog(id,c.id)}});
    return {rat:{url:'real-familia.pages.dev/mom/'+(RT.tok||'k7Qm2xWp9a'),openOn:RT.open?'on':'',openT:RT.open?'Link aberto: a pessoa consegue preencher':'Link fechado: o link mostra “formulário fechado”',
     togOpen:()=>this.ratUp(r=>{r.open=!r.open}),copy:()=>this.toast('Link copiado.'),
     stT:!L?'Nenhum envio ainda.':st==='aguardando'?'Aguardando preenchimento · '+L.its.length+' gasto(s)':st==='respondido'?'Respondido em '+ddmm(L.quando)+' · '+nRes+' de '+L.its.length+' gasto(s) com categoria':'Extraído: lançado no cartão',
     stC:st==='respondido'?'#22c55e':st==='aguardando'?'#f5b942':'#8696aa',canExt:st==='respondido'&&nRes>0,noExt:!(st==='respondido'&&nRes>0),ext:()=>this.ratExtPrev(),
     canFill:st==='aguardando'&&RT.open,fill:()=>set({ratFill:true,ratF:{},ratOut:{}}),
     last:RT.last?RT.last.dm+' · '+RT.last.d+' · '+brl(RT.last.v):'nenhum ainda',
     txt:S.ratTxt||'',setTxt:e=>set({ratTxt:e.target.value}),ler:()=>this.ratLer(),
     prev:(S.ratPrev||[]).map((x,i)=>({on:x.on?'on':'',dm:x.dm,d:x.d+(x.pa?' · '+x.pa:''),v:brl(x.v),dup:x.dup,tg:()=>this.setState(s=>({ratPrev:s.ratPrev.map((y,j)=>j===i?Object.assign({},y,{on:!y.on}):y)}))})),
     hasPrev:!!(S.ratPrev&&S.ratPrev.length),nSel:(S.ratPrev||[]).length+' gastos lidos de uma vez · '+(S.ratPrev||[]).filter(x=>x.on).length+' marcados',enviar:()=>this.ratEnviar(),envT:L&&L.st==='aguardando'&&!L.resp?'Somar ao link ('+L.its.length+' já aguardando)':'Enviar todos para o link',
     cardO:cards(S).map(p=>({v:p.id,n:p.n})),card:RT.card||'',setCard:e=>{const v=e.target.value;this.ratUp(r=>{r.card=v})},cardN:pn(RT.card),
     cfgOn:!!S.ratCfg,cfgOff:!S.ratCfg,cfgTog:()=>set({ratCfg:!S.ratCfg}),cfgT:RT.prin.length+' principais · '+RT.out.length+' em “Outras”',
     cats:FC.map(c=>({n:c.n,p:inP(c.id)?'on':'',o:inO(c.id)?'on':'',x:!inP(c.id)&&!inO(c.id)?'on':'',sp:()=>setCat(c.id,'p'),so:()=>setCat(c.id,'o'),sx:()=>setCat(c.id,'x')}))},
     ratFillOn:!!S.ratFill&&!!L&&!S.ratCovStep,ratFillClose:()=>set({ratFill:false}),ratFillSend:()=>this.ratFillSend(),
     ratFI:L?L.its.map(it=>{const n=((S.ratF||{})[it.id]||[]).length,oo=!!(S.ratOut||{})[it.id];return {t:'('+it.dm+') - ('+it.d+(it.pa?' · '+it.pa:'')+') - ('+brl(it.v)+')',n:n+'/3',nc:n?'#3ee0d0':'#6b7a8e',prin:opt(it.id,inP),out:opt(it.id,inO),outOn:oo,outT:oo?'Ocultar outras':'Outras',outTg:()=>this.setState(s=>({ratOut:Object.assign({},s.ratOut,{[it.id]:!oo})}))}}):[],
     ...(()=>{if(!S.ratCovStep||!L)return {ratCovOn:false};const m=this.ratDef(S,S.ratF||{}),V=S.ratCV||{},used=s=>sumBy(m.defs,x=>V[x.c+'|'+s]||0),got=c=>sumBy(m.srcs,s=>V[c+'|'+s.c]||0),falta=sumBy(m.defs,x=>Math.max(0,x.need-got(x.c))),avail=sumBy(m.srcs,s=>s.cap);
      return {ratCovOn:true,ratCovFalta:brl(falta),ratCovFc:falta?'#f5b942':'#22c55e',ratCovSem:!m.srcs.length,ratCovRest:falta&&used&&avail-sumBy(m.srcs,s=>used(s.c))<=0?'Não há mais reserva nas categorias do link. O restante ('+brl(falta)+') será resolvido pelo administrador.':'',
       ratCovD:m.defs.map(x=>({n:cn(x.c),need:brl(x.need),f:brl(Math.max(0,x.need-got(x.c))),src:m.srcs.map(s=>({n:cn(s.c),cap:'reserva '+brl(s.cap-used(s.c)+(V[x.c+'|'+s.c]||0)),val:V[x.c+'|'+s.c]?cStr(V[x.c+'|'+s.c]):'',ch:e=>{const v=Math.min(toC(e.target.value),s.cap-used(s.c)+(V[x.c+'|'+s.c]||0),x.need-got(x.c)+(V[x.c+'|'+s.c]||0));this.setState(z=>({ratCV:Object.assign({},z.ratCV,{[x.c+'|'+s.c]:Math.max(0,v)})}))}}))})),
       ratCovMaior:()=>this.ratCovFill('maior'),ratCovProp:()=>this.ratCovFill('prop'),ratCovVolta:()=>set({ratCovStep:false,ratCV:null}),ratCovOk:falta===0||avail-sumBy(m.srcs,s=>used(s.c))<=0,ratCovNo:!(falta===0||avail-sumBy(m.srcs,s=>used(s.c))<=0)}})(),
     ratXCov:L&&L.cov?Object.keys(L.cov).filter(k=>L.cov[k]>0).map(k=>{const [to,from]=k.split('|');return {t:cn(from)+' → '+cn(to),v:brl(L.cov[k])}}):[],hasXCov:!!(L&&L.cov&&Object.keys(L.cov).some(k=>L.cov[k]>0)),
     mRatX:S.modal==='ratx',ratXR:(S.ratX||[]).map(x=>({d:x.it.d+(x.it.pa?' · '+x.it.pa:''),c:cn(x.c),v:brl(x.v)})),ratXT:brl(sumBy(S.ratX||[],x=>x.v)),ratXDt:L&&L.quando?ddmm(L.quando):'',ratXOk:()=>this.ratExtOk()}})(),
   goRat:()=>set({pg:"rat"}),impFile:e=>{const f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;f.text().then(x=>{let o;try{o=JSON.parse(x)}catch(_){return this.toast('Arquivo inválido: não é um JSON.')}this.impPrev(o)})},
   impGo:()=>this.impOk(),impCancel:()=>set({modal:null,imp:null}),
   mForm:S.modal==='form',form,saveF:()=>this.save(false),close:()=>set({modal:null,form:null}),
   mWarn:S.modal==='warn',warnTxt:S.warnTxt||'',forceT:()=>this.save(true),backT:()=>set({modal:'form'}),
   mPick:S.modal==='pick',pick,pickN:S.modal==='pick'?(S.genres.find(g=>g.id===S.pickG)||{}).n:'',
   mConfirm:S.modal==='confirm',cfMsg:S.cfMsg,cfYesL:S.cfYes||'Excluir',cfYes:()=>{const f=this._cf;this._cf=null;this.setState({modal:null});f&&f()},
   toast:S.toast,hasToast:!!S.toast,dragging:S.drag?'none':'auto'
  };
 }
}

return {Component,cover,der,deficits,cardSt,bankBal,sync,addDays,M0,mOf,wS,wE,occ,alertSt,renda,incOcc,pendAsk,inst,addMonths,kClose,closeDt,dueDt,previsao,proj,sumBy,LEMPTY,shareC,lastD,dOf,allCards,xDest,brl,ml,seed,kOf,cStr,toC,planOcc,nat,estBFut,ddmm,fechAt,catBy,clone,infSeries,infWin,ipcaLast,spendCM,MON,anCmp,anProj,resNeed,spendX,habEst,infPoint,memRole,platDay,sheetRows,setIpca,ipcaOut,esperadoMes,recebidoMes,lembDue,ratParse,ratSplit,dLivre,rnvDue,pend0,folgaFut,patAt,patHist,patRate,patProj,recNext,recM,rebModel,rebFill};
}
module.exports=Object.assign(makeCore(class{constructor(p){this.props=p}}),{makeCore});
