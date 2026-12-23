// Mantém o banco em dia com o que acontece no app, sem perder lançamentos.
//
// api: { load() -> {doc, version, rev, entries:[{id,seq,data}]},
//        save(doc|null, version, upserts, deletes) -> {version, rev},
//        rev() -> {version, rev} }
//
// - Cada mudança é comparada com o que já está gravado; só a diferença é enviada.
// - Mudou a configuração? Vai junto com a versão: se outro membro salvou antes, nada é
//   gravado e o app recarrega (onConflict), reaplicando os lançamentos feitos aqui.
// - Só lançamentos? Vão sem conferir a versão (dois membros lançando ao mesmo tempo é normal).
// - Sem conexão: as mudanças ficam pendentes e são reenviadas.
// - A cada intervalo, confere se outro membro mudou algo (rev) e pede recarga (onRemote).
import { familyDoc, diffLed, canon } from './split.js';

export const CONFLITO = /Outro membro salvou/;

export class FamilySync {
  constructor(api, hooks = {}) {
    this.api = api;
    this.hooks = hooks;
    this.timer = null;
    this.inflight = null;
    this.latest = null;
    this.failures = 0;
  }

  // registra o que veio do banco como "gravado"
  reset(loaded) {
    this.version = loaded.version;
    this.rev = loaded.rev;
    this.savedDoc = loaded.doc && loaded.doc.scr ? canon(loaded.doc) : null;
    this.saved = new Map();
    this.seqs = new Map();
    let max = -1;
    for (const e of loaded.entries) {
      this.saved.set(e.id, canon(e.data));
      this.seqs.set(e.id, e.seq);
      if (e.seq > max) max = e.seq;
    }
    this.nextSeq = max + 1;
    this.latest = null;
  }

  // o que ainda não foi gravado
  pending(S) {
    const doc = familyDoc(S);
    const docJ = canon(JSON.parse(JSON.stringify(doc)));
    const d = diffLed(this.saved, this.seqs, this.nextSeq, S.led);
    return { doc: docJ === this.savedDoc ? null : doc, docJ, ...d };
  }

  hasPending(S) {
    S = S || this.latest;
    if (!S) return false;
    const p = this.pending(S);
    return !!(p.doc || p.upserts.length || p.deletes.length);
  }

  // chamada a cada mudança do estado do app
  schedule(S, wait = 300) {
    this.latest = S;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), wait);
  }

  async flush() {
    if (this.inflight) { this.again = true; return this.inflight; }
    const S = this.latest;
    if (!S) return;
    const p = this.pending(S);
    if (!p.doc && !p.upserts.length && !p.deletes.length) return;
    this.inflight = (async () => {
      try {
        const r = await this.api.save(p.doc, this.version, p.upserts, p.deletes);
        this.version = r.version;
        this.rev = r.rev;
        if (p.doc) this.savedDoc = p.docJ;
        for (const u of p.upserts) { this.saved.set(u.id, canon(u.data)); this.seqs.set(u.id, u.seq); }
        for (const id of p.deletes) { this.saved.delete(id); this.seqs.delete(id); }
        this.nextSeq = Math.max(this.nextSeq, p.nextSeq);
        if (this.failures) { this.failures = 0; this.hooks.onOnline && this.hooks.onOnline(); }
      } catch (e) {
        const msg = (e && e.message) || String(e);
        if (CONFLITO.test(msg)) {
          this.hooks.onConflict && (await this.hooks.onConflict({ upserts: p.upserts, deletes: p.deletes, docChanged: !!p.doc }));
        } else if (isNetwork(e)) {
          this.failures++;
          this.hooks.onOffline && this.hooks.onOffline(this.failures);
          clearTimeout(this.timer);
          this.timer = setTimeout(() => this.flush(), Math.min(30000, 1000 * 2 ** this.failures));
        } else {
          this.hooks.onError && this.hooks.onError(msg);
        }
      } finally {
        this.inflight = null;
      }
      if (this.again) { this.again = false; await this.flush(); }
    })();
    return this.inflight;
  }

  // outro membro mudou algo? (só pede recarga se não houver nada pendente aqui)
  async check() {
    if (this.inflight || this.hasPending()) return false;
    const r = await this.api.rev();
    if (!r) {
      // a família sumiu do alcance (suspensa, membro removido): o app reavalia o acesso
      this.hooks.onLost && (await this.hooks.onLost());
      return true;
    }
    if (Number(r.rev) !== Number(this.rev)) {
      this.hooks.onRemote && (await this.hooks.onRemote());
      return true;
    }
    return false;
  }
}

// reaplica lançamentos feitos neste aparelho sobre o extrato recarregado
export function reapply(led, upserts, deletes) {
  const del = new Set(deletes);
  const byId = new Map(upserts.map((u) => [u.id, u.data]));
  const out = [];
  for (const e of led) {
    if (del.has(e.id)) continue;
    if (byId.has(e.id)) { out.push(byId.get(e.id)); byId.delete(e.id); } else out.push(e);
  }
  for (const d of byId.values()) out.push(d);
  return out;
}

function isNetwork(e) {
  const m = ((e && e.message) || '') + ' ' + ((e && e.name) || '');
  return /Failed to fetch|NetworkError|network|fetch failed|ECONN|timeout|TypeError: Load failed/i.test(m) || (e && e.status === 0);
}
