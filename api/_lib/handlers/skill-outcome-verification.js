/* global process */
import { Buffer } from 'node:buffer';
import { createHash, randomUUID } from 'node:crypto';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { bearerToken } from '../firebaseToken.js';
import { resolveRole } from '../../../src/services/roleService.js';
import { GUIDANCE, REASONS, safeText, officialUrl, validateRecord, validateDraft } from '../../../src/features/skillOutcomeVerification/model.js';

const hash = (value) => createHash('sha256').update(value).digest('hex');
const today = () => new Date().toISOString().slice(0, 10);
const idValid = (id) => typeof id === 'string' && !['constructor', 'prototype'].includes(id)
  && /^[a-z0-9][a-z0-9-]{0,79}$/.test(id);
const lookup = (records, id) => records && Object.hasOwn(records, id) ? records[id] : undefined;
const exact = (body, keys) => body && typeof body === 'object' && !Array.isArray(body)
  && Object.keys(body).every((key) => keys.includes(key));

async function authenticate(req) {
  const token = bearerToken(req.headers);
  if (!token) return null;
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) throw new Error('Authentication unavailable');
  const { verifyToken, createClerkClient } = await import('@clerk/backend');
  const claims = await verifyToken(token, { secretKey }).catch(() => null);
  if (!claims?.sub) return null;
  const user = await createClerkClient({ secretKey }).users.getUser(claims.sub);
  return { id: hash(claims.sub), admin: resolveRole(user.publicMetadata) === 'admin' };
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Accept only small PNG files. Preserve image data and remove ancillary metadata.
export function sanitizePng(file) {
  if (!exact(file, ['name', 'type', 'data']) || typeof file.name !== 'string' || !/^[^/\\]{1,100}\.png$/i.test(file.name)
    || file.type !== 'image/png' || typeof file.data !== 'string' || file.data.length > 175000
    || !/^[A-Za-z0-9+/]+={0,2}$/.test(file.data)) throw new Error('Invalid PNG');
  const bytes = Buffer.from(file.data, 'base64');
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (bytes.length > 131072 || !bytes.subarray(0, 8).equals(signature)) throw new Error('Invalid PNG');
  const chunks = [signature];
  let offset = 8, header = false, image = false, end = false;
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    if (length > bytes.length - offset - 12) throw new Error('Invalid PNG');
    const type = bytes.toString('ascii', offset + 4, offset + 8);
    const chunk = bytes.subarray(offset + 4, offset + 8 + length);
    if (crc32(chunk) !== bytes.readUInt32BE(offset + 8 + length)) throw new Error('Invalid PNG');
    if (!header && type !== 'IHDR') throw new Error('Invalid PNG');
    if (type === 'IHDR') {
      if (header || length !== 13 || bytes.readUInt32BE(offset + 8) > 2048 || bytes.readUInt32BE(offset + 12) > 2048
        || !bytes.readUInt32BE(offset + 8) || !bytes.readUInt32BE(offset + 12)) throw new Error('Invalid PNG');
      header = true;
    }
    if (type === 'IDAT') image = true;
    if (type === 'IEND') { if (length !== 0 || !image) throw new Error('Invalid PNG'); end = true; }
    if (['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS'].includes(type)) chunks.push(bytes.subarray(offset, offset + length + 12));
    else if (!/^[a-z][A-Za-z]{3}$/.test(type)) throw new Error('Invalid PNG');
    offset += length + 12;
    if (end) break;
  }
  if (!end || offset !== bytes.length) throw new Error('Invalid PNG');
  return Buffer.concat(chunks).toString('base64');
}

