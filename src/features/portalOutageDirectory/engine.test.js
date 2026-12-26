import { describe, it, expect } from 'vitest';
import {
  EVIDENCE_CHECKLIST_ITEMS,
  SEED_OUTAGE_RECORDS,
} from './catalog.js';
import {
  DIRECTORY_STORAGE_KEY,
  DRAFT_STORAGE_KEY,
  INCIDENT_STATUS,
  amendDirectoryRecord,
  buildPrintableSummary,
  clearCitizenDraft,
  createUserNoteEntry,
  detectDuplicateRecords,
  evaluateRecordFlags,
  filterDirectoryRecords,
  getDirectoryAuditLog,
  loadCitizenDraft,
  loadDirectoryState,
  publishDirectoryRecord,
  saveCitizenDraft,
  validateOutageRecord,
} from './engine.js';

function makeMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    clear: () => data.clear(),
  };
}

const ADMIN = { id: 'adm-1', username: 'editorial-admin', role: 'admin' };
const CITIZEN = { id: 'cit-1', username: 'resident', role: 'citizen' };
const NOW = new Date('2026-12-26T06:00:00.000Z');

describe('portalOutageDirectory/engine', () => {
  it('validates a complete official record and accepts official .gov.in/.nic.in URLs', () => {
    const res = validateOutageRecord({
      serviceName: 'National Scholarship Demo Portal',
      title: 'Scheduled Maintenance Window Notice',
      issuingAuthority: 'Ministry of Electronics and IT',
      jurisdictionLevel: 'national',
      jurisdictionLabel: 'All India',
      sourceUrl: 'https://services.india.gov.in/',
      publicationDate: '2026-12-20',
      effectiveDate: '2026-12-21',
      lastVerifiedAt: '2026-12-25T08:00:00.000Z',
      verificationStatus: 'verified',
      alternateChannels: [
        {
          type: 'alternate_portal',
          label: 'National Services Portal',
          url: 'https://www.india.gov.in/',
        },
      ],
    });
    expect(res.isValid).toBe(true);
    expect(res.isIncomplete).toBe(false);
    expect(res.errors).toEqual([]);
  });

  it('rejects untrusted URLs, insecure http, bad date ordering, and PII fields', () => {
    const res = validateOutageRecord({
      serviceName: 'Test Portal',
      title: 'Bad Notice',
      issuingAuthority: 'Dept',
      jurisdictionLevel: 'state',
      jurisdictionLabel: 'Example State',
      sourceUrl: 'https://unofficial-broker.example.com/status',
      publicationDate: '2026-12-22',
      effectiveDate: '2026-12-20',
      lastVerifiedAt: '2026-12-25T08:00:00.000Z',
      verificationStatus: 'verified',
      otp: '123456',
      alternateChannels: [
        { type: 'alternate_portal', label: 'Fake', url: 'javascript:alert(1)' },
      ],
    });

    expect(res.isValid).toBe(false);
    expect(res.errors.some((e) => e.includes('otp'))).toBe(true);
    expect(res.errors.some((e) => e.includes('official HTTPS government domain'))).toBe(true);
    expect(res.errors.some((e) => e.includes('Effective date cannot be earlier'))).toBe(true);
    expect(res.errors.some((e) => e.includes('Alternate channel #1 URL is invalid'))).toBe(true);
  });

  it('flags seeded records accurately for stale, conflicting, unavailable, incomplete, and superseded states', () => {
    const evaluate = (id) =>
      evaluateRecordFlags(
        SEED_OUTAGE_RECORDS.find((r) => r.id === id),
        SEED_OUTAGE_RECORDS,
        NOW
      );

    expect(evaluate('pod-nat-parivahan-v2').effectiveStatus).toBe('verified');
    expect(evaluate('pod-nat-parivahan-v1').effectiveStatus).toBe('superseded');
    expect(evaluate('pod-state-maha-01').effectiveStatus).toBe('stale');
    expect(evaluate('pod-state-maha-01').incidentStatus).toBe(INCIDENT_STATUS.STALE_EXPIRED);
    expect(evaluate('pod-dist-up-01').flags).toContain('conflicting');
    expect(evaluate('pod-dist-up-02').effectiveStatus).toBe('conflicting');
    expect(evaluate('pod-muni-mcd-01').effectiveStatus).toBe('unavailable');
    expect(evaluate('pod-muni-pmc-incomplete').effectiveStatus).toBe('incomplete');
  });

  it('keeps jurisdiction boundaries separate during duplicate detection and filtering', () => {
    const base = {
      portalKey: 'shared-portal-name',
      serviceName: 'Shared Portal Name',
      title: 'Scheduled Maintenance Advisory',
      jurisdictionLevel: 'state',
      jurisdictionLabel: 'Maharashtra',
      sourceUrl: 'https://aaplesarkar.mahaonline.gov.in/',
      publicationDate: '2026-12-24',
    };
    const differentLevel = { ...base, id: 'rec-dist', jurisdictionLevel: 'district', jurisdictionLabel: 'Pune' };
    const sameLevelDupe = { ...base, id: 'rec-state', jurisdictionLevel: 'state', jurisdictionLabel: 'Maharashtra' };

    expect(detectDuplicateRecords(base, [differentLevel])).toEqual([]);
    expect(detectDuplicateRecords(base, [sameLevelDupe])).toHaveLength(1);

    const municipalOnly = filterDirectoryRecords(SEED_OUTAGE_RECORDS, {
      jurisdictionLevel: 'municipal',
      now: NOW,
    });
    expect(municipalOnly.length).toBeGreaterThan(0);
    expect(municipalOnly.every((item) => item.record.jurisdictionLevel === 'municipal')).toBe(true);
  });

  it('enforces reviewer permissions on publish, amend, and audit log reads', () => {
    const storage = makeMemoryStorage();
    const validInput = {
      portalKey: 'passport-seva-demo',
      serviceName: 'Passport Seva Portal',
      title: 'Maintenance Window Reference Entry',
      summary: 'Test maintenance reference entry.',
      issuingAuthority: 'Ministry of External Affairs',
      jurisdictionLevel: 'national',
      jurisdictionLabel: 'All India',
      sourceUrl: 'https://www.passportindia.gov.in/',
      publicationDate: '2026-12-25',
      effectiveDate: '2026-12-25',
      lastVerifiedAt: '2026-12-25T10:00:00.000Z',
      verificationStatus: 'verified',
    };

    expect(() => publishDirectoryRecord(validInput, { actor: null, customStorage: storage, now: NOW })).toThrow();
    expect(() => publishDirectoryRecord(validInput, { actor: CITIZEN, customStorage: storage, now: NOW })).toThrow();
    expect(() => getDirectoryAuditLog({ actor: CITIZEN, customStorage: storage })).toThrow();

    const published = publishDirectoryRecord(validInput, { actor: ADMIN, customStorage: storage, now: NOW });
    expect(published.record.id).toBeTruthy();

    // Duplicate publish blocked without allowDuplicate
    expect(() => publishDirectoryRecord(validInput, { actor: ADMIN, customStorage: storage, now: NOW })).toThrow(
      /Potential duplicate detected/
    );

    // Amendment preserves v1 as superseded and records audit trail
    const amended = amendDirectoryRecord(
      published.record.id,
      { title: 'Amended Maintenance Window Reference Entry' },
      { actor: ADMIN, amendmentReason: 'Clarified advisory wording', customStorage: storage, now: NOW }
    );
    expect(amended.record.version).toBe(2);
    expect(amended.record.versionHistory).toHaveLength(1);
    expect(amended.superseded.verificationStatus).toBe('superseded');
    expect(amended.superseded.supersededById).toBe(amended.record.id);

    const audit = getDirectoryAuditLog({ actor: ADMIN, customStorage: storage });
    expect(audit.length).toBe(2);
    expect(audit[0].action).toBe('amend_record');
    expect(audit[1].action).toBe('publish_record');
  });

  it('recovers safely from corrupted storage for both directory state and citizen drafts', () => {
    const storage = makeMemoryStorage({
      [DIRECTORY_STORAGE_KEY]: '{broken-json',
      [DRAFT_STORAGE_KEY]: 'not-json-at-all',
    });

    const dirState = loadDirectoryState(storage);
    expect(dirState.recoveredFromCorrupt).toBe(true);
    expect(dirState.records.length).toBe(SEED_OUTAGE_RECORDS.length);

    const draftState = loadCitizenDraft(storage);
    expect(draftState.recoveredFromCorrupt).toBe(true);
    expect(draftState.hasSavedDraft).toBe(false);
    expect(draftState.draft.personalNotes).toEqual([]);
  });

  it('keeps user-entered notes distinct from official status, redacts PII, and persists drafts', () => {
    const storage = makeMemoryStorage();
    const noteRes = createUserNoteEntry(
      'Tried portal at 10:00 IST; mistakenly typed 1234 5678 9012 and OTP 998877.',
      '2026-12-26T04:30:00.000Z'
    );

    expect(noteRes.entry.provenance).toBe('user_entered');
    expect(noteRes.entry.isOfficialStatus).toBe(false);
    expect(noteRes.entry.text).not.toContain('1234 5678 9012');
    expect(noteRes.entry.text).not.toContain('998877');
    expect(noteRes.redactionCount).toBeGreaterThanOrEqual(2);

    saveCitizenDraft(
      {
        portalName: 'Demo State Portal',
        jurisdictionLevel: 'state',
        checkedEvidenceIds: ['ev-service-url'],
        completedStepIds: ['confirm-portal-scope'],
        personalNotes: [noteRes.entry],
      },
      storage
    );

    const reloaded = loadCitizenDraft(storage);
    expect(reloaded.hasSavedDraft).toBe(true);
    expect(reloaded.draft.personalNotes[0].isOfficialStatus).toBe(false);
    expect(reloaded.draft.checkedEvidenceIds).toContain('ev-service-url');

    const printable = buildPrintableSummary({
      draft: reloaded.draft,
      selectedRecords: filterDirectoryRecords(SEED_OUTAGE_RECORDS, { jurisdictionLevel: 'national', now: NOW }),
      evidenceItems: EVIDENCE_CHECKLIST_ITEMS,
    });
    expect(printable).toContain('NOT a government authority');
    expect(printable).toContain('USER-ENTERED');
    expect(printable).not.toContain('1234 5678 9012');
    expect(printable).toContain('https://parivahan.gov.in/');

    const cleared = clearCitizenDraft(storage);
    expect(cleared.personalNotes).toEqual([]);
    expect(loadCitizenDraft(storage).hasSavedDraft).toBe(false);
  });
});
