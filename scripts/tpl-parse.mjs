// Lê o modelo de telas aprovado (prototipo/tpl.html) e o transforma numa árvore simples
// [tag, atributos, filhos] | texto, preservando maiúsculas dos atributos (onClick, viewBox...).
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

export function parse(html) {
  const root = ['#root', {}, []];
  const stack = [root];
  let i = 0;
  const top = () => stack[stack.length - 1];
  while (i < html.length) {
    if (html.startsWith('<!--', i)) { i = html.indexOf('-->', i) + 3; continue; }
    if (html[i] === '<' && html[i + 1] === '/') {
      const j = html.indexOf('>', i);
      const name = html.slice(i + 2, j).trim();
      while (stack.length > 1 && top()[0] !== name) stack.pop();
      if (stack.length > 1) stack.pop();
      i = j + 1; continue;
    }
    if (html[i] === '<' && /[a-zA-Z]/.test(html[i + 1])) {
      let j = i + 1;
      while (/[^\s/>]/.test(html[j])) j++;
      const name = html.slice(i + 1, j);
      const attrs = {};
      for (;;) {
        while (/\s/.test(html[j])) j++;
        if (html[j] === '>' || html.startsWith('/>', j)) break;
        let k = j;
        while (/[^\s=/>]/.test(html[k])) k++;
        const an = html.slice(j, k);
        j = k;
        if (html[j] === '=') {
          j++;
          const q = html[j];
          if (q === '"' || q === "'") { const e = html.indexOf(q, j + 1); attrs[an] = decode(html.slice(j + 1, e)); j = e + 1; }
          else { let e = j; while (/[^\s>]/.test(html[e])) e++; attrs[an] = decode(html.slice(j, e)); j = e; }
        } else attrs[an] = '';
      }
      const selfClose = html.startsWith('/>', j);
      i = j + (selfClose ? 2 : 1);
      const node = [name, attrs, []];
      top()[2].push(node);
      if (name === 'style' || name === 'script') {
        const e = html.indexOf('</' + name, i);
        node[2].push(html.slice(i, e));
        i = html.indexOf('>', e) + 1; continue;
      }
      if (!selfClose && !VOID.has(name.toLowerCase())) stack.push(node);
      continue;
    }
    const e = html.indexOf('<', i + 1);
    const txt = html.slice(i, e < 0 ? html.length : e);
    if (!(/^\s*$/.test(txt) && txt.includes('\n'))) top()[2].push(decode(txt.replace(/\s*\n\s*/g, ' ')));
    i = e < 0 ? html.length : e;
  }
  return root;
}

function decode(s) {
  return s.replace(/&(amp|lt|gt|quot|#39|nbsp|middot|times|hellip);/g, (_, n) =>
    ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: '\u00a0', middot: '·', times: '×', hellip: '…' })[n]);
}

// separa o conteúdo de <helmet> (fontes e estilos) do corpo das telas
export function splitTemplate(html) {
  const tree = parse(html);
  const find = (n, name) => {
    if (Array.isArray(n)) { if (n[0] === name) return n; for (const c of n[2]) { const r = find(c, name); if (r) return r; } }
    return null;
  };
  const dc = find(tree, 'x-dc');
  const helmet = dc[2].find((c) => Array.isArray(c) && c[0] === 'helmet');
  const body = dc[2].filter((c) => c !== helmet);
  return { helmet: helmet ? helmet[2] : [], body };
}
