import { afterEach, describe, expect, it } from 'vitest';
import {
  DOCUMENT_CHECKLIST_ITEMS,
  ESCALATION_STEPS,
  GLOSSARY_TERMS,
  ISSUE_TYPES,
  JURISDICTION_PROFILES,
  MARKET_TYPES,
  NOTICE_TYPES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactNavigatorText,
  stripDisallowedUploadKeys,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateCorrectionReport,
  validateFeeInput,
  validateNoticeInput,
  validateSourceRecord,
} from './schema.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';

afterEach(() => {
  clearNavigatorState();
});

describe('publicMarketLicenceEvictionNavigator catalog integrity', () => {
  it('every OFFICIAL_SOURCES entry passes strict HTTPS .gov.in/.nic.in and ISO date schema', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(10);
    for (const source of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(source);
      expect(check.errors, `Source ${source.id} failed schema`).toEqual([]);
      expect(check.valid).toBe(true);
    }
  });

  it('every rule, jurisdiction, market type, issue, notice, checklist, escalation, and glossary item links to a known official source', () => {
    const ids = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const j of JURISDICTION_PROFILES) {
      for (const sid of j.primarySourceIds) expect(ids.has(sid)).toBe(true);
      expect(ids.has(j.recordsSourceId)).toBe(true);
      expect(ids.has(j.grievanceSourceId)).toBe(true);
      expect(ids.has(j.legalAidSourceId)).toBe(true);
    }
    for (const m of MARKET_TYPES) expect(ids.has(m.sourceId)).toBe(true);
    for (const i of ISSUE_TYPES) expect(ids.has(i.sourceId)).toBe(true);
    for (const n of NOTICE_TYPES) expect(ids.has(n.sourceId)).toBe(true);
    for (const d of DOCUMENT_CHECKLIST_ITEMS) expect(ids.has(d.sourceId)).toBe(true);
    for (const e of ESCALATION_STEPS) expect(ids.has(e.sourceId)).toBe(true);
    for (const g of GLOSSARY_TERMS) expect(ids.has(g.sourceId)).toBe(true);
  });
});

describe('schema validators', () => {
  it('validates ISO dates strictly including leap years and rejects invalid calendar dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('enforces official HTTPS .gov.in / .nic.in domains only', () => {
    expect(isOfficialHttpsUrl('https://www.indiacode.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://pgportal.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('http://pgportal.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('validates notice dates and fee inputs cleanly', () => {
    expect(validateNoticeInput({ noticeDate: '2026-12-01', responseDeadlineDate: '2026-12-15' }).valid).toBe(true);
    expect(validateNoticeInput({ noticeDate: '2026-12-20', responseDeadlineDate: '2026-12-10' }).valid).toBe(false);
    expect(validateFeeInput({ previousFee: '1000.50', demandedFee: '1500' }).valid).toBe(true);
    expect(validateFeeInput({ previousFee: 'abc', demandedFee: '100' }).valid).toBe(false);
  });

  it('validates correction reports and rejects PII or unofficial URLs', () => {
    const valid = validateCorrectionReport({
      issueType: 'outdated_circular',
      geography: 'Mumbai BMC Markets',
      sourceUrl: 'https://portal.mcgm.gov.in/',
      summary: 'The market stall licence fee circular link points to an archived schedule.',
    });
    expect(valid.valid).toBe(true);

    const badUrl = validateCorrectionReport({
      issueType: 'broken_official_link',
      geography: 'Delhi',
      sourceUrl: 'https://unofficial-blog.example/',
      summary: 'This link is broken and needs an official update.',
    });
    expect(badUrl.valid).toBe(false);

    const pii = validateCorrectionReport({
      issueType: 'conflicting_rule',
      geography: 'Chennai',
      summary: 'Please check Stall No: B-204 and call 9876543210 about the renewal fee.',
    });
    expect(pii.valid).toBe(false);
    expect(pii.errors[0]).not.toContain('9876543210');
  });
});

describe('privacy & consent-gated storage', () => {
  it('redacts market refs, OTP, account, UPI, IFSC, CNR, phone, and names', () => {
    const sample =
      'Allottee: Priya Verma, Stall No: K-12, Notice No: N/2026/99, OTP 445566, IFSC SBIN0001234, priya@okaxis, 9876543210';
    const redacted = redactNavigatorText(sample);
    expect(redacted).not.toContain('Priya Verma');
    expect(redacted).not.toContain('K-12');
    expect(redacted).not.toContain('N/2026/99');
    expect(redacted).not.toContain('445566');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('priya@okaxis');
    expect(redacted).not.toContain('9876543210');

    const detected = detectSensitiveData(sample);
    expect(detected.hasSensitive).toBe(true);
    expect(detected.categories).toContain('market_or_notice_ref');
    expect(detected.categories).toContain('personal_name');
  });

  it('strips disallowed upload keys from draft objects', () => {
    const { cleaned, strippedKeys } = stripDisallowedUploadKeys({
      jurisdictionId: 'national_framework',
      allotmentPdf: 'data:application/pdf;base64,...',
      noticeScan: 'blob',
    });
    expect(strippedKeys).toEqual(['allotmentPdf', 'noticeScan']);
    expect(cleaned.jurisdictionId).toBe('national_framework');
  });

  it('does not persist data without explicit consent and redacts before saving', () => {
    const blocked = saveNavigatorState({ notes: 'hello' }, { consentGiven: false });
    expect(blocked.saved).toBe(false);
    expect(blocked.reason).toBe('consent_required');
    expect(loadNavigatorState()).toBeNull();

    const saved = saveNavigatorState(
      {
        jurisdictionId: 'delhi_mcd_ndmc',
        notes: 'Stall No: D-88 phone 9876543210',
        checkedDocIds: ['doc_allotment_order'],
      },
      { consentGiven: true }
    );
    expect(saved.saved).toBe(true);
    expect(saved.redactedFields).toContain('notes');

    const loaded = loadNavigatorState();
    expect(loaded.jurisdictionId).toBe('delhi_mcd_ndmc');
    expect(loaded.notes).not.toContain('9876543210');
    expect(loaded.notes).not.toContain('D-88');

    const { draft } = redactDraftObject({ notes: 'Call 9123456789', licenceScan: 'raw' });
    expect(draft.licenceScan).toBeUndefined();
    expect(draft.notes).not.toContain('9123456789');
  });
});
