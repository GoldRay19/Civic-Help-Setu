import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  INITIAL_TREE_REGISTER_RECORDS,
  JURISDICTION_LEVELS,
  EVIDENCE_CHECKLIST_ITEMS,
} from '../data/urbanTreeCensusData.js';
import {
  USER_NOTE_LABEL,
  detectSensitiveData,
  redactSensitiveText,
  isSafeHttpUrl,
  isRecordStale,
  computeReviewFlags,
  getEffectiveStatus,
  formatStatusBadge,
  detectDuplicates,
  validateRegisterRecord,
  filterRegisterRecords,
  groupByJurisdiction,
  computeChecklistProgress,
  verifyAuditChain,
  createUrbanTreeCensusGovernanceEngine,
  buildPrintableSummary,
} from './urbanTreeCensusService.js';
import { setCurrentActor } from './accessControl.js';

const REF_DATE = new Date('2026-12-27T00:00:00Z');

beforeEach(() => {
  setCurrentActor(null);
});

afterEach(() => {
  setCurrentActor(null);
});

describe('urbanTreeCensusService validation & safety', () => {
  it('validates all seeded records for safe URLs, jurisdiction ids, and zero sensitive data', () => {
    const allowedTiers = new Set(JURISDICTION_LEVELS.map((j) => j.id));
    for (const rec of INITIAL_TREE_REGISTER_RECORDS) {
      expect(allowedTiers.has(rec.jurisdictionLevel)).toBe(true);
      if (rec.sourceUrl) {
        expect(isSafeHttpUrl(rec.sourceUrl)).toBe(true);
      }
      expect(detectSensitiveData(rec).hasSensitiveData).toBe(false);
    }
  });

  it('rejects javascript: URLs and invalid date ordering', () => {
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('https://pmc.gov.in')).toBe(true);

    const res = validateRegisterRecord({
      title: 'Invalid Date Tree Notice',
      authority: 'Test Authority',
      jurisdictionLevel: 'municipal',
      category: 'public-notice',
      state: 'Maharashtra',
      sourceUrl: 'https://pmc.gov.in',
      publishedDate: '2026-10-10',
      effectiveDate: '2026-09-01',
      lastVerifiedAt: '2026-10-15T00:00:00Z',
      verificationStatus: 'verified',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('Effective date'))).toBe(true);
  });

  it('rejects incomplete verified records missing URL or timestamp', () => {
    const res = validateRegisterRecord({
      title: 'Missing Provenance Entry',
      authority: 'Municipal Gardens',
      jurisdictionLevel: 'municipal',
      category: 'tree-census',
      state: 'Karnataka',
      sourceUrl: '',
      verificationStatus: 'verified',
      lastVerifiedAt: '',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('URL'))).toBe(true);
    expect(res.errors.some((e) => e.includes('last-verified'))).toBe(true);
  });

  it('detects and redacts passwords, OTPs, Aadhaar, PAN, IFSC, bank accounts, email, phone, and JWTs', () => {
    const sample =
      'password=secret otp:456789 1234 5678 9012 ABCDE1234F SBIN0001234 a/c 123456789012 test@example.org 9876543210 eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijkl';
    const check = detectSensitiveData(sample);
    expect(check.hasSensitiveData).toBe(true);
    expect(check.matches.length).toBeGreaterThanOrEqual(7);

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('secret');
    expect(redacted).not.toContain('456789');
    expect(redacted).not.toContain('test@example.org');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).toContain('[REDACTED_');
  });

  it('flags stale, conflicting, unavailable, superseded, and incomplete records automatically', () => {
    const staleRec = INITIAL_TREE_REGISTER_RECORDS.find((r) => r.id === 'utc-muni-sample-stale-notice');
    expect(isRecordStale(staleRec, REF_DATE)).toBe(true);
    expect(getEffectiveStatus(staleRec, REF_DATE)).toBe('stale');
    expect(computeReviewFlags(staleRec, REF_DATE)).toContain('stale');

    const conflictRec = INITIAL_TREE_REGISTER_RECORDS.find((r) => r.id === 'utc-state-pruning-threshold-conflict');
    expect(getEffectiveStatus(conflictRec, REF_DATE)).toBe('conflicting');
    expect(formatStatusBadge('conflicting').tone).toBe('danger');

    const unavailableRec = INITIAL_TREE_REGISTER_RECORDS.find((r) => r.id === 'utc-muni-ward-census-unavailable');
    expect(getEffectiveStatus(unavailableRec, REF_DATE)).toBe('unavailable');
    expect(computeReviewFlags(unavailableRec, REF_DATE)).toContain('missing-url');

    const supersededRec = INITIAL_TREE_REGISTER_RECORDS.find((r) => r.id === 'utc-state-delhi-root-superseded');
    expect(getEffectiveStatus(supersededRec, REF_DATE)).toBe('superseded');
    expect(computeReviewFlags(supersededRec, REF_DATE)).toContain('superseded');
  });

  it('keeps jurisdictions strictly separated and filters cleanly', () => {
    const filtered = filterRegisterRecords(
      INITIAL_TREE_REGISTER_RECORDS,
      { jurisdictionLevel: 'municipal' },
      REF_DATE
    );
    expect(filtered.every((r) => r.jurisdictionLevel === 'municipal')).toBe(true);

    const grouped = groupByJurisdiction(INITIAL_TREE_REGISTER_RECORDS);
    expect(grouped.map((g) => g.id)).toEqual(['national', 'state', 'district', 'municipal', 'agency']);
    for (const tier of grouped) {
      expect(tier.records.every((r) => r.jurisdictionLevel === tier.id)).toBe(true);
    }

    const flagged = filterRegisterRecords(INITIAL_TREE_REGISTER_RECORDS, { flaggedOnly: true }, REF_DATE);
    expect(flagged.length).toBeGreaterThanOrEqual(4);
  });

  it('detects duplicate records by normalized metadata and source URL', () => {
    const existing = INITIAL_TREE_REGISTER_RECORDS.find((r) => r.id === 'utc-muni-pune-pmc-tree-census');
    const dupes = detectDuplicates(
      {
        title: '  PMC Tree Authority Census & Cutting Permission Portal ',
        authority: existing.authority,
        jurisdictionLevel: existing.jurisdictionLevel,
        cityOrDistrict: existing.cityOrDistrict,
        sourceUrl: existing.sourceUrl,
      },
      INITIAL_TREE_REGISTER_RECORDS
    );
    expect(dupes.length).toBe(1);
    expect(dupes[0].id).toBe(existing.id);
  });

  it('computes required vs optional checklist progress', () => {
    const requiredIds = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.required).map((i) => i.id);
    const p1 = computeChecklistProgress([]);
    expect(p1.requiredDone).toBe(0);
    expect(p1.requiredPercent).toBe(0);

    const p2 = computeChecklistProgress(requiredIds.slice(0, 2));
    expect(p2.requiredDone).toBe(2);
    expect(p2.requiredPercent).toBe(40);
  });
});

