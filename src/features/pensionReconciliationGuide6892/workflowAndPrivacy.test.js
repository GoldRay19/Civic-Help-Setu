import { describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  SCHEMA_VERSION,
} from './schema.js';
import {
  detectSensitiveData,
  maskReferenceLast4,
  neutralizeCsvCell,
  redactSensitiveText,
  sanitizeOfficialUrl,
  toPublicCatalogRecord,
} from './privacy.js';
import { OFFICIAL_SOURCES, SYNTHETIC_SAMPLE_CYCLES } from './sources.js';
import {
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  buildEscalationPacketDraft,
  evaluateSourceFreshness,
  exportPrivateSummaryJson,
  exportPublicSourcesCsv,
  filterStatusExplainers,
  listPublicSources,
  resolvePensionRoute,
  summarizeReconciliation,
  validateReconciliationCycle,
} from './workflowEngine.js';
import {
  clearStoredState,
  loadStoredState,
  saveStoredState,
} from './storage.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
    _store: store,
  };
}

describe('official-source catalog integrity & freshness', () => {
  it('ensures every catalog source uses allowlisted HTTPS or null, with required provenance fields', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(30);
    const ids = new Set();
    for (const source of OFFICIAL_SOURCES) {
      expect(ids.has(source.id)).toBe(false);
      ids.add(source.id);
      expect(source.issuingAuthority.length).toBeGreaterThan(5);
      expect(source.applicableGeography.length).toBeGreaterThan(5);
      expect(source.ruleOrNoticeVersion.length).toBeGreaterThan(5);
      expect(source.lastVerifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(source.isPublicView).toBe(true);
      if (source.url !== null) {
        expect(sanitizeOfficialUrl(source.url)).toBeTruthy();
      }
      expect(toPublicCatalogRecord(source)).not.toBeNull();
    }
  });

  it('evaluates fresh, aging, outdated, conflicting, unavailable, out_of_scope, missing, and future dates', () => {
    const portal = OFFICIAL_SOURCES.find((s) => s.id === 'cpao-civil');
    expect(evaluateSourceFreshness(portal, '2026-12-30').state).toBe('fresh');
    expect(evaluateSourceFreshness(portal, '2027-02-10').state).toBe('aging');
    expect(evaluateSourceFreshness(portal, '2027-04-15').state).toBe('outdated');
    expect(evaluateSourceFreshness(portal, '2026-12-01').state).toBe('aging');
    expect(evaluateSourceFreshness({ ...portal, lastVerifiedDate: '' }, '2026-12-30').state).toBe('unavailable');

    const conflicting = OFFICIAL_SOURCES.find((s) => s.id === 'pfms-gov');
    expect(evaluateSourceFreshness(conflicting, '2026-12-30').state).toBe('conflicting');

    const unavailable = OFFICIAL_SOURCES.find((s) => s.id === 'wb-jaibangla');
    expect(evaluateSourceFreshness(unavailable, '2026-12-30').state).toBe('unavailable');

    const outdated = OFFICIAL_SOURCES.find((s) => s.id === 'tn-agae-legacy');
    expect(evaluateSourceFreshness(outdated, '2026-12-30').state).toBe('outdated');

    const outOfScope = OFFICIAL_SOURCES.find((s) => s.id === 'gram-panchayat-bdo-boundary');
    expect(evaluateSourceFreshness(outOfScope, '2026-12-30').state).toBe('out_of_scope');
  });
});

