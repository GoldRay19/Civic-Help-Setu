import { describe, expect, it } from 'vitest';
import {
  AUTHORITIES,
  CATALOG_METADATA,
  CHRONOLOGY_CHECKLIST_ITEMS,
  PUBLISHED_ORDERS,
  SCHEME_TRANSITIONS,
  SOURCE_REGISTRY,
} from './data.js';
import {
  buildPrintableRoutingSummary,
  containsSensitivePII,
  daysBetweenIso,
  evaluateSourceFreshness,
  filterAuthorities,
  filterOrders,
  findTransitions,
  getDefaultCatalogSnapshot,
  isAllowedOfficialUrl,
  isValidIsoDate,
  mergeAmendedOrders,
  parseOrderRecords,
  redactSensitiveText,
  resolveSupportedAppeals,
  sanitizePublicOrderRecord,
  stripPrivateBeneficiaryFields,
  summarizeCatalogHealth,
  validateAuthorityRecord,
} from './engine.js';

describe('date validation and freshness boundaries', () => {
  it('accepts valid ISO calendar dates and rejects invalid boundaries', () => {
    expect(isValidIsoDate('2026-12-26')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('26-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('computes day differences across boundaries safely', () => {
    expect(daysBetweenIso('2026-09-27', '2026-12-26')).toBe(90);
    expect(daysBetweenIso('2026-09-26', '2026-12-26')).toBe(91);
    expect(daysBetweenIso('invalid', '2026-12-26')).toBeNull();
  });

  it('classifies fresh, aging, stale, future-dated, missing, and invalid dates', () => {
    const now = '2026-12-26';
    expect(evaluateSourceFreshness('2026-12-26', { now }).status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-10-15', { now }).status).toBe('aging');
    expect(evaluateSourceFreshness('2026-09-27', { now }).status).toBe('aging');
    expect(evaluateSourceFreshness('2026-09-26', { now }).status).toBe('stale');
    expect(evaluateSourceFreshness('2026-12-27', { now }).status).toBe('future-dated');
    expect(evaluateSourceFreshness(null, { now }).status).toBe('missing');
    expect(evaluateSourceFreshness('not-a-date', { now }).status).toBe('invalid');
  });
});

describe('official URL allowlist validation', () => {
  it('allows only HTTPS URLs on official allowlisted domains or subdomains', () => {
    expect(isAllowedOfficialUrl('https://epfigms.gov.in/')).toBe(true);
    expect(isAllowedOfficialUrl('https://www.epfindia.gov.in/site_en/')).toBe(true);
    expect(isAllowedOfficialUrl('https://pgportal.gov.in/pension/')).toBe(true);
    expect(isAllowedOfficialUrl('http://epfigms.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://fake-epfigms.gov.in.evil.example/')).toBe(false);
    expect(isAllowedOfficialUrl(null)).toBe(false);
    expect(isAllowedOfficialUrl('')).toBe(false);
  });
});

describe('PII detection, redaction, and public/private record separation', () => {
  it('detects and redacts Aadhaar-like IDs, PAN, email, phone, and account numbers', () => {
    const raw =
      'Name sent Aadhaar 1234 5678 9012, PAN ABCDE1234F, email user@example.org, mobile +91 9876543210, A/C No: 123456789012.';
    expect(containsSensitivePII(raw)).toBe(true);
    const cleaned = redactSensitiveText(raw);
    expect(cleaned).not.toContain('1234 5678 9012');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('user@example.org');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('123456789012');
    expect(containsSensitivePII(cleaned)).toBe(false);
  });

  it('strips private beneficiary fields from public order records', () => {
    const stripped = stripPrivateBeneficiaryFields({
      orderId: 'ord-pub-1',
      title: 'Public Summary',
      beneficiaryName: 'Private Person',
      aadhaarNumber: '123456789012',
      bankAccount: '998877665544',
      uan: '100999888777',
      summary: 'Contact citizen at 9876543210 for follow-up',
    });
    expect(stripped.beneficiaryName).toBeUndefined();
    expect(stripped.aadhaarNumber).toBeUndefined();
    expect(stripped.bankAccount).toBeUndefined();
    expect(stripped.uan).toBeUndefined();
    expect(stripped.summary).toContain('[REDACTED-PHONE]');
  });

  it('strips private beneficiary fields directly via sanitizePublicOrderRecord and normalizes version', () => {
    const valid = sanitizePublicOrderRecord({
      orderId: ' ord-direct-1 ',
      title: ' Direct Public Summary ',
      authorityName: 'PFRDA',
      jurisdiction: 'Central / All India',
      version: 0,
      beneficiaryName: 'Hidden Person',
      pran: '110022334455',
      summary: 'Ref email citizen@example.org',
    });
    expect(valid.valid).toBe(true);
    expect(valid.record.orderId).toBe('ord-direct-1');
    expect(valid.record.version).toBe(1);
    expect(valid.record.beneficiaryName).toBeUndefined();
    expect(valid.record.pran).toBeUndefined();
    expect(valid.record.summary).toContain('[REDACTED-EMAIL]');

    const invalid = sanitizePublicOrderRecord({
      orderId: 'ord-direct-bad',
      title: '',
      authorityName: 'PFRDA',
      jurisdiction: 'Central / All India',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThan(0);
  });

  it('validates and parses public order lists, rejecting malformed records', () => {
    const result = parseOrderRecords([
      {
        orderId: 'ord-test-1',
        title: 'Test Notification',
        authorityName: 'EPFO',
        jurisdiction: 'Central / All India',
        publicationDate: '2026-05-10',
        effectiveDate: '2026-05-15',
        lastVerifiedDate: '2026-12-26',
        beneficiaryName: 'Should Be Dropped',
      },
      {
        orderId: 'ord-bad-date',
        title: 'Invalid Date Order',
        authorityName: 'EPFO',
        jurisdiction: 'Central / All India',
        publicationDate: '2026-02-30',
      },
      {
        title: 'Missing ID',
      },
    ]);
    expect(result.records).toHaveLength(1);
    expect(result.records[0].containsPrivateBeneficiaryData).toBe(false);
    expect(result.records[0].beneficiaryName).toBeUndefined();
    expect(result.rejected).toHaveLength(2);
  });
});

describe('catalog integrity and validation', () => {
  const sourceMap = new Map(SOURCE_REGISTRY.map((s) => [s.sourceId, s]));

  it('validates every authority record in the catalog', () => {
    for (const auth of AUTHORITIES) {
      const check = validateAuthorityRecord(auth, sourceMap);
      expect(check.valid, `${auth.id}: ${check.errors.join(', ')}`).toBe(true);
    }
  });

  it('marks every verified catalog source with an official HTTPS URL', () => {
    for (const src of SOURCE_REGISTRY) {
      if (src.status === 'verified') {
        expect(isAllowedOfficialUrl(src.url), `${src.sourceId} URL ${src.url}`).toBe(true);
      } else {
        expect(src.status).toBe('unavailable');
      }
    }
  });

  it('keeps public order records free of private beneficiary data flags', () => {
    const parsed = parseOrderRecords(PUBLISHED_ORDERS);
    expect(parsed.rejected).toHaveLength(0);
    expect(parsed.records.every((r) => r.containsPrivateBeneficiaryData === false)).toBe(true);
  });

  it('reports catalog health including stale and unavailable sources truthfully', () => {
    const health = summarizeCatalogHealth(getDefaultCatalogSnapshot(), '2026-12-26');
    expect(health.totalSources).toBe(SOURCE_REGISTRY.length);
    expect(health.hasStaleData).toBe(true);
    expect(health.hasUnavailableSources).toBe(true);
  });
});

describe('filtering, jurisdiction routing, transitions, and amendments', () => {
  it('filters authorities by scheme, state, category, overlaps, and former name', () => {
    const epfPayment = filterAuthorities(AUTHORITIES, {
      schemeId: 'epf-eps',
      categoryId: 'payment',
    });
    expect(epfPayment.some((a) => a.id === 'auth-epfo-epfigms')).toBe(true);
    expect(epfPayment.some((a) => a.id === 'auth-rbi-ios')).toBe(true);

    const mhResults = filterAuthorities(AUTHORITIES, { stateId: 'maharashtra' });
    expect(mhResults.some((a) => a.id === 'auth-mh-aaplesarkar')).toBe(true);
    expect(mhResults.some((a) => a.id === 'auth-up-jansunwai')).toBe(false);

    const byFormerName = filterAuthorities(AUTHORITIES, { query: 'CGMS' });
    expect(byFormerName.some((a) => a.id === 'auth-pfrda-ombudsman')).toBe(true);

    const overlaps = filterAuthorities(AUTHORITIES, { onlyOverlaps: true });
    expect(overlaps.length).toBeGreaterThan(0);
    expect(overlaps.every((a) => a.overlapFlags.length > 0)).toBe(true);
  });

  it('returns only officially supported appeal routes', () => {
    const sourceMap = new Map(SOURCE_REGISTRY.map((s) => [s.sourceId, s]));
    const rbi = AUTHORITIES.find((a) => a.id === 'auth-rbi-ios');
    const rbiAppeals = resolveSupportedAppeals(rbi, sourceMap);
    expect(rbiAppeals).toHaveLength(0); // Prerequisite is flagged supported: false

    const epfo = AUTHORITIES.find((a) => a.id === 'auth-epfo-epfigms');
    const epfoAppeals = resolveSupportedAppeals(epfo, sourceMap);
    expect(epfoAppeals.length).toBe(2);
    expect(epfoAppeals.every((r) => Boolean(r.sourceUrl))).toBe(true);
  });

  it('filters orders by authority, topic, publication period, and superseded flag', () => {
    const period = filterOrders(PUBLISHED_ORDERS, {
      fromDate: '2024-01-01',
      toDate: '2026-12-31',
    });
    expect(period.some((o) => o.caseReference === 'S.O. 5319(E)')).toBe(true);
    expect(period.some((o) => o.caseReference === 'CEPD.PRD.No.S873/13.01.001/2021-22')).toBe(false);

    const inverted = filterOrders(PUBLISHED_ORDERS, {
      fromDate: '2026-12-31',
      toDate: '2024-01-01',
    });
    expect(inverted).toHaveLength(0);

    const activeOnly = filterOrders(PUBLISHED_ORDERS, { includeSuperseded: false });
    expect(activeOnly.some((o) => o.status === 'superseded')).toBe(false);

    const byTopic = filterOrders(PUBLISHED_ORDERS, { topic: 'CGIT' });
    expect(byTopic.some((o) => o.orderId === 'ord-epfat-cgit-2017')).toBe(true);
  });

  it('covers scheme transitions, renamed offices, and changed escalation rules', () => {
    expect(findTransitions(SCHEME_TRANSITIONS, { changeType: 'scheme-transition' }).length).toBeGreaterThanOrEqual(2);
    expect(findTransitions(SCHEME_TRANSITIONS, { changeType: 'renamed-office' }).some((t) => t.title.includes('EPF Appellate Tribunal'))).toBe(true);
    expect(findTransitions(SCHEME_TRANSITIONS, { query: 'NSDL' }).some((t) => t.currentState.includes('Protean'))).toBe(true);
    expect(findTransitions(SCHEME_TRANSITIONS, { changeType: 'escalation-rule-change' }).some((t) => t.currentState.includes('21 days'))).toBe(true);
  });

  it('merges amended orders and marks superseded records', () => {
    const merged = mergeAmendedOrders(PUBLISHED_ORDERS, [
      {
        orderId: 'ord-coss-2025-amend',
        version: 2,
        status: 'amended',
        supersedesOrderId: 'ord-coss-2025',
        orderType: 'statutory-order',
        caseReference: 'S.O. 9999(E) (Test Amendment)',
        title: 'Amended Commencement Rules (Test)',
        authorityId: 'auth-epfo-epfigms',
        authorityName: 'Ministry of Labour & Employment',
        jurisdiction: 'Central / All India',
        publicationDate: '2026-11-01',
        effectiveDate: '2026-11-01',
        lastVerifiedDate: '2026-12-26',
        summary: 'Test amendment overriding prior version.',
        sourceId: 'src-egazette-coss',
      },
    ]);
    const oldOrder = merged.find((o) => o.orderId === 'ord-coss-2025');
    const newOrder = merged.find((o) => o.orderId === 'ord-coss-2025-amend');
    expect(oldOrder.status).toBe('superseded');
    expect(newOrder.status).toBe('amended');
  });

  it('sanitizes notes and defaults printed checklist boxes to blank unless opted in', () => {
    const epfo = AUTHORITIES.find((a) => a.id === 'auth-epfo-epfigms');
    const summaryBlank = buildPrintableRoutingSummary({
      authority: epfo,
      sources: SOURCE_REGISTRY,
      checklistItems: CHRONOLOGY_CHECKLIST_ITEMS,
      completedIds: ['chk-scheme-id'],
      note: 'Call 9876543210 about grievance',
      includeCheckedState: false,
      now: '2026-12-26',
    });
    expect(summaryBlank.sourceVersion).toBe(CATALOG_METADATA.sourceVersion);
    expect(summaryBlank.piiWasRedacted).toBe(true);
    expect(summaryBlank.sanitizedNote).toContain('[REDACTED-PHONE]');
    expect(summaryBlank.checklist.every((c) => c.checked === false)).toBe(true);

    const summaryChecked = buildPrintableRoutingSummary({
      authority: epfo,
      sources: SOURCE_REGISTRY,
      checklistItems: CHRONOLOGY_CHECKLIST_ITEMS,
      completedIds: ['chk-scheme-id'],
      includeCheckedState: true,
      now: '2026-12-26',
    });
    expect(summaryChecked.checklist.find((c) => c.id === 'chk-scheme-id').checked).toBe(true);
  });
});
