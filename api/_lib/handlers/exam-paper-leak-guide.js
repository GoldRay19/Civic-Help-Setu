import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { defaultVerifyUtilityMeterActor } from './utility-meter-evidence.js';
import { stripPngMetadataBytes } from '../../../src/utils/imageMetadataStripper.js';
import { SOURCES, REASONS, validateSource, validateDraft, cleanDraft } from '../../../src/features/examLeakReporting/model.js';

const hash = v => createHash('sha256').update(v).digest('hex');
const response = (status, body) => ({ status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body });
const idOk = v => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{2,79}$/.test(v);
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}
// Restrict receipt attachments to bounded RGB/RGBA PNGs and discard metadata.
export function validateReceipt(data, filename, mime) {
  if (mime !== 'image/png' || typeof filename !== 'string' || !/^[a-z0-9_-]{1,64}\.png$/i.test(filename)
    || typeof data !== 'string' || data.length > 175000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw new Error('Invalid receipt.');
  const bytes = Buffer.from(data, 'base64');
  if (bytes.length > 131072 || !bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) throw new Error('Invalid PNG.');
  let pos = 8, width = 0, height = 0, channels = 0, ended = false;
  const compressed = [], imageChunks = [bytes.subarray(0, 8)];
  while (pos + 12 <= bytes.length) {
    const size = bytes.readUInt32BE(pos);
    if (size > bytes.length - pos - 12) throw new Error('Invalid PNG chunk.');
    const type = bytes.toString('ascii', pos + 4, pos + 8);
    const chunk = bytes.subarray(pos + 8, pos + 8 + size);
    if (crc32(bytes.subarray(pos + 4, pos + 8 + size)) !== bytes.readUInt32BE(pos + 8 + size)) throw new Error('Invalid checksum.');
    if (type === 'IHDR') {
      if (pos !== 8 || size !== 13) throw new Error('Invalid header.');
      width = chunk.readUInt32BE(0); height = chunk.readUInt32BE(4);
      imageChunks.push(bytes.subarray(pos, pos + size + 12));
      channels = chunk[9] === 2 ? 3 : chunk[9] === 6 ? 4 : 0;
      if (!width || !height || width > 1024 || height > 1024 || chunk[8] !== 8 || !channels || chunk[10] || chunk[11] || chunk[12]) throw new Error('Unsupported image.');
    } else if (type === 'IDAT') {
      if (!channels) throw new Error('Missing header.');
      compressed.push(chunk); imageChunks.push(bytes.subarray(pos, pos + size + 12));
    } else if (type === 'IEND') {
      if (size || !compressed.length || pos + 12 !== bytes.length) throw new Error('Invalid end.');
      imageChunks.push(bytes.subarray(pos, pos + 12));
      ended = true; break;
    } else if (!/^[a-z][A-Za-z]{3}$/.test(type)) throw new Error('Unsupported chunk.');
    pos += size + 12;
  }
  if (!ended) throw new Error('Incomplete PNG.');
  const stride = width * channels + 1;
  const pixels = inflateSync(Buffer.concat(compressed), { maxOutputLength: stride * height });
  if (pixels.length !== stride * height) throw new Error('Invalid pixels.');
  for (let y = 0; y < height; y++) if (pixels[y * stride] > 4) throw new Error('Invalid filter.');
  const stripped = stripPngMetadataBytes(new Uint8Array(Buffer.concat(imageChunks)));
  if (!stripped.ok) throw new Error('Unable to strip metadata.');
  return Buffer.from(stripped.bytes).toString('base64');
}

export function createExamLeakHandler({ database = getFirestoreAdmin, verify = defaultVerifyUtilityMeterActor, now = () => new Date() } = {}) {
  return async function handle(req) {
    const method = (req.method || 'GET').toUpperCase();
    const view = req.query?.view || 'sources';
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    if (!['GET', 'POST', 'DELETE'].includes(method)) return response(405, { error: 'Method not allowed.' });
    try {
      const db = await database();
      if (!db) return response(503, { error: 'Service unavailable.' });
      const sources = db.collection('examLeakSources');
      if (method === 'GET' && view === 'sources') {
        const snap = await sources.limit(100).get();
        const records = new Map(SOURCES.map(s => [s.id, s]));
        snap.docs.forEach(d => records.set(d.id, d.data()));
        return response(200, { sources: [...records.values()] });
      }
      const actor = await verify(req);
      if (!actor.ok || !actor.actorId) return response(actor.status || 401, { error: 'Sign in required.' });
      const owner = hash(actor.actorId);
      const draftRef = db.collection('examLeakDrafts').doc(owner);
      const receiptRef = db.collection('examLeakReceipts').doc(owner);
      const corrections = db.collection('examLeakCorrections');
      if (method === 'GET') {
        if (view === 'mine') {
          const draft = (await draftRef.get()).data()?.draft || null;
          const receipt = (await receiptRef.get()).data();
          const expiry = receipt?.expiresAt?.toDate?.() || receipt?.expiresAt;
          const active = expiry && new Date(expiry).getTime() > now().getTime();
          if (receipt && !active) await receiptRef.delete();
          const requests = await corrections.where('owner', '==', owner).limit(100).get();
          return response(200, { draft, receipt: active ? { data: receipt.data, expiresAt: new Date(expiry).toISOString() } : null,
            corrections: requests.docs.map(d => ({ id: d.id, sourceId: d.data().sourceId, status: d.data().status, history: (d.data().history || []).map(({ decision, reason, at }) => ({ decision, reason, at })) })) });
        }
        if (view === 'history' && actor.role === 'admin') {
          if (!idOk(req.query?.sourceId)) return response(400, { error: 'Invalid source ID.' });
          const snap = await sources.doc(req.query.sourceId).collection('versions').limit(100).get();
          return response(200, { history: snap.docs.map(d => d.data()).sort((a, b) => a.source.version - b.source.version) });
        }
        if (view === 'queue' && actor.role === 'admin') {
          const snap = await corrections.limit(100).get();
          return response(200, { queue: snap.docs.map(d => ({ id: d.id, sourceId: d.data().sourceId, reason: d.data().reason, status: d.data().status, history: d.data().history })) });
        }
        return response(403, { error: 'Access denied.' });
      }
      if (method === 'DELETE' && !['draft', 'receipt'].includes(view)) return response(400, { error: 'Invalid deletion.' });
      if (method === 'POST' && !['draft', 'receipt', 'correction', 'review'].includes(body.action)) return response(400, { error: 'Invalid action.' });
      if (body.action === 'review' && actor.role !== 'admin') return response(403, { error: 'Administrator required.' });
      const stamp = now();
      const limitRef = db.collection('examLeakLimits').doc(owner);
      const allowed = await db.runTransaction(async tx => {
        const prior = (await tx.get(limitRef)).data();
        const minute = Math.floor(stamp.getTime() / 60000);
        const count = prior?.minute === minute ? prior.count : 0;
        if (count >= 20) return false;
        tx.set(limitRef, { minute, count: count + 1 });
        return true;
      });
      if (!allowed) return response(429, { error: 'Too many requests. Try again later.' });
      if (method === 'DELETE') {
        await (view === 'draft' ? draftRef : receiptRef).delete();
        return response(200, { ok: true });
      }
      if (body.action === 'draft') {
        if (validateDraft(body.draft).length || body.draft.summary) return response(400, { error: 'Only structured non-content drafts can be saved.' });
        await draftRef.set({ draft: cleanDraft(body.draft), updatedAt: stamp.toISOString() });
        return response(200, { ok: true });
      }
      if (body.action === 'receipt') {
        if (body.redacted !== true) return response(400, { error: 'Confirm the image is a redacted official acknowledgement.' });
        let data;
        try { data = validateReceipt(body.data, body.filename, body.mime); }
        catch { return response(400, { error: 'Use a redacted RGB/RGBA PNG under 128 KB and 1024 × 1024 pixels.' }); }
        const expiresAt = new Date(stamp.getTime() + 30 * 86400000);
        await receiptRef.set({ data, expiresAt });
        return response(200, { ok: true, expiresAt: expiresAt.toISOString() });
      }
      if (body.action === 'correction') {
        if (!idOk(body.sourceId) || typeof body.id !== 'string' || !/^[a-zA-Z0-9-]{8,80}$/.test(body.id) || !Object.hasOwn(REASONS, body.reason)) return response(400, { error: 'Invalid correction.' });
        const ref = corrections.doc(hash(owner + ':' + body.id));
        const result = await db.runTransaction(async tx => {
          const prior = await tx.get(ref);
          if (prior.exists) return prior.data().sourceId === body.sourceId && prior.data().reason === body.reason ? 'ok' : 'conflict';
          const source = await tx.get(sources.doc(body.sourceId));
          if (!source.exists && !SOURCES.some(s => s.id === body.sourceId) && actor.role !== 'admin') return 'missing';
          tx.set(ref, { owner, sourceId: body.sourceId, reason: body.reason, status: 'pending', history: [], at: stamp.toISOString() });
          return 'ok';
        });
        return result === 'ok' ? response(200, { ok: true }) : response(result === 'missing' ? 404 : 409, { error: 'Source missing or duplicate request.' });
      }
      if (typeof body.id !== 'string' || !/^[a-f0-9]{64}$/.test(body.id) || !['approve', 'reject', 'revise', 'retire'].includes(body.decision) || !Object.hasOwn(REASONS, body.reason)) return response(400, { error: 'Invalid review.' });
      const ref = corrections.doc(body.id);
      const result = await db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) return 'missing';
        const item = snap.data();
        if (!['pending', 'revise', 'approve'].includes(item.status) || (item.status === 'approve' && body.decision !== 'retire') || item.history.length >= 50) return 'conflict';
        const sourceRef = sources.doc(item.sourceId);
        const stored = await tx.get(sourceRef);
        const old = stored.data() || SOURCES.find(s => s.id === item.sourceId);
        if (body.decision === 'approve' || body.decision === 'retire') {
          if (body.decision === 'retire' && !old) return 'missing';
          const next = body.decision === 'retire' ? { ...old, status: 'retired', version: old.version + 1 }
            : { ...body.source, id: item.sourceId, schemaVersion: 1, version: (old?.version || 0) + 1 };
          if (body.decision === 'approve' && (!body.source || body.source.version !== (old?.version || 0) || validateSource(next).length)) return 'invalid';
          const urlRef = db.collection('examLeakSourceUrls').doc(hash(next.url));
          const urlOwner = await tx.get(urlRef);
          if ((urlOwner.exists && urlOwner.data().id !== item.sourceId) || SOURCES.some(s => s.id !== item.sourceId && s.url === next.url)) return 'conflict';
          const clean = Object.fromEntries(['id','version','schemaVersion','title','authority','scope','body','kind','url','publishedOn','dateKind','verifiedOn','refreshDays','status'].map(k => [k, next[k]]));
          tx.set(urlRef, { id: item.sourceId });
          tx.set(sourceRef, clean);
          tx.set(sourceRef.collection('versions').doc(String(clean.version)), { source: clean, reason: body.reason, at: stamp.toISOString(), reviewer: owner });
        }
        tx.set(ref, { status: body.decision, history: [...item.history, { decision: body.decision, reason: body.reason, at: stamp.toISOString(), reviewer: owner }] }, { merge: true });
        return 'ok';
      });
      return result === 'ok' ? response(200, { ok: true }) : response(result === 'missing' ? 404 : result === 'invalid' ? 400 : 409, { error: 'Review failed. Check the source version and fields.' });
    } catch { return response(503, { error: 'Service unavailable. Try again later.' }); }
  };
}
export default createExamLeakHandler();