describe('urbanTreeCensusService governance & RBAC', () => {
  it('denies review and audit access to anonymous and citizen actors', () => {
    const engine = createUrbanTreeCensusGovernanceEngine({ enforceClientPermission: true });
    expect(() => engine.getAuditLog()).toThrow();
    expect(() =>
      engine.reviewRecord({
        recordId: 'utc-muni-pune-pmc-tree-census',
        nextStatus: 'stale',
        reason: 'Routine check',
      })
    ).toThrow();

    setCurrentActor({ id: 'u1', role: 'citizen' });
    expect(() => engine.getAuditLog()).toThrow();
  });

  it('allows admin to add validated records, reject duplicates, preserve amendment history, and verify hash chain', () => {
    setCurrentActor({ id: 'admin-1', role: 'admin' });
    const engine = createUrbanTreeCensusGovernanceEngine({ enforceClientPermission: true });

    const duplicate = engine.submitRecord({
      title: 'PMC Tree Authority Census & Cutting Permission Portal',
      authority: 'Pune Municipal Corporation (PMC) Tree Authority',
      jurisdictionLevel: 'municipal',
      category: 'tree-census',
      state: 'Maharashtra',
      cityOrDistrict: 'Pune',
      sourceUrl: 'https://pmc.gov.in/en/tree-cutting-permission',
      publishedDate: '2026-08-15',
      effectiveDate: '2026-08-15',
      lastVerifiedAt: '2026-10-10T14:00:00Z',
      verificationStatus: 'verified',
      reviewerNote: 'Attempting duplicate entry',
    });
    expect(duplicate.ok).toBe(false);
    expect(duplicate.duplicates.length).toBeGreaterThan(0);

    const created = engine.submitRecord({
      title: 'Test Municipal Tree Census Register Entry',
      authority: 'Example Municipal Tree Officer',
      jurisdictionLevel: 'municipal',
      category: 'tree-census',
      state: 'Gujarat',
      cityOrDistrict: 'Sample City',
      sourceUrl: 'https://example.org/tree-census',
      publishedDate: '2026-11-01',
      effectiveDate: '2026-11-05',
      lastVerifiedAt: '2026-11-10T00:00:00Z',
      verificationStatus: 'verified',
      reviewerNote: 'Synthetic test fixture entry',
    });
    expect(created.ok).toBe(true);

    const amended = engine.reviewRecord({
      recordId: created.record.id,
      nextStatus: 'superseded',
      supersededBy: 'utc-muni-pune-pmc-tree-census',
      reason: 'Replaced by newer annual notice version',
    });
    expect(amended.ok).toBe(true);
    expect(amended.record.version).toBe('1.1');
    expect(amended.record.amendmentHistory.length).toBe(2);

    const log = engine.getAuditLog();
    expect(log.length).toBe(2);
    expect(verifyAuditChain(log).valid).toBe(true);

    const tampered = [{ ...log[0] }, { ...log[1], note: 'tampered' }];
    expect(verifyAuditChain(tampered).valid).toBe(false);
  });

  it('builds a printable summary with user notes clearly separated from official records', () => {
    const summary = buildPrintableSummary({
      records: INITIAL_TREE_REGISTER_RECORDS.slice(0, 3),
      checkedIds: ['chk-authority-confirmed'],
      userNotes: [{ category: 'observation', text: 'Contact me at 9876543210 about ward tree', createdAt: '2026-12-01' }],
    });
    expect(summary.checklistProgress.requiredDone).toBe(1);
    expect(summary.userEnteredNotes[0].label).toBe(USER_NOTE_LABEL);
    expect(summary.userEnteredNotes[0].text).not.toContain('9876543210');
    expect(summary.userEnteredNotes[0].text).toContain('[REDACTED_PHONE_NUMBER]');
  });
});
