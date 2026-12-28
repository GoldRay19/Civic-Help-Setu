/* global process */
/**
 * Serverless API handler for Issue #5234:
 * Public Municipal Solid Waste Processing Facility Compliance Disclosure Explorer.
 *
 * Routes (mounted at /api/msw-facility-compliance via api/[...path].js):
 *   GET  /api/msw-facility-compliance                     Public sanitized facilities, official records & suppressed observation count
 *   POST /api/msw-facility-compliance/observations        Public rate-limited unverified community observation intake (zero PII)
 *   POST /api/msw-facility-compliance/corrections         Public rate-limited factual correction request intake (zero PII)
 *   GET  /api/msw-facility-compliance/moderation          Moderator/Admin-only review queue & audit log (Clerk JWT + role + jurisdiction)
 *   POST /api/msw-facility-compliance/moderation/decision Moderator/Admin-only auditable decision transition (optimistic concurrency)
 */

import { clientKey, createRateLimiter, createSingleFlight } from '../abuseGuard.js';
import { resolveRole } from '../../../src/services/roleService.js';
import {
  COMMUNITY_SUPPRESSION_THRESHOLD,
  DEFAULT_REFERENCE_DATE,
  KNOWLEDGE_LAYERS,
  MODERATION_STATES,
  PLATFORM_BOUNDARIES_NOTICE,
} from '../../../src/features/mswFacilityComplianceExplorer/constants.js';
import {
  DISCLOSURE_RECORDS,
  FACILITIES,
} from '../../../src/features/mswFacilityComplianceExplorer/catalog.js';
import {
  hasProhibitedPersonalData,
  redactTextForPublicView,
  validateEvidenceUpload,
} from '../../../src/features/mswFacilityComplianceExplorer/provenanceAndValidation.js';
import { transitionModerationCase } from '../../../src/features/mswFacilityComplianceExplorer/explorerEngine.js';
import { isValidIsoCalendarDate } from '../../../src/features/mswFacilityComplianceExplorer/unitAndPeriodNormalizer.js';
import { safeHttpUrl } from '../../../src/utils/safeContent.js';

const defaultRateLimiter = createRateLimiter({ limit: 20, windowMs: 60 * 1000 });
const defaultSingleFlight = createSingleFlight();

const MODERATOR_ROLES = new Set(['admin', 'reviewer', 'moderator']);

function createDefaultStore() {
  return {
    observations: [],
    corrections: [],
    auditLog: [],
  };
}

const defaultStore = createDefaultStore();

function bearerToken(headers = {}) {
  const raw = headers.authorization || headers.Authorization || '';
  if (typeof raw !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(raw.trim());
  return match ? match[1].trim() : null;
}

export async function defaultVerifyComplianceActor(req) {
  const token = bearerToken(req.headers || {});
  if (!token) {
    return { ok: false, status: 401, error: 'Authentication required for moderation actions.' };
  }
  const secretKey = process.env.CLERK_SECRET_KEY;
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
    const baseRole = resolveRole(user?.publicMetadata);
    const extraRole = typeof user?.publicMetadata?.moderationRole === 'string'
      ? user.publicMetadata.moderationRole.trim().toLowerCase()
      : '';
    const role = MODERATOR_ROLES.has(extraRole) ? extraRole : baseRole;
    const jurisdiction = typeof user?.publicMetadata?.jurisdiction === 'string' && user.publicMetadata.jurisdiction.trim()
      ? user.publicMetadata.jurisdiction.trim()
      : '*';

    return {
      ok: true,
      actorId: claims.sub,
      role,
      jurisdiction,
    };
  } catch {
    return { ok: false, status: 401, error: 'Invalid or expired authentication token.' };
  }
}

function isJurisdictionAuthorized(actorJurisdiction, targetState) {
  if (!actorJurisdiction || actorJurisdiction === '*') return true;
  if (!targetState) return false;
  return String(actorJurisdiction).trim().toLowerCase() === String(targetState).trim().toLowerCase();
}

function parseBody(raw) {
  if (typeof raw === 'string') {
    if (raw.length > 32 * 1024) return { tooLarge: true };
    try {
      return { value: JSON.parse(raw) };
    } catch {
      return { invalidJson: true };
    }
  }
  return { value: raw };
}

function getAction(req) {
  const pathname = String(req.url || '/').split('?')[0];
  return pathname
    .replace(/^\/api\/(?:v\d+\/)?msw-facility-compliance\/?/, '')
    .replace(/^\/+|\/+$/g, '');
}

