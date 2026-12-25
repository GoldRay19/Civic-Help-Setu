/**
 * Serverless API handler for Issue #4900:
 * Public Childcare Service Quality, Capacity and Inspection Record Explorer.
 *
 * Security & privacy invariants:
 *  - All relative imports include explicit `.js` extensions for Node ESM compatibility.
 *  - Rate limiting and single-flight deduplication via abuseGuard.js.
 *  - Zero child-level data: rejects children's names, photos/videos, DOBs,
 *    immunization cards, individual attendance records, OTPs, passwords, Aadhaar,
 *    PAN, ABHA, phone, email, and raw base64 payloads across intake and moderation.
 *  - Strictly distinguishes official .gov.in/.nic.in findings from user-submitted
 *    and moderated community feedback; public GET returns < 5 suppressed aggregates
 *    plus approved moderated community feedback only.
 *  - GET ?view=queue and PATCH require verified Clerk active session + admin role
 *    from publicMetadata (`resolveRole`).
 *  - Records immutable audit trail entries without mutating official records.
 */

import { clientKey, createRateLimiter, createSingleFlight } from '../abuseGuard.js';
import { resolveRole } from '../../../src/services/roleService.js';
import {
  OFFICIAL_VS_COMMUNITY_NOTICE,
  REVIEW_DECISIONS,
  SUBMISSION_CATEGORIES,
  SUBMISSION_KINDS,
  SUPPRESSION_THRESHOLD,
  buildFeedbackAndCorrectionSummary,
  isOfficialChildcareUrl,
  isRealDate,
  projectPublicCommunityFeedback,
  scanChildPrivacyAndSensitiveInput,
} from '../../../src/features/4900-public-childcare-explorer/publicChildcareExplorerModel.js';
import {
  CHILDCARE_AUTHORITIES,
  CHILDCARE_FACILITIES,
} from '../../../src/features/4900-public-childcare-explorer/__fixtures__/publicChildcareFixtures.js';
import { sanitizePlainText } from '../../../src/utils/safeContent.js';

const defaultRateLimiter = createRateLimiter({ limit: 15, windowMs: 60 * 1000 });
const defaultSingleFlight = createSingleFlight();

export const PUBLIC_CHILDCARE_REPORT_QUEUE = [];
export const PUBLIC_CHILDCARE_CORRECTION_HISTORY = [];

const FINAL_REVIEW_STATUSES = new Set(['approved', 'rejected', 'retired']);

const bearerToken = (headers = {}) => {
  const raw = headers.authorization || headers.Authorization || '';
  if (typeof raw !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(raw.trim());
  return match ? match[1].trim() : null;
};

/**
 * Default Clerk token + active session + publicMetadata role verifier.
 */
export async function defaultVerifyPublicChildcareActor(req) {
  const token = bearerToken(req.headers || {});
  if (!token) return { ok: false, status: 401, error: 'Authentication required for childcare moderation actions.' };
  const secretKey = globalThis.process?.env?.CLERK_SECRET_KEY;
  if (!secretKey) return { ok: false, status: 503, error: 'Authentication service is not configured.' };
  try {
    const { verifyToken, createClerkClient } = await import('@clerk/backend');
    const claims = await verifyToken(token, { secretKey });
    const clerk = createClerkClient({ secretKey });
    if (claims.sid) {
      const session = await clerk.sessions.getSession(claims.sid);
      if (session.status !== 'active' || session.userId !== claims.sub) {
        return { ok: false, status: 401, error: 'Authentication session is not active.' };
      }
    }
    const user = await clerk.users.getUser(claims.sub);
    return {
      ok: true,
      actorId: claims.sub,
      role: resolveRole(user?.publicMetadata),
    };
  } catch {
    return { ok: false, status: 401, error: 'Invalid or expired authentication token.' };
  }
}

function makeReportId(seedText) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const u = hash >>> 0;
  return `PCC-${(u & 0xffff).toString(16).toUpperCase().padStart(4, '0')}-${((u >>> 16) & 0xffff)
    .toString(16)
    .toUpperCase()
    .padStart(4, '0')}`;
}

function parseQuery(req) {
  const q = { ...(req.query || {}) };
  if (typeof req.url === 'string' && req.url.includes('?')) {
    const search = req.url.split('?')[1].split('#')[0];
    for (const pair of search.split('&')) {
      if (!pair) continue;
      const idx = pair.indexOf('=');
      if (idx === -1) q[decodeURIComponent(pair)] = '';
      else q[decodeURIComponent(pair.slice(0, idx))] = decodeURIComponent(pair.slice(idx + 1).replace(/\+/g, ' '));
    }
  }
  return q;
}

