import { createHash } from 'node:crypto';
import { getFirestoreAdmin } from '../firebaseAdmin.js';
import { clientKey, createRateLimiter } from '../abuseGuard.js';
import { authorizeToiletModerator } from '../toiletModerator.js';
import {
  CENTRAL_PORTABILITY_RULES,
  INDIAN_STATES_AND_UTS,
  SOURCE_REVIEW_ISSUE_TYPES,
  STATE_PORTABILITY_RULES,
} from '../../../src/data/migrantWelfarePortabilityData.js';
import {
  safeOfficialPortalUrl,
  validateNoCredentialsOrSensitivePII,
} from '../../../src/services/migrantWelfarePortabilityService.js';

const COLLECTION_NAME = 'migrantPortabilitySourceReviews';
const MAX_NOTE_LENGTH = 800;
const RETENTION_DAYS = 90;
const ISSUE_TYPES = new Set(Object.values(SOURCE_REVIEW_ISSUE_TYPES));
const RULE_IDS = new Set([
  ...CENTRAL_PORTABILITY_RULES.map((rule) => rule.id),
  ...STATE_PORTABILITY_RULES.map((rule) => rule.id),
]);
const DECISIONS = new Set(['verified', 'needs-correction', 'unresolved', 'dismissed', 'retired']);
const limiter = createRateLimiter({ limit: 12, windowMs: 60_000 });

function cleanLabel(value, maximum) {
  if (typeof value !== 'string') return '';
  const cleaned = [...value].filter((character) => {
    const code = character.charCodeAt(0);
    return character !== '<' && character !== '>' && (code >= 32 || character === '\n') && code !== 127;
  }).join('');
  return cleaned.trim().slice(0, maximum);
}

function validateSubmission(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const keys = Object.keys(body).sort().join(',');
  const expected = [
    'destinationDistrict', 'destinationState', 'issueType', 'note',
    'originDistrict', 'originState', 'ruleId', 'sourceUrl',
  ].sort().join(',');
  if (keys !== expected) return null;
  if (['originState', 'destinationState', 'originDistrict', 'destinationDistrict', 'sourceUrl', 'note']
    .some((field) => typeof body[field] !== 'string')) return null;

  const ruleId = cleanLabel(body.ruleId, 140);
  const issueType = body.issueType;
  const originState = cleanLabel(body.originState, 80);
  const destinationState = cleanLabel(body.destinationState, 80);
  const originDistrict = cleanLabel(body.originDistrict, 80);
  const destinationDistrict = cleanLabel(body.destinationDistrict, 80);
  const note = cleanLabel(body.note, MAX_NOTE_LENGTH);
  const sourceUrlText = typeof body.sourceUrl === 'string' ? body.sourceUrl.trim() : '';
  const sourceUrl = sourceUrlText ? safeOfficialPortalUrl(sourceUrlText) : null;

  if (!RULE_IDS.has(ruleId) || !ISSUE_TYPES.has(issueType)) return null;
  if (!INDIAN_STATES_AND_UTS.includes(originState) || !INDIAN_STATES_AND_UTS.includes(destinationState)) return null;
  if (sourceUrlText && !sourceUrl) return null;
  if ((body.originDistrict && !originDistrict) || (body.destinationDistrict && !destinationDistrict)) return null;
  const submission = { ruleId, issueType, originState, originDistrict, destinationState, destinationDistrict, sourceUrl, note };
  if (!validateNoCredentialsOrSensitivePII(submission).safe) return null;
  return submission;
}

export function createMigrantPortabilitySourceReviewHandler({
  getDatabase = getFirestoreAdmin,
  authorizeModerator = authorizeToiletModerator,
  rateLimiter = limiter,
  now = () => new Date(),
} = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store');
    if (!rateLimiter.take(clientKey(req.headers || {})).allowed) {
      return res.status(429).json({ error: 'rate_limit_exceeded' });
    }
    if (!['POST', 'GET', 'PATCH'].includes(req.method)) {
      return res.status(405).json({ error: 'method_not_allowed' });
    }

    let actor = null;
    if (req.method !== 'POST') {
      try {
        actor = await authorizeModerator(req);
      } catch {
        return res.status(503).json({ error: 'moderation_access_unavailable' });
      }
      if (actor.status || !actor.userId) {
        return res.status(actor.status || 403).json({ error: 'moderation_access_denied' });
      }
    }

    if (req.method === 'POST') {
      const submission = validateSubmission(req.body);
      if (!submission) return res.status(400).json({ error: 'invalid_or_sensitive_review_submission' });
      try {
        const db = await getDatabase();
        if (!db) return res.status(503).json({ error: 'review_service_unavailable' });
        const id = createHash('sha256').update(JSON.stringify(submission)).digest('hex');
        const ref = db.collection(COLLECTION_NAME).doc(id);
        await db.runTransaction(async (transaction) => {
          const prior = await transaction.get(ref);
          if (!prior.exists) {
            const submittedAt = now();
            transaction.create(ref, {
              ...submission,
              status: 'pending',
              createdAt: submittedAt.toISOString(),
              expiresAt: new Date(submittedAt.getTime() + RETENTION_DAYS * 24 * 60 * 60 * 1000),
              auditHistory: [{ action: 'submitted', at: submittedAt.toISOString(), status: 'pending' }],
            });
          }
        });
        return res.status(202).json({ id, status: 'pending_review' });
      } catch {
        return res.status(503).json({ error: 'review_service_unavailable' });
      }
    }

    try {
      const db = await getDatabase();
      if (!db) return res.status(503).json({ error: 'review_service_unavailable' });
      const collection = db.collection(COLLECTION_NAME);
      if (req.method === 'GET') {
        const snapshot = await collection.where('status', '==', 'pending').limit(50).get();
        const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        return res.status(200).json({ items });
      }

      const { id, decision } = req.body || {};
      if (typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id) || !DECISIONS.has(decision)) {
        return res.status(400).json({ error: 'invalid_review_decision' });
      }
      const ref = collection.doc(id);
      const updated = await db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists || snapshot.data()?.status !== 'pending') return false;
        const reviewedAt = now().toISOString();
        transaction.update(ref, {
          status: decision,
          reviewedAt,
          reviewedBy: actor.userId,
          auditHistory: [
            ...(snapshot.data()?.auditHistory || []),
            { action: 'reviewed', at: reviewedAt, status: decision, reviewer: actor.userId },
          ],
        });
        return true;
      });
      return updated
        ? res.status(200).json({ id, status: decision })
        : res.status(409).json({ error: 'review_item_already_resolved' });
    } catch {
      return res.status(503).json({ error: 'review_service_unavailable' });
    }
  };
}

export default createMigrantPortabilitySourceReviewHandler();
