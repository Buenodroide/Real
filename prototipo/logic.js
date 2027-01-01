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
let UID=100;const uid=p=>p+(++UID)+'_'+Math.random().toString(36).slice(2,6);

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
function ipcaRate(it,k){const o=IPCA_BY[it],m=k%12,i=IPCA_IT.findIndex(x=>x[0]===it)+1;let r=o.mu+o.vol*(hsh(i,k)*2-1);
 if(it==='educ')r+=m===1?3.5:-.3;if(it==='farma')r+=m===3?1.6:-.13;if(it==='emplac')r+=m===0?2:-.18;if(it==='energia')r+=Math.sin(k/2.3)*.8;
 return r/100}
const IPL={};function ipcaLvl(it,k){const key=it+k;if(IPL[key]!=null)return IPL[key];let v=1;for(let j=IK0;j<=k;j++)v*=1+ipcaRate(it,j);return IPL[key]=v}
// índice do mês k é divulgado por volta do dia 10 do mês seguinte; nada é projetado
const ipcaOut=(S,k)=>k>=IK0&&dOf(k+1,10)<=S.today;
const ipcaLast=S=>{let k=kOf(S.today);while(!ipcaOut(S,k))k--;return k};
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
