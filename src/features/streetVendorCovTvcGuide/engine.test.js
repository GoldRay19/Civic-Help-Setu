import { describe, expect, it } from 'vitest';
import { BASELINE_SOURCES } from './catalog.js';
import {
  applyAdminSourceUpdate,
  buildGrievanceDraft,
  evaluateSourceFreshness,
  exportCitizenLogCsv,
  exportMaintenanceBundleCsv,
  exportMaintenanceBundleJson,
  mergeSourcesWithAdminOverrides,
  parseMaintenanceBundleJson,
  resolveVendorWorkflow,
  searchUlbContacts,
  summarizeSourceHealth,
} from './engine.js';

const REF_DATE = '2026-12-29';

describe('source freshness evaluation', () => {
  it('applies stricter 90-day boundary for contact records and 180-day boundary for policy records', () => {
    const freshContact = {
      id: 'c1',
      isContactRecord: true,
      url: 'https://mcdonline.nic.in/stvendor/web/citizen/info',
      lastVerifiedDate: '2026-10-10',
      effectiveStatus: 'in_force',
      verificationStatus: 'verified',
    };
    const staleContact = {
      ...freshContact,
      lastVerifiedDate: '2026-09-20', // 100 days before 2026-12-29
    };
    const freshPolicy = {
      ...freshContact,
      isContactRecord: false,
      lastVerifiedDate: '2026-08-01', // 150 days before 2026-12-29
    };
    const stalePolicy = {
      ...freshContact,
      isContactRecord: false,
      lastVerifiedDate: '2026-04-12', // >180 days
    };

    expect(evaluateSourceFreshness(freshContact, REF_DATE).status).toBe('verified');
    expect(evaluateSourceFreshness(staleContact, REF_DATE).status).toBe('stale');
    expect(evaluateSourceFreshness(freshPolicy, REF_DATE).status).toBe('verified');
    expect(evaluateSourceFreshness(stalePolicy, REF_DATE).status).toBe('stale');
  });

  it('transparently flags conflicting, expired, unavailable, missing date, future date, and invalid URL', () => {
    const conflicting = BASELINE_SOURCES.find((s) => s.id === 'src-edge-conflicting-notice');
    const expired = BASELINE_SOURCES.find((s) => s.id === 'src-edge-expired-survey-window');
    const unavailable = BASELINE_SOURCES.find((s) => s.id === 'src-edge-unavailable-tvc-page');

    expect(evaluateSourceFreshness(conflicting, REF_DATE).status).toBe('conflicting');
    expect(evaluateSourceFreshness(expired, REF_DATE).status).toBe('expired');
    expect(evaluateSourceFreshness(unavailable, REF_DATE).status).toBe('unavailable');
    expect(evaluateSourceFreshness({ url: 'https://mohua.gov.in/', verificationStatus: 'verified', effectiveStatus: 'in_force' }, REF_DATE).status).toBe('missing_date');
    expect(evaluateSourceFreshness({ url: 'https://mohua.gov.in/', lastVerifiedDate: '2027-01-15', verificationStatus: 'verified', effectiveStatus: 'in_force' }, REF_DATE).status).toBe('future_date');
    expect(evaluateSourceFreshness({ url: 'https://fake.example.com/', lastVerifiedDate: '2026-12-25', verificationStatus: 'verified', effectiveStatus: 'in_force' }, REF_DATE).status).toBe('invalid_url');
  });

  it('computes health summary accurately including stale, conflicting, expired, unavailable', () => {
    const health = summarizeSourceHealth(BASELINE_SOURCES, REF_DATE);
    expect(health.total).toBe(BASELINE_SOURCES.length);
    expect(health.verified).toBeGreaterThan(0);
    expect(health.stale).toBeGreaterThan(0);
    expect(health.conflicting).toBeGreaterThan(0);
    expect(health.expired).toBeGreaterThan(0);
    expect(health.unavailable).toBeGreaterThan(0);
  });
});

