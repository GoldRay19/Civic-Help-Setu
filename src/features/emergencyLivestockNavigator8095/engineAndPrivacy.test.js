import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  SCHEMA_VERSION,
  STORAGE_KEY,
  validateNavigatorInput,
} from './schema.js';
import {
  canExportAsPublicOfficialRecord,
  checkSafetyAndNonDiagnosis,
  cleanUrlForPacket,
  escapeCsvCell,
  maskReferenceTail,
  redactSensitiveText,
  safeOfficialHref,
  validateOfficialUrl,
} from './privacy.js';
import {
  BROADCASTER_REPORTS,
  CLAIM_PATHWAYS,
  HAZARD_INSTRUCTIONS,
  OFFICIAL_CONTACTS,
  OFFICIAL_NOTICES,
} from './sources.js';
import {
  buildLowBandwidthPacketText,
  buildOfficialCatalogCsv,
  createCorrectionDraft,
  createPrivateLossPrepDraft,
  createPublicReportDraft,
  evaluateFreshness,
  partitionByLayer,
  resolveNavigatorView,
} from './navigatorEngine.js';
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage.js';

function createMemoryStorage({ throwOnSet = null, throwOnGet = false } = {}) {
  const store = new Map();
  return {
    getItem(key) {
      if (throwOnGet) throw new Error('Storage blocked');
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      if (throwOnSet) throw throwOnSet;
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    dump() {
      return Object.fromEntries(store.entries());
    },
  };
}

describe('schema & source catalog integrity (#8095)', () => {
  it('validates and sanitizes navigator inputs safely', () => {
    const clean = validateNavigatorInput({
      stateCode: 'INVALID',
      hazard: 'unknown',
      category: 'bad',
      districtQuery: '  <script>alert(1)</script>Kottayam  ',
      staleOnly: 1,
    });
    expect(clean.stateCode).toBe('ALL');
    expect(clean.hazard).toBe('all');
    expect(clean.category).toBe('all');
    expect(clean.districtQuery).not.toContain('<');
    expect(clean.staleOnly).toBe(true);
  });

  it('uses unique IDs and allowlisted HTTPS official URLs across all seeded records', () => {
    const all = [...OFFICIAL_CONTACTS, ...OFFICIAL_NOTICES, ...BROADCASTER_REPORTS];
    expect(new Set(all.map((r) => r.id)).size).toBe(all.length);

    for (const record of all) {
      expect(validateOfficialUrl(record.officialUrl).valid, `${record.id} URL invalid`).toBe(true);
      expect(record.lastVerifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    for (const pathway of CLAIM_PATHWAYS) {
      for (const src of pathway.sources) {
        expect(validateOfficialUrl(src.url).valid, `${pathway.id} -> ${src.url}`).toBe(true);
      }
    }
  });

  it('keeps hazard relief instructions free of diagnoses or unsafe handling steps', () => {
    for (const [id, block] of Object.entries(HAZARD_INSTRUCTIONS)) {
      const check = checkSafetyAndNonDiagnosis(block.steps.join(' '));
      expect(check.flagged, `hazard ${id} triggered caution: ${check.reasons.join('; ')}`).toBe(
        false,
      );
    }
  });
});

describe('privacy, URL allowlist, non-diagnosis filter & CSV safety (#8095)', () => {
  it('rejects HTTP, javascript:, embedded credentials, and spoofed official domains', () => {
    expect(validateOfficialUrl('http://dahd.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@dahd.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://dahd.gov.in.evil.example/fake').valid).toBe(false);
    expect(safeOfficialHref('https://evil.example/')).toBe('');
    expect(cleanUrlForPacket('https://www.pib.gov.in/PressReleasePage.aspx?PRID=2042171#top')).toBe(
      'https://www.pib.gov.in/PressReleasePage.aspx',
    );
  });

  it('redacts sensitive identity, financial, contact, credential, GPS, and HTML content', () => {
    const sample =
      '<b>Call 9876543210</b>, email farmer@example.org, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, UPI test@oksbi, otp: 123456, GPS 26.1445, 91.7362, name: Ramesh Kumar, claim: CLM-998877';
    const result = redactSensitiveText(sample);
    expect(result.wasRedacted).toBe(true);
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('farmer@example.org');
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('SBIN0001234');
    expect(result.text).not.toContain('test@oksbi');
    expect(result.text).not.toContain('123456');
    expect(result.text).not.toContain('26.1445, 91.7362');
    expect(result.text).not.toContain('Ramesh Kumar');
    expect(result.text).not.toContain('CLM-998877');
    expect(result.text).not.toContain('<b>');
  });

  it('masks tracking references to at most the last 4 alphanumeric characters', () => {
    expect(maskReferenceTail('ACK/2026/987654')).toBe('****7654');
    expect(maskReferenceTail('123')).toBe('****');
    expect(maskReferenceTail('')).toBe('REF-NONE');
  });

  it('flags diagnosis claims, dosage language, and unsafe animal-handling instructions', () => {
    expect(checkSafetyAndNonDiagnosis('Give 5 ml injection oxytetracycline for FMD').flagged).toBe(
      true,
    );
    expect(checkSafetyAndNonDiagnosis('Pick up dead bird bare-handed and bury yourself').flagged).toBe(
      true,
    );
    expect(
      checkSafetyAndNonDiagnosis('Block office fodder camp notice missing on Tuesday morning').flagged,
    ).toBe(false);
  });

  it('neutralizes CSV formula injection (CWE-1236) and rejects non-official records', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('  +1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('-10')).toBe('"\'-10"');
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');

    expect(canExportAsPublicOfficialRecord(BROADCASTER_REPORTS[0]).allowed).toBe(false);
    expect(
      canExportAsPublicOfficialRecord(createPublicReportDraft({ summary: 'Test gap' })).allowed,
    ).toBe(false);
    expect(
      canExportAsPublicOfficialRecord(createPrivateLossPrepDraft({ note: 'Private' })).allowed,
    ).toBe(false);
  });

  it('exports all verified official contacts and notices without accidental PII rejection', () => {
    const officialAll = [...OFFICIAL_CONTACTS, ...OFFICIAL_NOTICES].filter(
      (r) => r.layer !== 'archived_official',
    );
    for (const rec of officialAll) {
      expect(
        canExportAsPublicOfficialRecord(rec).allowed,
        `${rec.id}: ${canExportAsPublicOfficialRecord(rec).reason}`,
      ).toBe(true);
    }
    const csv = buildOfficialCatalogCsv([...OFFICIAL_CONTACTS, ...OFFICIAL_NOTICES, ...BROADCASTER_REPORTS]);
    expect(csv).toContain('contact-dahd-national');
    expect(csv).toContain('notice-surguja-sakalo-2026');
    expect(csv).not.toContain('report-akashvani-kollam-2026');
  });
});

describe('navigatorEngine freshness, layer isolation, state fallback & exports (#8095)', () => {
  it('flags unavailable, archived, conflicting, and overdue timestamps honestly', () => {
    const mvu = OFFICIAL_CONTACTS.find((c) => c.id === 'contact-kerala-mvu-1962');
    const mvuFresh = evaluateFreshness(mvu, DEFAULT_REFERENCE_DATE);
    expect(mvuFresh.state).toBe('unavailable');
    expect(mvuFresh.isUnavailable).toBe(true);
    expect(mvuFresh.isStale).toBe(true);

    const kollam = OFFICIAL_CONTACTS.find((c) => c.id === 'contact-kerala-kollam-roster-2020');
    const kollamFresh = evaluateFreshness(kollam, DEFAULT_REFERENCE_DATE);
    expect(kollamFresh.state).toBe('archived');
    expect(kollamFresh.isStale).toBe(true);

    const surguja = OFFICIAL_NOTICES.find((n) => n.id === 'notice-surguja-sakalo-2026');
    const surgujaLate = evaluateFreshness(surguja, '2027-01-20');
    expect(surgujaLate.state).toBe('outdated');
    expect(surgujaLate.isStale).toBe(true);
  });

  it('strictly partitions official records from broadcaster and user-submitted drafts', () => {
    const pubDraft = createPublicReportDraft({
      stateCode: 'KL',
      district: 'Alappuzha',
      summary: 'Camp board missing; contact 9876543210',
    });
    expect(pubDraft.isOfficial).toBe(false);
    expect(pubDraft.isPublicView).toBe(false);
    expect(pubDraft.summary).not.toContain('9876543210');

    const privDraft = createPrivateLossPrepDraft({
      referenceCode: 'ACK-2026-4321',
      note: 'Submitted copy',
    });

    const buckets = partitionByLayer([
      ...OFFICIAL_CONTACTS,
      ...OFFICIAL_NOTICES,
      ...BROADCASTER_REPORTS,
      pubDraft,
      privDraft,
    ]);
    expect(buckets.officialNotices.every((n) => n.layer === 'official_notice')).toBe(true);
    expect(buckets.broadcasterReports.every((r) => r.layer === 'broadcaster_report')).toBe(true);
    expect(buckets.publicReportDrafts).toHaveLength(1);
    expect(buckets.privateDrafts).toHaveLength(1);
  });

  it('does not borrow another state records when OTHER is selected', () => {
    const view = resolveNavigatorView({ stateCode: 'OTHER' }, DEFAULT_REFERENCE_DATE);
    expect(view.hasLocalGap).toBe(true);
    expect(view.officialContacts.every((r) => r.stateCode === 'ALL')).toBe(true);
    expect(view.officialNotices.every((r) => r.stateCode === 'ALL')).toBe(true);
    expect(view.broadcasterReports).toHaveLength(0);
  });

  it('builds compact low-bandwidth offline text packet with separated sections and stripped URLs', () => {
    const pubDraft = createPublicReportDraft({
      stateCode: 'ALL',
      district: 'Test Block',
      summary: 'Fodder truck delayed',
    });
    const privDraft = createPrivateLossPrepDraft({
      stateCode: 'ALL',
      district: 'Test Block',
      referenceCode: 'SDRF20268899',
      note: 'Secret Aadhaar 1234 5678 9012',
    });
    const view = resolveNavigatorView({ stateCode: 'ALL' }, DEFAULT_REFERENCE_DATE, {
      publicReportDrafts: [pubDraft],
    });
    const packet = buildLowBandwidthPacketText({
      view,
      checkedDocIds: ['sdrf_doc_loss_intimation', 'ins_doc_pmr'],
      privateDrafts: [privDraft],
    });

    expect(packet).toContain('== 1. VERIFIED OFFICIAL CONTACTS & COVERAGE ==');
    expect(packet).toContain('== 2. OFFICIAL RELIEF NOTICES (SEPARATE FROM PUBLIC REPORTS) ==');
    expect(packet).toContain('== 3. BROADCASTER & UNVERIFIED PUBLIC REPORTS (NOT OFFICIAL ORDERS) ==');
    expect(packet).toContain('CHECKED');
    expect(packet).toContain('****8899');
    expect(packet).not.toContain('1234 5678 9012');
    expect(packet).not.toContain('?PRID=');
  });

  it('rejects unofficial URLs and redacts PII in correction drafts', () => {
    const draft = createCorrectionDraft({
      recordId: 'contact-dahd-national',
      recordTitle: 'DAHD',
      officialUrl: 'https://unofficial.example/news',
      details: 'Broken link reported by 9876543210',
    });
    expect(draft.isPublicView).toBe(false);
    expect(draft.urlStatus).toBe('rejected');
    expect(draft.officialUrl).toBeNull();
    expect(draft.details).not.toContain('9876543210');
  });
});

describe('storage memory-only default, opt-in allowlist & error recovery (#8095)', () => {
  it('keeps state memory-only by default and wipes storage when consent is false', () => {
    const mem = createMemoryStorage();
    const res = savePersistedState(
      {
        consentToStoreLocally: false,
        navigatorInput: { stateCode: 'KL' },
        checkedDocIds: ['sdrf_doc_loss_intimation'],
      },
      mem,
    );
    expect(res.saved).toBe(false);
    expect(mem.dump()).toEqual({});
  });

  it('persists only allowlisted non-sensitive fields when opted in and strips extra keys', () => {
    const mem = createMemoryStorage();
    savePersistedState(
      {
        consentToStoreLocally: true,
        navigatorInput: { stateCode: 'CG', hazard: 'disease_alert', districtQuery: 'Surguja' },
        lowBandwidthMode: true,
        checkedDocIds: ['ins_doc_policy', 'unknown_doc'],
        privateDrafts: [{ note: 'MUST NEVER BE STORED' }],
        publicReportDrafts: [{ summary: 'MUST NEVER BE STORED' }],
      },
      mem,
    );

    const raw = mem.dump()[STORAGE_KEY];
    expect(raw).toBeTruthy();
    expect(raw).not.toContain('MUST NEVER BE STORED');

    const loaded = loadPersistedState(mem);
    expect(loaded.storageMode).toBe('localStorage');
    expect(loaded.state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(loaded.state.navigatorInput.stateCode).toBe('CG');
    expect(loaded.state.lowBandwidthMode).toBe(true);
    expect(loaded.state.checkedDocIds).toEqual(['ins_doc_policy']);

    clearPersistedState(mem);
    expect(mem.dump()).toEqual({});
  });

  it('recovers cleanly from corrupted JSON, schema mismatch, blocked storage, and QuotaExceededError', () => {
    const corrupt = createMemoryStorage();
    corrupt.setItem(STORAGE_KEY, '{bad json');
    expect(loadPersistedState(corrupt).storageMode).toBe('memory');
    expect(corrupt.dump()).toEqual({});

    const mismatch = createMemoryStorage();
    mismatch.setItem(
      STORAGE_KEY,
      JSON.stringify({ schemaVersion: 999, consentToStoreLocally: true }),
    );
    expect(loadPersistedState(mismatch).storageMode).toBe('memory');
    expect(mismatch.dump()).toEqual({});

    const blocked = createMemoryStorage({ throwOnGet: true });
    expect(loadPersistedState(blocked).notice).toContain('memory-only');

    const quotaErr = new Error('Full');
    quotaErr.name = 'QuotaExceededError';
    const full = createMemoryStorage({ throwOnSet: quotaErr });
    const saveRes = savePersistedState(
      { consentToStoreLocally: true, navigatorInput: { stateCode: 'DL' }, checkedDocIds: [] },
      full,
    );
    expect(saveRes.saved).toBe(false);
    expect(saveRes.notice).toContain('quota exceeded');
  });
});
