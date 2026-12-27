import {
  camps,
  known,
  validReport,
  publicUpdate,
  supplies,
  ttl,
} from '../../../src/features/reliefCamps/model.js';
import { clientKey } from '../abuseGuard.js';

export function campHandler(database, authorize, rate) {
  return async (req, res) => {
    const fail = (code) => res.status(code).json({ ok: false });
    const body = req.body || {};
    const { site, action } = body;
    try {
      if (req.method === 'GET') {
        const db = await database();
        const ref = db.collection('reliefCampChecks');
        if (req.query.site !== undefined) {
          if (!known(camps, req.query.site)) return fail(400);
          const log = await ref
            .doc(req.query.site)
            .collection('history')
            .orderBy('version', 'desc')
            .get();
          return res
            .status(200)
            .json({ history: log.docs.map((doc) => publicUpdate(doc.data())) });
        }
        const rows = await Promise.all(
          Object.keys(camps).map(async (id) => {
            const data = (await ref.doc(id).get()).data();
            if (data && data.site !== id) throw Error();
            return data ? publicUpdate(data) : null;
          }),
        );
        return res.status(200).json({ updates: rows.filter(Boolean) });
      }
      if (req.method === 'POST') {
        if (!rate.take(clientKey(req.headers) || 'unknown').allowed)
          return fail(429);
        if (!validReport(body)) return fail(400);
        const db = await database();
        const key = [site, body.category, body.zone].join('-');
        const lock = db.collection('reliefReportWindows').doc(key);
        const created = await db.runTransaction(async (tx) => {
          const last = (await tx.get(lock)).data();
          const now = Date.now();
          if (last && now - last.at < ttl) return false;
          tx.set(lock, { at: now });
          tx.set(db.collection('reliefReports').doc(), {
            ...body,
            district: camps[site].district,
            created: now,
            pending: true,
          });
          return true;
        });
        return res
          .status(created ? 201 : 200)
          .json({ pending: true, duplicate: !created });
      }
      if (req.method !== 'PATCH') return fail(405);
      const actor = await authorize(req);
      if (!actor?.userId || actor.status) return fail(actor?.status || 403);
      const db = await database();
      const queue = db.collection('reliefReports');
      if (action === 'list') {
        const result = await queue.where('pending', '==', true).limit(50).get();
        return res.status(200).json({
          items: result.docs.map((doc) => {
            const { site, category, zone, created } = doc.data();
            return {
              site,
              district: camps[site].district,
              category,
              zone,
              created,
              id: doc.id,
            };
          }),
        });
      }
      if (action === 'reviewed') {
        if (!/^[a-zA-Z0-9]{20}$/.test(body.id)) return fail(400);
        const done = await db.runTransaction(async (tx) => {
          const ref = queue.doc(body.id);
          if (!(await tx.get(ref)).data()?.pending) return false;
          tx.update(ref, {
            pending: false,
            reviewer: actor.userId,
            reviewed: Date.now(),
          });
          return true;
        });
        return done ? res.status(200).json({ ok: true }) : fail(409);
      }
      if (
        !known(camps, site) ||
        body.confirmed !== true ||
        !Number.isSafeInteger(body.previous) ||
        body.previous < 0
      )
        return fail(400);
      const ref = db.collection('reliefCampChecks').doc(site);
      const withdrawal = action === 'withdraw';
      const entry = {
        site,
        action,
        version: body.previous + 1,
        checked: Date.now(),
        band: withdrawal ? 'unknown' : body.band,
        stock: withdrawal
          ? Object.fromEntries(Object.keys(supplies).map((k) => [k, 'unknown']))
          : body.stock,
      };
      try {
        publicUpdate(entry);
      } catch {
        return fail(400);
      }
      const saved = await db.runTransaction(async (tx) => {
        const prev = (await tx.get(ref)).data();
        if (
          (prev?.version ?? 0) !== body.previous ||
          (!prev && action !== 'update')
        )
          return false;
        const record = { ...entry, reviewer: actor.userId };
        tx.set(ref, record);
        tx.create(ref.collection('history').doc(String(entry.version)), record);
        return true;
      });
      return saved ? res.status(200).json({ ok: true }) : fail(409);
    } catch {
      return fail(503);
    }
  };
}
