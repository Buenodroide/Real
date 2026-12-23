// Gravação com vários aparelhos da mesma família, contra um servidor de mentira que segue
// as mesmas regras da função save_family do banco.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FamilySync, reapply } from '../../src/data/sync.js';

// imita o jsonb: devolve os objetos com as chaves em outra ordem
const reordena = (v) => Array.isArray(v) ? v.map(reordena) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().reverse().map((k) => [k, reordena(v[k])])) : v;

class FakeServer {
  constructor() { this.doc = {}; this.version = 1; this.rev = 1; this.entries = new Map(); this.down = false; }
  api() {
    const s = this;
    return {
      async load() {
        return { doc: reordena(s.doc), version: s.version, rev: s.rev,
          entries: [...s.entries.values()].sort((a, b) => a.seq - b.seq).map((e) => ({ id: e.id, seq: e.seq, data: reordena(e.data) })) };
      },
      async save(doc, version, upserts, deletes) {
        if (s.down) throw new TypeError('Failed to fetch');
        if (doc) {
          if (version !== s.version) throw new Error('Outro membro salvou alterações antes de você. Os dados foram recarregados: confira e salve de novo.');
          s.doc = structuredClone(doc); s.version++;
        }
        for (const u of upserts) {
          const old = s.entries.get(u.id);
          s.entries.set(u.id, { id: u.id, seq: old ? old.seq : u.seq, data: structuredClone(u.data) });
        }
        for (const id of deletes) s.entries.delete(id);
        s.rev++;
        return { version: s.version, rev: s.rev };
      },
      async rev() { return { version: s.version, rev: s.rev }; },
    };
  }
}

const base = (extra = {}) => Object.assign({ scr: 'app', cats: [{ id: 'c1', n: 'Compras' }], led: [] }, extra);
async function device(server, hooks = {}) {
  const sync = new FamilySync(server.api(), hooks);
  const loaded = await server.api().load();
  sync.reset(loaded);
  const S = base(loaded.doc.scr ? loaded.doc : {});
  S.led = loaded.entries.map((e) => e.data);
  return { sync, S };
}
const buy = (id, v) => ({ id, t: 'buy', dt: '2027-01-10', c: 'c1', v });

test('primeira gravação leva a configuração e os registros', async () => {
  const srv = new FakeServer();
  const a = await device(srv);
  a.S.led.push(buy('b1', 100));
  a.sync.schedule(a.S, 0); await a.sync.flush();
  assert.equal(srv.version, 2);
  assert.deepEqual([...srv.entries.keys()], ['b1']);
  assert.equal(a.sync.hasPending(a.S), false);
});

test('dois aparelhos lançando ao mesmo tempo: nada se perde', async () => {
  const srv = new FakeServer();
  const a = await device(srv); a.sync.schedule(a.S, 0); await a.sync.flush();
  const b = await device(srv);
  a.S.led.push(buy('a1', 10)); b.S.led.push(buy('b1', 20));
  a.sync.latest = a.S; b.sync.latest = b.S;
  await Promise.all([a.sync.flush(), b.sync.flush()]);
  assert.deepEqual([...srv.entries.keys()].sort(), ['a1', 'b1']);
});

test('configuração alterada por dois membros: o segundo recarrega e mantém os lançamentos dele', async () => {
  const srv = new FakeServer();
  const a = await device(srv); a.sync.schedule(a.S, 0); await a.sync.flush();
  let conflict = null;
  const b = await device(srv, { onConflict: async (c) => { conflict = c; } });
  a.S.cats = [{ id: 'c1', n: 'Mercado' }]; a.sync.latest = a.S; await a.sync.flush();
  b.S.cats = [{ id: 'c1', n: 'Feira' }]; b.S.led.push(buy('b9', 5)); b.sync.latest = b.S; await b.sync.flush();
  assert.ok(conflict && conflict.docChanged);
  assert.equal(srv.entries.has('b9'), false, 'nada gravado no conflito');
  // o app recarrega e reaplica os lançamentos
  const fresh = await srv.api().load();
  b.sync.reset(fresh);
  const S2 = base(fresh.doc); S2.led = reapply(fresh.entries.map((e) => e.data), conflict.upserts, conflict.deletes);
  b.sync.latest = S2; await b.sync.flush();
  assert.equal(srv.doc.cats[0].n, 'Mercado');
  assert.ok(srv.entries.has('b9'));
});

test('sem conexão: as mudanças ficam pendentes e são reenviadas', async () => {
  const srv = new FakeServer();
  let off = 0, on = 0;
  const a = await device(srv, { onOffline: () => off++, onOnline: () => on++ });
  srv.down = true;
  a.S.led.push(buy('x1', 1)); a.sync.latest = a.S; await a.sync.flush();
  assert.equal(off, 1); assert.equal(srv.entries.size, 0); assert.ok(a.sync.hasPending());
  clearTimeout(a.sync.timer);
  srv.down = false; await a.sync.flush();
  assert.equal(on, 1); assert.ok(srv.entries.has('x1')); assert.equal(a.sync.hasPending(), false);
});

test('mudança feita por outro membro é percebida; a própria não', async () => {
  const srv = new FakeServer();
  let remote = 0;
  const a = await device(srv, { onRemote: () => remote++ });
  a.S.led.push(buy('a1', 1)); a.sync.latest = a.S; await a.sync.flush();
  assert.equal(await a.sync.check(), false);
  const b = await device(srv);
  b.S.led.push(buy('b1', 1)); b.sync.latest = b.S; await b.sync.flush();
  assert.equal(await a.sync.check(), true); assert.equal(remote, 1);
});

test('apagar e alterar registros; a ordem de entrada é mantida', async () => {
  const srv = new FakeServer();
  const a = await device(srv);
  a.S.led.push(buy('r1', 1), buy('r2', 2), buy('r3', 3)); a.sync.latest = a.S; await a.sync.flush();
  a.S.led = a.S.led.filter((e) => e.id !== 'r2'); a.S.led[0] = buy('r1', 9); a.sync.latest = a.S; await a.sync.flush();
  const l = await srv.api().load();
  assert.deepEqual(l.entries.map((e) => [e.id, e.data.v]), [['r1', 9], ['r3', 3]]);
  a.S.led.push(buy('r4', 4)); a.sync.latest = a.S; await a.sync.flush();
  assert.deepEqual((await srv.api().load()).entries.map((e) => e.id), ['r1', 'r3', 'r4']);
});

test('abrir o app sem mudar nada não grava (chaves reordenadas pelo banco)', async () => {
  const srv = new FakeServer();
  const a = await device(srv);
  a.S.cats = [{ id: 'c1', n: 'Compras', v: 100, g: 'g1' }]; a.S.led.push(buy('z1', 7)); a.sync.latest = a.S; await a.sync.flush();
  const v = srv.version, r = srv.rev;
  const b = await device(srv);
  assert.equal(b.sync.hasPending(b.S), false);
  b.sync.latest = b.S; await b.sync.flush();
  assert.equal(srv.version, v); assert.equal(srv.rev, r);
});

test('família suspensa com o app aberto: o app reavalia o acesso', async () => {
  const srv = new FakeServer();
  let lost = 0;
  const a = await device(srv, { onLost: () => lost++ });
  const api = srv.api(); api.rev = async () => null; a.sync.api = api;
  assert.equal(await a.sync.check(), true);
  assert.equal(lost, 1);
});
