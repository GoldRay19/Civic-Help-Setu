import { describe, expect, it } from 'vitest';
import {
  ALLOWED_AUTHORITY_HOSTS,
  ILLUSTRATIVE_DEMO_TRACKER_ENTRY,
  INSPECTORATE_AND_PORTAL_RECORDS,
} from './catalog.js';
import {
  buildFollowupBrief,
  diffDays,
  evaluateConfidentialityProfile,
  evaluateSourceFreshness,
  evaluateTrackerEntry,
  exportPortalCatalogToCsv,
  exportTrackerToCsv,
  filterAuthorityRecords,
  isValidIsoDate,
  resolveAuthorityRecord,
  resolveEvidenceChecklist,
  routeCompetentInspectorate,
  validateFollowupBrief,
  validateTrackerEntry,
} from './guideEngine.js';

describe('guideEngine — jurisdiction & establishment routing (AC 1 & AC 4)', () => {
  it('routes mines to Central Sphere DGMS & CLC(C) even when a State is selected', () => {
    const result = routeCompetentInspectorate({
      jurisdictionId: 'maharashtra',
      establishmentTypeId: 'mine_oilfield',
      complaintGoalId: 'safety_general_inspection',
    });
    expect(result.effectiveSphere).toBe('central');
    expect(result.primaryAuthority).toContain('DGMS');
    expect(result.warnings.some((w) => w.includes('Central Sphere'))).toBe(true);
    expect(result.verifiedLinks.some((l) => l.url === 'https://www.dgms.gov.in/')).toBe(true);
    expect(result.promisesAnonymity).toBe(false);
    expect(result.promisesEnforcementOutcome).toBe(false);
    expect(result.canDetermineBindingJurisdiction).toBe(false);
  });

  it('routes major port / dock work to Central Sphere DGFASLI & SAMADHAN', () => {
    const result = routeCompetentInspectorate({
      jurisdictionId: 'tamil_nadu',
      establishmentTypeId: 'major_port_dock',
      complaintGoalId: 'safety_general_inspection',
    });
    expect(result.effectiveSphere).toBe('central');
    expect(result.primaryAuthority).toContain('DGFASLI');
    expect(result.verifiedLinks.some((l) => l.url === 'https://dgfasli.gov.in/')).toBe(true);
  });

  it('routes contract/outsourced workers by Principal Employer sphere and warns if unsure', () => {
    const centralClient = routeCompetentInspectorate({
      jurisdictionId: 'karnataka',
      establishmentTypeId: 'contract_outsourced',
      complaintGoalId: 'personal_monetary_claim',
      principalEmployerCentralSphere: 'yes',
    });
    expect(centralClient.effectiveSphere).toBe('central');
    expect(centralClient.verifiedLinks.some((l) => l.url === 'https://samadhan.labour.gov.in/')).toBe(
      true,
    );

    const unsureClient = routeCompetentInspectorate({
      jurisdictionId: 'karnataka',
      establishmentTypeId: 'contract_outsourced',
      complaintGoalId: 'personal_monetary_claim',
      principalEmployerCentralSphere: 'unsure',
    });
    expect(unsureClient.effectiveSphere).toBe('undetermined');
    expect(unsureClient.warnings.length).toBeGreaterThan(0);
  });

  it('routes State-sphere factories separately for safety (DISH) vs personal wage claims, and keeps Other State fallback non-substituting', () => {
    const safety = routeCompetentInspectorate({
      jurisdictionId: 'maharashtra',
      establishmentTypeId: 'factory_manufacturing',
      complaintGoalId: 'safety_general_inspection',
    });
    expect(safety.effectiveSphere).toBe('state');
    expect(safety.primaryAuthority).toContain('DISH');

    const fallback = routeCompetentInspectorate({
      jurisdictionId: 'other_state_ut',
      establishmentTypeId: 'shop_commercial_it',
      complaintGoalId: 'safety_general_inspection',
    });
    expect(fallback.jurisdiction.isFallback).toBe(true);
    expect(fallback.warnings.some((w) => w.includes('never substitute'))).toBe(true);
    expect(
      fallback.verifiedLinks.some((l) => l.url === 'https://clc.gov.in/state-labour-departments/'),
    ).toBe(true);
  });

  it('routes PF/ESIC defaults and child labour to their dedicated statutory portals', () => {
    const pf = routeCompetentInspectorate({
      jurisdictionId: 'delhi',
      establishmentTypeId: 'social_security_pf_esic',
      complaintGoalId: 'social_security_or_rescue',
    });
    expect(pf.verifiedLinks.some((l) => l.url === 'https://epfigms.gov.in/')).toBe(true);
    expect(pf.verifiedLinks.some((l) => l.url === 'https://www.esic.gov.in/')).toBe(true);

    const child = routeCompetentInspectorate({
      jurisdictionId: 'uttar_pradesh',
      establishmentTypeId: 'child_adolescent_labour',
      complaintGoalId: 'social_security_or_rescue',
    });
    expect(child.verifiedLinks.some((l) => l.url === 'https://pencil.gov.in/')).toBe(true);
  });
});

