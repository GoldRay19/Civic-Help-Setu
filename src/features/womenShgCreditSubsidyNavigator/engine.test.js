import { describe, expect, it } from 'vitest';
import { BASELINE_RECORDS, NAVIGATOR_META } from './catalog.js';
import {
  buildGrievanceDraft,
  calculateChecklistReadiness,
  computeHealthSummary,
  enrichRecords,
  exportBundleJson,
  exportRecordsCsv,
  filterRecords,
  getStateByCode,
  importBundleJson,
  routeShgWorkflow,
  upsertStagedRecord,
} from './engine.js';

describe('SHG Navigator routing engine (#7296)', () => {
  it('routes rural Maharashtra to DAY-NRLM and scopes out other states', () => {
    const res = routeShgWorkflow({
      stateCode: 'MH',
      areaType: 'rural',
      stage: 'credit_support',
      lenderId: 'scb',
    });
    expect(res.activeProgramme).toBe('DAY-NRLM');
    expect(res.portalLink.url).toBe('https://www.umed.in/');
    expect(res.isNrlmExcludedJurisdiction).toBe(false);
    // Must not leak Punjab or Tripura records into Maharashtra
    expect(
      res.scopedRecords.some((r) => /punjab|tripura/i.test(r.jurisdiction))
    ).toBe(false);
    // Must flag conflicting RF figures and non-guarantee credit warning
    expect(
      res.alerts.some((a) => /conflicting/i.test(a.title))
    ).toBe(true);
    expect(
      res.alerts.some((a) => /not guaranteed/i.test(a.title))
    ).toBe(true);
  });

  it('excludes Delhi and Chandigarh from DAY-NRLM and routes to DAY-NULM', () => {
    for (const code of ['DL', 'CH']) {
      const res = routeShgWorkflow({
        stateCode: code,
        areaType: 'rural',
        stage: 'formation',
      });
      expect(res.isNrlmExcludedJurisdiction).toBe(true);
      expect(res.activeProgramme).toBe('DAY-NULM');
      expect(res.portalLink.url).toBe('https://nulm.gov.in/');
      expect(
        res.alerts.some((a) => /not implemented/i.test(a.title))
      ).toBe(true);
    }
  });

  it('handles urban areas and unknown state codes safely with no leakage', () => {
    const fallbackState = getStateByCode('ZZ');
    expect(fallbackState.code).toBe('OTHER');
    expect(fallbackState.srlmUrl).toBe('');

    const res = routeShgWorkflow({
      stateCode: 'ZZ',
      areaType: 'urban',
      stage: 'subsidy',
      lenderId: 'coop',
    });
    expect(res.activeProgramme).toBe('DAY-NULM');
    expect(res.portalLink.status).toBe('unavailable');
    expect(res.lender.id).toBe('coop');
    expect(
      res.alerts.some((a) => /september 2026/i.test(a.title))
    ).toBe(true);
  });

  it('keeps Punjab historical CIF record scoped to Punjab only', () => {
    const pb = routeShgWorkflow({
      stateCode: 'PB',
      areaType: 'rural',
      stage: 'credit_support',
    });
    expect(pb.scopedRecords.some((r) => r.id === 'nrlm-cif-historical-punjab')).toBe(true);

    const br = routeShgWorkflow({
      stateCode: 'BR',
      areaType: 'rural',
      stage: 'credit_support',
    });
    expect(br.scopedRecords.some((r) => r.id === 'nrlm-cif-historical-punjab')).toBe(false);
  });

  it('marks overdue verified records as stale and expired PMFME records accurately', () => {
    const enriched = enrichRecords(BASELINE_RECORDS, NAVIGATOR_META.asOfDate);
    const pmfme = enriched.find((r) => r.id === 'pmfme-seed-capital');
    expect(pmfme.effectiveStatus).toBe('expired');

    const health = computeHealthSummary(BASELINE_RECORDS, NAVIGATOR_META.asOfDate);
    expect(health.total).toBe(BASELINE_RECORDS.length);
    expect(health.conflicting).toBeGreaterThan(0);
    expect(health.expired).toBeGreaterThan(0);
    expect(health.unavailable).toBeGreaterThan(0);
    expect(health.historical).toBeGreaterThan(0);
    expect(health.stale).toBeGreaterThan(0);
  });

  it('filters records accurately by query, category, and status', () => {
    const enriched = enrichRecords(BASELINE_RECORDS, NAVIGATOR_META.asOfDate);
    const conflicts = filterRecords(enriched, { status: 'conflicting' });
    expect(conflicts.length).toBeGreaterThanOrEqual(2);
    expect(conflicts.every((r) => r.effectiveStatus === 'conflicting')).toBe(true);

    const none = filterRecords(enriched, { query: 'xyznonexistenttoken999' });
    expect(none).toHaveLength(0);
  });

  it('calculates checklist readiness cleanly including invalid inputs', () => {
    expect(calculateChecklistReadiness(null)).toMatchObject({ completed: 0, percent: 0 });
    expect(calculateChecklistReadiness(['chk-panchasutra-books', 'unknown']).completed).toBe(1);
  });

  it('validates grievance draft inputs and redacts sensitive data automatically', () => {
    const bad = buildGrievanceDraft({ summary: 'too short', incidentDate: '2026-99-99' });
    expect(bad.valid).toBe(false);
    expect(bad.errors.summary).toBeTruthy();
    expect(bad.errors.incidentDate).toBeTruthy();

    const good = buildGrievanceDraft({
      issueType: 'bank_delay_or_rejection',
      stateCode: 'MH',
      areaType: 'rural',
      officeOrBranch: 'SBI Branch SBIN0001234',
      incidentDate: '2026-12-20',
      summary:
        'SHG loan application SHG-2026-8899 delayed. Contact 9876543210, Aadhaar 1234 5678 9012, OTP 482910, UPI meera@okaxis.',
    });
    expect(good.valid).toBe(true);
    expect(good.redactionCount).toBeGreaterThanOrEqual(4);
    expect(good.draftText).not.toContain('9876543210');
    expect(good.draftText).not.toContain('1234 5678 9012');
    expect(good.draftText).not.toContain('482910');
    expect(good.draftText).not.toContain('SBIN0001234');
    expect(good.draftText).not.toContain('meera@okaxis');
    expect(good.draftText).toContain('cms.rbi.org.in');
  });

  it('supports admin upsert, JSON export/import roundtrip, CSV export, and rejects invalid bundles', () => {
    const failUpsert = upsertStagedRecord(BASELINE_RECORDS, { id: 'bad' }, []);
    expect(failUpsert.ok).toBe(false);
    expect(failUpsert.errors.changeReason).toBeTruthy();

    const okUpsert = upsertStagedRecord(
      BASELINE_RECORDS,
      {
        id: 'mh-test-circular-2026',
        title: 'Maharashtra Test Circular Reference',
        category: 'state_portal',
        jurisdiction: 'Maharashtra',
        area: 'rural',
        authority: 'MSRLM UMED',
        sourceUrl: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2294301',
        status: 'verified',
        lastVerifiedDate: '2026-12-29',
        summary: 'Sample validated staging record for unit testing admin upsert.',
        changeReason: 'Unit test verification entry',
      },
      []
    );
    expect(okUpsert.ok).toBe(true);
    expect(okUpsert.action).toBe('create');
    expect(okUpsert.auditLog).toHaveLength(1);

    const exported = exportBundleJson(okUpsert.records, okUpsert.auditLog);
    const reimported = importBundleJson(exported);
    expect(reimported.valid).toBe(true);
    expect(reimported.records.length).toBe(okUpsert.records.length);

    expect(importBundleJson('not json').valid).toBe(false);
    expect(importBundleJson('{"records":[]}').valid).toBe(false);
    expect(importBundleJson('').valid).toBe(false);

    const csv = exportRecordsCsv([
      {
        ...BASELINE_RECORDS[0],
        title: '=HYPERLINK("http://evil.example")',
      },
    ]);
    expect(csv).toContain(`"'=HYPERLINK`);
  });
});