function makeReceiptId(prefix, seed) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const u = hash >>> 0;
  return `${prefix}-${(u & 0xffff).toString(16).toUpperCase().padStart(4, '0')}-${((u >>> 16) & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
}

export function createMswFacilityComplianceHandler({
  verifyActor = defaultVerifyComplianceActor,
  stateStore = defaultStore,
  rateLimiter = defaultRateLimiter,
  singleFlight = defaultSingleFlight,
  now = () => new Date(),
} = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');

    const method = String(req.method || 'GET').toUpperCase();
    const action = getAction(req);
    const reply = (status, body) => res.status(status).json(body);

    const ipKey = clientKey(req.headers || {});
    if (ipKey) {
      const rate = rateLimiter.take(`${method}:${action}:${ipKey}`);
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSeconds));
        return reply(429, {
          error: 'rate_limit_exceeded',
          retryAfterSeconds: rate.retryAfterSeconds,
          message: 'Too many requests. Please wait before retrying.',
        });
      }
    }

    try {
      // 1. Public sanitized GET /api/msw-facility-compliance
      if (method === 'GET' && action === '') {
        const officialRecords = DISCLOSURE_RECORDS.filter(
          (r) => r.knowledgeLayer === KNOWLEDGE_LAYERS.OFFICIAL || r.knowledgeLayer === KNOWLEDGE_LAYERS.GUIDANCE,
        );
        const approvedCommunity = stateStore.observations
          .filter((o) => o.moderationState === MODERATION_STATES.PUBLISHED_AS_OBSERVATION)
          .map((o) => ({
            id: o.id,
            facilityId: o.facilityId,
            category: o.category,
            observedDate: o.observedDate,
            summary: o.summary,
            knowledgeLayer: KNOWLEDGE_LAYERS.COMMUNITY,
            verifiedOfficial: false,
          }));

        const pendingCount = stateStore.observations.filter(
          (o) => o.moderationState === MODERATION_STATES.PENDING_REVIEW,
        ).length;

        return reply(200, {
          ok: true,
          referenceDate: DEFAULT_REFERENCE_DATE,
          facilities: FACILITIES,
          records: officialRecords,
          publishedCommunityObservations: approvedCommunity,
          suppressedPendingObservationCount:
            pendingCount >= COMMUNITY_SUPPRESSION_THRESHOLD ? pendingCount : null,
          suppressionThreshold: COMMUNITY_SUPPRESSION_THRESHOLD,
          officialComplaintSubmitted: false,
          disclaimer: PLATFORM_BOUNDARIES_NOTICE,
        });
      }

      // 2. Public observation intake POST /api/msw-facility-compliance/observations
      if (method === 'POST' && action === 'observations') {
        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'payload_too_large' });
        if (parsed.invalidJson || !parsed.value || typeof parsed.value !== 'object' || Array.isArray(parsed.value)) {
          return reply(400, { error: 'invalid_json', message: 'Request body must be a valid JSON object.' });
        }

        const body = parsed.value;
        if (body.consent !== true) {
          return reply(400, { error: 'consent_required', message: 'Explicit privacy and non-official-complaint confirmation is required.' });
        }

        const facility = FACILITIES.find((f) => f.id === body.facilityId);
        if (!facility) {
          return reply(400, { error: 'invalid_facility', message: 'facilityId must match a known facility record.' });
        }

        if (!isValidIsoCalendarDate(body.observedDate)) {
          return reply(400, { error: 'invalid_date', message: 'observedDate must be a valid YYYY-MM-DD date.' });
        }

        if (hasProhibitedPersonalData({ summary: body.summary, category: body.category, evidenceFile: body.evidenceFile })) {
          return reply(400, {
            error: 'pii_rejected',
            message: 'Remove Aadhaar, PAN, phone numbers, emails, UPI/IFSC, or credentials before submitting.',
          });
        }

        const cleanSummary = redactTextForPublicView(body.summary, { max: 800, multiline: false });
        if (cleanSummary.length < 10) {
          return reply(400, { error: 'invalid_summary', message: 'Observation summary must be at least 10 characters.' });
        }

        let cleanEvidence = null;
        if (body.evidenceFile) {
          const uploadValidation = validateEvidenceUpload(body.evidenceFile);
          if (!uploadValidation.valid) {
            return reply(400, {
              error: 'invalid_upload',
              errors: uploadValidation.errors,
              message: uploadValidation.errors[0],
            });
          }
          cleanEvidence = uploadValidation.sanitizedMetadata;
        }

        const flightKey = `obs:${facility.id}:${body.observedDate}:${cleanSummary.slice(0, 48)}`;
        const result = await singleFlight.run(flightKey, async () => {
          const ts = now().toISOString();
          const id = makeReceiptId('MSW-OBS', `${flightKey}|${ts}`);
          const entry = {
            id,
            facilityId: facility.id,
            jurisdictionState: facility.jurisdiction.state,
            category: redactTextForPublicView(body.category || 'general_observation', { max: 60, multiline: false }),
            observedDate: body.observedDate,
            summary: cleanSummary,
            evidenceMetadata: cleanEvidence,
            knowledgeLayer: KNOWLEDGE_LAYERS.COMMUNITY,
            verifiedOfficial: false,
            moderationState: MODERATION_STATES.PENDING_REVIEW,
            revision: 1,
            createdAt: ts.slice(0, 10),
            auditHistory: [
              {
                revision: 1,
                fromStatus: null,
                toStatus: MODERATION_STATES.PENDING_REVIEW,
                actorRole: 'public_contributor',
                actorRef: 'anonymous_redacted',
                note: 'Received as unverified community observation (private evidence metadata only).',
                timestamp: ts.slice(0, 10),
              },
            ],
          };
          stateStore.observations.push(entry);
          stateStore.auditLog.push({
            id: makeReceiptId('AUD', `${id}|${ts}`),
            targetId: id,
            targetKind: 'observation',
            action: 'submitted',
            timestamp: ts.slice(0, 10),
            actorRole: 'public_contributor',
          });
          return entry;
        });

        return reply(201, {
          ok: true,
          observation: {
            id: result.id,
            facilityId: result.facilityId,
            knowledgeLayer: result.knowledgeLayer,
            verifiedOfficial: false,
            moderationState: result.moderationState,
          },
          officialComplaintSubmitted: false,
          message:
            'Saved to moderation queue as an unverified observation. Civic Help Setu has NOT submitted an official government complaint.',
        });
      }

      // 3. Public correction intake POST /api/msw-facility-compliance/corrections
      if (method === 'POST' && action === 'corrections') {
        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'payload_too_large' });
        if (parsed.invalidJson || !parsed.value || typeof parsed.value !== 'object' || Array.isArray(parsed.value)) {
          return reply(400, { error: 'invalid_json', message: 'Request body must be a JSON object.' });
        }
        const body = parsed.value;
        const targetRecord = DISCLOSURE_RECORDS.find((r) => r.id === body.recordId);
        if (!targetRecord) {
          return reply(400, { error: 'invalid_record', message: 'recordId must match an existing disclosure record.' });
        }
        if (hasProhibitedPersonalData(body)) {
          return reply(400, { error: 'pii_rejected', message: 'Correction request must not include personal identifiers or credentials.' });
        }

        const safeUrl = body.sourceUrl ? safeHttpUrl(body.sourceUrl) : '';
        if (body.sourceUrl && (!safeUrl || !safeUrl.startsWith('https://'))) {
          return reply(400, { error: 'invalid_source_url', message: 'Correction sourceUrl must be a valid HTTPS URL.' });
        }

        const cleanRationale = redactTextForPublicView(body.rationale, { max: 800, multiline: false });
        if (cleanRationale.length < 10) {
          return reply(400, { error: 'invalid_rationale', message: 'Correction rationale must be at least 10 characters.' });
        }

        const ts = now().toISOString();
        const id = makeReceiptId('MSW-COR', `${targetRecord.id}|${body.field || 'general'}|${ts}`);
        const correction = {
          id,
          recordId: targetRecord.id,
          facilityId: targetRecord.facilityId,
          jurisdictionState: targetRecord.jurisdiction?.state || '',
          field: redactTextForPublicView(body.field || 'general', { max: 80, multiline: false }),
          proposedValue: redactTextForPublicView(body.proposedValue || '', { max: 300, multiline: false }),
          sourceUrl: safeUrl || null,
          rationale: cleanRationale,
          moderationState: MODERATION_STATES.PENDING_REVIEW,
          revision: 1,
          createdAt: ts.slice(0, 10),
          auditHistory: [
            {
              revision: 1,
              fromStatus: null,
              toStatus: MODERATION_STATES.PENDING_REVIEW,
              actorRole: 'public_contributor',
              actorRef: 'anonymous_redacted',
              note: 'Factual correction request queued for verification.',
              timestamp: ts.slice(0, 10),
            },
          ],
        };
        stateStore.corrections.push(correction);
        stateStore.auditLog.push({
          id: makeReceiptId('AUD', `${id}|${ts}`),
          targetId: id,
          targetKind: 'correction',
          action: 'submitted',
          timestamp: ts.slice(0, 10),
          actorRole: 'public_contributor',
        });

        return reply(201, {
          ok: true,
          correction: {
            id: correction.id,
            recordId: correction.recordId,
            moderationState: correction.moderationState,
            revision: correction.revision,
          },
          officialComplaintSubmitted: false,
        });
      }

      // 4. Server-enforced moderator/admin queue GET /api/msw-facility-compliance/moderation
      if (method === 'GET' && action === 'moderation') {
        const auth = await verifyActor(req);
        if (!auth.ok) return reply(auth.status, { error: 'authentication_required', message: auth.error });
        if (!MODERATOR_ROLES.has(auth.role)) {
          return reply(403, { error: 'forbidden', message: 'Moderator or admin role is required to inspect review queues.' });
        }

        const scopedObservations = stateStore.observations.filter((o) =>
          isJurisdictionAuthorized(auth.jurisdiction, o.jurisdictionState),
        );
        const scopedCorrections = stateStore.corrections.filter((c) =>
          isJurisdictionAuthorized(auth.jurisdiction, c.jurisdictionState),
        );

        return reply(200, {
          ok: true,
          actorRole: auth.role,
          jurisdictionScope: auth.jurisdiction,
          observations: scopedObservations,
          corrections: scopedCorrections,
          auditLog: stateStore.auditLog.slice(-100),
        });
      }

      // 5. Server-enforced moderation decision POST /api/msw-facility-compliance/moderation/decision
      if (method === 'POST' && action === 'moderation/decision') {
        const auth = await verifyActor(req);
        if (!auth.ok) return reply(auth.status, { error: 'authentication_required', message: auth.error });
        if (!MODERATOR_ROLES.has(auth.role)) {
          return reply(403, { error: 'forbidden', message: 'Moderator or admin role is required for moderation decisions.' });
        }

        const parsed = parseBody(req.body);
        if (parsed.tooLarge) return reply(413, { error: 'payload_too_large' });
        if (parsed.invalidJson || !parsed.value || typeof parsed.value !== 'object') {
          return reply(400, { error: 'invalid_json', message: 'Decision payload must be a JSON object.' });
        }

        const { targetId, targetKind, nextStatus, note = '', expectedRevision } = parsed.value;
        const collection = targetKind === 'observation' ? stateStore.observations : stateStore.corrections;
        const idx = collection.findIndex((item) => item.id === targetId);
        if (idx === -1) {
          return reply(404, { error: 'not_found', message: 'Moderation target item not found.' });
        }

        const existing = collection[idx];
        if (!isJurisdictionAuthorized(auth.jurisdiction, existing.jurisdictionState)) {
          return reply(403, {
            error: 'jurisdiction_forbidden',
            message: `Actor jurisdiction "${auth.jurisdiction}" cannot moderate records in "${existing.jurisdictionState}".`,
          });
        }

        if (Number.isInteger(expectedRevision) && existing.revision !== expectedRevision) {
          return reply(409, {
            error: 'revision_conflict',
            message: `Expected revision ${expectedRevision}, but current revision is ${existing.revision}. Reload queue before retrying.`,
          });
        }

        let updated;
        try {
          updated = transitionModerationCase(existing, {
            nextStatus,
            actorId: auth.actorId,
            actorRole: auth.role,
            note,
            decidedAt: now().toISOString().slice(0, 10),
          });
        } catch (err) {
          return reply(400, { error: 'invalid_transition', message: err.message });
        }

        collection[idx] = updated;
        stateStore.auditLog.push({
          id: makeReceiptId('AUD', `${targetId}|${updated.revision}|${now().toISOString()}`),
          targetId,
          targetKind: targetKind || 'correction',
          action: `transition:${nextStatus}`,
          revision: updated.revision,
          timestamp: now().toISOString().slice(0, 10),
          actorRole: auth.role,
        });

        return reply(200, {
          ok: true,
          item: updated,
          officialRecordsModified: false,
        });
      }

      return reply(404, { error: 'route_not_found', message: `Unsupported route "${method} ${action}".` });
    } catch (err) {
      return reply(500, { error: 'internal_error', message: err?.message || 'Unexpected server error.' });
    }
  };
}

export default createMswFacilityComplianceHandler();
