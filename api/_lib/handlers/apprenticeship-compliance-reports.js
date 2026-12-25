/**
 * Serverless API handler for Issue #4904:
 * Public Apprenticeship Employer Compliance and Training Quality Evidence Explorer.
 *
 * Security, anti-accusation & non-certification invariants:
 *  - All relative imports include `.js` extensions for Node ESM compatibility.
 *  - Rate limiting and single-flight deduplication via abuseGuard.js.
 *  - Blocks PII/credentials (OTPs, passwords, Aadhaar, PAN, phone, email, bank/IFSC, base64),
 *    compliance-certification requests, and accusatory/defamatory wording or individual names.
 *  - Public GET returns ONLY anonymized aggregate pattern counts with counts < 5 suppressed;
 *    never exposes raw unverified user reports or public accusations against employers.
 *  - GET ?view=queue and PATCH require verified Clerk active session + admin role.
 *  - Review decisions append to an immutable audit history and never alter official records
 *    or imply compliance certification.
 */

import { clientKey, createRateLimiter, createSingleFlight } from '../abuseGuard.js';
import { resolveRole } from '../../../src/services/roleService.js';
import {
  DISCREPANCY_CATEGORIES,
  DISCREPANCY_FIELDS,
  NON_ACCUSATION_REPORTING_NOTICE,
  NON_CERTIFICATION_NOTICE,
  PROGRAMME_FRAMEWORKS,
  REVIEW_DECISIONS,
  SUPPRESSION_THRESHOLD,
  buildDiscrepancySummary,
  detectComplianceCertificationPrompt,
  isOfficialApprenticeshipUrl,
  scanSensitiveAndAccusatoryInput,
} from '../../../src/features/4904-apprenticeship-compliance-explorer/apprenticeshipExplorerModel.js';
import { APPRENTICESHIP_OPPORTUNITIES } from '../../../src/features/4904-apprenticeship-compliance-explorer/__fixtures__/apprenticeshipFixtures.js';
import { sanitizePlainText } from '../../../src/utils/safeContent.js';

const defaultRateLimiter = createRateLimiter({ limit: 15, windowMs: 60 * 1000 });
const defaultSingleFlight = createSingleFlight();

export const APPRENTICESHIP_DISCREPANCY_QUEUE = [];
export const APPRENTICESHIP_AUDIT_HISTORY = [];

const FINAL_REVIEW_STATUSES = new Set(['approved', 'rejected', 'retired']);

