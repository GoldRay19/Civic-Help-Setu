import { directory, hoursPattern, issues, nextStage } from '../../src/features/stateHeatActionMap/coordination.js';

function evidenceLink(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && /\.(gov|nic)\.in$/.test(url.host) &&
        !url.username && !url.password && !url.search && !url.hash && url.pathname !== '/' &&
        url.href.length <= 500) return url.href;
  } catch {
    return null;
  }
  return null;
}

function fail(status) {
  throw Object.assign(new Error('Invalid heat report operation'), { status });
}

export function advanceReport(current, site, body, actor, now) {
  const { stage, issue } = body;
  const at = new Date(now).toISOString();
  if (stage === 'submitted') {
    if (current && !['resolved', 'rejected'].includes(current.stage)) fail(409);
    if (issue === 'hours' && (typeof body.hours !== 'string' || !hoursPattern.test(body.hours) ||
        body.hours.slice(0, 5) === body.hours.slice(6))) fail(400);
    return {
      site: site.id, issue, stage, hours: issue === 'hours' ? body.hours : null,
      submittedAt: at, updatedAt: at, department: site.responsibleAuthority,
      acknowledged: false, nextUpdate: null, revision: (current?.revision || 0) + 1,
    };
  }
  if (actor?.role !== 'admin' || !actor.actorId || !actor.jurisdiction ||
      (actor.jurisdiction !== '*' && actor.jurisdiction.toLowerCase() !== site.district.toLowerCase())) fail(403);
  if (!current || current.revision !== body.revision || !nextStage[current.stage] ||
      (nextStage[current.stage] !== stage && !(current.stage === 'under-review' && stage === 'rejected'))) fail(409);
  const updated = { ...current, stage, updatedAt: at, revision: current.revision + 1 };
  if (stage === 'verified') {
    updated.evidence = evidenceLink(body.evidence);
    if (!updated.evidence) fail(400);
    updated.confirmedAt = at;
  }
  if (stage === 'referred') {
    if (!(Date.parse(body.nextUpdate) > now) || typeof body.acknowledged !== 'boolean') fail(400);
    updated.nextUpdate = new Date(body.nextUpdate).toISOString();
    updated.acknowledged = body.acknowledged;
  }
  if (stage === 'resolved') updated.nextUpdate = null;
  return updated;
}

// One active case per facility and condition. Keep the actor in the private audit only.
export async function coordinate({ req, res, body, database, verifyActor }) {
  try {
    const read = req.method === 'GET';
    const site = directory.find(item => item.id === body?.site);
    if (!read && (!site || typeof body.issue !== 'string' || !Object.hasOwn(issues, body.issue) ||
        typeof body.stage !== 'string')) fail(400);
    let actor;
    if (!read && body.stage !== 'submitted') {
      actor = await verifyActor(req);
      if (!actor.ok) fail(actor.status || 401);
      if (actor.role !== 'admin' || actor.missingJurisdiction) fail(403);
    }
    const db = await database();
    if (!db) fail(503);
    const cases = db.collection('heatCoordination');
    if (read) {
      const snapshot = await cases.get();
      return res.status(200).json({ reports: snapshot.docs.map(doc => doc.data()) });
    }
    const ref = cases.doc(site.id + '_' + body.issue);
    const result = await db.runTransaction(async transaction => {
      const snapshot = await transaction.get(ref);
      const report = advanceReport(snapshot.data(), site, body, actor, Date.now());
      transaction.set(ref, report);
      transaction.set(ref.collection('history').doc(), { ...report, actor: actor?.actorId || 'community' });
      return report;
    });
    return res.status(200).json({ report: result });
  } catch (error) {
    return res.status([400, 401, 403, 409].includes(error.status) ? error.status : 503)
      .json({ error: 'Report could not be saved or retrieved.' });
  }
}
