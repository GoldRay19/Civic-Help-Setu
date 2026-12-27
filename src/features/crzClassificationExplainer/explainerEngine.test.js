import { describe, expect, it } from 'vitest';
import {
  buildNoticeResponsePacket,
  classifyNoticeDocumentSignals,
  evaluateMapReadingLimits,
  evaluateSourceFreshness,
  exportChecklistAndSourcesCsv,
  filterAuthorityDirectory,
  filterCrzCategories,
  filterNoticeExamples,
  resolveLocationSources,
  resolveNoticeExample,
  resolveOfficialNotifications,
  summarizeChecklistProgress,
  validateNoticeResponseDraft,
} from './explainerEngine.js';
import { NOTICE_EXAMPLES } from './catalog.js';

describe('crzClassificationExplainer engine (#3312)', () => {
  it('evaluates source freshness across fresh, aging, stale, and unverified windows', () => {
    expect(evaluateSourceFreshness('2026-12-23', '2026-12-27').status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-09-01', '2026-12-27').status).toBe('aging');
    expect(evaluateSourceFreshness('2025-12-01', '2026-12-27').status).toBe('stale');
    expect(evaluateSourceFreshness(null, '2026-12-27').status).toBe('unverified');
  });

  it('resolves official notifications and all CRZ categories with verified HTTPS links', () => {
    const notifications = resolveOfficialNotifications('2026-12-27');
    expect(notifications.length).toBeGreaterThanOrEqual(4);
    notifications.forEach((item) => {
      expect(item.safeSourceUrl.startsWith('https://')).toBe(true);
      expect(item.freshness.status).toBe('fresh');
    });

    const allCats = filterCrzCategories('');
    expect(allCats.map((c) => c.id)).toEqual(
      expect.arrayContaining([
        'CRZ-IA',
        'CRZ-IB',
        'CRZ-II',
        'CRZ-IIIA',
        'CRZ-IIIB',
        'CRZ-IVA',
        'CRZ-IVB',
        'ICRZ-CVCA',
      ]),
    );
    const mangroveMatch = filterCrzCategories('mangrove');
    expect(mangroveMatch.some((c) => c.id === 'CRZ-IA')).toBe(true);
  });

  it('computes CZMP map scale limits without making parcel-level legal determinations', () => {
    const regional = evaluateMapReadingLimits({
      scaleDenominator: 25000,
      czmpEdition: 'interim_2011',
      surveyYear: 2015,
      hasCadastralOverlay: false,
      referenceDate: '2026-12-27',
    });
    expect(regional.groundPerMmMetres).toBe(25);
    expect(regional.halfMmLineMetres).toBe(12.5);
    expect(regional.scaleBand).toBe('regional_czmp');
    expect(regional.parcelDeterminationPossible).toBe(false);
    expect(regional.findings.join(' ')).toContain('200 m NDZ in CRZ-III');
    expect(regional.findings.join(' ')).toContain('11 years old');
  });

  it('provides location-sensitive official portals and redacts locality PII without parcel determinations', () => {
    const mh = resolveLocationSources({
      stateId: 'maharashtra',
      districtName: 'Ratnagiri',
      localityNote: 'Mirkarwada pier contact 9876543210',
      referenceDate: '2026-12-27',
    });
    expect(mh.sczmaName).toContain('MCZMA');
    expect(mh.districtRecognized).toBe(true);
    expect(mh.localityHadPii).toBe(true);
    expect(mh.safeLocalityNote).not.toContain('9876543210');
    expect(mh.parcelDeterminationSupported).toBe(false);
    expect(mh.verifiedSources.every((s) => s.url.startsWith('https://'))).toBe(true);

    const fallback = resolveLocationSources({ stateId: 'unknown-state' });
    expect(fallback.stateId).toBe('other_coastal_or_islands');
    expect(fallback.parcelDeterminationSupported).toBe(false);
  });

  it('clearly distinguishes draft proposals, approved plans, final permissions, and corrigenda', () => {
    expect(
      classifyNoticeDocumentSignals({ hasDraftObjectionDeadline: true }).detectedStageId,
    ).toBe('draft_proposal');

    const approvedPlan = classifyNoticeDocumentSignals({ hasMoefccCzmpApproval: true });
    expect(approvedPlan.detectedStageId).toBe('approved_plan');
    expect(approvedPlan.isApprovedPlan).toBe(true);
    expect(approvedPlan.isFinalPermission).toBe(false);

    const finalPermission = classifyNoticeDocumentSignals({
      hasPriorCrzClearanceOrder: true,
      hasLocalBuildingSanction: false,
    });
    expect(finalPermission.detectedStageId).toBe('final_permission');
    expect(finalPermission.isFinalPermission).toBe(true);
    expect(finalPermission.missingChecks.join(' ')).toContain('Municipal/Panchayat');

    expect(
      classifyNoticeDocumentSignals({ isCorrigendumOrSuperseded: true }).detectedStageId,
    ).toBe('corrigendum_superseded');

    const resolved = NOTICE_EXAMPLES.map((n) => resolveNoticeExample(n, '2026-12-27'));
    expect(
      filterNoticeExamples(resolved, { provenanceType: 'official_portal' }).every(
        (r) => !r.isIllustrativeDemo,
      ),
    ).toBe(true);
    expect(
      filterNoticeExamples(resolved, { provenanceType: 'illustrative_demo' }).every(
        (r) => r.isIllustrativeDemo,
      ),
    ).toBe(true);
  });

  it('filters authority directory and builds privacy-checked briefs & CWE-1236-safe CSV', () => {
    const hearingBodies = filterAuthorityDirectory({ query: 'public hearings' });
    expect(hearingBodies.some((a) => a.id === 'auth_spcb')).toBe(true);

    const progress = summarizeChecklistProgress(['chk_notice_authenticity', 'chk_czmp_version']);
    expect(progress).toEqual({ completedCount: 2, totalCount: 10, percent: 20 });

    expect(
      validateNoticeResponseDraft({
        noticeReference: 'MCZMA/2026/12',
        factualObservations: 'Call 9876543210 for map details.',
      }).valid,
    ).toBe(false);

    expect(
      validateNoticeResponseDraft({
        noticeReference: 'MCZMA/2026/12',
        factualObservations: 'Plot is legally exempt from CRZ without clearance.',
      }).valid,
    ).toBe(false);

    const cleanDraft = {
      noticeReference: 'MCZMA/CZMP-2019/Sheet MH-41',
      parcelReference: 'Ward 4 Mirkarwada stretch',
      documentStage: 'draft_proposal',
      factualObservations: 'Draft 1:25,000 sheet omits existing traditional boat landing path.',
      questionsForAuthority: 'Provide 1:4,000 cadastral overlay and submission receipt rules.',
      checkedIds: ['chk_notice_authenticity', 'chk_czmp_version'],
    };
    expect(validateNoticeResponseDraft(cleanDraft).valid).toBe(true);

    const packet = buildNoticeResponsePacket(
      cleanDraft,
      resolveLocationSources({ stateId: 'maharashtra', districtName: 'Ratnagiri' }),
    );
    expect(packet).toContain('CRZ PUBLIC-NOTICE RESPONSE & AUTHORITY CLARIFICATION BRIEF');
    expect(packet).toContain('NOT an official filing');
    expect(packet).toContain('https://mczma.gov.in/');

    const csv = exportChecklistAndSourcesCsv({
      checkedIds: ['chk_notice_authenticity'],
      locationResult: resolveLocationSources({ stateId: 'maharashtra', districtName: 'Ratnagiri' }),
      draft: { ...cleanDraft, noticeReference: '=HYPERLINK("http://evil.example")' },
    });
    expect(csv).toContain('"\'=HYPERLINK(""http://evil.example"")"');
  });
});
