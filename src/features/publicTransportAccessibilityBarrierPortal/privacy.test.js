// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildPublicSafeProjection,
  detectSensitiveData,
  escapeCsvCell,
  redactBarrierText,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  sanitizeAuditDraftForStorage,
} from './privacy.js';
import { STORAGE_KEY } from './schema.js';
import {
  clearPortalState,
  loadPortalState,
  resetMemoryFallbackForTests,
  savePortalState,
} from './storage.js';

afterEach(() => {
  window.localStorage.clear();
  resetMemoryFallbackForTests();
  vi.restoreAllMocks();
});

describe('privacy redaction and URL safeguards', () => {
  it('redacts personal identifiers, secrets, transit refs, and HTML markup', () => {
    const raw =
      '<script>alert(1)</script> Aadhaar 2345 6789 0123 PAN ABCDE1234F Phone 9876543210 Email citizen@example.org OTP: 482910 Plate MH 12 AB 1234 UPI name@oksbi IFSC SBIN0001234 UDID: MH1234567890 PNR: AB12345678 Flat 4B GPS 19.0760, 72.8777 CMP/2026/98765 Account no 123456789012';
    const scrubbed = redactBarrierText(raw);

    expect(scrubbed).not.toContain('<script>');
    expect(scrubbed).not.toContain('alert(1)');
    expect(scrubbed).not.toContain('2345 6789 0123');
    expect(scrubbed).not.toContain('ABCDE1234F');
    expect(scrubbed).not.toContain('9876543210');
    expect(scrubbed).not.toContain('citizen@example.org');
    expect(scrubbed).not.toContain('482910');
    expect(scrubbed).not.toContain('MH 12 AB 1234');
    expect(scrubbed).not.toContain('name@oksbi');
    expect(scrubbed).not.toContain('SBIN0001234');
    expect(scrubbed).not.toContain('MH1234567890');
    expect(scrubbed).not.toContain('AB12345678');
    expect(scrubbed).not.toContain('19.0760, 72.8777');
    expect(scrubbed).not.toContain('CMP/2026/98765');
    expect(scrubbed).not.toContain('123456789012');
    expect(scrubbed).not.toContain('Flat 4B');
  });

  it('detects sensitive data types for live warnings', () => {
    const found = detectSensitiveData(
      'Mail me at test@example.org, OTP 123456, MH 01 CD 4567, 22 BH 1234 AA, DOB: 12/04/1992',
    );
    expect(found).toContain('email address');
    expect(found).toContain('OTP or passcode');
    expect(found).toContain('vehicle registration number');
    expect(found).toContain('date of birth');
    expect(detectSensitiveData('')).toEqual([]);

    const scrubbed = redactBarrierText('Plate 22 BH 1234 AA and DOB: 12/04/1992');
    expect(scrubbed).not.toContain('22 BH 1234 AA');
    expect(scrubbed).not.toContain('12/04/1992');
  });

  it('allows only HTTPS URLs without credentials and strips query/hash for sharing', () => {
    expect(safeHttpsUrl('https://depwd.gov.in/path?token=abc#sec')).toBe(
      'https://depwd.gov.in/path?token=abc#sec',
    );
    expect(safeShareableHttpsUrl('https://depwd.gov.in/path?token=abc#sec')).toBe(
      'https://depwd.gov.in/path',
    );
    expect(safeHttpsUrl('http://depwd.gov.in/')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(safeHttpsUrl('https://user:pass@depwd.gov.in/')).toBe('');
  });

  it('neutralizes CSV formula prefixes and quotes embedded quotes', () => {
    expect(escapeCsvCell('=1+1')).toBe('"\'=1+1"');
    expect(escapeCsvCell('+cmd')).toBe('"\'+cmd"');
    expect(escapeCsvCell('-2+3')).toBe('"\'-2+3"');
    expect(escapeCsvCell('@sum')).toBe('"\'@sum"');
    expect(escapeCsvCell('a "quoted"\nline')).toBe('"a ""quoted"" line"');
  });

  it('forces local_draft_only and publicSubmission=false on stored drafts', () => {
    const stored = sanitizeAuditDraftForStorage({
      id: 'bad id;<x>',
      shortTitle: 'Stop blocked by phone 9876543210',
      generalLandmark: 'Station Road north exit',
      observedDate: 'not-a-date',
      factualObservation: 'No ramp on bus; email a@b.com',
      publicSubmission: true,
      dataKind: 'public_published',
    });

    expect(stored.dataKind).toBe('local_draft_only');
    expect(stored.publicSubmission).toBe(false);
    expect(stored.observedDate).toBe('');
    expect(stored.shortTitle).not.toContain('9876543210');
    expect(stored.factualObservation).not.toContain('a@b.com');
    expect(stored.id).not.toContain('<');

    const proj = buildPublicSafeProjection({
      ...stored,
      observedDate: '2026-12-20',
      factualObservation: 'Lift failed; contact 9876543210',
    });
    expect(proj.visibility).toBe('private_preview_only_not_published');
    expect(proj.observationMonth).toBe('2026-12');
    expect(proj.factualSummary).not.toContain('9876543210');
    expect(proj.factualSummary).toContain('[detail removed]');
    expect(proj.containsRedactedPlaceholders).toBe(true);
  });
});

describe('offline-first storage resilience', () => {
  it('saves, loads, and clears sanitized portal state in localStorage', () => {
    const saved = savePortalState({
      answers: { stateId: 'karnataka', transportMode: 'metro_rapid_transit' },
      checkedDocumentIds: ['doc_general_location'],
      drafts: [
        {
          id: 'draft-1',
          shortTitle: 'Lift out of order',
          generalLandmark: 'South Gate Metro Entry',
          observedDate: '2026-12-20',
          factualObservation: 'Lift offline; email secret@example.org',
        },
      ],
    });

    expect(saved.persisted).toBe(true);
    expect(saved.backend).toBe('localStorage');

    const loaded = loadPortalState();
    expect(loaded.error).toBeNull();
    expect(loaded.state.answers.stateId).toBe('karnataka');
    expect(loaded.state.drafts[0].factualObservation).not.toContain('secret@example.org');

    const cleared = clearPortalState();
    expect(cleared.cleared).toBe(true);
    expect(loadPortalState().state.drafts).toHaveLength(0);
  });

  it('recovers gracefully from corrupt JSON in localStorage', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not valid json');
    const loaded = loadPortalState();
    expect(loaded.error).toContain('could not be parsed');
    expect(loaded.state.answers.stateId).toBe('maharashtra');
  });

  it('falls back to in-memory storage when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    const saved = savePortalState({
      answers: { stateId: 'delhi' },
      drafts: [],
    });
    expect(saved.persisted).toBe(false);
    expect(saved.backend).toBe('memory');
    expect(saved.error).toContain('memory');

    const loaded = loadPortalState();
    expect(loaded.state.answers.stateId).toBe('delhi');
  });

  it('repairs tampered activeTab, activeStageId, enums, and unknown/duplicate checklist IDs', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        activeTab: 'nonexistent_tab',
        activeStageId: 'invalid_stage',
        answers: { stateId: 'tampered_state', transportMode: 'spaceship', areaType: 'metro_city' },
        checkedDocumentIds: ['doc_general_location', 'doc_general_location', 'ghost_doc'],
        drafts: [],
      }),
    );

    const loaded = loadPortalState();
    expect(loaded.error).toBeNull();
    expect(loaded.state.activeTab).toBe('workflow');
    expect(loaded.state.activeStageId).toBe('stage_observe');
    expect(loaded.state.answers.stateId).toBe('maharashtra');
    expect(loaded.state.answers.transportMode).toBe('bus_stop_shelter');
    expect(loaded.state.answers.areaType).toBe('metro_city');
    expect(loaded.state.checkedDocumentIds).toEqual(['doc_general_location']);
  });
});