describe('jurisdiction variations across Central, State/UT, District, and Local Body', () => {
  it('routes UP quarterly cycle, Rajasthan physical verification, Kerala LSGD mustering, and Telangana HTTPS gap', () => {
    const up = resolvePensionRoute({ track: 'social_welfare', stateCode: 'UP' }, '2026-12-30');
    expect(up.primarySources.map((s) => s.id)).toContain('up-sspy');
    expect(up.warnings.some((w) => /quarterly/i.test(w))).toBe(true);

    const rj = resolvePensionRoute({ track: 'social_welfare', stateCode: 'RJ' }, '2026-12-30');
    expect(rj.primarySources.map((s) => s.id)).toContain('rj-rajssp');
    expect(rj.warnings.some((w) => /physical verification/i.test(w))).toBe(true);

    const kl = resolvePensionRoute({ track: 'social_welfare', stateCode: 'KL', setting: 'rural' }, '2026-12-30');
    expect(kl.primarySources.map((s) => s.id)).toContain('kl-sevana');
    expect(kl.decisionCallouts.some((c) => /Sevana/i.test(c))).toBe(true);
    expect(kl.secondarySources.map((s) => s.id)).not.toContain('gram-panchayat-bdo-boundary');

    const tg = resolvePensionRoute({ track: 'social_welfare', stateCode: 'TG' }, '2026-12-30');
    expect(tg.primarySources.find((s) => s.id === 'tg-aasara-gap').url).toBeNull();
    expect(tg.warnings.some((w) => /HTTP/i.test(w))).toBe(true);
  });

  it('handles Delhi split departments (Social Welfare vs WCD vs NDMC) and rural GP boundary', () => {
    const dlWidow = resolvePensionRoute(
      { track: 'social_welfare', subScheme: 'widow', stateCode: 'DL', ndmcArea: 'yes' },
      '2026-12-30',
    );
    expect(dlWidow.primarySources[0].id).toBe('dl-wcd');
    expect(dlWidow.secondarySources.map((s) => s.id)).toContain('ndmc-local-pension');
    expect(dlWidow.requiredDocuments.some((d) => d.id === 'delhi-wcd-routing')).toBe(true);

    const dlOldAge = resolvePensionRoute(
      { track: 'social_welfare', subScheme: 'old_age', stateCode: 'DL', ndmcArea: 'no' },
      '2026-12-30',
    );
    expect(dlOldAge.primarySources[0].id).toBe('dl-social-welfare');

    const mhRural = resolvePensionRoute(
      { track: 'social_welfare', stateCode: 'MH', setting: 'rural' },
      '2026-12-30',
    );
    expect(mhRural.secondarySources.map((s) => s.id)).toContain('gram-panchayat-bdo-boundary');
  });

  it('routes Central Civil, Defence SPARSH split, Railways ARPAN, EPFO EPS-95, NPS/PFRDA, TN migration, and RBI escalation', () => {
    const civilFirst = resolvePensionRoute(
      { track: 'central_civil', scenario: 'sanctioned_unpaid' },
      '2026-12-30',
    );
    expect(civilFirst.primarySources[0].id).toBe('bhavishya-tracking');

    const sparsh = resolvePensionRoute(
      { track: 'defence_sparsh', sparshMigrated: 'unsure' },
      '2026-12-30',
    );
    expect(sparsh.warnings.some((w) => /migrated to SPARSH/i.test(w))).toBe(true);

    const rail = resolvePensionRoute({ track: 'railways_arpan' }, '2026-12-30');
    expect(rail.primarySources.map((s) => s.id)).toContain('railways-arpan');

    const epfo = resolvePensionRoute({ track: 'epfo_eps95' }, '2026-12-30');
    expect(epfo.primarySources.map((s) => s.id)).toContain('epfigms-grievance');

    const nps = resolvePensionRoute({ track: 'nps_pfrda' }, '2026-12-30');
    expect(nps.primarySources.map((s) => s.id)).toContain('pfrda-pension-sahayak');
    expect(nps.secondarySources.map((s) => s.id)).toContain('nsdl-cra-legacy');

    const tnEmp = resolvePensionRoute({ track: 'state_employee', stateCode: 'TN' }, '2026-12-30');
    expect(tnEmp.primarySources.map((s) => s.id)).toContain('tn-agae-cag');
    expect(tnEmp.warnings.some((w) => /agae\.tn\.nic\.in/i.test(w))).toBe(true);

    const rbiEscalated = resolvePensionRoute(
      { track: 'central_civil', grievanceProgress: 'bank_overdue' },
      '2026-12-30',
    );
    expect(rbiEscalated.primarySources.map((s) => s.id)).toContain('rbi-cms');
  });

  it('handles OTHER state fallback, West Bengal unavailable warning, and scenario-tailored checklists', () => {
    const other = resolvePensionRoute({ track: 'social_welfare', stateCode: 'OTHER' }, '2026-12-30');
    expect(other.warnings.some((w) => /No dedicated State welfare portal/i.test(w))).toBe(true);

    const wb = resolvePensionRoute({ track: 'social_welfare', stateCode: 'WB' }, '2026-12-30');
    expect(wb.warnings.some((w) => /Jai Bangla/i.test(w))).toBe(true);

    const docs = buildDocumentChecklist({
      track: 'social_welfare',
      scenario: 'deceased_arrears',
      bankChangedRecently: 'yes',
      lifeCertCompleted: 'no',
      grievanceProgress: 'bank_pending',
    });
    const ids = docs.map((d) => d.id);
    expect(ids).toContain('death-claim-packet');
    expect(ids).toContain('npci-kyc-proof');
    expect(ids).toContain('life-cert-receipt');
    expect(ids).toContain('prior-grievance-ack');
  });
});