describe('guideEngine — confidentiality limitations & rules (AC 2 & AC 4)', () => {
  it('explains OSHWC Sec. 39(3) source protection while flagging small-team inference and recent confrontation risks', () => {
    const res = evaluateConfidentialityProfile({
      filingChannelId: 'oshwc_inspectorate',
      teamSize: 'single_worker',
      recentConfrontation: 'yes',
      complaintGoalId: 'safety_general_inspection',
    });
    expect(res.promisesAnonymity).toBe(false);
    expect(res.promisesEnforcementOutcome).toBe(false);
    expect(res.confirmedProtections.join(' ')).toContain('39(3)');
    expect(res.confirmedLimitations.join(' ')).toContain('Single-Worker');
    expect(res.confirmedLimitations.join(' ')).toContain('Recent Direct Confrontation');
    expect(res.confirmedLimitations.join(' ')).toContain('Whistle Blowers Protection Act, 2014');
  });

  it('flags employer notification for SAMADHAN personal claims even if user wants confidentiality', () => {
    const res = evaluateConfidentialityProfile({
      filingChannelId: 'samadhan_claim',
      teamSize: 'plant_wide_group',
      recentConfrontation: 'no',
      complaintGoalId: 'personal_monetary_claim',
    });
    expect(res.protectionStatus).toBe('employer_notice_expected');
    expect(res.headline).toContain('Employer Receives Notice');
    expect(res.promisesAnonymity).toBe(false);
  });
});

