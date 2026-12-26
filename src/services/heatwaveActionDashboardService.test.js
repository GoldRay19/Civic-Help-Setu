import { describe, it, expect, beforeEach } from 'vitest';
import {
  SERVICE_CATEGORIES,
  RECORD_ORIGIN,
  DATA_TRUST_STATUS,
  JURISDICTIONS,
  OFFICIAL_HEATWAVE_RECORDS,
  HEATWAVE_SYNTHETIC_TEST_FIXTURES,
} from '../data/heatwaveActionDashboardData.js';
import {
  HEATWAVE_ACTION_STORAGE_KEY,
  readHeatwaveActionState,
} from './heatwaveActionStorage.js';
import { STORAGE_INVENTORY_ALLOWLIST } from './sensitiveStorageGuardService.js';
import {
  evaluateRecordTrustStatus,
  evaluateClaimWithoutInference,
  getJurisdictionDashboardSnapshot,
  submitFacilityCorrectionReport,
  getAllUserObservations,
  getHumanReviewQueue,
  processReviewQueueDecision,
  addCaseMilestone,
  getCaseMilestones,
  removeCaseMilestone,
  exportChronology,
  getDashboardCopy,
  getPlainLanguageSteps,
  searchGlossary,
  getRoleChecklist,
  setHeatwaveStorageConsent,
  resetHeatwaveActionStorageForTesting,
  getAuditHistory,
} from './heatwaveActionDashboardService.js';

const AS_OF_DATE = new Date('2026-05-20T10:00:00Z');
const getFixtureSnapshot = (options) => getJurisdictionDashboardSnapshot({ records: HEATWAVE_SYNTHETIC_TEST_FIXTURES, ...options });
const getFixtureReviewQueue = (options) => getHumanReviewQueue({ records: HEATWAVE_SYNTHETIC_TEST_FIXTURES, ...options });