describe('jurisdiction-aware routing', () => {
  it('routes MCD Delhi with verified portal and NEVER leaks MCD contact to NDMC', () => {
    const mcd = resolveVendorWorkflow({ stateCode: 'DL', ulbId: 'dl-mcd', workflowStage: 'survey_status', referenceDate: REF_DATE });
    expect(mcd.linkedPortalUrl).toBe('https://mcdonline.nic.in/stvendor/web/citizen/info');
    expect(mcd.ulb.contactRecord.phone).toBe('155305');
    expect(mcd.ulb.contactRecord.isDirectTvcContact).toBe(false);
    expect(mcd.liveStatusClaimed).toBe(false);

    const ndmc = resolveVendorWorkflow({ stateCode: 'DL', ulbId: 'dl-ndmc', workflowStage: 'survey_status', referenceDate: REF_DATE });
    expect(ndmc.ulb.contactRecord.phone).toBe('');
    expect(ndmc.linkedPortalUrl).toBe('');
    expect(ndmc.primaryFreshness.status).toBe('unavailable');
  });

  it('shows stale warning for PMC Pune and unverified fee/deadline alerts for BMC/BBMP/GCC', () => {
    const pmc = resolveVendorWorkflow({ stateCode: 'MH', ulbId: 'mh-pmc', workflowStage: 'fees', referenceDate: REF_DATE });
    expect(pmc.primaryFreshness.status).toBe('stale');
    expect(pmc.transparentAlerts.some((a) => a.severity === 'stale')).toBe(true);

    const bbmp = resolveVendorWorkflow({ stateCode: 'KA', ulbId: 'ka-bbmp', workflowStage: 'cov_renewal', referenceDate: REF_DATE });
    expect(bbmp.ulb.feeStatus).toBe('unverified');
    expect(bbmp.ulb.deadlineStatus).toBe('unverified');
  });

  it('branches follow-up steps across all core stages and falls back on invalid inputs', () => {
    const omitted = resolveVendorWorkflow({ stateCode: 'DL', ulbId: 'dl-mcd', workflowStage: 'survey_status', surveyState: 'omitted_or_objected' });
    expect(omitted.followUpSteps.join(' ')).toContain('Section 3(3)');

    const seizure = resolveVendorWorkflow({ stateCode: 'TN', ulbId: 'tn-gcc', workflowStage: 'grievance', noticeIssue: 'goods_seizure' });
    expect(seizure.followUpSteps.join(' ')).toContain('Section 19');

    const relocation = resolveVendorWorkflow({ stateCode: 'MH', ulbId: 'mh-bmc', workflowStage: 'grievance', noticeIssue: 'eviction_or_relocation_threat' });
    expect(relocation.followUpSteps.join(' ')).toContain('Section 18');

    const invalid = resolveVendorWorkflow({ stateCode: 'ZZ', ulbId: 'dl-mcd', workflowStage: 'not_a_stage' });
    expect(invalid.warnings.length).toBeGreaterThanOrEqual(2);
    expect(invalid.ulb.id).toBe('generic-ulb');
    expect(invalid.stage.id).toBe('survey_status');
  });
});

describe('contact search & grievance drafts', () => {
  it('filters ULB contacts and returns empty array for unindexed cities', () => {
    expect(searchUlbContacts('MCD', REF_DATE).map((r) => r.ulbId)).toEqual(['dl-mcd']);
    expect(searchUlbContacts('NDMC', REF_DATE)[0].freshness.status).toBe('unavailable');
    expect(searchUlbContacts('UnindexedTownXYZ', REF_DATE)).toEqual([]);
  });

  it('generates privacy-safe grievance drafts and masks sensitive values', () => {
    const res = buildGrievanceDraft({
      stateCode: 'DL',
      ulbId: 'dl-mcd',
      noticeIssue: 'goods_seizure',
      incidentDate: '2026-12-20',
      referenceLabel: 'COV-2026-7788',
      summary: 'Cart seized without memo. Phone 9876543210, Aadhaar 1234 5678 9012.',
    });
    expect(res.valid).toBe(true);
    expect(res.redactionCount).toBeGreaterThan(0);
    expect(res.maskedRef).toBe('XXXX-7788');
    expect(res.draftText).toContain('NOT SUBMITTED');
    expect(res.draftText).not.toContain('9876543210');
    expect(res.draftText).not.toContain('1234 5678 9012');
    expect(res.draftText).toContain('Section 19');
  });
});

describe('administrator maintenance engine', () => {
  it('applies valid staging updates, merges overrides, exports JSON/CSV, and rejects invalid bundles', () => {
    const update = applyAdminSourceUpdate([], {
      id: 'src-mh-pmc-portal',
      title: 'Pune Municipal Corporation (PMC) Official Portal',
      authority: 'PMC',
      jurisdiction: 'Maharashtra — Pune',
      url: 'https://pmc.gov.in/',
      isContactRecord: false,
      lastVerifiedDate: '2026-12-29',
      effectiveStatus: 'in_force',
      verificationStatus: 'verified',
      notes: 'Re-verified portal link.',
      changeReason: 'Maintainer quarterly review',
    }, REF_DATE);

    expect(update.valid).toBe(true);
    const merged = mergeSourcesWithAdminOverrides(BASELINE_SOURCES, update.overrides);
    const updatedPmc = merged.find((s) => s.id === 'src-mh-pmc-portal');
    expect(updatedPmc.dataKind).toBe('local_admin_draft');
    expect(evaluateSourceFreshness(updatedPmc, REF_DATE).status).toBe('verified');

    const jsonBundle = exportMaintenanceBundleJson(update.overrides, REF_DATE);
    const parsed = parseMaintenanceBundleJson(jsonBundle);
    expect(parsed.valid).toBe(true);
    expect(parsed.records).toHaveLength(1);

    const csvBundle = exportMaintenanceBundleCsv(merged, REF_DATE);
    expect(csvBundle).toContain('src-mh-pmc-portal');

    const citizenCsv = exportCitizenLogCsv([
      {
        id: 'fu-1',
        title: '=HYPERLINK("bad")',
        workflowStage: 'survey_status',
        stateCode: 'DL',
        status: 'planned',
        refLabel: '123456',
        notes: 'Phone 9876543210',
      },
    ]);
    expect(citizenCsv).toContain("'=HYPERLINK");
    expect(citizenCsv).not.toContain('9876543210');

    expect(parseMaintenanceBundleJson('not-json').valid).toBe(false);
    expect(parseMaintenanceBundleJson('{"wrong":true}').valid).toBe(false);
    expect(
      applyAdminSourceUpdate([], {
        id: 'src-bad',
        title: 'Bad',
        authority: 'Auth',
        jurisdiction: 'City',
        url: 'https://evil.example.com',
        verificationStatus: 'verified',
        effectiveStatus: 'in_force',
        lastVerifiedDate: '2026-12-29',
        changeReason: 'Should reject',
      }).valid,
    ).toBe(false);
  });
});