const bearerToken = (headers = {}) => {
  const raw = headers.authorization || headers.Authorization || '';
  if (typeof raw !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(raw.trim());
  return match ? match[1].trim() : null;
};

export async function defaultVerifyApprenticeshipActor(req) {
  const token = bearerToken(req.headers || {});
  if (!token) {
    return { ok: false, status: 401, error: 'Authentication required for verification queue actions.' };
  }
  const secretKey = globalThis.process?.env?.CLERK_SECRET_KEY;
  if (!secretKey) {
    return { ok: false, status: 503, error: 'Authentication service is not configured.' };
  }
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

function makeObservationId(seedText) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const u = hash >>> 0;
  return `ACE-${(u & 0xffff).toString(16).toUpperCase().padStart(4, '0')}-${((u >>> 16) & 0xffff)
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

export function validateDiscrepancyPayload(body) {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return ['Request body must be a JSON object.'];
  }
  if (body.consent !== true) {
    errors.push('consent: Explicit privacy and non-accusation confirmation is required.');
  }
  const opportunityId = sanitizePlainText(String(body.opportunityId || ''), { max: 120, multiline: false });
  if (!opportunityId || !APPRENTICESHIP_OPPORTUNITIES.some((o) => o.id === opportunityId)) {
    errors.push('opportunityId: Must match a catalogued apprenticeship opportunity snapshot.');
  }
  if (!PROGRAMME_FRAMEWORKS.includes(body.programmeFramework)) {
    errors.push(`programmeFramework: Must be one of [${PROGRAMME_FRAMEWORKS.join(', ')}].`);
  }
  if (!DISCREPANCY_FIELDS.includes(body.fieldKey)) {
    errors.push(`fieldKey: Must be one of [${DISCREPANCY_FIELDS.join(', ')}].`);
  }
  if (!DISCREPANCY_CATEGORIES.includes(body.category)) {
    errors.push(`category: Must be one of [${DISCREPANCY_CATEGORIES.join(', ')}].`);
  }
  const observedMismatch = sanitizePlainText(String(body.observedMismatch || ''), {
    max: 1000,
    multiline: true,
  });
  if (observedMismatch.length < 10) {
    errors.push('observedMismatch: Neutral discrepancy observation must be at least 10 characters.');
  }
  if (
    body.officialSourceUrl !== undefined &&
    body.officialSourceUrl !== null &&
    String(body.officialSourceUrl).trim() !== ''
  ) {
    if (!isOfficialApprenticeshipUrl(String(body.officialSourceUrl))) {
      errors.push('officialSourceUrl: Must use https:// on an official .gov.in or .nic.in domain.');
    }
  }

  const scan = scanSensitiveAndAccusatoryInput(body);
  if (!scan.safe) {
    errors.push(scan.message);
  }
  const certPrompt = detectComplianceCertificationPrompt(body);
  if (certPrompt.refused) {
    errors.push(certPrompt.notice);
  }

  return errors;
}

export function createApprenticeshipComplianceReportsHandler({
  verifyActor = defaultVerifyApprenticeshipActor,
  queue = APPRENTICESHIP_DISCREPANCY_QUEUE,
  auditHistory = APPRENTICESHIP_AUDIT_HISTORY,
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
          return res.status(403).json({ error: 'Admin role required to inspect discrepancy review queue.' });
        }
        return res.status(200).json({
          pendingCount: queue.filter((i) => i.status === 'pending_review').length,
          items: queue.slice(0, 50),
          auditHistory: auditHistory.slice(0, 50),
          systemCertifiesCompliance: false,
        });
      }

      // Public response exposes ONLY suppressed aggregate pattern counts — zero accusations.
      return res.status(200).json({
        ...buildDiscrepancySummary(queue, { suppressBelow: SUPPRESSION_THRESHOLD }),
        systemCertifiesCompliance: false,
        accusationsPublished: false,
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
      const errors = validateDiscrepancyPayload(body);
      if (errors.length > 0) {
        return res.status(400).json({ error: errors[0], errors });
      }

      const opportunityId = sanitizePlainText(body.opportunityId, { max: 120, multiline: false });
      const programmeFramework = body.programmeFramework;
      const fieldKey = body.fieldKey;
      const category = body.category;
      const observedMismatch = sanitizePlainText(body.observedMismatch, { max: 1000, multiline: true });
      const officialSourceUrl = body.officialSourceUrl ? String(body.officialSourceUrl).trim() : null;

      const dedupKey = `${opportunityId}|${fieldKey}|${category}|${observedMismatch.toLowerCase()}`;
      const duplicate = queue.find(
        (item) =>
          item.dedupKey === dedupKey &&
          (item.status === 'pending_review' || item.status === 'needs_correction')
      );
      if (duplicate) {
        return res.status(409).json({
          error: 'An identical pending discrepancy observation for this field is already queued for review.',
          existingReportId: duplicate.id,
        });
      }

      const timestamp = (now() instanceof Date ? now() : new Date(now())).toISOString();
      const flightKey = `ace:${key}:${dedupKey}`;
      const record = await singleFlight.run(flightKey, async () => {
        const id = makeObservationId(`${dedupKey}|${timestamp}|${queue.length}`);
        const created = {
          id,
          dedupKey,
          opportunityId,
          programmeFramework,
          fieldKey,
          category,
          observedMismatch,
          officialSourceUrl,
          status: 'pending_review',
          createdAt: timestamp,
          updatedAt: timestamp,
          auditTrail: [
            {
              timestamp,
              previousStatus: null,
              nextStatus: 'pending_review',
              reason: 'Neutral discrepancy observation queued for moderator verification.',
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
        status: record.status,
        officialRecordsUnchanged: true,
        accusationPublished: false,
        systemCertifiesCompliance: false,
        disclaimer: `${NON_ACCUSATION_REPORTING_NOTICE} ${NON_CERTIFICATION_NOTICE}`,
      });
    }

    if (method === 'PATCH') {
      const actor = await verifyActor(req);
      if (!actor.ok) {
        return res.status(actor.status).json({ error: actor.error });
      }
      if (actor.role !== 'admin') {
        return res.status(403).json({ error: 'Admin role required to record verification decisions.' });
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return res.status(400).json({ error: 'Request body must be a JSON object.' });
      }

      const id = sanitizePlainText(String(body.id || ''), { max: 100, multiline: false });
      const nextStatus = sanitizePlainText(String(body.status || ''), { max: 40, multiline: false });
      const reason = sanitizePlainText(String(body.reason || ''), { max: 500, multiline: true });

      if (!id) return res.status(400).json({ error: 'Report id is required.' });
      if (!REVIEW_DECISIONS.includes(nextStatus) || nextStatus === 'pending_review') {
        return res
          .status(400)
          .json({ error: 'Valid moderation decision required (approved, needs_correction, rejected, retired).' });
      }
      if (reason.length < 5) {
        return res.status(400).json({ error: 'Verification decision reason must be at least 5 characters.' });
      }

      const reasonScan = scanSensitiveAndAccusatoryInput({ reason });
      if (!reasonScan.safe) {
        return res.status(400).json({ error: reasonScan.message });
      }

      const item = queue.find((r) => r.id === id);
      if (!item) {
        return res.status(404).json({ error: 'Observation record not found.' });
      }
      if (FINAL_REVIEW_STATUSES.has(item.status)) {
        return res.status(409).json({ error: 'Observation decision has already been finalized.' });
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
        opportunityId: item.opportunityId,
        fieldKey: item.fieldKey,
        sourceUrl: item.officialSourceUrl || null,
      };
      item.status = nextStatus;
      item.updatedAt = timestamp;
      item.auditTrail = [...item.auditTrail, auditEntry];
      auditHistory.unshift(auditEntry);

      return res.status(200).json({
        ok: true,
        item,
        auditEntry,
        officialRecordsUnchanged: true,
        systemCertifiesCompliance: false,
      });
    }

    return res.status(405).json({ error: 'method_not_allowed' });
  };
}

export default createApprenticeshipComplianceReportsHandler();
