/**
 * @file engineAndPrivacy.test.js
 * @description Unit tests covering multi-jurisdiction variations, source
 * freshness & edge cases, official URL safety, privacy/PII redaction, public
 * view isolation, CWE-1236 CSV safety, and storage recovery for Issue #6874.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildPrivateDraft,
  evaluateSourceFreshness,
  formatDraftsAsCsv,
  formatDraftsAsText,
  getPublicSourceDirectory,
  resolvePdsWorkflow,
} from './engine.js';
import {
  escapeCsvCell,
  isAllowedOfficialUrl,
  maskReferenceCode,
  projectPublicSourceRecord,
  redactSensitiveText,
  sanitizeOfficialUrl,
  scrubControlChars,
} from './privacy.js';
import { SCHEMA_VERSION, STORAGE_KEY } from './schema.js';
import {
  clearWorkflowState,
  loadWorkflowState,
  saveWorkflowState,
} from './storage.js';

function createFakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    _dump: () => Object.fromEntries(map.entries()),
  };
}

describe('Official source catalog & URL safety', () => {
  it('ensures every catalog URL is strictly HTTPS on an allowlisted official host', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(20);
    OFFICIAL_SOURCES.forEach((src) => {
      expect(isAllowedOfficialUrl(src.url), `Invalid official URL for ${src.id}: ${src.url}`).toBe(true);
      expect(sanitizeOfficialUrl(src.url)).toBe(src.url);
    });
  });

  it('rejects HTTP, spoofed third-party hosts, credentials, javascript URIs, and malformed URLs', () => {
    expect(isAllowedOfficialUrl('http://nfsa.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://tnpdsportal.com/')).toBe(false);
    expect(isAllowedOfficialUrl('https://nfsa.gov.in.evil.example/')).toBe(false);
    expect(isAllowedOfficialUrl('https://user:pass@nfsa.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedOfficialUrl('not-a-url')).toBe(false);
    expect(sanitizeOfficialUrl('https://evil.example/')).toBeNull();
  });

  it('never fabricates unverified gazette publication dates and includes transparent gap statuses', () => {
    const statuses = new Set(OFFICIAL_SOURCES.map((s) => s.verificationStatus));
    expect(statuses.has('verified')).toBe(true);
    expect(statuses.has('partial')).toBe(true);
    expect(statuses.has('conflicting')).toBe(true);
    expect(statuses.has('outdated')).toBe(true);
    expect(statuses.has('unavailable')).toBe(true);
    expect(statuses.has('out_of_scope')).toBe(true);

    OFFICIAL_SOURCES.forEach((src) => {
      expect(src.issuingAuthority.length).toBeGreaterThan(5);
      expect(src.geography.length).toBeGreaterThan(3);
      expect(src.ruleOrNoticeVersion.length).toBeGreaterThan(3);
      expect(src.publicationDate).toBeNull();
    });
  });
});

describe('Source freshness evaluation', () => {
  it('classifies fresh, aging, outdated, and unavailable dates accurately', () => {
    const portabilitySrc = {
      freshnessTier: 'portability_portal',
      verificationStatus: 'verified',
      lastVerifiedDate: '2026-12-25',
    };
    expect(evaluateSourceFreshness(portabilitySrc, '2026-12-29').freshnessState).toBe('fresh');
    expect(evaluateSourceFreshness(portabilitySrc, '2027-01-20').freshnessState).toBe('aging');
    expect(evaluateSourceFreshness(portabilitySrc, '2027-02-10').freshnessState).toBe('outdated');

    expect(
      evaluateSourceFreshness(
        { ...portabilitySrc, lastVerifiedDate: '2026-02-30' },
        '2026-12-29',
      ).freshnessState,
    ).toBe('unavailable');
    expect(
      evaluateSourceFreshness(
        { ...portabilitySrc, verificationStatus: 'unavailable' },
        '2026-12-29',
      ).freshnessState,
    ).toBe('unavailable');
    expect(
      evaluateSourceFreshness(
        { ...portabilitySrc, verificationStatus: 'outdated' },
        '2026-12-29',
      ).freshnessState,
    ).toBe('outdated');
  });
});

describe('Jurisdiction-aware workflow resolution', () => {
  it('produces dual-state ONORC tiers when home and destination States differ (MH -> KA)', () => {
    const plan = resolvePdsWorkflow({
      homeStateCode: 'MH',
      destinationStateCode: 'KA',
      scenarioType: 'interstate_onorc_failure',
      referenceDate: '2026-12-29',
    });

    expect(plan.isInterState).toBe(true);
    const tierKeys = plan.authorityTiers.map((t) => t.tierKey);
    expect(tierKeys).toEqual(['central', 'home_state', 'destination_state', 'district', 'local_body']);

    const centralIds = plan.authorityTiers[0].sources.map((s) => s.id);
    expect(centralIds).toContain('SRC-IN-IMPDS');
    expect(plan.boundaryNotice.verificationStatus).toBe('out_of_scope');

    // Karnataka legacy domain conflict must surface upfront
    expect(plan.uncertaintyWarnings.some((w) => w.title.includes('Ahara'))).toBe(true);
  });

  it('routes Maharashtra metro rationing zone to Mumbai Controller of Rationing', () => {
    const plan = resolvePdsWorkflow({
      homeStateCode: 'MH',
      destinationStateCode: 'MH',
      localAreaType: 'metro_rationing_zone',
      scenarioType: 'quantity_shortfall_weighment',
    });

    const districtTier = plan.authorityTiers.find((t) => t.tierKey === 'district');
    expect(districtTier.authority).toContain('Controller of Rationing');
    expect(districtTier.sources.some((s) => s.id === 'SRC-MH-MUMBAI-COR')).toBe(true);
    expect(plan.checklist.some((c) => c.id === 'prep-weighment-diff')).toBe(true);
  });

  it('distinguishes Tamil Nadu universal PDS, Delhi Smart PDS conflict, and state-specific offices', () => {
    const tnPlan = resolvePdsWorkflow({
      homeStateCode: 'TN',
      destinationStateCode: 'TN',
      scenarioType: 'card_category_entitlement_mismatch',
    });
    expect(tnPlan.authorityTiers.find((t) => t.tierKey === 'home_state').variationNote).toContain(
      'universal smart-card PDS',
    );

    const dlPlan = resolvePdsWorkflow({
      homeStateCode: 'DL',
      destinationStateCode: 'DL',
      scenarioType: 'biometric_epos_denial',
    });
    expect(dlPlan.uncertaintyWarnings.some((w) => w.title.includes('Delhi e-PoS'))).toBe(true);
    expect(dlPlan.uncertaintyWarnings.some((w) => w.title.includes('Legacy DFPD Circular'))).toBe(true);
    expect(dlPlan.checklist.some((c) => c.id === 'prep-fallback-check')).toBe(true);

    ['BR', 'WB', 'RJ', 'KL', 'GJ', 'UP'].forEach((code) => {
      expect(STATE_PROFILES[code]).toBeDefined();
      expect(STATE_PROFILES[code].sourceIds.length).toBeGreaterThanOrEqual(1);
    });
  });

  it('warns transparently on unlisted States, non-NFSA cards, and mismatched portability mode', () => {
    const unlisted = resolvePdsWorkflow({
      homeStateCode: 'OTHER',
      destinationStateCode: 'MH',
      scenarioType: 'intrastate_portability_failure',
      cardCategory: 'state_non_nfsa',
      priorEscalationStage: 'dgro_order_received',
    });

    expect(unlisted.uncertaintyWarnings.some((w) => w.title.includes('Unlisted State/UT'))).toBe(true);
    expect(unlisted.uncertaintyWarnings.some((w) => w.title.includes('Jurisdiction mismatch'))).toBe(true);
    expect(unlisted.uncertaintyWarnings.some((w) => w.title.includes('State non-NFSA'))).toBe(true);
    expect(unlisted.processStages.find((s) => s.step === 5).status).toBe('current');
  });
});

describe('Privacy safeguards, redaction, public isolation & CSV safety', () => {
  it('redacts sensitive identifiers, secrets, and control characters', () => {
    const raw =
      'Call 9876543210, mail a@b.example, upi test@okaxis, OTP: 123456, Aadhaar 1234 5678 9012, RC MH12345678, PAN ABCDE1234F, IFSC SBIN0001234, Acct 12345678901234\u0000\u0007';
    const res = redactSensitiveText(raw);

    expect(res.hadSensitiveData).toBe(true);
    expect(res.sanitizedText).not.toContain('9876543210');
    expect(res.sanitizedText).not.toContain('a@b.example');
    expect(res.sanitizedText).not.toContain('test@okaxis');
    expect(res.sanitizedText).not.toContain('123456');
    expect(res.sanitizedText).not.toContain('1234 5678 9012');
    expect(res.sanitizedText).not.toContain('MH12345678');
    expect(res.sanitizedText).not.toContain('ABCDE1234F');
    expect(res.sanitizedText).not.toContain('SBIN0001234');
    expect(res.sanitizedText).not.toContain('12345678901234');
    expect(scrubControlChars('ab\u0000cd\u007f')).toBe('abcd');
  });

  it('masks acknowledgement references and enforces private draft validation & isolation', () => {
    expect(maskReferenceCode('GRV-2026-98AB12')).toBe('****AB12');
    expect(maskReferenceCode('12')).toBe('****12');
    expect(maskReferenceCode('')).toBe('Not recorded');

    const bad = buildPrivateDraft({ title: 'ab', incidentDate: 'bad', summary: 'short' });
    expect(bad.ok).toBe(false);
    expect(bad.errors.title).toBeDefined();
    expect(bad.errors.incidentDate).toBeDefined();
    expect(bad.errors.summary).toBeDefined();

    const good = buildPrivateDraft({
      title: 'FPS refusal at destination',
      incidentDate: '2026-12-29',
      homeStateCode: 'MH',
      destinationStateCode: 'KA',
      scenarioType: 'interstate_onorc_failure',
      maskedRef: 'KA-PDS-999887',
      summary: 'SECRET_PRIVATE_MARKER Aadhaar 1111 2222 3333 refused without fallback.',
    });
    expect(good.ok).toBe(true);
    expect(good.draft.isPublicView).toBe(false);
    expect(good.draft.officiallyConfirmed).toBe(false);
    expect(good.draft.submittedToGovernment).toBe(false);
    expect(good.draft.maskedRef).toBe('****9887');
    expect(good.draft.summary).toContain('[REDACTED_AADHAAR]');

    // Public projection structurally drops private records
    expect(projectPublicSourceRecord(good.draft)).toBeNull();
    const publicDir = getPublicSourceDirectory('2026-12-29');
    expect(JSON.stringify(publicDir)).not.toContain('SECRET_PRIVATE_MARKER');
  });

  it('validates and redacts local correction report drafts', () => {
    expect(buildCorrectionReportDraft({ sourceId: '', note: 'tiny' }).ok).toBe(false);
    const res = buildCorrectionReportDraft({
      sourceId: 'SRC-IN-HELPLINES',
      issueKind: 'helpline_change',
      note: 'Updated helpline notice, my number is 9123456789.',
    });
    expect(res.ok).toBe(true);
    expect(res.report.submittedToServer).toBe(false);
    expect(res.report.isPublicView).toBe(false);
    expect(res.report.note).toContain('[REDACTED_PHONE]');
  });

  it('neutralizes CSV formula injection (CWE-1236) and marks TXT exports as non-official', () => {
    expect(escapeCsvCell('=cmd|"/c calc"!A0')).toBe('"\'=cmd|""/c calc""!A0"');
    expect(escapeCsvCell('  +1+1')).toBe('"\'  +1+1"');
    expect(escapeCsvCell('-10')).toBe('"\'-10"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');

    const csv = formatDraftsAsCsv([
      {
        title: '=HYPERLINK("http://evil")',
        homeStateCode: 'MH',
        destinationStateCode: 'KA',
        scenarioType: 'interstate_onorc_failure',
        incidentDate: '2026-12-29',
        maskedRef: '****1234',
        summary: '+SUM(1,2)',
      },
    ]);
    expect(csv).toContain('"\'=HYPERLINK');
    expect(csv).toContain('"\'+SUM(1,2)"');
    expect(formatDraftsAsText([])).toContain('NOT a government filing');
  });
});

describe('Consent-gated storage & recovery', () => {
  beforeEach(() => {
    clearWorkflowState();
  });

  it('keeps state in memory when consent is off and purges any prior localStorage copy', () => {
    const fake = createFakeStorage();
    saveWorkflowState(
      {
        consentToStoreLocally: true,
        checkedPrepIds: ['prep-visit-datetime'],
        localDrafts: [
          {
            id: 'd1',
            title: 'Test',
            summary: 'Local safe draft note',
            isPublicView: false,
            officiallyConfirmed: false,
            submittedToGovernment: false,
          },
          // Tampered draft attempting public exposure must be dropped
          {
            id: 'bad',
            title: 'Tampered',
            summary: 'Should be rejected',
            isPublicView: true,
            officiallyConfirmed: true,
            submittedToGovernment: true,
          },
        ],
        correctionDrafts: [],
      },
      fake,
    );

    const loaded = loadWorkflowState(fake);
    expect(loaded.mode).toBe('localStorage');
    expect(loaded.state.localDrafts.map((d) => d.id)).toEqual(['d1']);

    // Opt out clears localStorage
    const optedOut = saveWorkflowState({ ...loaded.state, consentToStoreLocally: false }, fake);
    expect(optedOut.mode).toBe('memory');
    expect(fake.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers cleanly from corrupt JSON, schema mismatch, and quota failures', () => {
    const corrupt = createFakeStorage({ [STORAGE_KEY]: '{not-json' });
    expect(loadWorkflowState(corrupt).recoveredFromCorruption).toBe(true);

    const staleSchema = createFakeStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: '1999.0', localDrafts: [] }),
    });
    expect(loadWorkflowState(staleSchema).recoveredFromCorruption).toBe(true);

    const quotaStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const res = saveWorkflowState(
      {
        schemaVersion: SCHEMA_VERSION,
        consentToStoreLocally: true,
        checkedPrepIds: [],
        localDrafts: [],
        correctionDrafts: [],
      },
      quotaStorage,
    );
    expect(res.mode).toBe('memory');
    expect(res.saved).toBe(false);
  });
});
