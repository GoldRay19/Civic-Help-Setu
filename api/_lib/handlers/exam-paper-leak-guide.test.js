import { Buffer } from 'node:buffer';
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { createExamLeakHandler, validateReceipt } from './exam-paper-leak-guide.js';
import { emptyDraft, SOURCES } from '../../../src/features/examLeakReporting/model.js';

function fakeDb() {
  const data = new Map();
  function snap(path) { return { exists: data.has(path), data: () => data.get(path) }; }
  function ref(path) { return { path, get: async () => snap(path), set: async v => data.set(path, structuredClone(v)),
    delete: async () => data.delete(path), collection: n => collection(path + '/' + n) }; }
  function list(path, predicate = () => true, n = 100) {
    return { get: async () => ({ docs: [...data.entries()].filter(([k,v]) => k.startsWith(path + '/')
      && !k.slice(path.length + 1).includes('/') && predicate(v)).slice(0,n).map(([k,v]) => ({ id: k.split('/').at(-1), data: () => v })) }) };
  }
  function collection(path) { return { doc: id => ref(path + '/' + id), limit: n => list(path, undefined, n),
    where: (k, _op, v) => ({ limit: n => list(path, x => x[k] === v, n) }) }; }
  return { collection, runTransaction: async fn => {
    const writes = [];
    const result = await fn({ get: r => r.get(), set: (r,v,o) => writes.push(() => data.set(r.path, o?.merge ? { ...data.get(r.path), ...v } : structuredClone(v))) });
    writes.forEach(w => w()); return result;
  } };
}
function setup() {
  const db = fakeDb();
  const handle = createExamLeakHandler({ database: async () => db, now: () => new Date('2026-08-09T12:00:00Z'),
    verify: async req => req.actor ? { ok: true, actorId: req.actor, role: req.actor === 'admin' ? 'admin' : 'citizen' } : { ok: false, status: 401 } });
  return (actor, method, view, body, sourceId) => handle({ actor, method, query: { view, sourceId }, body });
}
function chunk(type, data) {
  const content = Buffer.concat([Buffer.from(type), data]);
  let crc = 0xffffffff;
  for (const b of content) { crc ^= b; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
  const size = Buffer.alloc(4), end = Buffer.alloc(4);
  size.writeUInt32BE(data.length); end.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([size, content, end]);
}
function png() {
  const h = Buffer.alloc(13); h.writeUInt32BE(1,0); h.writeUInt32BE(1,4); h[8] = 8; h[9] = 2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR',h), chunk('tEXt',Buffer.from('private metadata')),
    chunk('IDAT',deflateSync(Buffer.from([0,0,0,0]))), chunk('IEND',Buffer.alloc(0))]).toString('base64');
}
describe('exam guide API', () => {
  it('isolates structured drafts and redacted receipt storage', async () => {
    const call = setup();
    expect((await call(null,'GET','mine')).status).toBe(401);
    expect((await call('alice','POST','mine',{ action: 'draft', draft: emptyDraft() })).status).toBe(200);
    expect((await call('bob','GET','mine')).body.draft).toBeNull();
    expect((await call('alice','POST','mine',{ action: 'draft', draft: { ...emptyDraft(), summary: 'private text' } })).status).toBe(400);
    const data = png();
    expect(Buffer.from(validateReceipt(data,'receipt.png','image/png'),'base64').includes(Buffer.from('private metadata'))).toBe(false);
    expect(() => validateReceipt(data,'receipt.pdf','image/png')).toThrow();
    expect(() => validateReceipt(data,'receipt.png','image/jpeg')).toThrow();
    expect((await call('alice','POST','mine',{ action: 'receipt', data, filename: 'receipt.png', mime: 'image/png', redacted: false })).status).toBe(400);
    expect((await call('alice','POST','mine',{ action: 'receipt', data, filename: 'receipt.png', mime: 'image/png', redacted: true })).status).toBe(200);
    expect((await call('bob','GET','mine')).body.receipt).toBeNull();
    expect((await call('alice','DELETE','receipt')).status).toBe(200);
    expect((await call('alice','GET','mine')).body.receipt).toBeNull();
  });
  it('deduplicates requests and enforces review authorization and version checks', async () => {
    const call = setup();
    const req = { action: 'correction', id: 'request-123', sourceId: SOURCES[0].id, reason: 'stale' };
    expect((await call('alice','POST','mine',req)).status).toBe(200);
    expect((await call('alice','POST','mine',req)).status).toBe(200);
    expect((await call('alice','GET','mine')).body.corrections).toHaveLength(1);
    expect((await call('alice','GET','queue')).status).toBe(403);
    const id = (await call('admin','GET','queue')).body.queue[0].id;
    const review = { action: 'review', id, decision: 'approve', reason: 'correction', source: SOURCES[0] };
    expect((await call('alice','POST','queue',review)).status).toBe(403);
    expect((await call('admin','POST','queue',{ ...review, source: { ...SOURCES[0], version: 0 } })).status).toBe(400);
    expect((await call('admin','POST','queue',review)).status).toBe(200);
    expect((await call('admin','POST','queue',review)).status).toBe(409);
    expect((await call(null,'GET','sources')).body.sources.find(s => s.id === SOURCES[0].id).version).toBe(2);
    expect((await call('admin','GET','history',null,SOURCES[0].id)).body.history).toHaveLength(1);
  });
  it('rate limits authenticated writes', async () => {
    const call = setup();
    for (let i = 0; i < 20; i++) expect((await call('alice','POST','mine',{ action: 'draft', draft: emptyDraft() })).status).toBe(200);
    expect((await call('alice','POST','mine',{ action: 'draft', draft: emptyDraft() })).status).toBe(429);
  });
});