export function validatePublicChildcareSubmissionPayload(body) {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return ['Request body must be a JSON object.'];
  }
  if (body.consent !== true) {
    errors.push('consent: Explicit child-privacy and moderation consent confirmation is required.');
  }
  if (!SUBMISSION_KINDS.includes(body.submissionKind)) {
    errors.push(`submissionKind: Must be one of [${SUBMISSION_KINDS.join(', ')}].`);
  }
  const authorityId = sanitizePlainText(String(body.authorityId || ''), { max: 100, multiline: false });
  if (!authorityId || !CHILDCARE_AUTHORITIES.some((a) => a.id === authorityId)) {
    errors.push('authorityId: Must match a catalogued childcare operating authority.');
  }
  const facilityId = sanitizePlainText(String(body.facilityId || ''), { max: 120, multiline: false });
  if (facilityId && !CHILDCARE_FACILITIES.some((f) => f.id === facilityId)) {
    errors.push('facilityId: Referenced facility must match a catalogued childcare profile.');
  }
  if (!SUBMISSION_CATEGORIES.includes(body.category)) {
    errors.push(`category: Must be one of [${SUBMISSION_CATEGORIES.join(', ')}].`);
  }
  const jurisdictionLabel = sanitizePlainText(String(body.jurisdictionLabel || ''), { max: 160, multiline: false });
  if (!jurisdictionLabel) {
    errors.push('jurisdictionLabel: Jurisdiction label is required.');
  }
  const schemeYear = sanitizePlainText(String(body.schemeYear || ''), { max: 20, multiline: false });
  if (!/^(?:20\d{2}|20\d{2}-\d{2})$/.test(schemeYear)) {
    errors.push('schemeYear: Valid scheme/registry year (e.g. "2026-27") is required.');
  }
  const details = sanitizePlainText(String(body.details || ''), { max: 1200, multiline: true });
  if (details.length < 10) {
    errors.push('details: Observation or correction description must be at least 10 characters.');
  }
  if (body.observedDate !== undefined && body.observedDate !== null && body.observedDate !== '') {
    if (!isRealDate(String(body.observedDate))) {
      errors.push('observedDate: Must be a valid YYYY-MM-DD calendar date.');
    }
  }
  if (body.officialSourceUrl !== undefined && body.officialSourceUrl !== null && String(body.officialSourceUrl).trim() !== '') {
    if (!isOfficialChildcareUrl(String(body.officialSourceUrl))) {
      errors.push('officialSourceUrl: Must use https:// on an official .gov.in or .nic.in domain.');
    }
  }

  const privacy = scanChildPrivacyAndSensitiveInput(body);
  if (!privacy.safe) {
    errors.push(privacy.message);
  }

  return errors;
}

