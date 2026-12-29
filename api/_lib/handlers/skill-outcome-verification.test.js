import { describe, expect, it } from 'vitest';
import { deflateSync } from 'node:zlib';
import { Buffer } from 'node:buffer';
import { GUIDANCE } from '../../../src/features/skillOutcomeVerification/model.js';
import { createHandler, sanitizePng } from './skill-outcome-verification.js';

function fakeDb() {
  const docs = new Map();
  const snapshot = (key) => ({ data: () => {
    const value = docs.get(key);
    if (!value) return undefined;
    return { ...value, ...(value.expiresAt instanceof Date ? { expiresAt: { toMillis: () => value.expiresAt.getTime() } } : {}) };
  } });
  const ref = (key) => ({ key, get: async () => snapshot(key), set: async (v) => docs.set(key, v), delete: async () => docs.delete(key) });
  return { collection: () => ({ doc: ref }), runTransaction: async (fn) => fn({
    get: async (r) => snapshot(r.key), set: (r, v) => docs.set(r.key, v),
  }) };
}
function client(db) {
  const handler = createHandler({ verify: async (req) => req.actor || null, database: async () => db });
  return async (actor, body, query = {}) => {
    const result = { statusCode: 200 };
    const res = { setHeader() {}, status(code) { result.statusCode = code; return this; }, json(value) { result.body = value; return result; } };
    await handler({ actor, method: body ? 'POST' : 'GET', headers: {}, body, query }, res);
    return result;
  };
}
const citizen = { id: 'citizen', admin: false };
const admin = { id: 'admin', admin: true };
const url = 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2238230';

describe('skill outcome API persistence and authorization', () => {
  it('isolates drafts and enforces independent server review', async () => {
    const call = client(fakeDb());
    expect((await call(null, { action: 'saveDraft' })).statusCode).toBe(401);
    expect((await call(citizen, { action: 'saveDraft', draft: { recordId: 'pmkvy-stt-placement', note: 'Check source' } })).statusCode).toBe(200);
    expect((await call(admin)).body.draft).toBe(null);
    expect((await call(citizen)).body.draft.note).toBe('Check source');
    const submitted = await call(citizen, { action: 'submit', recordId: 'pmkvy-stt-placement', reason: 'incorrect_value', url, value: 43 });
    expect(submitted.statusCode).toBe(200);
    const target = submitted.body.receipt;
    expect((await call(citizen, { action: 'approve', target, reason: 'incorrect_value', confirmSource: true })).statusCode).toBe(403);
    expect((await call(admin, { action: 'approve', target, reason: 'incorrect_value' })).statusCode).toBe(422);
    expect((await call(admin, { action: 'approve', target, reason: 'incorrect_value', confirmSource: true })).statusCode).toBe(200);
    const publicView = (await call(null)).body;
    expect(publicView.records.find((r) => r.id === 'pmkvy-stt-placement').version).toBe(2);
    expect(publicView.history[0].reason).toBe('incorrect_value');
    expect(publicView.queue).toEqual([]);
    expect(publicView.draft).toBe(null);
  });
  it('rejects invalid sources, duplicate proposals and unauthorized imports', async () => {
    const call = client(fakeDb());
    const proposal = { action: 'submit', recordId: 'pmkvy-stt-placement', reason: 'source_changed', url };
    expect((await call(citizen, { ...proposal, url: 'https://www.pib.gov.in.evil.test/x' })).statusCode).toBe(409);
    expect((await call(citizen, proposal)).statusCode).toBe(200);
    expect((await call(citizen, proposal)).statusCode).toBe(409);
    expect((await call(citizen, { action: 'import', record: {} })).statusCode).toBe(403);
    expect((await call(citizen, { action: 'saveDraft', draft: { recordId: 'missing' } })).statusCode).toBe(422);
  });
  it('queues idempotent imports and records source state changes', async () => {
    const call = client(fakeDb());
    const editor = { id: 'editor', admin: true };
    const record = { ...GUIDANCE[0], id: 'new-course-reference', verifiedOn: new Date().toISOString().slice(0, 10) };
    const body = { action: 'import', record, reason: 'missing_context' };
    expect((await call(admin, body)).statusCode).toBe(200);
    expect((await call(admin, body)).statusCode).toBe(200);
    const queue = (await call(editor)).body.queue;
    expect(queue).toHaveLength(1);
    expect((await call(admin, { action: 'approve', target: queue[0].id, reason: 'missing_context', confirmSource: true })).statusCode).toBe(409);
    expect((await call(editor, { action: 'approve', target: queue[0].id, reason: 'missing_context', confirmSource: true })).statusCode).toBe(200);
    expect((await call(editor, { action: 'conflicting', target: record.id, reason: 'source_changed' })).statusCode).toBe(200);
    expect((await call(null)).body.records.find((r) => r.id === record.id).status).toBe('conflicting');
    expect((await call(editor, { action: 'refresh', target: record.id, reason: 'source_changed', confirmSource: true })).statusCode).toBe(200);
    expect((await call(null)).body.records.find((r) => r.id === record.id).status).toBeUndefined();
  });
  it('limits mutations per account', async () => {
    const call = client(fakeDb());
    for (let i = 0; i < 20; i++) expect((await call(citizen, { action: 'deleteEvidence' })).statusCode).toBe(200);
    expect((await call(citizen, { action: 'deleteEvidence' })).statusCode).toBe(429);
    expect((await call(admin, { action: 'deleteEvidence' })).statusCode).toBe(200);
  });
});

function chunk(type, data) {
  const content = Buffer.concat([Buffer.from(type), data]);
  let crc = 0xffffffff;
  for (const byte of content) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4); checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([length, content, checksum]);
}
describe('private PNG handling', () => {
  it('checks signature and type and strips ancillary metadata', async () => {
    const header = Buffer.alloc(13); header.writeUInt32BE(1); header.writeUInt32BE(1, 4); header[8] = 8; header[9] = 0;
    const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', header),
      chunk('tEXt', Buffer.from('private metadata')), chunk('IDAT', deflateSync(Buffer.from([0, 0]))), chunk('IEND', Buffer.alloc(0))]);
    const file = { name: 'evidence.png', type: 'image/png', data: png.toString('base64') };
    const clean = Buffer.from(sanitizePng(file), 'base64');
    expect(clean.includes(Buffer.from('private metadata'))).toBe(false);
    expect(() => sanitizePng({ ...file, name: 'evidence.jpg' })).toThrow();
    expect(() => sanitizePng({ ...file, data: Buffer.from('not png').toString('base64') })).toThrow();
    const call = client(fakeDb());
    expect((await call(citizen, { action: 'upload', file })).statusCode).toBe(200);
    expect((await call(admin, null, { evidence: '1' })).statusCode).toBe(404);
    expect((await call(citizen, null, { evidence: '1' })).body.data).toBe(clean.toString('base64'));
  });
});