describe('reconciliation math, validation, status search & edge cases', () => {
  it('validates cycle inputs and rejects inconsistent statuses or invalid months', () => {
    expect(validateReconciliationCycle({ month: '2026-13', expectedRupees: '100', receivedRupees: '0', status: 'missing' }).ok).toBe(false);
    expect(validateReconciliationCycle({ month: '2026-10', expectedRupees: '-50', receivedRupees: '0', status: 'missing' }).ok).toBe(false);
    expect(validateReconciliationCycle({ month: '2026-10', expectedRupees: '2000', receivedRupees: '500', status: 'credited' }).ok).toBe(false);
    expect(validateReconciliationCycle({ month: '2026-10', expectedRupees: '2000', receivedRupees: '500', status: 'missing' }).ok).toBe(false);
    expect(validateReconciliationCycle({ month: '2026-10', expectedRupees: '2000', receivedRupees: '2000', status: 'overpaid' }).ok).toBe(false);

    const ok = validateReconciliationCycle({
      month: '2026-10',
      expectedRupees: '2500.10',
      receivedRupees: '1000.05',
      status: 'short',
      referenceHint: 'PPO-998877665544',
    });
    expect(ok.ok).toBe(true);
    expect(ok.entry.referenceHint).toBe('****5544');
    expect(ok.entry.isPublicView).toBe(false);
  });

  it('computes paise-safe totals without floating-point drift and flags synthetic rows', () => {
    const summary = summarizeReconciliation([
      { month: '2026-07', expectedRupees: 0.3, receivedRupees: 0.1, status: 'short' },
      { month: '2026-08', expectedRupees: 0.3, receivedRupees: 0.1, status: 'short' },
      { month: '2026-09', expectedRupees: 100, receivedRupees: 150, status: 'overpaid' },
    ]);
    expect(summary.netShortfall).toBe(0.4);
    expect(summary.overpaidTotal).toBe(50);
    expect(summary.oldestAffectedMonth).toBe('2026-07');
    expect(summary.isPublicView).toBe(false);

    const sampleSummary = summarizeReconciliation(SYNTHETIC_SAMPLE_CYCLES);
    expect(sampleSummary.hasSynthetic).toBe(true);
    expect(sampleSummary.netShortfall).toBe(8500);
  });

  it('filters status explainers and public sources cleanly including empty results', () => {
    const npciMatches = filterStatusExplainers('NPCI', 'all').map((item) => item.id);
    expect(npciMatches).toContain('npci_unmapped');
    expect(filterStatusExplainers('nonexistent-xyz', 'all')).toEqual([]);
    expect(listPublicSources('2026-12-30', { level: 'local_body' }).length).toBeGreaterThanOrEqual(2);
    expect(listPublicSources('2026-12-30', { query: 'zzzz-no-match' })).toEqual([]);
  });
});

