import { randomBytes, createHash } from 'node:crypto';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { clientKey, createRateLimiter } from '../abuseGuard.js';
import { validPlan as validAreaPlan } from '../../../src/components/bereavement/plan.js';
import { validPlan as validCityPlan } from '../../../src/components/bereavement/tasks.js';

const limiter = createRateLimiter({ limit: 30, windowMs: 60000 });
const token = bytes => randomBytes(bytes).toString('hex');
const hash = value => createHash('sha256').update(value).digest('hex');
const expiresMillis = value => {
  if (value && typeof value.toMillis === 'function') return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return Number(value);
};

export function createHandler(database = getFirestoreAdmin, rate = limiter, now = Date.now) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const send = (status, body = {}) => res.status(status).json(body);
    if (req.method !== 'POST') return send(405, { ok: false });
    if (!rate.take(clientKey(req.headers) || 'unknown').allowed) return send(429, { ok: false });

    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const keys = Object.keys(body).sort().join(',');
    const { action, plan, code, consent } = body;
    const planKind = validAreaPlan(plan) ? 'area' : validCityPlan(plan) ? 'city' : null;
    const create = action === 'create' && keys === 'action,consent,plan' && consent === true && planKind;
    const read = action === 'read' && keys === 'action,code' && typeof code === 'string' &&
      (/^[a-f0-9]{32}$/.test(code) || /^[a-f0-9]{48}$/.test(code));
    const revoke = action === 'revoke' && keys === 'action,code' && typeof code === 'string' &&
      (/^[a-f0-9]{32}\.[a-f0-9]{32}$/.test(code) || /^[a-f0-9]{48}\.[a-f0-9]{48}$/.test(code));
    if (!create && !read && !revoke) return send(400, { ok: false });

    try {
      const db = await database();
      if (!db) return send(503, { ok: false });
      const shares = db.collection('bereavementShares');
      if (create) {
        const access = token(planKind === 'area' ? 24 : 16);
        const secret = token(planKind === 'area' ? 24 : 16);
        const expiresAt = new Date(now() + 86400000);
        await shares.doc(hash(access)).create({
          plan,
          expiresAt,
          // `expires` and `secret` preserve compatibility with snapshots created by the area workflow.
          expires: expiresAt,
          owner: hash(`${access}.${secret}`),
          secret: hash(secret),
        });
        return send(201, planKind === 'area'
          ? { access, revoke: `${access}.${secret}`, expiresAt }
          : { read: access, revoke: `${access}.${secret}`, expiresAt });
      }

      const [access, secret] = code.split('.');
      const ref = shares.doc(hash(access));
      const entry = (await ref.get()).data();
      const expiration = expiresMillis(entry?.expiresAt ?? entry?.expires);
      if (!entry || !Number.isFinite(expiration) || expiration <= now()) return send(404, { ok: false });
      const storedPlanIsValid = validAreaPlan(entry.plan) || validCityPlan(entry.plan);
      if (!storedPlanIsValid) return send(404, { ok: false });

      if (revoke) {
        const validOwner = entry.owner ? entry.owner === hash(code) : entry.secret === hash(secret);
        if (!validOwner) return send(404, { ok: false });
        await ref.delete();
        return send(200, { revoked: true });
      }
      return send(200, { plan: entry.plan });
    } catch {
      return send(503, { ok: false });
    }
  };
}

export default createHandler();
