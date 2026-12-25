/* global Buffer */
import { createHash } from 'node:crypto';
import { FieldPath } from 'firebase-admin/firestore';
import { getFirestoreAdmin } from './firebaseAdmin.js';
import { transitionFacilityCorrection } from '../../src/services/communityFacilityCorrectionService.js';

export class FacilityCorrectionStoreError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

const REPORTS = 'communityFacilityCorrectionReports';
const AUDIT = 'communityFacilityCorrectionAudit';
const hash = (value) => createHash('sha256').update(String(value)).digest('hex');

function decodeCursor(cursor) {
  if (!cursor) return null;
  if (typeof cursor !== 'string' || cursor.length > 500 || !/^[\w-]+$/.test(cursor)) {
    throw new FacilityCorrectionStoreError('invalid_cursor');
  }
  try {
    const decoded = JSON.parse(Buffer.from(cursor, 'base64url').toString());
    if (!Array.isArray(decoded) || decoded.length !== 2
      || typeof decoded[0] !== 'string' || Number.isNaN(Date.parse(decoded[0]))
      || typeof decoded[1] !== 'string' || !/^[a-f0-9]{64}$/.test(decoded[1])) throw new Error();
    return decoded;
  } catch {
    throw new FacilityCorrectionStoreError('invalid_cursor');
  }
}

function inJurisdiction(report, scope) {
  if (!scope || scope === '*') return true;
  const normalized = String(scope).trim().toLowerCase();
  return [report?.jurisdiction?.state, report?.jurisdiction?.district]
    .some((value) => String(value || '').trim().toLowerCase() === normalized);
}

export class FirestoreCommunityFacilityCorrectionStore {
  constructor(db, { now = () => new Date() } = {}) {
    this.db = db;
    this.reports = db.collection(REPORTS);
    this.audit = db.collection(AUDIT);
    this.now = now;
  }