export function createPublicChildcareReportsHandler({
  verifyActor = defaultVerifyPublicChildcareActor,
  queue = PUBLIC_CHILDCARE_REPORT_QUEUE,
  correctionHistory = PUBLIC_CHILDCARE_CORRECTION_HISTORY,
  rateLimiter = defaultRateLimiter,
  singleFlight = defaultSingleFlight,
  now = () => new Date(),
} = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store');

    const key = clientKey(req.headers || {});
    if (!rateLimiter.take(key).allowed) {
      return res.status(429).json({ error: 'rate_limit_exceeded', retryAfterSeconds: 60 });
    }

    const method = String(req.method || 'GET').toUpperCase();

    if (method === 'GET') {
      const query = parseQuery(req);
      if (query.view === 'queue') {
        const actor = await verifyActor(req);
        if (!actor.ok) {
          return res.status(actor.status).json({ error: actor.error });
        }
        if (actor.role !== 'admin') {
          return res.status(403).json({ error: 'Admin role required to inspect childcare moderation queue.' });
        }
        return res.status(200).json({
          pendingCount: queue.filter((i) => i.status === 'pending_review').length,
          items: queue.slice(0, 50),
          correctionHistory: correctionHistory.slice(0, 50),
        });
      }

      const moderatedFeedback = queue
        .filter((item) => item.status === 'approved')
        .map((item) =>
          projectPublicCommunityFeedback({
            ...item,
            moderationStatus: item.status,
            moderated: true,
          })
        );

      return res.status(200).json({
        ...buildFeedbackAndCorrectionSummary(queue, { suppressBelow: SUPPRESSION_THRESHOLD }),
        moderatedFeedback,
        officialVsReportedNotice: OFFICIAL_VS_COMMUNITY_NOTICE,
      });
    }

    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({ error: 'Malformed JSON payload.' });
      }
    }

    if (method === 'POST') {
      const errors = validatePublicChildcareSubmissionPayload(body);
      if (errors.length > 0) {
        return res.status(400).json({ error: errors[0], errors });
      }

      const authorityId = sanitizePlainText(body.authorityId, { max: 100, multiline: false });
      const facilityId = sanitizePlainText(body.facilityId || '', { max: 120, multiline: false });
      const revision = Number.isInteger(body.revision) && body.revision > 0 ? body.revision : 1;
      const jurisdictionLabel = sanitizePlainText(body.jurisdictionLabel, { max: 160, multiline: false });
      const schemeYear = sanitizePlainText(body.schemeYear, { max: 20, multiline: false });
      const submissionKind = body.submissionKind;
      const category = body.category;
      const details = sanitizePlainText(body.details, { max: 1200, multiline: true });
      const observedDate = body.observedDate ? String(body.observedDate).trim() : null;
      const officialSourceUrl = body.officialSourceUrl ? String(body.officialSourceUrl).trim() : null;

      const dedupKey = `${submissionKind}|${authorityId}|${facilityId}|${revision}|${category}|${details.toLowerCase()}`;
      const duplicate = queue.find(
        (item) =>
          item.dedupKey === dedupKey &&
          (item.status === 'pending_review' || item.status === 'needs_correction')
      );
      if (duplicate) {
        return res.status(409).json({
          error: 'An identical pending submission for this childcare facility revision is already queued.',
          existingReportId: duplicate.id,
        });
      }

      const timestamp = (now() instanceof Date ? now() : new Date(now())).toISOString();
      const flightKey = `pcc:${key}:${dedupKey}`;
      const record = await singleFlight.run(flightKey, async () => {
        const id = makeReportId(`${dedupKey}|${timestamp}|${queue.length}`);
        const created = {
          id,
          dedupKey,
          originType: 'user_submitted',
          moderated: false,
          submissionKind,
          authorityId,
          facilityId: facilityId || null,
          revision,
          jurisdictionLabel,
          schemeYear,
          category,
          observedDate,
          officialSourceUrl,
          details,
          status: 'pending_review',
          moderatedAt: null,
          moderationNote: null,
          createdAt: timestamp,
          updatedAt: timestamp,
          auditTrail: [
            {
              timestamp,
              previousStatus: null,
              nextStatus: 'pending_review',
              reason: 'User-submitted childcare observation/correction queued for human moderation.',
              reviewerId: 'system-intake',
            },
          ],
        };
        queue.unshift(created);
        return created;
      });

      return res.status(201).json({
        ok: true,
        reportId: record.id,
        originType: 'user_submitted',
        moderated: false,
        status: record.status,
        officialRecordsUnchanged: true,
        disclaimer:
          'Queued as user-submitted pending human moderation. Official childcare facility and inspection records remain unchanged.',
      });
    }

    if (method === 'PATCH') {
      const actor = await verifyActor(req);
      if (!actor.ok) {
        return res.status(actor.status).json({ error: actor.error });
      }
      if (actor.role !== 'admin') {
        return res.status(403).json({ error: 'Admin role required to record childcare moderation decisions.' });
      }

      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return res.status(400).json({ error: 'Request body must be a JSON object.' });
      }

      const id = sanitizePlainText(String(body.id || ''), { max: 100, multiline: false });
      const nextStatus = sanitizePlainText(String(body.status || ''), { max: 40, multiline: false });
      const reason = sanitizePlainText(String(body.reason || ''), { max: 500, multiline: true });

      if (!id) return res.status(400).json({ error: 'Submission id is required.' });
      if (!REVIEW_DECISIONS.includes(nextStatus) || nextStatus === 'pending_review') {
        return res.status(400).json({ error: 'Valid moderation decision required (approved, needs_correction, rejected, retired).' });
      }
      if (reason.length < 5) {
        return res.status(400).json({ error: 'Moderation decision reason must be at least 5 characters.' });
      }
      const reasonScan = scanChildPrivacyAndSensitiveInput({ reason });
      if (!reasonScan.safe) {
        return res.status(400).json({ error: reasonScan.message });
      }

      const item = queue.find((r) => r.id === id);
      if (!item) {
        return res.status(404).json({ error: 'Submission record not found.' });
      }
      if (FINAL_REVIEW_STATUSES.has(item.status)) {
        return res.status(409).json({ error: 'Moderation decision has already been finalized.' });
      }

      const timestamp = (now() instanceof Date ? now() : new Date(now())).toISOString();
      const auditEntry = {
        id: `audit-${item.id}-${timestamp}`,
        recordId: item.id,
        timestamp,
        previousStatus: item.status,
        nextStatus,
        reason,
        reviewerId: actor.actorId,
        jurisdictionLabel: item.jurisdictionLabel,
        schemeYear: item.schemeYear,
        sourceUrl: item.officialSourceUrl || null,
      };
      item.status = nextStatus;
      item.moderated = true;
      item.moderatedAt = timestamp;
      item.moderationNote = reason;
      item.updatedAt = timestamp;
      item.auditTrail = [...item.auditTrail, auditEntry];
      correctionHistory.unshift(auditEntry);

      return res.status(200).json({
        ok: true,
        item,
        auditEntry,
        officialRecordsUnchanged: true,
      });
    }

    return res.status(405).json({ error: 'method_not_allowed' });
  };
}

export default createPublicChildcareReportsHandler();
