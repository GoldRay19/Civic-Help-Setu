import { createHash } from 'node:crypto';
import { istDay } from '../../src/services/issue2356ScholarshipAlertService.js';
import { sourceStatus, validReview } from '../../src/features/municipalChecklists/model.js';

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
// Policy is supplied by the server handler. Clients cannot select a collection or a validator.
const defaults = {
  collection: 'municipalChecklistReviews', validReview,
  canPublish: (record, review) => sourceStatus(record, review, review.checked) === 'Official source checked',
};

function current(record, snapshot, policy) {
  const { id, version } = record;
  const stored = snapshot.data();
  const initial = { id, version, revision: 0, publication: 'listed', checked: record.source?.checked ?? null, pending: [] };
  if (!stored) return initial;
  if (!Number.isSafeInteger(stored.revision) || stored.revision < 1) throw new Error('Invalid revision');
  if (stored.digest !== digest(record)) {
    return { ...initial, publication: 'withheld', revision: stored.revision, checked: null, pending: ['changed'] };
  }
  if (!policy.validReview(stored, record)) throw new Error('Invalid review');
  const { revision, publication, checked, pending } = stored;
  return { id, version, revision, publication, checked, pending };
}

export async function listReviews(db, records, policy = defaults) {
  const refs = records.map(item => db.collection(policy.collection).doc(item.id));
  if (!refs.length) return [];
  const snapshots = await db.getAll(...refs);
  return records.map((record, i) => current(record, snapshots[i], policy));
}

// A revision identifies one immutable decision. Firestore retries concurrent writes.
export function applyReview(db, record, command, actorId, now, policy = defaults) {
  const ref = db.collection(policy.collection).doc(record.id);
  const audit = ref.collection('events').doc(String(command.revision + 1));
  const actor = actorId ? digest(actorId).slice(0, 20) : 'public';
  const fingerprint = digest([record, command.action, command.reason, actor]);
  return db.runTransaction(async tx => {
    const state = current(record, await tx.get(ref), policy);
    if (command.revision !== state.revision) {
      const event = (await tx.get(audit)).data();
      return event?.fingerprint === fingerprint ? state : null;
    }
    const next = { ...state, revision: state.revision + 1 };
    if (command.action === 'submit') {
      if (state.pending.includes(command.reason)) return state;
      next.pending = [...state.pending, command.reason];
    } else if (command.action === 'withhold') {
      if (state.publication === 'withheld' && (!policy.reviewAppeals || !state.pending.length)) return state;
      next.publication = 'withheld';
      next.pending = [];
    } else {
      next.pending = [];
      next.publication = 'listed';
      next.checked = istDay(now);
      if (!policy.canPublish(record, next)) return null;
    }
    tx.set(ref, { ...next, digest: digest(record) });
    tx.create(audit, {
      ...command, revision: next.revision, actor, at: now.toISOString(), fingerprint,
      from: state.publication, to: next.publication, previousChecked: state.checked,
      checked: next.checked, previousPending: state.pending, sourceDigest: digest(record),
    });
    return next;
  });
}