  async submit(report, idempotencyKey) {
    if (typeof idempotencyKey !== 'string' || !/^[a-zA-Z0-9_-]{16,128}$/.test(idempotencyKey)) {
      throw new FacilityCorrectionStoreError('invalid_idempotency_key');
    }
    const reportId = hash(`community-facility-correction:${idempotencyKey}`);
    const payloadHash = hash(JSON.stringify(report));
    const ref = this.reports.doc(reportId);
    return this.db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (snapshot.exists) {
        const prior = snapshot.data();
        if (prior.payloadHash !== payloadHash) throw new FacilityCorrectionStoreError('idempotency_conflict');
        const saved = { ...prior };
        delete saved.payloadHash;
        return { report: saved, duplicate: true };
      }

      const submittedAt = this.now().toISOString();
      const record = {
        ...report,
        id: reportId,
        jurisdictionTokens: [report.jurisdiction?.state, report.jurisdiction?.district]
          .map((value) => String(value || '').trim().toLowerCase())
          .filter(Boolean),
        submittedAt,
        updatedAt: submittedAt,
        status: 'submitted',
        revision: 1,
        referenceVerification: null,
        payloadHash,
      };
      const auditEntry = {
        schemaVersion: 'public-facility-correction-audit/v1',
        id: `${reportId}-0001`, reportId, revision: 1,
        action: 'report_submitted', previousStatus: null, nextStatus: 'submitted',
        reason: 'A public facility information report was submitted for moderator review.',
        reviewerRef: null, occurredAt: submittedAt,
      };
      tx.create(ref, record);
      tx.create(this.audit.doc(auditEntry.id), auditEntry);
      const saved = { ...record };
      delete saved.payloadHash;
      return { report: saved, duplicate: false };
    });
  }

  async list({ limit = 20, cursor = null, jurisdiction = '*' } = {}) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new FacilityCorrectionStoreError('invalid_limit');
    const after = decodeCursor(cursor);
    let query = this.reports;
    if (jurisdiction && jurisdiction !== '*') {
      query = query.where('jurisdictionTokens', 'array-contains', String(jurisdiction).trim().toLowerCase());
    }
    query = query.orderBy('submittedAt', 'desc').orderBy(FieldPath.documentId(), 'desc');
    if (after) query = query.startAfter(...after);
    const snapshot = await query.limit(limit + 1).get();
    const hasMore = snapshot.docs.length > limit;
    const page = snapshot.docs.slice(0, limit);
    const rows = page.map((doc) => {
      const record = { ...doc.data() };
      delete record.payloadHash;
      return record;
    });
    const last = page.at(-1);
    return {
      items: rows,
      nextCursor: hasMore && last
        ? Buffer.from(JSON.stringify([last.data().submittedAt, last.id])).toString('base64url')
        : null,
    };
  }

  async get(reportId) {
    if (!/^[a-f0-9]{64}$/.test(String(reportId || ''))) throw new FacilityCorrectionStoreError('invalid_report_id');
    const snapshot = await this.reports.doc(reportId).get();
    if (!snapshot.exists) return null;
    const record = { ...snapshot.data() };
    delete record.payloadHash;
    return record;
  }

  async review({ reportId, action, expectedRevision, reason, reviewerRef, jurisdiction = '*', verifiedSource = null }) {
    const ref = this.reports.doc(reportId);
    return this.db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) throw new FacilityCorrectionStoreError('not_found');
      const current = snapshot.data();
      if (!inJurisdiction(current, jurisdiction)) throw new FacilityCorrectionStoreError('jurisdiction_denied');
      if (current.revision !== expectedRevision) throw new FacilityCorrectionStoreError('revision_conflict');
      if (action === 'verify' && (!verifiedSource?.url || !verifiedSource?.issuingAuthority)) {
        throw new FacilityCorrectionStoreError('source_required');
      }
      const transition = transitionFacilityCorrection(current.status, action);
      if (!transition.valid) throw new FacilityCorrectionStoreError('invalid_transition');

      const occurredAt = this.now().toISOString();
      const nextRevision = current.revision + 1;
      const updated = {
        status: transition.nextStatus,
        revision: nextRevision,
        updatedAt: occurredAt,
        reviewReason: reason,
        ...(action === 'verify' ? {
          referenceVerification: {
            state: 'moderator_checked',
            sourceUrl: verifiedSource.url,
            issuingAuthority: verifiedSource.issuingAuthority,
            publicationDate: verifiedSource.publicationDate || null,
            publicationDateState: verifiedSource.publicationDate ? 'published' : 'not_stated',
            lastVerifiedAt: occurredAt,
            reviewerRef,
          },
        } : {}),
      };
      const auditEntry = {
        schemaVersion: 'public-facility-correction-audit/v1',
        id: `${reportId}-${String(nextRevision).padStart(4, '0')}`,
        reportId,
        revision: nextRevision,
        action,
        previousStatus: current.status,
        nextStatus: transition.nextStatus,
        reason,
        reviewerRef,
        occurredAt,
      };
      tx.update(ref, updated);
      tx.create(this.audit.doc(auditEntry.id), auditEntry);
      const result = { ...current, ...updated };
      delete result.payloadHash;
      return result;
    });
  }

  async listAudit(reportId, { jurisdiction = '*', limit = 100 } = {}) {
    const report = await this.get(reportId);
    if (!report) throw new FacilityCorrectionStoreError('not_found');
    if (!inJurisdiction(report, jurisdiction)) throw new FacilityCorrectionStoreError('jurisdiction_denied');
    const snapshot = await this.audit.where('reportId', '==', reportId).limit(limit).get();
    return snapshot.docs.map((doc) => doc.data()).sort((a, b) => a.revision - b.revision);
  }
}

export async function getProductionCommunityFacilityCorrectionStore() {
  const db = await getFirestoreAdmin();
  if (!db) throw new FacilityCorrectionStoreError('storage_unavailable');
  return new FirestoreCommunityFacilityCorrectionStore(db);
}