export function createHandler({ verify = authenticate, database = getFirestoreAdmin } = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const fail = (status, error = 'Request unavailable') => res.status(status).json({ error });
    try {
      if (!['GET', 'POST'].includes(req.method)) return fail(405);
      const actor = await verify(req);
      if ((req.method === 'POST' || bearerToken(req.headers)) && !actor) return fail(401, 'Sign in required');
      const db = await database();
      if (!db) return fail(503);
      const root = db.collection('skillOutcomeVerification');
      const publicRef = root.doc('public');
      const userRef = actor ? root.doc('user-' + actor.id) : null;
      if (req.method === 'GET') {
        if (req.query?.evidence === '1') {
          if (!actor) return fail(401, 'Sign in required');
          const file = (await root.doc('evidence-' + actor.id).get()).data();
          if (!(file?.expiresAt?.toMillis?.() > Date.now())) return fail(404);
          return res.status(200).json({ data: file.data });
        }
        const [pub, own, evidence] = await Promise.all([
          publicRef.get(), userRef?.get(), actor ? root.doc('evidence-' + actor.id).get() : null,
        ]);
        const published = pub.data() || {};
        if (published.schemaVersion != null && published.schemaVersion !== 1) return fail(503);
        const stored = published.records || {};
        const records = [...GUIDANCE.map((r) => stored[r.id] || r), ...Object.values(stored).filter((r) => !GUIDANCE.some((g) => g.id === r.id))];
        const privateDraft = own?.data();
        const privateFile = evidence?.data();
        const now = Date.now();
        const items = actor ? (await root.doc('queue').get()).data()?.items || [] : [];
        const queue = actor?.admin ? items.map(({ by, ...item }) => ({ ...item, own: by === actor.id })) : [];
        const myCorrections = items.filter((i) => i.by === actor?.id).map(({ id, recordId, status, reviewReason }) => ({ id, recordId, status, reviewReason }));
        const history = (pub.data()?.history || []).map(({ recordId, version, reason, at, action, previous }) => ({ recordId, version, reason, at, action, previous }));
        return res.status(200).json({ records, history, queue, myCorrections,
          draft: privateDraft?.expiresAt?.toMillis?.() > now ? privateDraft.draft : null,
          hasEvidence: Boolean(privateFile?.expiresAt?.toMillis?.() > now) });
      }
      // Account-scoped, transactional limit shared across serverless instances.
      const rateRef = root.doc('rate-' + actor.id);
      const allowed = await db.runTransaction(async (tx) => {
        const snap = await tx.get(rateRef);
        const rate = snap.data() || {};
        const now = Date.now();
        const next = rate.until > now ? rate : { count: 0, until: now + 60000 };
        if (next.count >= 20) return false;
        tx.set(rateRef, { count: next.count + 1, until: next.until, expiresAt: new Date(now + 86400000) });
        return true;
      });
      if (!allowed) { res.setHeader('Retry-After', '60'); return fail(429, 'Rate limited'); }
      const body = req.body;
      if (!body || typeof body.action !== 'string') return fail(422);
      const expiresAt = new Date(Date.now() + 30 * 86400000);
      if (body.action === 'saveDraft') {
        if (!exact(body, ['action', 'draft']) || !validateDraft(body.draft) || !idValid(body.draft.recordId)) return fail(422);
        const pub = (await publicRef.get()).data()?.records || {};
        if (!lookup(pub, body.draft.recordId) && !GUIDANCE.some((r) => r.id === body.draft.recordId)) return fail(422);
        await userRef.set({ draft: body.draft, expiresAt });
      } else if (body.action === 'deleteDraft') {
        if (!exact(body, ['action'])) return fail(422);
        await userRef.delete();
        await root.doc('evidence-' + actor.id).delete();
      } else if (body.action === 'upload') {
        if (!exact(body, ['action', 'file'])) return fail(422);
        let data;
        try { data = sanitizePng(body.file); } catch { return fail(422, 'Only small valid PNG files are accepted'); }
        await root.doc('evidence-' + actor.id).set({ data, expiresAt });
      } else if (body.action === 'deleteEvidence') {
        if (!exact(body, ['action'])) return fail(422);
        await root.doc('evidence-' + actor.id).delete();
      } else if (body.action === 'import') {
        if (!actor.admin) return fail(403);
        const record = body.record;
        const keys = ['id', 'title', 'authority', 'jurisdiction', 'type', 'url', 'publishedOn', 'verifiedOn', 'version',
          'kind', 'summary', 'period', 'cohort', 'value', 'unit', 'denominator'];
        if (!exact(body, ['action', 'record', 'reason']) || !REASONS.includes(body.reason) || !exact(record, keys) || !idValid(record.id) || validateRecord(record).length
          || record.verifiedOn !== today()
          || ![record.period, record.cohort, record.denominator].every((v) => v == null || safeText(v, 80))) return fail(422);
        const result = await db.runTransaction(async (tx) => {
          const [p, q] = await Promise.all([tx.get(publicRef), tx.get(root.doc('queue'))]);
          const existing = lookup(p.data()?.records, record.id) || GUIDANCE.find((r) => r.id === record.id);
          const items = q.data()?.items || [];
          const identity = (r) => JSON.stringify(keys.filter((k) => !['verifiedOn', 'version'].includes(k)).map((k) => r[k] ?? null));
          const id = hash(identity(record)).slice(0, 32);
          if (existing && identity(existing) === identity(record)) return true;
          if (existing && (existing.status === 'retired' || record.version !== existing.version
            || existing.jurisdiction !== record.jurisdiction || existing.type !== record.type
            || existing.authority !== record.authority || existing.kind !== record.kind
            || new URL(existing.url).hostname !== new URL(record.url).hostname)) return false;
          if (!existing && record.version !== 1) return false;
          if (items.some((i) => i.id === id)) return true;
          if (items.length >= 200) return false;
          tx.set(root.doc('queue'), { items: [...items, { id, recordId: record.id, baseVersion: existing?.version ?? 0,
            reason: body.reason, url: record.url, proposed: record, by: actor.id, status: 'pending', at: new Date().toISOString() }] });
          return true;
        });
        if (!result) return fail(409, 'Duplicate record');
      } else if (body.action === 'submit') {
        if (!exact(body, ['action', 'recordId', 'reason', 'url', 'value']) || !idValid(body.recordId)
          || !REASONS.includes(body.reason)) return fail(422);
        const result = await db.runTransaction(async (tx) => {
          const [p, q] = await Promise.all([tx.get(publicRef), tx.get(root.doc('queue'))]);
          const record = lookup(p.data()?.records, body.recordId) || GUIDANCE.find((r) => r.id === body.recordId);
          if (!record || record.status === 'retired' || !officialUrl(body.url, record.jurisdiction)
            || new URL(body.url).hostname !== new URL(record.url).hostname
            || (body.value != null && (!['placement', 'outcome'].includes(record.type) || !Number.isFinite(body.value) || body.value < 0 || body.value > 100))) return null;
          const items = q.data()?.items || [];
          const id = hash(JSON.stringify([body.recordId, body.reason, body.url, body.value ?? null])).slice(0, 32);
          const existing = items.find((i) => i.id === id);
          if (existing && !(existing.status === 'revise' && existing.by === actor.id)) return null;
          if (items.length >= 200 && !existing) return null;
          const item = { id, recordId: record.id, baseVersion: record.version, reason: body.reason, url: body.url,
            value: body.value ?? null, by: actor.id, status: 'pending', at: new Date().toISOString() };
          tx.set(root.doc('queue'), { items: [...items.filter((i) => i.id !== id), item] });
          return id;
        });
        if (!result) return fail(409, 'Record changed or correction already exists');
        return res.status(200).json({ ok: true, receipt: result });
      } else if (['approve', 'reject', 'revise', 'retire', 'refresh', 'conflicting', 'uncertain', 'unavailable'].includes(body.action)) {
        if (!actor.admin) return fail(403);
        if (!exact(body, ['action', 'target', 'reason', 'confirmSource']) || typeof body.target !== 'string'
          || !REASONS.includes(body.reason) || (['approve', 'retire', 'refresh'].includes(body.action) && body.confirmSource !== true)) return fail(422);
        const result = await db.runTransaction(async (tx) => {
          const [p, q] = await Promise.all([tx.get(publicRef), tx.get(root.doc('queue'))]);
          const pub = p.data() || {};
          const items = q.data()?.items || [];
          const direct = ['retire', 'refresh', 'conflicting', 'uncertain', 'unavailable'].includes(body.action);
          const item = items.find((i) => i.id === body.target && i.status === 'pending');
          if (!direct && (!item || item.by === actor.id)) return false;
          const recordId = direct ? body.target : item.recordId;
          if (!idValid(recordId)) return false;
          const record = lookup(pub.records, recordId) || GUIDANCE.find((r) => r.id === recordId);
          if ((!record && !item?.proposed) || (record?.status === 'retired' && !['reject', 'revise'].includes(body.action))
            || (!direct && body.action === 'approve' && (record?.version ?? 0) !== item.baseVersion)) return false;
          let version = record?.version ?? 0;
          if (['approve', 'retire', 'refresh', 'conflicting', 'uncertain', 'unavailable'].includes(body.action)) {
            const next = { ...(item?.proposed && !direct ? item.proposed : record), version: version + 1, verifiedOn: today(),
              ...(['retire', 'conflicting', 'uncertain', 'unavailable'].includes(body.action)
                ? { status: body.action === 'retire' ? 'retired' : body.action } : {
                ...(direct || item.proposed ? {} : { url: item.url, ...(item.value != null ? { value: item.value } : {}) }),
              }) };
            if (['approve', 'refresh'].includes(body.action)) delete next.status;
            if (validateRecord(next).length) return false;
            version = next.version;
            const history = [...(pub.history || []), { recordId, version, reason: body.reason, action: body.action,
              at: new Date().toISOString(), previous: record ?? null }];
            if (history.length > 200) return false;
            tx.set(publicRef, { schemaVersion: 1, records: { ...(pub.records || {}), [recordId]: next }, history });
          }
          if (item && !direct) {
            tx.set(root.doc('queue'), { items: items.map((i) => i.id === item.id ? { ...i, status: body.action,
              reviewReason: body.reason, reviewedAt: new Date().toISOString() } : i) });
          }
          tx.set(root.doc('audit-' + randomUUID()), { recordId, version, action: body.action, reason: body.reason,
            by: actor.id, at: new Date().toISOString() });
          return true;
        });
        if (!result) return fail(409, 'Review conflict or stale revision');
      } else return fail(422);
      return res.status(200).json({ ok: true });
    } catch { return fail(503); }
  };
}
export default createHandler();
