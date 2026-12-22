// Gera src/core/real-core.cjs a partir do motor aprovado no protótipo (prototipo/logic.js + prototipo/cls.js).
// O motor não é reescrito: o código é o mesmo que passou nos testes da simulação.
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
let s=fs.readFileSync(path.join(root,'prototipo/logic.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'prototipo/cls.js'),'utf8');
// DCLogic é a classe-base das telas: nos testes, uma base mínima; no app, o Component do Preact.

const names=['cover','der','deficits','cardSt','bankBal','sync','addDays','M0','mOf','wS','wE','occ','alertSt','renda','incOcc','pendAsk','inst','addMonths','kClose','closeDt','dueDt','previsao','proj','sumBy','LEMPTY','shareC','lastD','dOf','allCards','xDest','brl','ml','seed','kOf','cStr','toC','planOcc','nat','estBFut','ddmm','fechAt','catBy','clone','infSeries','infWin','ipcaLast','spendCM','MON','anCmp','anProj','resNeed','spendX','habEst','infPoint','memRole','platDay','sheetRows'];
s='function makeCore(DCLogic){\n'+s+'\nreturn {Component,'+names.join(',')+'};\n}\nmodule.exports=Object.assign(makeCore(class{constructor(p){this.props=p}}),{makeCore});\n';
fs.mkdirSync(path.join(root,'src/core'),{recursive:true});
fs.writeFileSync(path.join(root,'src/core/real-core.cjs'),'// ARQUIVO GERADO por scripts/build-core.cjs — não edite à mão.\n'+s);
console.log('src/core/real-core.cjs gerado');
