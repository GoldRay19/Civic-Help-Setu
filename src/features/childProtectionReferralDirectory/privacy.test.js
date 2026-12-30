// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildSafeFollowUpSummary,
  detectSensitiveData,
  filterPubliclySafeRecords,
  redactSensitiveData,
  sanitizeStoredState,
  validateCorrectionReport,
  validateFollowUpEntry,
} from './privacy.js';
import {
  STORAGE_KEY,
  clearAllLocalDirectoryState,
  loadOptInState,
  saveOptInState,
} from './storage.js';

afterEach(() => {
  window.localStorage.clear();
});

describe('privacy safeguards & Section 74 minor-identity guard (#6899)', () => {
  it('allows whitelisted public emergency helplines without false positives', () => {
    const scan = detectSensitiveData('Called 112 and 1098; also asked about free legal aid 15100.');
    expect(scan.hasSensitiveData).toBe(false);
    expect(scan.findings).toEqual([]);
  });

  it('detects Aadhaar, PAN, phone, email, credentials, minor identity, and street addresses without echoing raw values', () => {
    const raw =
      'Child name: Aarav Sharma, daughter of X, school: ABC Public School, Aadhaar 2345 6789 0123, PAN ABCDE1234F, phone 9876543210, email test@example.org, house no 42, OTP 1234.';
    const scan = detectSensitiveData(raw);
    expect(scan.hasSensitiveData).toBe(true);
    const types = scan.findings.map((f) => f.type);
    expect(types).toEqual(
      expect.arrayContaining([
        'aadhaar',
        'pan',
        'phone_indian_mobile',
        'email',
        'credential',
        'minor_identity',
        'street_address',
      ]),
    );
    expect(JSON.stringify(scan)).not.toContain('2345 6789 0123');
    expect(JSON.stringify(scan)).not.toContain('9876543210');
    expect(JSON.stringify(scan)).not.toContain('ABCDE1234F');
    expect(JSON.stringify(scan)).not.toContain('test@example.org');

    const redacted = redactSensitiveData(raw);
    expect(redacted).toContain('[REDACTED_ID]');
    expect(redacted).toContain('[REDACTED_PAN]');
    expect(redacted).toContain('[REDACTED_PHONE]');
    expect(redacted).toContain('[REDACTED_EMAIL]');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@example.org');
  });

  it('detects spaced/hyphenated Indian mobile numbers and extended Section 74 cues without echoing values', () => {
    const raw =
      "Contact +91 98765-43210 or 98765 43210 regarding boy's name, name of the child, and child age 11.";
    const scan = detectSensitiveData(raw);
    expect(scan.hasSensitiveData).toBe(true);
    const phoneFinding = scan.findings.find((f) => f.type === 'phone_indian_mobile');
    const minorFinding = scan.findings.find((f) => f.type === 'minor_identity');
    expect(phoneFinding?.count).toBe(2);
    expect(minorFinding?.count).toBe(3);
    expect(JSON.stringify(scan)).not.toContain('98765');

    const redacted = redactSensitiveData(raw);
    expect(redacted).not.toContain('98765');
    expect(redacted).toContain('[REDACTED_PHONE]');
    expect(redacted).toContain('[REDACTED_MINOR_INFO]');
  });

  it('validates follow-up entries strictly and marks them private non-public', () => {
    const blocked = validateFollowUpEntry({
      stageId: 'stage-intake',
      authorityTier: 'district',
      actionDate: '2026-12-30',
      statusLabel: 'Pending',
      publicRefTag: '9876543210',
      note: 'Child name: Test Minor phone 9876543210',
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.errors.publicRefTag).toBeDefined();
    expect(blocked.errors.note).toBeDefined();

    const valid = validateFollowUpEntry({
      stageId: 'stage-intake',
      authorityTier: 'district',
      actionDate: '2026-12-30',
      statusLabel: 'Reference received — pending review',
      publicRefTag: 'REF-2026-A',
      note: 'Called 1098 to verify district sitting hours.',
    });
    expect(valid.ok).toBe(true);
    expect(valid.entry.visibility).toBe('session_only_private');
    expect(valid.entry.publicDisplayAllowed).toBe(false);
    expect(valid.entry.transmitted).toBe(false);
  });

  it('validates correction drafts, requires official .gov.in/.nic.in URLs, and blocks public exposure', () => {
    const badUrl = validateCorrectionReport({
      recordId: 'dl-district-cwc-stale',
      issueType: 'broken_link',
      summary: 'The published circular URL redirects to an outdated archive page.',
      officialEvidenceUrl: 'https://example.org/unofficial',
    });
    expect(badUrl.ok).toBe(false);
    expect(badUrl.errors.officialEvidenceUrl).toContain('.gov.in');

    const badPii = validateCorrectionReport({
      recordId: 'dl-district-cwc-stale',
      issueType: 'outdated_contact',
      summary: 'Email me at citizen@example.org about minor name Rina.',
      officialEvidenceUrl: 'https://wcd.delhi.gov.in/',
    });
    expect(badPii.ok).toBe(false);
    expect(badPii.errors.summary).toContain('Blocked');

    const good = validateCorrectionReport({
      recordId: 'dl-district-cwc-stale',
      issueType: 'outdated_contact',
      summary: 'Official GNCTD page lists a newer CWC sitting allocation circular.',
      officialEvidenceUrl: 'https://wcd.delhi.gov.in/',
      suggestedVersion: 'DL-CWC-2026-v2',
      createdOn: '2026-12-30',
    });
    expect(good.ok).toBe(true);
    expect(good.report.visibility).toBe('private_review_only');
    expect(good.report.publicDisplayAllowed).toBe(false);
    expect(good.report.transmitted).toBe(false);

    const publicFeed = filterPubliclySafeRecords([
      { id: 'public-1', publicDisplayAllowed: true },
      good.report,
    ]);
    expect(publicFeed.map((r) => r.id)).toEqual(['public-1']);
  });

  it('builds sanitized summaries with defense-in-depth redaction', () => {
    const out = buildSafeFollowUpSummary({
      stateName: 'Karnataka',
      areaTypeLabel: 'Urban',
      referenceDate: '2026-12-30',
      workflowTitle: 'Contact 1098',
      checkedItems: ['Keep records safe'],
      authorities: [
        {
          id: 'ka-state-dwcd',
          tier: 'state',
          name: 'DWCD Karnataka',
          ruleVersion: 'V1',
          lastVerifiedDate: '2026-12-16',
          freshness: { status: 'active', safeUrl: 'https://dwcd.karnataka.gov.in/' },
        },
      ],
      followUpEntries: [
        {
          actionDate: '2026-12-30',
          stageId: 'stage-intake',
          authorityTier: 'district',
          statusLabel: 'Pending test@example.org',
          publicRefTag: 'REF-1',
          note: 'Leaked 9876543210 test@example.org',
        },
      ],
    });
    expect(out.json.privacy.publicDisplayAllowed).toBe(false);
    expect(out.text).toContain('Section 74');
    expect(out.text).not.toContain('9876543210');
    expect(out.text).not.toContain('test@example.org');
    expect(out.text).toContain('[REDACTED_PHONE]');
    expect(out.text).toContain('[REDACTED_EMAIL]');
  });
});

describe('opt-in local storage safeguards (#6899)', () => {
  it('refuses to write unless opted in, strips PII on load, recovers from corrupt JSON, and clears cleanly', () => {
    expect(saveOptInState({ stateCode: 'MH', areaType: 'rural' }, false)).toEqual({
      ok: true,
      saved: false,
      error: '',
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const saved = saveOptInState(
      {
        stateCode: 'MH',
        areaType: 'rural',
        checkedIds: ['chk-emergency-first'],
        followUpEntries: [
          {
            id: 'ok-1',
            stageId: 'stage-intake',
            authorityTier: 'district',
            actionDate: '2026-12-30',
            statusLabel: 'Pending',
            publicRefTag: 'TAG-1',
            note: 'Called 1098',
          },
          {
            id: 'bad-1',
            stageId: 'stage-intake',
            authorityTier: 'district',
            actionDate: '2026-12-30',
            statusLabel: 'Pending',
            publicRefTag: 'TAG-2',
            note: 'Phone 9876543210 leaked',
          },
          {
            id: 'bad-status',
            stageId: 'stage-intake',
            authorityTier: 'district',
            actionDate: '2026-12-30',
            statusLabel: 'Call 98765 43210',
            publicRefTag: 'TAG-3',
            note: 'Clean note',
          },
        ],
      },
      true,
    );
    expect(saved.ok).toBe(true);
    const loaded = loadOptInState();
    expect(loaded.stateCode).toBe('MH');
    expect(loaded.followUpEntries).toHaveLength(1);
    expect(loaded.followUpEntries[0].id).toBe('ok-1');

    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    expect(loadOptInState()).toBeNull();

    expect(sanitizeStoredState('invalid')).toBeNull();
    clearAllLocalDirectoryState();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