describe('Heatwave Action Dashboard Service (#3793)', () => {
  beforeEach(() => {
    resetHeatwaveActionStorageForTesting();
  });

  it('registers its consent-gated storage key in STORAGE_INVENTORY_ALLOWLIST', () => {
    const entry = STORAGE_INVENTORY_ALLOWLIST[HEATWAVE_ACTION_STORAGE_KEY];
    expect(entry).toBeTruthy();
    expect(entry.consentRequired).toBe(true);
    expect(entry.storageType).toBe('localStorage');
  });

  it('models authority, geography, service category, official URLs, and dates explicitly', () => {
    const snap = getFixtureSnapshot({
      jurisdictionCode: 'GJ-AHMEDABAD',
      asOfDate: AS_OF_DATE,
    });
    expect(snap.ok).toBe(true);
    expect(snap.jurisdiction.authorityName).toContain('Ahmedabad Municipal Corporation');
    expect(snap.officialRecords.length).toBeGreaterThanOrEqual(4);

    snap.officialRecords.forEach((rec) => {
      expect(rec.recordOrigin).toBe(RECORD_ORIGIN.OFFICIAL);
      expect(rec.authority?.name).toBeTruthy();
      expect(rec.geography?.state).toBe('Gujarat');
      expect(rec.geography?.district).toBe('Ahmedabad');
      expect(Object.values(SERVICE_CATEGORIES)).toContain(rec.serviceCategory);
      expect(rec.officialSourceUrl).toMatch(/^https:\/\//);
      expect(rec.effectivePeriod.publicationDate).toBeTruthy();
      expect(rec.effectivePeriod.effectiveFrom).toBeTruthy();
      expect(rec.effectivePeriod.verificationDate).toBeTruthy();
    });
  });

  it('handles jurisdiction changes cleanly, including sparse/unavailable and unknown jurisdictions', () => {
    const lko = getFixtureSnapshot({ jurisdictionCode: 'UP-LUCKNOW', asOfDate: AS_OF_DATE });
    expect(lko.ok).toBe(true);
    expect(lko.jurisdiction.district).toBe('Lucknow');

    const amd = getFixtureSnapshot({ jurisdictionCode: 'GJ-AHMEDABAD', asOfDate: AS_OF_DATE });
    expect(amd.ok).toBe(true);
    expect(amd.jurisdiction.district).toBe('Ahmedabad');
    expect(amd.officialRecords.every((r) => r.jurisdictionCode === 'GJ-AHMEDABAD')).toBe(true);

    // Sparse / unavailable jurisdiction explicitly surfaces unavailable without inference
    const sambalpur = getFixtureSnapshot({ jurisdictionCode: 'OD-SAMBALPUR', asOfDate: AS_OF_DATE });
    expect(sambalpur.ok).toBe(true);
    expect(sambalpur.overallAvailability).toBe(DATA_TRUST_STATUS.UNAVAILABLE);
    expect(sambalpur.categoryAvailability[SERVICE_CATEGORIES.COOLING_CENTRE]).toBe(DATA_TRUST_STATUS.UNAVAILABLE);
    expect(sambalpur.categoryAvailability[SERVICE_CATEGORIES.WORKER_ADVISORY]).toBe(DATA_TRUST_STATUS.UNAVAILABLE);

    // Unknown jurisdiction returns explicit error state
    const unknown = getFixtureSnapshot({ jurisdictionCode: 'XX-UNKNOWN', asOfDate: AS_OF_DATE });
    expect(unknown.ok).toBe(false);
    expect(unknown.errorCode).toBe('UNKNOWN_JURISDICTION');
    expect(unknown.availableJurisdictions.length).toBe(JURISDICTIONS.length);
  });

  it('detects stale sources, expired effective periods, incomplete records, and conflicting bulletins', () => {
    const staleRec = HEATWAVE_SYNTHETIC_TEST_FIXTURES.find((r) => r.id === 'cc-up-lko-02-stale');
    expect(evaluateRecordTrustStatus(staleRec, AS_OF_DATE).trustStatus).toBe(DATA_TRUST_STATUS.STALE);

    const expiredRec = HEATWAVE_SYNTHETIC_TEST_FIXTURES.find((r) => r.id === 'wp-up-lko-02-expired');
    expect(evaluateRecordTrustStatus(expiredRec, AS_OF_DATE).trustStatus).toBe(DATA_TRUST_STATUS.EXPIRED);

    const incompleteRec = HEATWAVE_SYNTHETIC_TEST_FIXTURES.find((r) => r.id === 'cc-dl-nd-02-incomplete');
    const incompleteEval = evaluateRecordTrustStatus(incompleteRec, AS_OF_DATE);
    expect(incompleteEval.trustStatus).toBe(DATA_TRUST_STATUS.INCOMPLETE);
    expect(incompleteEval.reasons.some((r) => r.includes('official source URL'))).toBe(true);
    expect(incompleteEval.reasons.some((r) => r.includes('verificationDate'))).toBe(true);

    const lkoSnap = getFixtureSnapshot({ jurisdictionCode: 'UP-LUCKNOW', asOfDate: AS_OF_DATE });
    expect(lkoSnap.staleAlerts.some((a) => a.recordId === 'cc-up-lko-02-stale')).toBe(true);
    expect(lkoSnap.staleAlerts.some((a) => a.recordId === 'wp-up-lko-02-expired')).toBe(true);
    expect(lkoSnap.conflicts.length).toBe(1);
    expect(lkoSnap.conflicts[0].recordIds).toEqual(['ha-up-lko-2026-01', 'ha-up-lko-2026-02-conflict']);

    const delhiSnap = getFixtureSnapshot({ jurisdictionCode: 'DL-NEWDELHI', asOfDate: AS_OF_DATE });
    const incompleteEnriched = delhiSnap.officialRecords.find((r) => r.id === 'cc-dl-nd-02-incomplete');
    expect(incompleteEnriched.unknownFields).toContain('operatingHours');
    expect(incompleteEnriched.unknownFields).toContain('wheelchairAccessible');
  });

  it('never infers eligibility, deadlines, amounts, or legal outcomes without a current authoritative source', () => {
    const currentWorkerAdv = HEATWAVE_SYNTHETIC_TEST_FIXTURES.find((r) => r.id === 'wa-up-lko-01');
    expect(evaluateClaimWithoutInference(currentWorkerAdv, 'eligibility', AS_OF_DATE).status).toBe(
      DATA_TRUST_STATUS.CURRENT
    );
    // amountNote and legalOutcomeNote are null -> explicitly unavailable, never inferred
    const amountRes = evaluateClaimWithoutInference(currentWorkerAdv, 'amount', AS_OF_DATE);
    expect(amountRes.status).toBe(DATA_TRUST_STATUS.UNAVAILABLE);
    expect(amountRes.inferred).toBe(false);
    expect(amountRes.value).toBeNull();

    const legalRes = evaluateClaimWithoutInference(currentWorkerAdv, 'legalOutcome', AS_OF_DATE);
    expect(legalRes.status).toBe(DATA_TRUST_STATUS.UNAVAILABLE);
    expect(legalRes.inferred).toBe(false);

    // Expired/stale 2025 worker advisory refuses to state eligibility even though eligibilityNote text exists
    const staleWorkerAdv = HEATWAVE_SYNTHETIC_TEST_FIXTURES.find((r) => r.id === 'wa-mh-ngp-02-stale');
    const staleClaim = evaluateClaimWithoutInference(staleWorkerAdv, 'eligibility', AS_OF_DATE);
    expect(staleClaim.status).toBe(DATA_TRUST_STATUS.EXPIRED);
    expect(staleClaim.inferred).toBe(false);
    expect(staleClaim.value).toBeNull();

    // Conflicting alert refuses to state eligibility until conflict is resolved
    const conflictAlert = HEATWAVE_SYNTHETIC_TEST_FIXTURES.find((r) => r.id === 'ha-up-lko-2026-01');
    const conflictClaim = evaluateClaimWithoutInference(
      conflictAlert,
      'eligibility',
      AS_OF_DATE,
      new Set(['ha-up-lko-2026-01'])
    );
    expect(conflictClaim.status).toBe(DATA_TRUST_STATUS.CONFLICTING);
    expect(conflictClaim.value).toBeNull();
  });

  it('keeps user reports private until explicitly shared and moderated, and detects duplicates and incomplete reports', () => {
    // Incomplete report is rejected cleanly
    const incomplete = submitFacilityCorrectionReport(
      { jurisdictionCode: 'UP-LUCKNOW', targetRecordId: 'cc-up-lko-01', issueType: '', observationNote: 'short' },
      AS_OF_DATE
    );
    expect(incomplete.ok).toBe(false);
    expect(incomplete.errorCode).toBe('INCOMPLETE_REPORT');

    // Private report (no share consent) stays private and out of public list and out of moderation queue
    const privateRes = submitFacilityCorrectionReport(
      {
        jurisdictionCode: 'UP-LUCKNOW',
        targetRecordId: 'cc-up-lko-01',
        issueType: 'no_ors',
        observationNote: 'ORS packets were temporarily finished at 14:15 IST.',
        explicitShareConsent: false,
      },
      AS_OF_DATE
    );
    expect(privateRes.ok).toBe(true);
    expect(privateRes.observation.visibility).toBe('private');
    expect(privateRes.observation.moderationStatus).toBe('private_draft');

    // Shared report enters pending_review, still hidden publicly until human approval
    const sharedRes = submitFacilityCorrectionReport(
      {
        jurisdictionCode: 'UP-LUCKNOW',
        targetRecordId: 'wp-up-lko-01',
        issueType: 'no_water',
        observationNote: 'Water cooler tank was empty during afternoon peak.',
        explicitShareConsent: true,
      },
      AS_OF_DATE
    );
    expect(sharedRes.ok).toBe(true);
    expect(sharedRes.observation.visibility).toBe('private');
    expect(sharedRes.observation.moderationStatus).toBe('pending_review');

    let snap = getFixtureSnapshot({ jurisdictionCode: 'UP-LUCKNOW', asOfDate: AS_OF_DATE });
    expect(snap.publicCommunityObservations).toHaveLength(0);
    expect(snap.privateObservationsCount).toBe(2);

    // Duplicate report detection
    const dupRes = submitFacilityCorrectionReport(
      {
        jurisdictionCode: 'UP-LUCKNOW',
        targetRecordId: 'wp-up-lko-01',
        issueType: 'no_water',
        observationNote: 'Second report confirming water tank empty at Hazratganj booth.',
        explicitShareConsent: true,
      },
      AS_OF_DATE
    );
    expect(dupRes.ok).toBe(true);
    expect(dupRes.isDuplicate).toBe(true);
    expect(dupRes.duplicateOfId).toBe(sharedRes.observation.id);
    expect(dupRes.observation.moderationStatus).toBe('flagged_duplicate');

    // Human review queue lists both pending_review and flagged_duplicate + stale + conflicts
    const queue = getFixtureReviewQueue({ jurisdictionCode: 'UP-LUCKNOW', asOfDate: AS_OF_DATE });
    expect(queue.items.some((i) => i.queueId === sharedRes.observation.id && i.itemType === 'facility_correction')).toBe(true);
    expect(queue.items.some((i) => i.queueId === dupRes.observation.id && i.itemType === 'duplicate_report')).toBe(true);
    expect(queue.items.some((i) => i.itemType === 'source_conflict')).toBe(true);
    expect(queue.items.some((i) => i.itemType === 'stale_or_incomplete_entry')).toBe(true);

    // Approve first observation -> becomes public community observation (distinct from official)
    const approveRes = processReviewQueueDecision({
      queueId: sharedRes.observation.id,
      action: 'approve_correction',
      rationale: 'Verified by ward responder inspection.',
      asOfDate: AS_OF_DATE,
    });
    expect(approveRes.ok).toBe(true);

    // Reject duplicate -> stays private
    const rejectDupRes = processReviewQueueDecision({
      queueId: dupRes.observation.id,
      action: 'reject_duplicate',
      rationale: 'Duplicate of already-approved Hazratganj observation.',
      asOfDate: AS_OF_DATE,
    });
    expect(rejectDupRes.ok).toBe(true);

    snap = getFixtureSnapshot({ jurisdictionCode: 'UP-LUCKNOW', asOfDate: AS_OF_DATE });
    expect(snap.publicCommunityObservations).toHaveLength(1);
    expect(snap.publicCommunityObservations[0].recordOrigin).toBe(RECORD_ORIGIN.COMMUNITY);
    expect(getAllUserObservations()).toHaveLength(3);
  });

  it('rejects credentials and sensitive personal data across reports, milestones, and moderation rationale', () => {
    const aadhaarReport = submitFacilityCorrectionReport(
      {
        jurisdictionCode: 'UP-LUCKNOW',
        targetRecordId: 'cc-up-lko-01',
        issueType: 'no_water',
        observationNote: 'Supervisor Aadhaar 2345 6789 0123 noted on clipboard.',
      },
      AS_OF_DATE
    );
    expect(aadhaarReport.ok).toBe(false);
    expect(aadhaarReport.errorCode).toBe('SENSITIVE_DATA_REJECTED');

    const credReport = submitFacilityCorrectionReport(
      {
        jurisdictionCode: 'UP-LUCKNOW',
        targetRecordId: 'cc-up-lko-01',
        issueType: 'no_water',
        observationNote: 'Login OTP is 492810 for gate kiosk.',
        password: 'secret-password',
      },
      AS_OF_DATE
    );
    expect(credReport.ok).toBe(false);
    expect(credReport.errorCode).toBe('SENSITIVE_DATA_REJECTED');

    const phoneMilestone = addCaseMilestone(
      {
        jurisdictionCode: 'UP-LUCKNOW',
        title: 'Called contractor 9876543210',
        notes: 'Email worker@gmail.com',
      },
      AS_OF_DATE
    );
    expect(phoneMilestone.ok).toBe(false);
    expect(phoneMilestone.errorCode).toBe('SENSITIVE_DATA_REJECTED');
  });

  it('supports private case milestones, downloadable JSON/text chronology, and consent-gated storage', () => {
    const mockStorageMap = new Map();
    const mockStorage = {
      getItem: (k) => (mockStorageMap.has(k) ? mockStorageMap.get(k) : null),
      setItem: (k, v) => mockStorageMap.set(k, v),
      removeItem: (k) => mockStorageMap.delete(k),
    };

    // Without consent, nothing writes to browser storage
    const m1 = addCaseMilestone(
      {
        jurisdictionCode: 'GJ-AHMEDABAD',
        role: 'outdoor_worker',
        title: 'Requested afternoon shade canopy at site',
        notes: 'Logged shift rest window 12:00-16:00 per AMC HAP.',
        occurredAt: '2026-05-19',
      },
      AS_OF_DATE,
      mockStorage
    );
    expect(m1.ok).toBe(true);
    expect(mockStorageMap.size).toBe(0);

    // Grant storage consent -> persists safely
    const consentRes = setHeatwaveStorageConsent(true, mockStorage);
    expect(consentRes.consentGranted).toBe(true);
    expect(mockStorageMap.has(HEATWAVE_ACTION_STORAGE_KEY)).toBe(true);
    expect(readHeatwaveActionState(mockStorage).milestones).toHaveLength(1);

    const jsonBundle = exportChronology({
      jurisdictionCode: 'GJ-AHMEDABAD',
      format: 'json',
      asOfDate: AS_OF_DATE,
      customStorage: mockStorage,
    });
    expect(jsonBundle.entryCount).toBe(1);
    const parsed = JSON.parse(jsonBundle.content);
    expect(parsed.entries[0].title).toContain('Requested afternoon shade canopy');

    const textBundle = exportChronology({
      jurisdictionCode: 'GJ-AHMEDABAD',
      format: 'text',
      asOfDate: AS_OF_DATE,
      customStorage: mockStorage,
    });
    expect(textBundle.content).toContain('HEATWAVE ACTION PRIVATE CHRONOLOGY');
    expect(textBundle.content).toContain('Requested afternoon shade canopy');

    // Remove milestone
    const removed = removeCaseMilestone(m1.milestone.id, mockStorage);
    expect(removed.removed).toBe(true);
    expect(getCaseMilestones('GJ-AHMEDABAD', mockStorage)).toHaveLength(0);

    // Revoking consent clears browser storage
    setHeatwaveStorageConsent(false, mockStorage);
    expect(mockStorageMap.has(HEATWAVE_ACTION_STORAGE_KEY)).toBe(false);
  });

  it('tracks immutable audit history for review queue conflict and stale-record resolution', () => {
    const resConflict = processReviewQueueDecision({
      queueId: 'conflict-lko-alert-window',
      action: 'resolve_conflict',
      rationale: 'DDMA Red Alert supersedes earlier Zone-4 Orange bulletin.',
      actorRole: 'ddma_reviewer',
      asOfDate: AS_OF_DATE,
    });
    expect(resConflict.ok).toBe(true);

    const resStale = processReviewQueueDecision({
      queueId: 'cc-up-lko-02-stale',
      action: 'mark_reverified',
      rationale: 'Confirmed Alambagh pavilion open with ward inspector.',
      actorRole: 'lmc_inspector',
      asOfDate: AS_OF_DATE,
    });
    expect(resStale.ok).toBe(true);

    const snap = getFixtureSnapshot({ jurisdictionCode: 'UP-LUCKNOW', asOfDate: AS_OF_DATE });
    expect(snap.conflicts).toHaveLength(0);
    expect(snap.staleAlerts.some((a) => a.recordId === 'cc-up-lko-02-stale')).toBe(false);

    const audit = getAuditHistory();
    expect(audit).toHaveLength(2);
    expect(audit[0].actorRole).toBe('lmc_inspector');
    expect(audit[1].action).toBe('resolve_conflict');
  });

  it('provides multilingual copy, plain-language steps, glossary search, role checklists, and low-bandwidth mode', () => {
    expect(getDashboardCopy('en').title).toContain('Heatwave Relief');
    expect(getDashboardCopy('hi').title).toContain('हीटवेव');
    expect(getDashboardCopy('ta').title).toContain('வெப்ப');
    expect(getDashboardCopy('bn').title).toContain('তাপপ্রবাহ');
    expect(getDashboardCopy('xx').title).toBe(getDashboardCopy('en').title);

    expect(getPlainLanguageSteps().length).toBeGreaterThanOrEqual(5);
    expect(searchGlossary('ORS').length).toBeGreaterThanOrEqual(1);
    expect(getRoleChecklist('employer_supervisor').items.length).toBeGreaterThanOrEqual(4);

    const lowBw = getFixtureSnapshot({
      jurisdictionCode: 'UP-LUCKNOW',
      lowBandwidthMode: true,
      asOfDate: AS_OF_DATE,
    });
    expect(lowBw.lowBandwidthMode).toBe(true);
    expect(lowBw.compactPayload.records.length).toBeGreaterThan(0);
    expect(lowBw.compactPayload.helpline).toBe(null);
  });

  it('keeps synthetic records out of production snapshots and evaluates expiry against the current date', () => {
    expect(OFFICIAL_HEATWAVE_RECORDS).toEqual([]);
    const production = getJurisdictionDashboardSnapshot({ jurisdictionCode: 'UP-LUCKNOW', asOfDate: new Date('2026-12-01T00:00:00Z') });
    expect(production.overallAvailability).toBe(DATA_TRUST_STATUS.UNAVAILABLE);
    expect(production.officialRecords).toEqual([]);

    const expiredAlert = HEATWAVE_SYNTHETIC_TEST_FIXTURES.find((record) => record.id === 'ha-up-lko-2026-01');
    expect(evaluateRecordTrustStatus(expiredAlert, new Date('2026-12-01T00:00:00Z')).trustStatus).toBe(DATA_TRUST_STATUS.EXPIRED);
  });

  it('accepts a closed or inaccessible facility observation and flags a duplicate for review', () => {
    const first = submitFacilityCorrectionReport({
      jurisdictionCode: 'UP-LUCKNOW',
      targetRecordId: 'sample-cooling-centre',
      issueType: 'accessibility_barrier',
      observationNote: 'Step-free public entrance was unavailable during this visit.',
      explicitShareConsent: true,
    }, AS_OF_DATE);
    const duplicate = submitFacilityCorrectionReport({
      jurisdictionCode: 'UP-LUCKNOW',
      targetRecordId: 'sample-cooling-centre',
      issueType: 'accessibility_barrier',
      observationNote: 'The same entrance remains inaccessible today.',
      explicitShareConsent: true,
    }, AS_OF_DATE);
    expect(first.ok).toBe(true);
    expect(first.observation.visibility).toBe('private');
    expect(duplicate.isDuplicate).toBe(true);
    expect(duplicate.observation.moderationStatus).toBe('flagged_duplicate');
  });
});
