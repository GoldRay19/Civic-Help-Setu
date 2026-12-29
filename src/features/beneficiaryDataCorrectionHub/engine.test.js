import { describe, expect, it } from 'vitest';
import {
  buildExportJson,
  buildExportText,
  evaluateSourceFreshness,
  resolveCorrectionPlan,
  validateNotesPrivacy,
} from './engine.js';
import { OFFICIAL_SOURCES } from './catalog.js';

describe('beneficiaryDataCorrectionHub engine', () => {
  it('routes name mismatch through UIDAI, Bank/NPCI, PAN, and Scheme Nodal Officer', () => {
    const plan = resolveCorrectionPlan({
      jurisdictionId: 'central_all_india',
      schemeId: 'pm_kisan',
      mismatchType: 'name',
      channelId: 'aadhaar_seva_kendra',
      dataCondition: 'conflicting',
    });

    expect(plan.ok).toBe(true);
    expect(plan.agencies.map((a) => a.id)).toEqual([
      'uidai',
      'bank_npci',
      'pan_agencies',
      'scheme_nodal',
    ]);
    expect(plan.warnings.some((w) => w.tag === 'CONFLICTING')).toBe(true);
    expect(plan.checklist.some((c) => c.id === 'name_poi')).toBe(true);
  });

  it('triggers UIDAI lifetime limit alert for DoB when priorUpdatesCount >= 1', () => {
    const plan = resolveCorrectionPlan({
      jurisdictionId: 'maharashtra',
      schemeId: 'nsap_pension',
      mismatchType: 'dob',
      priorUpdatesCount: '1',
      dataCondition: 'conflicting',
    });

    expect(plan.ok).toBe(true);
    expect(plan.limitAlert?.id).toBe('uidai_dob_limit_reached');
    expect(plan.warnings.some((w) => w.id === 'jurisdiction_state_varies')).toBe(true);
    expect(plan.agencies[0].id).toBe('crs_registrar');
  });

  it('triggers UIDAI lifetime limit alert for Name only when priorUpdatesCount >= 2', () => {
    const onePrior = resolveCorrectionPlan({ mismatchType: 'name', priorUpdatesCount: '1' });
    expect(onePrior.limitAlert).toBeNull();

    const twoPrior = resolveCorrectionPlan({ mismatchType: 'name', priorUpdatesCount: '2' });
    expect(twoPrior.limitAlert?.id).toBe('uidai_name_limit_reached');
  });

  it('adds scheme-specific bank/DBT nuances for PM-JAY, PDS, and cash DBT schemes', () => {
    const pmjay = resolveCorrectionPlan({ schemeId: 'pmjay', mismatchType: 'bank_detail' });
    expect(pmjay.warnings.some((w) => w.id === 'pmjay_no_cash_dbt')).toBe(true);
    expect(pmjay.warnings.some((w) => w.id === 'npci_single_active_account')).toBe(false);

    const pds = resolveCorrectionPlan({ schemeId: 'pds_ration', mismatchType: 'bank_detail' });
    expect(pds.warnings.some((w) => w.id === 'pds_grain_vs_dbt')).toBe(true);

    const pmkisan = resolveCorrectionPlan({ schemeId: 'pm_kisan', mismatchType: 'bank_detail' });
    expect(pmkisan.warnings.some((w) => w.id === 'npci_single_active_account')).toBe(true);
    expect(pmkisan.escalation.channels.some((c) => c.id === 'esc_rbi_ombudsman')).toBe(true);
  });

  it('handles jurisdiction variations including uncatalogued other_state_ut transparently', () => {
    const mh = resolveCorrectionPlan({ jurisdictionId: 'maharashtra', mismatchType: 'address' });
    expect(mh.jurisdiction.statePortalUrl).toContain('aaplesarkar');
    expect(mh.warnings.some((w) => w.tag === 'STATE_VARIES')).toBe(true);

    const other = resolveCorrectionPlan({
      jurisdictionId: 'other_state_ut',
      mismatchType: 'address',
    });
    expect(other.jurisdiction.tag).toBe('UNAVAILABLE');
    expect(other.warnings.some((w) => w.id === 'jurisdiction_unverified')).toBe(true);
  });

  it('computes elapsed days and 30-day RBI Ombudsman reference for bank complaints', () => {
    const early = resolveCorrectionPlan(
      {
        schemeId: 'nsp_scholarship',
        mismatchType: 'bank_detail',
        submissionDate: '2026-12-20',
      },
      { asOfDate: '2026-12-29' }
    );
    const earlyRbi = early.escalation.channels.find((c) => c.id === 'esc_rbi_ombudsman');
    expect(earlyRbi.note).toContain('9 days');
    expect(earlyRbi.note).toContain('wait 30 days');

    const eligible = resolveCorrectionPlan(
      {
        schemeId: 'nsp_scholarship',
        mismatchType: 'bank_detail',
        submissionDate: '2026-11-15',
      },
      { asOfDate: '2026-12-29' }
    );
    const eligibleRbi = eligible.escalation.channels.find((c) => c.id === 'esc_rbi_ombudsman');
    expect(eligibleRbi.note).toContain('44 days');
    expect(eligibleRbi.note).toContain('Eligible to escalate');
  });

  it('flags expired validUntil windows and stale (>90 day) verified sources', () => {
    const myAadhaar = OFFICIAL_SOURCES.find((s) => s.id === 'myaadhaar_portal');
    const beforeExpiry = evaluateSourceFreshness(myAadhaar, '2026-12-29');
    expect(beforeExpiry.status).toBe('VERIFIED');
    expect(beforeExpiry.isExpired).toBe(false);

    const afterExpiry = evaluateSourceFreshness(myAadhaar, '2027-07-01');
    expect(afterExpiry.status).toBe('EXPIRED');
    expect(afterExpiry.isExpired).toBe(true);

    const uidai = OFFICIAL_SOURCES.find((s) => s.id === 'uidai_portal');
    const stale = evaluateSourceFreshness(uidai, '2027-04-15');
    expect(stale.isStale).toBe(true);
    expect(stale.status).toBe('UNVERIFIED');
  });

  it('rejects invalid inputs cleanly without throwing', () => {
    const bad = resolveCorrectionPlan({
      jurisdictionId: 'mars',
      schemeId: 'unknown_scheme',
      mismatchType: 'invalid',
      submissionDate: '2026-02-31',
      priorUpdatesCount: '123456789012',
    });

    expect(bad.ok).toBe(false);
    expect(bad.fieldErrors.jurisdictionId).toBeTruthy();
    expect(bad.fieldErrors.schemeId).toBeTruthy();
    expect(bad.fieldErrors.mismatchType).toBeTruthy();
    expect(bad.fieldErrors.submissionDate).toBeTruthy();
    expect(bad.fieldErrors.priorUpdatesCount).toBeTruthy();
  });

  it('redacts credentials and PII in privacy checks and TXT/JSON exports', () => {
    const sensitiveNote = 'OTP: 482910 Aadhaar 2345 6789 0123 IFSC SBIN0001234';
    const check = validateNotesPrivacy(sensitiveNote);
    expect(check.safe).toBe(false);
    expect(check.categories).toContain('otp_or_credential');
    expect(check.categories).toContain('aadhaar');
    expect(check.categories).toContain('ifsc');

    const plan = resolveCorrectionPlan({ mismatchType: 'bank_detail' });
    const txt = buildExportText(plan, {
      notes: sensitiveNote,
      checkedDocIds: ['bank_passbook'],
      checkedStepIds: ['step_capture_receipt'],
    });
    expect(txt).not.toContain('482910');
    expect(txt).not.toContain('2345 6789 0123');
    expect(txt).not.toContain('SBIN0001234');
    expect(txt).toContain('[x] Updated bank passbook');

    const json = JSON.parse(buildExportJson(plan, { notes: sensitiveNote }));
    expect(json.noLiveIntegration).toBe(true);
    expect(json.redactedNotes).not.toContain('482910');
    expect(json.redactedFields).toContain('notes');
  });
});