describe('guideEngine — dates, catalog filtering, checklist, tracker & brief (AC 3 & AC 4)', () => {
  it('validates strict calendar dates and freshness thresholds', () => {
    expect(isValidIsoDate('2026-12-22')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(diffDays('2026-12-01', '2026-12-27')).toBe(26);
    expect(evaluateSourceFreshness('2026-12-20', '2026-12-27').status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-08-01', '2026-12-27').status).toBe('aging');
    expect(evaluateSourceFreshness('2026-01-01', '2026-12-27').status).toBe('stale');
  });

  it('resolves all catalog records with only allowlisted HTTPS links and exports CWE-1236-safe CSV', () => {
    const resolved = INSPECTORATE_AND_PORTAL_RECORDS.map((r) => resolveAuthorityRecord(r));
    resolved.forEach((r) => {
      expect(r.officialUrl).toBeTruthy();
      const host = new URL(r.officialUrl).hostname.toLowerCase();
      expect(ALLOWED_AUTHORITY_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))).toBe(true);
    });

    const demosOnly = filterAuthorityRecords(resolved, { provenanceType: 'illustrative_demo' });
    expect(demosOnly.length).toBeGreaterThan(0);
    expect(demosOnly.every((r) => r.isIllustrativeDemo)).toBe(true);

    const csv = exportPortalCatalogToCsv(resolved);
    expect(csv).toContain('SAMADHAN Portal');
  });

  it('computes evidence checklist progress accurately', () => {
    const res = resolveEvidenceChecklist(['ev-legal-name-address', 'ev-personal-device-network']);
    expect(res.totalCount).toBe(12);
    expect(res.checkedCount).toBe(2);
    expect(res.progressPercent).toBe(17);
  });

  it('validates tracker entries against PII, bad dates, and unsafe promises', () => {
    expect(validateTrackerEntry(ILLUSTRATIVE_DEMO_TRACKER_ENTRY).valid).toBe(true);

    const badPii = validateTrackerEntry({
      ...ILLUSTRATIVE_DEMO_TRACKER_ENTRY,
      notes: 'My phone is 9876543210 and Aadhaar 1234 5678 9012',
    });
    expect(badPii.valid).toBe(false);
    expect(badPii.errors[0]).toContain('Remove sensitive personal/financial data');

    const badDates = validateTrackerEntry({
      ...ILLUSTRATIVE_DEMO_TRACKER_ENTRY,
      submittedDate: '2026-12-15',
      lastCheckedDate: '2026-12-10',
    });
    expect(badDates.valid).toBe(false);
    expect(badDates.errors[0]).toContain('earlier than the submission date');

    const badPromise = validateTrackerEntry({
      ...ILLUSTRATIVE_DEMO_TRACKER_ENTRY,
      notes: 'Portal guarantees inspection within 5 days with 100% anonymity.',
    });
    expect(badPromise.valid).toBe(false);

    const evaluated = evaluateTrackerEntry(ILLUSTRATIVE_DEMO_TRACKER_ENTRY, '2026-12-27');
    expect(evaluated.daysSinceSubmitted).toBe(29);
    expect(evaluated.daysSinceLastCheck).toBe(17);
    expect(evaluated.guaranteesDeadline).toBe(false);
    expect(evaluated.promisesEnforcementOutcome).toBe(false);

    const trackerCsv = exportTrackerToCsv([
      { ...ILLUSTRATIVE_DEMO_TRACKER_ENTRY, establishmentLabel: '=CMD|calc!A0' },
    ]);
    expect(trackerCsv).toContain(`"'=CMD|calc!A0"`);
  });

  it('builds a PII-scrubbed, non-promissory follow-up brief and rejects unsafe promises', () => {
    const invalid = validateFollowupBrief({
      workplaceContext: 'Unit B',
      issueSummary: 'We were told this gives 100% anonymity and guarantees inspection.',
    });
    expect(invalid.valid).toBe(false);

    const routing = routeCompetentInspectorate({
      jurisdictionId: 'maharashtra',
      establishmentTypeId: 'factory_manufacturing',
      complaintGoalId: 'safety_general_inspection',
    });
    const confidentiality = evaluateConfidentialityProfile({
      filingChannelId: 'oshwc_inspectorate',
      teamSize: 'plant_wide_group',
      recentConfrontation: 'no',
      complaintGoalId: 'safety_general_inspection',
    });
    const brief = buildFollowupBrief(
      {
        workplaceContext: 'Private engineering workshop in Pune (State Sphere)',
        issueSummary: 'Locked emergency exit on shift B observed on 2026-12-18 and 2026-12-19.',
        disclosurePreference: 'Withhold source disclosure consent under OSHWC Sec. 39(3).',
        checkedItemIds: ['ev-legal-name-address', 'ev-personal-device-network'],
      },
      routing,
      confidentiality,
      [ILLUSTRATIVE_DEMO_TRACKER_ENTRY],
    );
    expect(brief).toContain('NO PROMISE OF ANONYMITY OR OUTCOME');
    expect(brief).toContain('DEMO-SAM-2026-0001');
    expect(brief).toContain('2/12 items confirmed locally');
  });
});
