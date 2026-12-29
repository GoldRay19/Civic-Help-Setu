import { describe, expect, it } from 'vitest';
import { SOURCE_CATALOG } from './catalog.js';
import {
  buildSegregatedExportPayload,
  computeRenewalWindow,
  evaluateMilestoneProgress,
  evaluateSourceFreshness,
  filterSources,
  formatChecklistCsv,
  formatSummaryText,
  getJurisdictionProfile,
  recommendServiceTrack,
  resolveAccessibilityChecklist,
  resolveAuthorityAndEscalation,
  resolveDocumentChecklist,
  summarizeCatalogFreshness,
} from './engine.js';
import { createEmptyDraft } from './schemas.js';

describe('domain engine', () => {
  it('evaluates current, stale, unavailable, conflicting, unverified, superseded, and future dates', () => {
    const base = {
      id: 't1',
      title: 'Test Source',
      url: 'https://www.swavlambancard.gov.in/',
      status: 'active',
    };
    expect(evaluateSourceFreshness({ ...base, lastVerifiedAt: '2026-12-01' }, '2026-12-29').status).toBe('current');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedAt: '2026-04-12' }, '2026-12-29').status).toBe('stale');
    expect(evaluateSourceFreshness({ ...base, status: 'unavailable', lastVerifiedAt: '2026-08-18' }, '2026-12-29').status).toBe('unavailable');
    expect(evaluateSourceFreshness({ ...base, status: 'conflicting', lastVerifiedAt: '2026-11-20' }, '2026-12-29').status).toBe('conflicting');
    expect(evaluateSourceFreshness({ ...base, status: 'superseded', lastVerifiedAt: '2026-01-01' }, '2026-12-29').status).toBe('superseded');
    expect(evaluateSourceFreshness({ ...base, status: 'unverified', lastVerifiedAt: null }, '2026-12-29').status).toBe('unverified');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedAt: '2027-02-01' }, '2026-12-29').status).toBe('unverified');

    const summary = summarizeCatalogFreshness(SOURCE_CATALOG, '2026-12-29');
    expect(summary.total).toBe(SOURCE_CATALOG.length);
    expect(summary.stale).toBeGreaterThanOrEqual(1);
    expect(summary.unavailable).toBeGreaterThanOrEqual(1);
    expect(summary.conflicting).toBeGreaterThanOrEqual(1);
    expect(summary.unverified).toBeGreaterThanOrEqual(1);
  });

  it('computes 9-month advance renewal windows accurately across edge cases', () => {
    expect(computeRenewalWindow({ certificateType: 'permanent', expiryDate: '', asOfDate: '2026-12-29' }).status).toBe('permanent_no_renewal');
    expect(computeRenewalWindow({ certificateType: 'temporary', expiryDate: '', asOfDate: '2026-12-29' }).status).toBe('date_missing');
    expect(computeRenewalWindow({ certificateType: 'temporary', expiryDate: '2026-02-30', asOfDate: '2026-12-29' }).status).toBe('invalid_date');
    expect(computeRenewalWindow({ certificateType: 'temporary', expiryDate: '2026-11-01', asOfDate: '2026-12-29' }).status).toBe('expired');
    expect(computeRenewalWindow({ certificateType: 'temporary', expiryDate: '2027-05-20', asOfDate: '2026-12-29' })).toMatchObject({
      status: 'window_open',
      windowOpenDate: '2026-08-20',
    });
    expect(computeRenewalWindow({ certificateType: 'temporary', expiryDate: '2028-05-20', asOfDate: '2026-12-29' })).toMatchObject({
      status: 'before_window',
      windowOpenDate: '2027-08-20',
    });
  });

  it('recommends tracks cleanly for relocation, reassessment, renewal, updates, and legacy certs', () => {
    expect(recommendServiceTrack({ ...createEmptyDraft(), relocating: true }).primaryTrack.id).toBe('interstate_portability');
    expect(recommendServiceTrack({ ...createEmptyDraft(), certificateType: 'permanent', medicalChange: true }).primaryTrack.id).toBe('reassessment');
    expect(recommendServiceTrack({ ...createEmptyDraft(), certificateType: 'temporary', expiryDate: '2027-04-01' }, '2026-12-29').primaryTrack.id).toBe('temporary_renewal');
    expect(recommendServiceTrack({ ...createEmptyDraft(), certificateType: 'permanent', needsNameCorrection: true }).primaryTrack.id).toBe('udid_update');
    expect(recommendServiceTrack({ ...createEmptyDraft(), certificateType: 'permanent', hasLegacyCert: true }).primaryTrack.id).toBe('legacy_to_udid');
  });

  it('resolves document variants and accessibility checklists dynamically', () => {
    const baseDocs = resolveDocumentChecklist({
      ...createEmptyDraft(),
      selectedTrackId: 'temporary_renewal',
    });
    const variantDocs = resolveDocumentChecklist({
      ...createEmptyDraft(),
      selectedTrackId: 'temporary_renewal',
      originHospitalChoice: 'different',
      isMinor: true,
      prefersNonAadhaar: true,
      checkedDocs: ['doc-existing-cert'],
    });
    expect(variantDocs.totalCount).toBeGreaterThan(baseDocs.totalCount);
    expect(variantDocs.items.some((d) => d.id === 'doc-guardian-proof')).toBe(true);
    expect(variantDocs.items.some((d) => d.id === 'doc-id-nonaadhaar')).toBe(true);
    expect(variantDocs.items.some((d) => d.id === 'doc-treatment-transfer')).toBe(true);
    expect(variantDocs.completedCount).toBe(1);

    const acc = resolveAccessibilityChecklist({
      ...createEmptyDraft(),
      accessibilityNeeds: ['general', 'hearing', 'visual'],
      checkedAccessibility: ['acc-sign-interpreter'],
    });
    expect(acc.items.some((i) => i.id === 'acc-sign-interpreter')).toBe(true);
    expect(acc.items.some((i) => i.id === 'acc-large-print')).toBe(true);
    expect(acc.items.some((i) => i.id === 'acc-wheelchair')).toBe(false);
    expect(acc.completedCount).toBe(1);
  });

  it('resolves cross-state origin & destination authorities and unknown-state fallback', () => {
    const fallback = getJurisdictionProfile('IN-UNKNOWN');
    expect(fallback.usedFallback).toBe(true);
    expect(fallback.profile.stateCode).toBe('IN-NATIONAL');

    const crossState = resolveAuthorityAndEscalation({
      ...createEmptyDraft(),
      stateCode: 'IN-KA',
      destinationStateCode: 'IN-DL',
      destinationDistrictName: 'Example South District',
      relocating: true,
    });
    expect(crossState.isCrossState).toBe(true);
    expect(crossState.originProfile.stateCode).toBe('IN-KA');
    expect(crossState.destinationProfile.stateCode).toBe('IN-DL');
    expect(crossState.stateWarnings.length).toBeGreaterThan(0);
    expect(crossState.escalationSteps.find((s) => s.level === 'L4').resolvedUrl).toContain('discomm.delhi.gov.in');
  });

  it('filters sources, computes milestone progress, and builds segregated safe exports', () => {
    expect(filterSources(SOURCE_CATALOG, { freshness: 'unavailable' }, '2026-12-29').length).toBe(1);
    expect(filterSources(SOURCE_CATALOG, { query: 'nonexistent-xyz-agency' }, '2026-12-29')).toHaveLength(0);

    const ms = evaluateMilestoneProgress({ 'ms-1': true, 'ms-2': true });
    expect(ms.completedCount).toBe(2);
    expect(ms.nextMilestone.id).toBe('ms-3');

    const payload = buildSegregatedExportPayload({
      draft: {
        ...createEmptyDraft(),
        caseAlias: 'SAMPLE-TEST-1',
        stateCode: 'IN-MH',
        diaryEntries: [
          {
            id: 'e1',
            date: '2026-12-29',
            stage: 'ms-2',
            referenceAlias: 'local-ref:01',
            note: '=SUM(1,2) diagnosis: F84.0',
          },
        ],
      },
      asOfDate: '2026-12-29',
    });
    expect(payload.official_source_references.length).toBeGreaterThan(0);
    expect(payload.user_entered_local_notes.redactions_applied_count).toBeGreaterThan(0);
    expect(payload.user_entered_local_notes.diary_entries[0].note).toContain('[REDACTED:icd_code]');

    const text = formatSummaryText(payload);
    expect(text).toContain('USER-ENTERED LOCAL PREPARATION');
    expect(text).toContain('OFFICIAL SOURCE REFERENCES');

    const csv = formatChecklistCsv(payload);
    expect(csv).toContain('"\'=SUM(1,2)');
  });
});
