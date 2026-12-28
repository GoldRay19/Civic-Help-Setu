import { describe, expect, it } from 'vitest';
import {
  DEMO_FACILITY_RECORDS,
  OFFICIAL_SOURCE_REFERENCES,
} from './catalog.js';
import {
  findSensitiveDataIssues,
  hasDisallowedUpload,
  redactDraftObject,
  redactText,
} from './privacy.js';
import {
  isOfficialGovtUrl,
  isValidIsoDate,
  validateEscalationDraft,
  validateFacilityOrSourceRecord,
} from './schema.js';
import { clearLocalDraft, loadLocalDraft, saveLocalDraft } from './storage.js';

describe('catalog provenance and schema integrity', () => {
  it('validates every official source reference uses an approved HTTPS domain and valid date', () => {
    for (const ref of OFFICIAL_SOURCE_REFERENCES) {
      const result = validateFacilityOrSourceRecord(ref);
      expect(result.errors, ref.id).toEqual([]);
      expect(result.valid).toBe(true);
      expect(isOfficialGovtUrl(ref.url)).toBe(true);
    }
  });

  it('validates every sample facility record is tagged illustrative_demo with clean schema', () => {
    for (const rec of DEMO_FACILITY_RECORDS) {
      const result = validateFacilityOrSourceRecord(rec);
      expect(result.errors, rec.id).toEqual([]);
      expect(rec.dataKind).toBe('illustrative_demo');
      expect(rec.name).toContain('[Sample]');
    }
  });

  it('rejects non-official URLs, javascript URLs, and invalid dates', () => {
    expect(isOfficialGovtUrl('https://example.com/gov.in')).toBe(false);
    expect(isOfficialGovtUrl('http://mohua.gov.in/')).toBe(false);
    expect(isOfficialGovtUrl('javascript:alert(1)')).toBe(false);
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
  });
});

describe('privacy redaction and upload blocking', () => {
  it('detects sensitive identifiers, credentials, banking details, coordinates, and reference tokens', () => {
    expect(findSensitiveDataIssues('OTP: 482910').length).toBeGreaterThan(0);
    expect(findSensitiveDataIssues('IFSC HDFC0001234 and user@upi').length).toBeGreaterThan(0);
    expect(findSensitiveDataIssues('phone 9876543210').length).toBeGreaterThan(0);
    expect(findSensitiveDataIssues('18.5204, 73.8567').length).toBeGreaterThan(0);
    expect(findSensitiveDataIssues('GRV-2026-1122').length).toBeGreaterThan(0);
  });

  it('redacts sensitive fields and strips disallowed upload keys', () => {
    expect(redactText('Passcode: secret99 9876543210 test@example.com FSTP-2026-9001')).not.toMatch(
      /secret99|9876543210|test@example\.com|FSTP-2026-9001/
    );
    expect(hasDisallowedUpload({ photos: ['x.png'] })).toBe(true);
    const { draft, redactedFields } = redactDraftObject({
      summary: 'Tanker dumped near drain; contact 9876543210',
      attachments: ['doc.pdf'],
    });
    expect(draft.attachments).toBeUndefined();
    expect(draft.summary).not.toContain('9876543210');
    expect(redactedFields).toContain('attachments');
    expect(redactedFields).toContain('summary');
  });

  it('validates escalation drafts and blocks disallowed attachments', () => {
    const invalid = validateEscalationDraft({
      issueCategory: 'bad_id',
      state: 'All India',
      locality: 'x',
      observedDate: 'bad',
      summary: 'too short',
      referenceUrl: 'javascript:alert(1)',
      files: ['a.jpg'],
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.fieldErrors.attachments).toBeDefined();
    expect(invalid.fieldErrors.issueCategory).toBeDefined();
    expect(invalid.fieldErrors.state).toBeDefined();
    expect(invalid.fieldErrors.locality).toBeDefined();
    expect(invalid.fieldErrors.observedDate).toBeDefined();
    expect(invalid.fieldErrors.summary).toBeDefined();
    expect(invalid.fieldErrors.referenceUrl).toBeDefined();

    const valid = validateEscalationDraft({
      issueCategory: 'missing_disposal_receipt',
      state: 'Maharashtra',
      locality: 'Ward 5 near public garden',
      observedDate: '2026-12-27',
      summary: 'Tanker emptied septic tank and did not share a plant acceptance receipt.',
    });
    expect(valid.valid).toBe(true);
  });

  it('saves, redacts, loads, and clears local drafts safely', () => {
    const scope = 'unit_test_scope';
    const saved = saveLocalDraft({ locality: 'Ward 2', summary: 'Contact 9876543210 for issue details.' }, scope);
    expect(saved.saved).toBe(true);
    expect(saved.payload.officialStatus).toBe('local_draft_not_submitted');
    const loaded = loadLocalDraft(scope);
    expect(loaded.draft.summary).not.toContain('9876543210');
    clearLocalDraft(scope);
    expect(loadLocalDraft(scope)).toBeNull();
  });
});