describe('privacy safeguards, redaction, URL allowlist & CSV injection defense', () => {
  it('blocks non-HTTPS, credentialed, javascript:, and unallowlisted URLs', () => {
    expect(sanitizeOfficialUrl('http://cpao.nic.in/')).toBeNull();
    expect(sanitizeOfficialUrl('https://user:pass@cpao.nic.in/')).toBeNull();
    expect(sanitizeOfficialUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeOfficialUrl('https://fake-pension-site.example.com/')).toBeNull();
    expect(sanitizeOfficialUrl('https://cpao.nic.in/')).toBe('https://cpao.nic.in/');
  });

  it('detects and redacts Aadhaar, PAN, IFSC, bank accounts, phone, email, UPI, OTP/PIN, and control chars', () => {
    const raw = 'Call 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, Acct 123456789012345, user@okaxis, mail a@b.co, otp: 482910\u0000';
    const findings = detectSensitiveData(raw);
    expect(findings.length).toBeGreaterThanOrEqual(6);

    const redacted = redactSensitiveText(raw);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('123456789012345');
    expect(redacted).not.toContain('user@okaxis');
    expect(redacted).not.toContain('a@b.co');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('\u0000');

    expect(maskReferenceLast4('ppo/2026/ab12')).toBe('****AB12');
    expect(maskReferenceLast4('')).toBe('');
  });

  it('neutralizes CSV formula prefixes (CWE-1236) and isolates private records from public catalog', () => {
    expect(neutralizeCsvCell('=CMD|calc')).toBe("'=CMD|calc");
    expect(neutralizeCsvCell('  +1+2')).toBe("'  +1+2");
    expect(neutralizeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(neutralizeCsvCell('-100')).toBe("'-100");
    expect(neutralizeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');

    expect(toPublicCatalogRecord({ isPublicView: false, title: 'Private' })).toBeNull();
    expect(toPublicCatalogRecord({ isPublicView: true, userSubmitted: true, title: 'User' })).toBeNull();
    expect(toPublicCatalogRecord({ isPublicView: true, privateNotes: 'note', title: 'Leak' })).toBeNull();
    expect(toPublicCatalogRecord({ isPublicView: true, url: 'https://evil.example/' })).toBeNull();

    const csv = exportPublicSourcesCsv('2026-12-30');
    expect(csv.split('\n')[0]).toContain('issuingAuthority');
    expect(csv).not.toContain('isPublicView');
  });

  it('builds redacted local drafts and rejects non-allowlisted URLs in correction reports', () => {
    const bad = buildCorrectionReportDraft(
      {
        sourceId: 'cpao-civil',
        category: 'broken_or_moved_url',
        officialUrl: 'https://phishing.example.org/login',
        description: 'Official link redirected elsewhere after portal update.',
      },
      '2026-12-30',
    );
    expect(bad.ok).toBe(false);
    expect(bad.fieldErrors.officialUrl).toBeTruthy();

    const good = buildCorrectionReportDraft(
      {
        sourceId: 'cpao-civil',
        category: 'outdated_rule_or_cycle',
        officialUrl: 'https://cpao.nic.in/',
        description: 'Circular updated; my phone is 9876543210 and otp: 999888.',
      },
      '2026-12-30',
    );
    expect(good.ok).toBe(true);
    expect(good.draft.isPublicView).toBe(false);
    expect(good.draft.text).not.toContain('9876543210');
    expect(good.draft.text).not.toContain('999888');
    expect(good.warnings.length).toBeGreaterThanOrEqual(1);

    const packet = buildEscalationPacketDraft(
      { track: 'social_welfare', stateCode: 'MH' },
      SYNTHETIC_SAMPLE_CYCLES,
      ['ppo-sanction-copy'],
      'Call 9876543210 for callback',
      '2026-12-30',
    );
    expect(packet.isPublicView).toBe(false);
    expect(packet.text).not.toContain('9876543210');

    const json = JSON.parse(exportPrivateSummaryJson({
      selection: { track: 'social_welfare', stateCode: 'MH' },
      entries: SYNTHETIC_SAMPLE_CYCLES,
      privateNotes: 'PAN ABCDE1234F',
    }, '2026-12-30'));
    expect(json.isPublicView).toBe(false);
    expect(json.privateNotes).not.toContain('ABCDE1234F');
  });
});

describe('consent-gated local storage & recovery', () => {
  it('stays memory-only by default, persists only when opted in, and recovers from corrupt/outdated/failing storage', () => {
    const store = createMemoryStorage();
    const initial = saveStoredState({ consentToStoreLocally: false, privateNotes: 'keep private' }, store);
    expect(initial.saved).toBe(false);
    expect(store._store.size).toBe(0);

    const optedIn = saveStoredState({ consentToStoreLocally: true, privateNotes: 'OTP 123456' }, store);
    expect(optedIn.saved).toBe(true);
    expect(store.getItem(STORAGE_KEY)).not.toContain('123456');

    clearStoredState(store);
    expect(store._store.size).toBe(0);

    const corruptStore = createMemoryStorage({ [STORAGE_KEY]: '{not-json' });
    const recovered = loadStoredState(corruptStore);
    expect(recovered.warning).toMatch(/corrupted/i);
    expect(recovered.state.consentToStoreLocally).toBe(false);
    expect(corruptStore._store.size).toBe(0);

    const oldSchemaStore = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: SCHEMA_VERSION + 99, consentToStoreLocally: true }),
    });
    const reset = loadStoredState(oldSchemaStore);
    expect(reset.warning).toMatch(/outdated schema/i);
    expect(reset.state.consentToStoreLocally).toBe(false);

    const quotaStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const fail = saveStoredState({ consentToStoreLocally: true }, quotaStore);
    expect(fail.saved).toBe(false);
    expect(fail.error).toMatch(/Could not save/i);
  });
});
