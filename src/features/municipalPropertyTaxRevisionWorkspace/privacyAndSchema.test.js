import { describe, expect, it } from 'vitest';
import {
  ASSESSMENT_RECORDS,
  AUTHORITIES,
  INITIAL_ADMIN_SUBMISSIONS,
  LOCATIONS,
  OFFICES,
  SOURCE_DOCUMENTS,
  STATUS_HISTORY_EVENTS,
} from './catalog.js';
import {
  PERMISSIONS,
  ROLES,
  assertPermission,
  canTransitionReviewStatus,
  detectSensitiveData,
  escapeCsvCell,
  findForbiddenSensitiveKeys,
  hasPermission,
  redactSensitiveText,
  safeHttpsUrl,
} from './privacy.js';
import {
  DOCUMENT_STATES,
  FRESHNESS_STATES,
  REVIEW_STATUSES,
  assertNoForbiddenClaims,
  checkJurisdictionBoundary,
  getFreshnessStatus,
  isValidIsoDate,
  isValidIsoDateTime,
  validateAssessmentRecord,
  validateAuthority,
  validateLocation,
  validateOffice,
  validateSourceDocument,
  validateStatusEvent,
} from './schema.js';

describe('schema validation and catalog integrity (#5800)', () => {
  it('validates every authority, location, office, source document, record, and audit event', () => {
    AUTHORITIES.forEach((a) => expect(validateAuthority(a)).toEqual({ valid: true, errors: [] }));
    LOCATIONS.forEach((l) => expect(validateLocation(l)).toEqual({ valid: true, errors: [] }));
    OFFICES.forEach((o) => expect(validateOffice(o)).toEqual({ valid: true, errors: [] }));
    SOURCE_DOCUMENTS.forEach((d) => expect(validateSourceDocument(d)).toEqual({ valid: true, errors: [] }));
    ASSESSMENT_RECORDS.forEach((r) => expect(validateAssessmentRecord(r)).toEqual({ valid: true, errors: [] }));
    STATUS_HISTORY_EVENTS.forEach((e) => expect(validateStatusEvent(e)).toEqual({ valid: true, errors: [] }));
  });

  it('rejects impossible calendar dates and accepts valid ISO dates/timestamps', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDateTime('2026-12-20T06:45:00Z')).toBe(true);
    expect(isValidIsoDateTime('2026-02-29T10:00:00Z')).toBe(false);
  });

  it('enforces strict jurisdiction boundaries without mixing authorities', () => {
    const mcdRecord = ASSESSMENT_RECORDS.find((r) => r.authorityId === 'ulb-dl-mcd');
    expect(checkJurisdictionBoundary(mcdRecord, { stateCode: 'IN-DL', authorityId: 'ulb-dl-mcd' }).matches).toBe(true);
    expect(checkJurisdictionBoundary(mcdRecord, { stateCode: 'IN-KA' }).matches).toBe(false);
    expect(checkJurisdictionBoundary(mcdRecord, { authorityId: 'ulb-ka-bbmp' }).matches).toBe(false);
    expect(checkJurisdictionBoundary(mcdRecord, { districtCode: 'UP-LKO' }).matches).toBe(false);
  });

  it('requires supersededById and withdrawnReason and forbids fabricated live government status', () => {
    expect(validateSourceDocument({
      id: 'd1',
      authorityId: 'ulb-dl-mcd',
      title: 'Old note',
      documentState: DOCUMENT_STATES.SUPERSEDED,
    }).valid).toBe(false);

    expect(validateSourceDocument({
      id: 'd2',
      authorityId: 'ulb-dl-mcd',
      title: 'Cancelled camp',
      documentState: DOCUMENT_STATES.WITHDRAWN,
    }).valid).toBe(false);

    expect(validateStatusEvent({
      id: 'e1',
      authorityId: 'ulb-dl-mcd',
      eventType: 'notice_published',
      timestamp: '2026-12-01T00:00:00Z',
      sourceAttribution: 'Portal',
      isLiveGovernmentStatus: true,
    }).valid).toBe(false);
  });

  it('blocks forbidden official-affiliation or outcome-guarantee claims', () => {
    expect(assertNoForbiddenClaims('Civic Help Setu is an official government authority').ok).toBe(false);
    expect(assertNoForbiddenClaims('We guarantee approval and tax reduction').ok).toBe(false);
    expect(assertNoForbiddenClaims('Plain-language guidance linked to an official municipal source.').ok).toBe(true);
  });

  it('computes freshness accurately across fresh, due_soon, stale, and unverified dates', () => {
    expect(getFreshnessStatus('2026-12-20', '2026-12-30').state).toBe(FRESHNESS_STATES.FRESH);
    expect(getFreshnessStatus('2026-07-20', '2026-12-30').state).toBe(FRESHNESS_STATES.DUE_SOON);
    expect(getFreshnessStatus('2026-04-12', '2026-12-30').state).toBe(FRESHNESS_STATES.STALE);
    expect(getFreshnessStatus(null, '2026-12-30').state).toBe(FRESHNESS_STATES.UNVERIFIED);
  });
});

