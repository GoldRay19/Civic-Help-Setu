import { describe, it, expect } from 'vitest';
import { buildHostelProfiles } from './dashboardEngine.js';
import { createInitialHostelDataset } from './dataset.js';
import {
  EDITORIAL_ROLES,
  REVIEW_REASONS,
  REVIEW_STATUSES,
  buildEvidenceBundleCsv,
  buildEvidenceBundleJson,
  createUserObservation,
  detectPiiPatterns,
  neutralizeCsvCell,
  redactSensitiveText,
  scanAuthorityRecordForPii,
  transitionEditorialReviewItem,
} from './privacy.js';
import { DEFAULT_REFERENCE_DATE, OUT_OF_SCOPE_DISCLAIMER } from './schemas.js';
import {
  STORAGE_KEY,
  clearDashboardOverlay,
  loadDashboardOverlay,
  saveDashboardOverlay,
} from './storage.js';

describe('hostelMaintenanceDisclosureDashboard privacy, editorial review & exports (#5618)', () => {
  it('detects and redacts unnecessary personal identifiers', () => {
    const sample =
      'Resident Aadhaar 1234 5678 9012 PAN ABCDE1234F phone 9876543210 email student@example.com Room 204.';
    const hits = detectPiiPatterns(sample);
    expect(hits.map((h) => h.type)).toEqual(
      expect.arrayContaining(['aadhaar', 'pan', 'phone', 'email', 'room_or_bed']),
    );
    const { sanitized, wasRedacted } = redactSensitiveText(sample);
    expect(wasRedacted).toBe(true);
    expect(sanitized).toContain('[REDACTED-AADHAAR]');
    expect(sanitized).toContain('[REDACTED-PAN]');
    expect(sanitized).toContain('[REDACTED-PHONE]');
    expect(sanitized).toContain('[REDACTED-EMAIL]');
    expect(sanitized).toContain('[REDACTED-RESIDENT-ID]');
    expect(sanitized).not.toContain('9876543210');
    expect(sanitized).not.toContain('student@example.com');

    // Non-personal policy phrases must not trigger false-positive room ID redaction
    expect(detectPiiPatterns('Room-Sharing Rulebook with room count and bed availability.')).toEqual([]);
    expect(redactSensitiveText('Issue in Room B-12').sanitized).toBe('Issue in [REDACTED-RESIDENT-ID]');
  });

  it('blocks personal data inside authority records while permitting institutional .gov.in desks', () => {
    const safeAuthority = {
      name: 'District Office',
      summary: 'Maintenance circular reference.',
      grievanceContacts: [
        {
          deskName: 'District Hostel Helpdesk',
          email: 'desk@upsdc.gov.in',
          phone: '0522-2230000',
          isInstitutionalDesk: true,
        },
      ],
    };
    expect(scanAuthorityRecordForPii(safeAuthority)).toEqual([]);

    const unsafeAuthority = {
      name: 'District Office',
      summary: 'Call warden 9876543210 personally.',
      grievanceContacts: [
        {
          deskName: 'Personal Warden Phone',
          email: 'warden@gmail.com',
          phone: '9876543210',
          isInstitutionalDesk: false,
        },
      ],
    };
    const findings = scanAuthorityRecordForPii(unsafeAuthority);
    expect(findings.length).toBeGreaterThanOrEqual(4);
  });

  it('isolates user observations, holds sensitive content, and escalates legal ambiguity', () => {
    const clean = createUserObservation({
      facilityId: 'fac-up-lko-01',
      category: 'maintenance_gap',
      summary: 'Water tank cleaning notice passed without refreshed schedule.',
      observedDate: '2026-12-29',
    });
    expect(clean.observation.layer).toBe('user_observation');
    expect(clean.observation.verifiedOfficial).toBe(false);
    expect(clean.reviewItem.status).toBe(REVIEW_STATUSES.PENDING_REVIEW);

    const sensitive = createUserObservation({
      facilityId: 'fac-up-lko-01',
      category: 'service_outage',
      summary: 'Issue reported from Room 108 phone 9876543210.',
      observedDate: '2026-12-29',
    });
    expect(sensitive.observation.wasRedacted).toBe(true);
    expect(sensitive.observation.summary).not.toContain('9876543210');
    expect(sensitive.reviewItem.reason).toBe(REVIEW_REASONS.SENSITIVE_CONTENT);
    expect(sensitive.reviewItem.status).toBe(REVIEW_STATUSES.HELD_SENSITIVE);

    const legal = createUserObservation({
      facilityId: 'fac-up-lko-01',
      category: 'occupancy_discrepancy',
      summary: 'Does eviction notice violate legal right or entitlement?',
      observedDate: '2026-12-29',
    });
    expect(legal.reviewItem.reason).toBe(REVIEW_REASONS.LEGAL_AMBIGUITY);
    expect(legal.reviewItem.status).toBe(REVIEW_STATUSES.ESCALATED_LEGAL);
  });

  it('enforces RBAC, transition graph, and rationale note for human editorial review', () => {
    const dataset = createInitialHostelDataset();
    const conflictItem = dataset.initialReviewQueue[0];

    expect(
      transitionEditorialReviewItem(conflictItem, {
        targetStatus: REVIEW_STATUSES.VERIFIED_FOR_UPDATE,
        actorRole: EDITORIAL_ROLES.PUBLIC_VIEWER,
        note: 'Verified against official district order.',
      }).ok,
    ).toBe(false);

    expect(
      transitionEditorialReviewItem(conflictItem, {
        targetStatus: REVIEW_STATUSES.VERIFIED_FOR_UPDATE,
        actorRole: EDITORIAL_ROLES.EDITORIAL_REVIEWER,
        note: 'short',
      }).ok,
    ).toBe(false);

    const step1 = transitionEditorialReviewItem(conflictItem, {
      targetStatus: REVIEW_STATUSES.VERIFIED_FOR_UPDATE,
      actorRole: EDITORIAL_ROLES.EDITORIAL_REVIEWER,
      note: 'Cross-checked district corrigendum ref TNADW/CHE/CORR-2026-19.',
    });
    expect(step1.ok).toBe(true);
    expect(step1.auditEntry.fromStatus).toBe(REVIEW_STATUSES.CONFLICT_UNRESOLVED);
    expect(step1.auditEntry.toStatus).toBe(REVIEW_STATUSES.VERIFIED_FOR_UPDATE);

    // Reviewer cannot finalize RESOLVED_APPLIED; Registry Editor can
    expect(
      transitionEditorialReviewItem(step1.updatedItem, {
        targetStatus: REVIEW_STATUSES.RESOLVED_APPLIED,
        actorRole: EDITORIAL_ROLES.EDITORIAL_REVIEWER,
        note: 'Applying verified update after review.',
      }).ok,
    ).toBe(false);

    const step2 = transitionEditorialReviewItem(step1.updatedItem, {
      targetStatus: REVIEW_STATUSES.RESOLVED_APPLIED,
      actorRole: EDITORIAL_ROLES.REGISTRY_EDITOR,
      note: 'Superseded notice archived and active version bumped.',
    });
    expect(step2.ok).toBe(true);
    expect(step2.updatedItem.status).toBe(REVIEW_STATUSES.RESOLVED_APPLIED);
  });

  it('builds checksummed JSON and formula-neutralized CSV evidence bundles with disclaimers', () => {
    const dataset = createInitialHostelDataset();
    const profiles = buildHostelProfiles(dataset, DEFAULT_REFERENCE_DATE);
    const { observation } = createUserObservation({
      facilityId: 'fac-up-lko-01',
      category: 'maintenance_gap',
      summary: '=CMD("calc") phone 9876543210',
      observedDate: '2026-12-29',
    });

    const jsonDefault = buildEvidenceBundleJson({
      profiles,
      documents: dataset.documents,
      referenceDate: DEFAULT_REFERENCE_DATE,
      includeUserObservations: false,
      userObservations: [observation],
    });
    expect(jsonDefault.bundleChecksum).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(jsonDefault.outOfScopeDisclaimer).toBe(OUT_OF_SCOPE_DISCLAIMER);
    expect(jsonDefault.separatedUserObservations).toEqual([]);
    expect(jsonDefault.summary.liveCapacityFeedsCount).toBe(0);

    const jsonWithObs = buildEvidenceBundleJson({
      profiles,
      documents: dataset.documents,
      referenceDate: DEFAULT_REFERENCE_DATE,
      includeUserObservations: true,
      userObservations: [observation],
    });
    expect(jsonWithObs.separatedUserObservations).toHaveLength(1);
    expect(jsonWithObs.separatedUserObservations[0].verifiedOfficial).toBe(false);
    expect(jsonWithObs.separatedUserObservations[0].summary).not.toContain('9876543210');

    expect(neutralizeCsvCell('=1+1')).toBe('"\'=1+1"');
    expect(neutralizeCsvCell('+SUM(A1)')).toBe('"\'+SUM(A1)"');
    expect(neutralizeCsvCell('@macro')).toBe('"\'@macro"');
    expect(neutralizeCsvCell('-5')).toBe('"\'-5"');

    const csv = buildEvidenceBundleCsv({
      profiles,
      referenceDate: DEFAULT_REFERENCE_DATE,
      includeUserObservations: true,
      userObservations: [observation],
    });
    expect(csv).toContain('official');
    expect(csv).toContain('user_observation');
    expect(csv).toContain("'=CMD");
    expect(csv).not.toContain('9876543210');
  });

  it('gracefully handles storage persistence and corruption fallback', () => {
    const store = new Map();
    const originalWindow = globalThis.window;
    globalThis.window = {
      localStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, v),
        removeItem: (k) => store.delete(k),
      },
    };
    try {
      store.set(STORAGE_KEY, '{corrupt json');
      const recovered = loadDashboardOverlay([{ id: 'seed-1' }]);
      expect(recovered.reviewQueue).toEqual([{ id: 'seed-1' }]);
      expect(saveDashboardOverlay({ ...recovered, userObservations: [{ id: 'o1' }] })).toBe(true);
      expect(loadDashboardOverlay([]).userObservations).toEqual([{ id: 'o1' }]);
      expect(clearDashboardOverlay()).toBe(true);
      expect(store.has(STORAGE_KEY)).toBe(false);
    } finally {
      globalThis.window = originalWindow;
    }
  });
});
