// Desenha a árvore do modelo de telas com os valores de renderVals(), usando o Preact.
// Regras do modelo: {{caminho}} busca valores; <sc-if value> mostra ou esconde; <sc-for list as> repete.
import { h, Fragment } from 'preact';

const ONLY = /^\{\{\s*([A-Za-z_$][\w$.]*)\s*\}\}$/;
const ANY = /\{\{\s*([A-Za-z_$][\w$.]*)\s*\}\}/g;

function look(path, scope) {
  const parts = path.split('.');
  let v;
  for (let s = scope; s; s = s.parent) if (parts[0] in s.vars) { v = s.vars[parts[0]]; break; }
  for (let i = 1; i < parts.length && v != null; i++) v = v[parts[i]];
  return v;
}

function value(raw, scope) {
  const m = ONLY.exec(raw);
  if (m) return look(m[1], scope);
  if (!raw.includes('{{')) return raw;
  return raw.replace(ANY, (_, p) => { const v = look(p, scope); return v == null || v === false ? '' : String(v); });
}

const TEXTLIKE = new Set(['input', 'textarea']);

function props(tag, attrs, scope) {
  const out = {};
  for (const [k, raw] of Object.entries(attrs)) {
    if (k.startsWith('hint-')) continue;
    let v = value(raw, scope);
    let name = k;
    // no modelo, onChange de campo de texto reage a cada tecla (como no React)
    if (k === 'onChange' && TEXTLIKE.has(tag) && attrs.type !== 'date') name = 'onInput';
    if (name === 'value' && TEXTLIKE.has(tag) && v == null) v = '';
    if ((name === 'disabled' || name === 'checked') && (v === 'false' || v === '')) v = false;
    if (name.startsWith('on') && typeof v !== 'function') continue;
    out[name] = v;
  }
  return out;
}

function node(n, scope, key) {
  if (typeof n === 'string') {
    const t = value(n, scope);
    return t == null || t === false ? null : String(t);
  }
  const [tag, attrs, kids] = n;
  if (tag === 'sc-if') return value(attrs.value, scope) ? h(Fragment, { key }, list(kids, scope)) : null;
  if (tag === 'sc-for') {
    const arr = value(attrs.list, scope) || [];
    return h(Fragment, { key }, arr.map((item, i) =>
      h(Fragment, { key: i }, list(kids, { vars: { [attrs.as]: item }, parent: scope }))));
  }
  const p = props(tag, attrs, scope);
  if (key != null) p.key = key;
  return h(tag, p, list(kids, scope));
}

function list(kids, scope) {
  return kids.map((k, i) => node(k, scope, i));
}

export function renderTemplate(body, vals) {
  return h(Fragment, null, list(body, { vars: vals, parent: null }));
}