describe('privacy-by-design, URL safety, CSV safety, and RBAC (#5800)', () => {
  it('ensures no real PII, credentials, or forbidden keys exist in catalog fixtures', () => {
    const allPools = [
      ...AUTHORITIES,
      ...LOCATIONS,
      ...OFFICES,
      ...SOURCE_DOCUMENTS,
      ...ASSESSMENT_RECORDS,
      ...STATUS_HISTORY_EVENTS,
      ...INITIAL_ADMIN_SUBMISSIONS,
    ];
    for (const item of allPools) {
      expect(findForbiddenSensitiveKeys(item)).toEqual([]);
      const serialized = JSON.stringify(item);
      expect(detectSensitiveData(serialized)).toEqual([]);
    }
  });

  it('detects and redacts Aadhaar, PAN, phone, email, UPI, IFSC, OTP, address units, and property IDs', () => {
    const sample =
      'Call 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, email user@example.org, '
      + 'UPI name@upi, IFSC HDFC0001234, OTP: 482910, UPIC: 9988776655, Flat 402B';
    const findings = detectSensitiveData(sample);
    expect(findings.length).toBeGreaterThanOrEqual(7);

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('user@example.org');
    expect(redacted).not.toContain('name@upi');
    expect(redacted).not.toContain('HDFC0001234');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('9988776655');
    expect(redacted).not.toContain('402B');
  });

  it('allows only credential-free HTTPS URLs and neutralizes CSV formula injection', () => {
    expect(safeHttpsUrl('https://mcdonline.nic.in/')).toBe('https://mcdonline.nic.in/');
    expect(safeHttpsUrl('http://mcdonline.nic.in/')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('https://user:pass@example.com/')).toBe('');
    expect(escapeCsvCell('=CMD("calc")')).toMatch(/^"'=/);
    expect(escapeCsvCell('Phone 9876543210')).not.toContain('9876543210');
  });

  it('enforces role-aware permissions and transition matrix', () => {
    expect(hasPermission(ROLES.CITIZEN, PERMISSIONS.SUBMIT_PUBLIC_UPDATE)).toBe(true);
    expect(hasPermission(ROLES.CITIZEN, PERMISSIONS.APPROVE_GUIDANCE)).toBe(false);
    expect(hasPermission(ROLES.REVIEWER, PERMISSIONS.FLAG_DUPLICATE)).toBe(true);
    expect(hasPermission(ROLES.REVIEWER, PERMISSIONS.APPROVE_GUIDANCE)).toBe(false);
    expect(() => assertPermission(ROLES.REVIEWER, PERMISSIONS.APPROVE_GUIDANCE)).toThrow();
    expect(canTransitionReviewStatus(REVIEW_STATUSES.PENDING_REVIEW, REVIEW_STATUSES.APPROVED_GUIDANCE, ROLES.REVIEWER).allowed).toBe(false);
    expect(canTransitionReviewStatus(REVIEW_STATUSES.PENDING_REVIEW, REVIEW_STATUSES.APPROVED_GUIDANCE, ROLES.ADMIN).allowed).toBe(true);
    expect(canTransitionReviewStatus(REVIEW_STATUSES.PENDING_REVIEW, REVIEW_STATUSES.DUPLICATE_FLAGGED, ROLES.REVIEWER).allowed).toBe(true);
  });
});
