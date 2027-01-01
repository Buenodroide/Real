// Gera src/core/real-core.cjs a partir do motor aprovado no protótipo (prototipo/logic.js + prototipo/cls.js).
// O motor não é reescrito: o código é o mesmo que passou nos testes da simulação.
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
let s=fs.readFileSync(path.join(root,'prototipo/logic.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'prototipo/cls.js'),'utf8');
// ids dos lançamentos feitos pelos membros: mais aleatoriedade, porque no app real
// vários aparelhos criam registros da mesma família ao mesmo tempo
const UIDOLD="uid=p=>p+(++UID)+'_'+Math.random().toString(36).slice(2,6);";
if(!s.includes(UIDOLD))throw new Error('uid do motor mudou: revise build-core');
s=s.replace(UIDOLD,"uid=p=>p+(++UID)+'_'+Math.random().toString(36).slice(2,8)+Math.random().toString(36).slice(2,8);");
// IPCA: no app, as variações vêm do IBGE (gravadas no banco) por setIpca(); sem isso
// (testes do protótipo), o motor usa os índices simulados aprovados.
const troca=(a,b)=>{if(!s.includes(a))throw new Error('trecho do IPCA mudou: revise build-core\n'+a);s=s.replace(a,b)};
troca("function ipcaRate(it,k){","const IPCA_REAL={dados:null};\nconst ipcaKey=k=>Math.floor(k/12)+'-'+String(k%12+1).padStart(2,'0');\nfunction setIpca(d){IPCA_REAL.dados=d;for(const x in IPL)delete IPL[x]}\nfunction ipcaRate(it,k){if(IPCA_REAL.dados){const v=(IPCA_REAL.dados[it]||{})[ipcaKey(k)];return v==null?0:v/100}");
troca("const ipcaOut=(S,k)=>k>=IK0&&dOf(k+1,10)<=S.today;","const ipcaOut=(S,k)=>IPCA_REAL.dados?k>=IK0&&(IPCA_REAL.dados.geral||{})[ipcaKey(k)]!=null:k>=IK0&&dOf(k+1,10)<=S.today;");
troca("const ipcaLast=S=>{let k=kOf(S.today);while(!ipcaOut(S,k))k--;return k};","const ipcaLast=S=>{let k=kOf(S.today);while(k>=IK0&&!ipcaOut(S,k))k--;return k};");
troca("No protótipo, os índices e o histórico de exemplo são simulados; o app real consulta o IBGE (SIDRA, tabela 7060) e guarda os índices já baixados.'","'+(IPCA_REAL.dados?'Fonte: IBGE (SIDRA, tabela 7060), consultado uma vez por dia.':'No protótipo, os índices e o histórico de exemplo são simulados; o app real consulta o IBGE (SIDRA, tabela 7060) e guarda os índices já baixados.')");
// DCLogic é a classe-base das telas: nos testes, uma base mínima; no app, o Component do Preact.

const names=['cover','der','deficits','cardSt','bankBal','sync','addDays','M0','mOf','wS','wE','occ','alertSt','renda','incOcc','pendAsk','inst','addMonths','kClose','closeDt','dueDt','previsao','proj','sumBy','LEMPTY','shareC','lastD','dOf','allCards','xDest','brl','ml','seed','kOf','cStr','toC','planOcc','nat','estBFut','ddmm','fechAt','catBy','clone','infSeries','infWin','ipcaLast','spendCM','MON','anCmp','anProj','resNeed','spendX','habEst','infPoint','memRole','platDay','sheetRows','setIpca','ipcaOut','esperadoMes','recebidoMes','lembDue','ratParse','ratSplit','dLivre','rnvDue','pend0','folgaFut','patAt','patHist','patRate','patProj','recNext','recM','rebModel','rebFill'];
s='function makeCore(DCLogic){\n'+s+'\nreturn {Component,'+names.join(',')+'};\n}\nmodule.exports=Object.assign(makeCore(class{constructor(p){this.props=p}}),{makeCore});\n';
fs.mkdirSync(path.join(root,'src/core'),{recursive:true});
fs.writeFileSync(path.join(root,'src/core/real-core.cjs'),'// ARQUIVO GERADO por scripts/build-core.cjs — não edite à mão.\n'+s);
console.log('src/core/real-core.cjs gerado');
