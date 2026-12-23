// Ditado de valores com o microfone do aparelho (reconhecimento de voz do navegador, em português).
// valorFalado transforma o que foi dito em centavos: "45,90", "R$ 1.200", "quarenta e cinco reais e noventa centavos",
// "cinco mil cento e vinte".

const UN = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, 'três': 3, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
  cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400,
  quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800,
  novecentos: 900, novecentas: 900 };

function palavras(ws) {
  let total = 0, cur = 0, any = false;
  for (const w of ws) {
    if (w === 'e' || w === '') continue;
    if (w in UN) { cur += UN[w]; any = true; continue; }
    if (/^\d+$/.test(w)) { cur += +w; any = true; continue; }
    if (w === 'mil') { total += (cur || 1) * 1000; cur = 0; any = true; continue; }
    if (w === 'milhão' || w === 'milhões' || w === 'milhao' || w === 'milhoes') { total += (cur || 1) * 1e6; cur = 0; any = true; continue; }
    return null;
  }
  return any ? total + cur : null;
}

export function valorFalado(txt) {
  let t = (txt || '').toLowerCase().replace(/r\$\s*/g, '').trim();
  // forma com algarismos: 1.234,56 · 45,90 · 45.90 · 1200
  const m = t.match(/^\d{1,3}(\.\d{3})+(,\d{1,2})?$|^\d+(,\d{1,2})?$|^\d+\.\d{1,2}$/);
  if (m) {
    let s = t;
    if (/,/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const v = Math.round(parseFloat(s) * 100);
    return v > 0 ? v : null;
  }
  t = t.replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ').trim();
  const [antes, depois] = t.split(/\breais?\b/);
  const re = palavras(antes.trim().split(' '));
  let ce = 0;
  if (depois != null) {
    const d = depois.replace(/\bcentavos?\b/, '').trim();
    if (d) { ce = palavras(d.split(' ')); if (ce == null || ce > 99) return null; }
  } else if (/centavos?/.test(t)) {
    const c = palavras(t.replace(/\bcentavos?\b/, '').trim().split(' '));
    return c != null && c > 0 && c < 100 ? c : null;
  }
  if (re == null) return null;
  const v = re * 100 + ce;
  return v > 0 ? v : null;
}

export function vozDisponivel() {
  return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

// ouve uma frase e devolve as alternativas reconhecidas
export function ouvir({ onTexto, onFim, onErro }) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  const r = new R();
  r.lang = 'pt-BR';
  r.interimResults = true;
  r.maxAlternatives = 3;
  r.onresult = (e) => {
    const res = e.results[e.results.length - 1];
    const alts = [...res].map((a) => a.transcript.trim());
    onTexto(alts, res.isFinal);
  };
  r.onerror = (e) => onErro && onErro(e.error);
  r.onend = () => onFim && onFim();
  r.start();
  return () => { try { r.abort(); } catch { /* já parou */ } };
}
