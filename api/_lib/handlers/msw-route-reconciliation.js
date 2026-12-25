/* global process */
/**
 * api/_lib/handlers/msw-route-reconciliation.js
 *
 * Server-side API handler for Municipal Solid Waste Collection Route and
 * Missed-Pickup Reconciliation System (#4345).
 *
 * Routes (under /api/msw-route-reconciliation):
 *   GET  /api/msw-route-reconciliation              -> full dashboard data (sources, observations, corrective actions, reconciliation, stale warnings)
 *   GET  /api/msw-route-reconciliation/audit-log    -> append-only audit log (auth + role required)
 *   GET  /api/msw-route-reconciliation/export       -> plain-text reconciliation checklist (no auth required)
 *   POST /api/msw-route-reconciliation/source       -> submit a new schedule source for review
 *   POST /api/msw-route-reconciliation/source/review -> approve/reject/retire a source (auth + role)
 *   POST /api/msw-route-reconciliation/observation  -> record a resident missed-pickup observation
 *   POST /api/msw-route-reconciliation/action       -> raise a corrective action (auth + role)
 *   POST /api/msw-route-reconciliation/action/update -> update corrective action status (auth + role)
 */

import { createRateLimiter, clientKey } from '../abuseGuard.js';
import {
  MswRouteReconciliationService,
  authorizeReconciliationActor,
  hasForbiddenReconciliationPII,
} from '../../../src/services/mswRouteReconciliationService.js';

const rateLimiter = createRateLimiter({ limit: 40, windowMs: 60 * 1000 });
const reconciliationService = new MswRouteReconciliationService({ seed: true });

async function resolveActor(req) {
  if (req?.auth && req.auth.userId) return req.auth;
  try {
    if (!process.env.CLERK_SECRET_KEY) return null;
    const { createClerkClient } = await import('@clerk/clerk-sdk-node');
    const clerkClient = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
    const authHeader = req.headers?.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return null;
    const { sub: userId, role, publicMetadata } = await clerkClient.verifyToken(token);
    return {
      userId,
      role: role || publicMetadata?.role || 'citizen',
      jurisdiction: publicMetadata?.jurisdiction || '',
    };
  } catch {
    return null;
  }
}

function getSubRoute(req) {
  const rawUrl = String(req.url || '/');
  const pathname = rawUrl.split('?')[0];
  const idx = pathname.indexOf('/msw-route-reconciliation');
  if (idx === -1) return '/';
  const sub = pathname.slice(idx + '/msw-route-reconciliation'.length);
  return sub || '/';
}

export default async function handler(req, res) {
  const key = clientKey(req);
  const rate = rateLimiter.take(key);
  if (!rate.allowed) {
    return res.status(429).json({
      error: 'rate_limit_exceeded',
      retryAfterSeconds: rate.retryAfterSeconds,
      message: 'Too many requests. Please retry shortly.',
    });
  }

  const method = String(req.method || 'GET').toUpperCase();
  const subRoute = getSubRoute(req);

  // ── GET / — dashboard data ────────────────────────────────────────────────
  if (method === 'GET' && subRoute === '/') {
    const wardId = req.query?.wardId || 'all';
    const data = reconciliationService.listDashboardData({ wardId });
    return res.status(200).json(data);
  }

  // ── GET /audit-log — append-only audit log ────────────────────────────────
  if (method === 'GET' && subRoute === '/audit-log') {
    const actor = await resolveActor(req);
    if (!actor) return res.status(401).json({ error: 'authentication_required' });
    const auth = authorizeReconciliationActor(actor);
    if (!auth.allowed) return res.status(403).json({ error: auth.reason });
    return res.status(200).json({ auditLog: reconciliationService.getAuditLog() });
  }

  // ── GET /export — plain-text checklist (no auth required) ────────────────
  if (method === 'GET' && subRoute === '/export') {
    const wardId = req.query?.wardId || 'all';
    const includeNonRecurring = req.query?.includeNonRecurring === 'true';
    const checklist = reconciliationService.exportReconciliationChecklist({ wardId, includeNonRecurring });
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="msw-reconciliation-${wardId}.txt"`);
    return res.status(200).send(checklist);
  }

  // ── POST /source — submit schedule source ─────────────────────────────────
  if (method === 'POST' && subRoute === '/source') {
    const body = req.body || {};
    if (hasForbiddenReconciliationPII(body)) {
      return res.status(400).json({ error: 'pii_rejected', message: 'Source submission contains forbidden PII.' });
    }
    const actor = await resolveActor(req);
    try {
      const source = reconciliationService.submitScheduleSource({ ...body, actor: actor || { role: 'citizen' } });
      return res.status(201).json({ source });
    } catch (err) {
      return res.status(400).json({ error: 'invalid_source', message: err.message });
    }
  }

  // ── POST /source/review — approve/reject/retire ───────────────────────────
  if (method === 'POST' && subRoute === '/source/review') {
    const actor = await resolveActor(req);
    if (!actor) return res.status(401).json({ error: 'authentication_required' });
    const body = req.body || {};
    if (hasForbiddenReconciliationPII(body)) {
      return res.status(400).json({ error: 'pii_rejected', message: 'Review note contains forbidden PII.' });
    }
    try {
      const source = reconciliationService.reviewScheduleSource({
        sourceId: body.sourceId,
        newState: body.newState,
        reviewNote: body.reviewNote || '',
        actor,
      });
      return res.status(200).json({ source });
    } catch (err) {
      const status = err.message.startsWith('Unauthorized') ? 403 : 400;
      return res.status(status).json({
        error: status === 403 ? 'forbidden' : 'invalid_review',
        message: err.message,
      });
    }
  }

  // ── POST /observation — record resident observation ───────────────────────
  if (method === 'POST' && subRoute === '/observation') {
    const body = req.body || {};
    if (hasForbiddenReconciliationPII(body)) {
      return res.status(400).json({
        error: 'pii_rejected',
        message: 'Observations must not include Aadhaar, PAN, phone, email, OTP, or biometrics.',
      });
    }
    try {
      const result = reconciliationService.recordObservation(body);
      return res.status(201).json(result);
    } catch (err) {
      return res.status(400).json({ error: 'invalid_observation', message: err.message });
    }
  }

  // ── POST /action — raise corrective action ────────────────────────────────
  if (method === 'POST' && subRoute === '/action') {
    const actor = await resolveActor(req);
    if (!actor) return res.status(401).json({ error: 'authentication_required' });
    const body = req.body || {};
    if (hasForbiddenReconciliationPII(body)) {
      return res.status(400).json({ error: 'pii_rejected', message: 'Corrective action contains forbidden PII.' });
    }
    try {
      const action = reconciliationService.raiseCorrectiveAction({ ...body, actor });
      return res.status(201).json({ action });
    } catch (err) {
      const status = err.message.startsWith('Unauthorized') ? 403 : 400;
      return res.status(status).json({
        error: status === 403 ? 'forbidden' : 'invalid_action',
        message: err.message,
      });
    }
  }

  // ── POST /action/update — update corrective action status ─────────────────
  if (method === 'POST' && subRoute === '/action/update') {
    const actor = await resolveActor(req);
    if (!actor) return res.status(401).json({ error: 'authentication_required' });
    const body = req.body || {};
    if (hasForbiddenReconciliationPII(body)) {
      return res.status(400).json({ error: 'pii_rejected', message: 'Action update contains forbidden PII.' });
    }
    try {
      const action = reconciliationService.updateCorrectiveAction({ ...body, actor });
      return res.status(200).json({ action });
    } catch (err) {
      const status = err.message.startsWith('Unauthorized') ? 403 : 400;
      return res.status(status).json({
        error: status === 403 ? 'forbidden' : 'invalid_update',
        message: err.message,
      });
    }
  }

  return res.status(405).json({ error: 'method_not_allowed' });
}

export function resetMswReconciliationForTesting() {
  const fresh = new MswRouteReconciliationService({ seed: true });
  reconciliationService.scheduleSources = fresh.scheduleSources;
  reconciliationService.observations = fresh.observations;
  reconciliationService.correctiveActions = fresh.correctiveActions;
  reconciliationService.auditLog = [];
}
