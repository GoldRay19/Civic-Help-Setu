import { describe, expect, it } from 'vitest';
import { clearLocalState, loadLocalState, saveLocalState } from './storage.js';
import {
  AUTHORITATIVE_SOURCES,
  CATALOG_REFERENCE_DATE,
  DOCUMENT_CHECKLISTS,
  ETHICS_GLOSSARY,
  INSTITUTION_TEMPLATES,
} from './catalog.js';
import {
  buildAmendmentComparison,
  buildSafeExportPayload,
  daysBetweenIsoDates,
  detectSensitiveResearchData,
  detectSourceConflicts,
  evaluateMeetingCalendar,
  evaluateSourceFreshness,
  filterChecklistsByPathway,
  filterGlossary,
  filterSources,
  loadEthicsSourceBundle,
  normalizeSafeUrl,
  parseIsoDate,
  validateDocumentVersionEntry,
  validateInstitutionConfig,
  validateMilestoneEntry,
  validateSourceRecord,
} from './ethicsEngine.js';

describe('ethicsEngine — date parsing and boundaries (#6216)', () => {
  it('accepts valid leap-year and standard ISO dates and rejects invalid ones', () => {
    expect(parseIsoDate('2024-02-29')).not.toBeNull();
    expect(parseIsoDate('2026-12-27')).not.toBeNull();
    expect(parseIsoDate('2026-02-29')).toBeNull();
    expect(parseIsoDate('2026-13-01')).toBeNull();
    expect(parseIsoDate('2026-00-10')).toBeNull();
    expect(parseIsoDate('2026-12-27T00:00:00Z')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
    expect(parseIsoDate(null)).toBeNull();
  });

  it('computes day deltas deterministically across leap years', () => {
    expect(daysBetweenIsoDates('2024-02-28', '2024-03-01')).toBe(2);
    expect(daysBetweenIsoDates('2026-02-28', '2026-03-01')).toBe(1);
    expect(daysBetweenIsoDates('2026-12-27', '2026-12-20')).toBe(-7);
    expect(daysBetweenIsoDates('bad', '2026-12-27')).toBeNull();
  });

  it('enforces exact 180-day stale boundary and future-effective rules', () => {
    const base = {
      id: 's1',
      title: 'Test Source',
      issuingAuthority: 'Test Authority',
      jurisdiction: 'India (National)',
      sourceUrl: 'https://www.icmr.gov.in/',
      effectiveDate: '2026-01-01',
      publicationDate: '2026-01-01',
      version: 'v1',
      recordStatus: 'active',
    };

    // Exactly 180 days prior to 2026-12-27 is 2026-06-30 -> still current
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-06-30' }, CATALOG_REFERENCE_DATE, 180).status).toBe('current');
    // 181 days prior is 2026-06-29 -> stale
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-06-29' }, CATALOG_REFERENCE_DATE, 180).status).toBe('stale');
    // Future verification date -> conflicting
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2027-01-01' }, CATALOG_REFERENCE_DATE, 180).status).toBe('conflicting');
    // Future effective date -> future_effective
    expect(evaluateSourceFreshness({ ...base, effectiveDate: '2027-02-01', lastVerifiedDate: '2026-12-27' }, CATALOG_REFERENCE_DATE, 180).status).toBe('future_effective');
    // Missing lastVerifiedDate -> unverified
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: null }, CATALOG_REFERENCE_DATE, 180).status).toBe('unverified');
  });

  it('flags verification before publication as conflicting', () => {
    const res = evaluateSourceFreshness(
      {
        id: 'bad-dates',
        recordStatus: 'active',
        sourceUrl: 'https://dhr.gov.in/',
        publicationDate: '2026-12-20',
        effectiveDate: '2026-12-20',
        lastVerifiedDate: '2026-12-01',
      },
      CATALOG_REFERENCE_DATE,
    );
    expect(res.status).toBe('conflicting');
  });
});

describe('ethicsEngine — catalog integrity, URL safety, and conflict detection', () => {
  it('validates every bundled authoritative source record and keeps zero conflicts', () => {
    for (const src of AUTHORITATIVE_SOURCES) {
      const check = validateSourceRecord(src);
      expect(check.valid, `${src.id}: ${check.errors.join('; ')}`).toBe(true);
    }
    expect(detectSourceConflicts(AUTHORITATIVE_SOURCES)).toEqual([]);
  });

  it('rejects unsafe URL schemes and embedded credentials', () => {
    expect(normalizeSafeUrl('javascript:alert(1)')).toBe('');
    expect(normalizeSafeUrl('data:text/html,hi')).toBe('');
    expect(normalizeSafeUrl('ftp://example.org/file')).toBe('');
    expect(normalizeSafeUrl('https://user:pass@example.org/sop')).toBe('');
    expect(normalizeSafeUrl('https://ethics.ncdirindia.org/')).toBe('https://ethics.ncdirindia.org/');

    const invalid = validateSourceRecord({
      id: 'x',
      title: 'Unsafe',
      issuingAuthority: 'Auth',
      jurisdiction: 'India',
      version: 'v1',
      sourceUrl: 'javascript:void(0)',
      recordStatus: 'active',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.some((e) => e.includes('sourceUrl'))).toBe(true);
  });

  it('detects broken supersession links, circular supersession, and duplicate active versions', () => {
    const conflicts = detectSourceConflicts([
      { id: 'a', title: 'Policy X', jurisdiction: 'State A', recordStatus: 'superseded', supersededById: 'missing' },
      { id: 'b', title: 'Policy Y', jurisdiction: 'State A', recordStatus: 'superseded', supersededById: 'c' },
      { id: 'c', title: 'Policy Y', jurisdiction: 'State A', recordStatus: 'superseded', supersededById: 'b' },
      { id: 'd1', title: 'SOP', jurisdiction: 'Univ 1', recordStatus: 'active', version: 'v1', effectiveDate: '2025-01-01' },
      { id: 'd2', title: 'SOP', jurisdiction: 'Univ 1', recordStatus: 'active', version: 'v2', effectiveDate: '2026-01-01' },
      { id: 'dt', title: 'BadDate', jurisdiction: 'Univ 1', recordStatus: 'active', publicationDate: '2026-10-01', lastVerifiedDate: '2026-09-01' },
    ]);

    const types = conflicts.map((c) => c.type);
    expect(types).toContain('broken_supersession_link');
    expect(types).toContain('circular_supersession');
    expect(types).toContain('duplicate_active_version');
    expect(types).toContain('date_conflict');
  });
});

describe('ethicsEngine — institution templates and meeting calendar gating', () => {
  it('validates custom institution configs and blocks sensitive data or unsafe URLs', () => {
    const ok = validateInstitutionConfig({
      institutionName: 'State Public University',
      committeeName: 'Central IEC',
      jurisdiction: 'Maharashtra, India',
      officialPolicyUrl: 'https://example-univ.ac.in/iec-sop',
    });
    expect(ok.valid).toBe(true);
    expect(ok.config.officialPolicyUrl).toBe('https://example-univ.ac.in/iec-sop');

    const badUrl = validateInstitutionConfig({
      institutionName: 'State Public University',
      committeeName: 'Central IEC',
      jurisdiction: 'India',
      officialPolicyUrl: 'javascript:alert(1)',
    });
    expect(badUrl.valid).toBe(false);

    const pii = validateInstitutionConfig({
      institutionName: 'State University patient name Rahul',
      committeeName: 'IEC',
      jurisdiction: 'India',
      officialPolicyUrl: '',
    });
    expect(pii.valid).toBe(false);
  });

  it('hides meeting calendars for all bundled templates unless officially published', () => {
    for (const tpl of INSTITUTION_TEMPLATES) {
      const ev = evaluateMeetingCalendar(tpl.officialCalendar, CATALOG_REFERENCE_DATE);
      expect(ev.shouldDisplayDates).toBe(false);
      expect(ev.validSessions).toEqual([]);
    }
  });

  it('shows meeting calendar only when officially published with valid URL and valid session dates', () => {
    const published = evaluateMeetingCalendar(
      {
        status: 'officially_published',
        sourceUrl: 'https://example-univ.ac.in/iec-calendar-2027',
        lastVerifiedDate: '2026-12-20',
        sessions: [
          { id: 'jan', label: 'January Session', submissionCutoff: '2027-01-05', meetingDate: '2027-01-20' },
          { id: 'invalid', label: 'Bad Date', meetingDate: '2026-02-29' },
        ],
      },
      CATALOG_REFERENCE_DATE,
    );
    expect(published.shouldDisplayDates).toBe(true);
    expect(published.status).toBe('officially_published');
    expect(published.validSessions).toHaveLength(1);
    expect(published.validSessions[0].meetingDate).toBe('2027-01-20');

    const noUrl = evaluateMeetingCalendar(
      {
        status: 'officially_published',
        sourceUrl: null,
        lastVerifiedDate: '2026-12-20',
        sessions: [{ id: 'jan', meetingDate: '2027-01-20' }],
      },
      CATALOG_REFERENCE_DATE,
    );
    expect(noUrl.shouldDisplayDates).toBe(false);
    expect(noUrl.status).toBe('unavailable');

    const staleCal = evaluateMeetingCalendar(
      {
        status: 'officially_published',
        sourceUrl: 'https://example-univ.ac.in/iec-calendar',
        lastVerifiedDate: '2025-01-01',
        sessions: [{ id: 'old', meetingDate: '2025-02-01' }],
      },
      CATALOG_REFERENCE_DATE,
    );
    expect(staleCal.shouldDisplayDates).toBe(true);
    expect(staleCal.isStale).toBe(true);
    expect(staleCal.status).toBe('stale');
  });
});

describe('ethicsEngine — privacy guard, amendments, filtering, and safe exports', () => {
  it('flags emails, phones, Aadhaar-like numbers, PAN, patient cues, and clinical terms', () => {
    expect(detectSensitiveResearchData('IEC-2026-DEPT-014').isFlagged).toBe(false);
    expect(detectSensitiveResearchData('alice@example.org').isFlagged).toBe(true);
    expect(detectSensitiveResearchData('Call +91 98765 43210').isFlagged).toBe(true);
    expect(detectSensitiveResearchData('ID 1234 5678 9012').isFlagged).toBe(true);
    expect(detectSensitiveResearchData('ABCDE1234F').isFlagged).toBe(true);
    expect(detectSensitiveResearchData('Participant name: X').isFlagged).toBe(true);
    expect(detectSensitiveResearchData('diagnosis recorded').isFlagged).toBe(true);
  });

  it('tracks document versions and summarizes amended submissions cleanly', () => {
    const v1 = validateDocumentVersionEntry({
      docType: 'protocol',
      versionName: 'Protocol v1.0',
      versionDate: '2026-10-01',
      stage: 'approved',
    });
    const v2 = validateDocumentVersionEntry({
      docType: 'protocol',
      versionName: 'Protocol v1.1-amend1',
      versionDate: '2026-12-20',
      stage: 'amended',
      note: 'Updated recruitment site',
    });
    const bad = validateDocumentVersionEntry({
      docType: 'protocol',
      versionName: '',
      versionDate: '2026-02-29',
    });

    expect(v1.valid).toBe(true);
    expect(v2.valid).toBe(true);
    expect(bad.valid).toBe(false);

    const diff = buildAmendmentComparison([v1.entry, v2.entry]);
    expect(diff).toEqual([
      {
        docType: 'protocol',
        count: 2,
        baselineVersion: 'Protocol v1.0',
        latestVersion: 'Protocol v1.1-amend1',
        hasAmendmentChange: true,
      },
    ]);
  });

  it('validates milestone entries and blocks sensitive participant data', () => {
    expect(
      validateMilestoneEntry({ type: 'submitted', date: '2026-12-27', reference: 'REC-001' }).valid,
    ).toBe(true);
    expect(
      validateMilestoneEntry({ type: 'submitted', date: '2026-13-01' }).valid,
    ).toBe(false);
    expect(
      validateMilestoneEntry({
        type: 'adverse_event_reported',
        date: '2026-12-27',
        note: 'patient name John Doe',
      }).valid,
    ).toBe(false);
  });

  it('filters sources by jurisdiction, status, and keyword; separates checklists by pathway', () => {
    const usOnly = filterSources(AUTHORITATIVE_SOURCES, {
      jurisdiction: 'United States (International Collaboration Reference)',
    });
    expect(usOnly).toHaveLength(1);
    expect(usOnly[0].id).toBe('hhs-ohrp-international');

    const superseded = filterSources(AUTHORITATIVE_SOURCES, { status: 'superseded' });
    expect(superseded.map((s) => s.id)).toContain('icmr-legacy-2006-pointer');

    const stale = filterSources(AUTHORITATIVE_SOURCES, { status: 'stale' });
    expect(stale.map((s) => s.id)).toContain('archived-pandemic-guidance-note');

    const initChecks = filterChecklistsByPathway(DOCUMENT_CHECKLISTS, 'initial_review');
    const amendChecks = filterChecklistsByPathway(DOCUMENT_CHECKLISTS, 'amendment');
    const adverseChecks = filterChecklistsByPathway(DOCUMENT_CHECKLISTS, 'adverse_event');

    expect(initChecks.map((g) => g.id)).toEqual(['participant_information', 'consent_materials', 'protocol_documents']);
    expect(amendChecks.find((g) => g.id === 'protocol_documents').items.some((i) => i.id === 'proto-redline')).toBe(true);
    expect(adverseChecks.find((g) => g.id === 'protocol_documents').items.some((i) => i.id === 'proto-event-timeline')).toBe(true);

    expect(filterGlossary(ETHICS_GLOSSARY, { query: 'assent' }).map((g) => g.id)).toContain('gl-assent');
    expect(filterGlossary(ETHICS_GLOSSARY, { category: 'Privacy' }).length).toBeGreaterThan(0);
  });

  it('redacts sensitive reference strings from safe export payloads', () => {
    const payload = buildSafeExportPayload({
      institution: {
        institutionName: 'Demo Univ',
        committeeName: 'IEC',
        jurisdiction: 'India',
        officialPolicyUrl: 'javascript:bad()',
      },
      pathwayId: 'amendment',
      applicationReference: 'contact alice@example.org',
      documentVersions: [
        { id: '1', docType: 'protocol', versionName: 'v1.0', stage: 'approved', note: '' },
        { id: '2', docType: 'protocol', versionName: 'v1.1 patient name Y', stage: 'amended', note: '' },
      ],
      milestones: [
        { id: 'm1', type: 'submitted', date: '2026-12-27', reference: 'REC-1', note: '' },
      ],
      checkedItemIds: ['pis-purpose'],
    });
    expect(payload.containsParticipantData).toBe(false);
    expect(payload.institution.officialPolicyUrl).toBeNull();
    expect(payload.applicationReference).toContain('REDACTED');
    expect(payload.documentVersions).toHaveLength(1);
    expect(payload.milestones).toHaveLength(1);
  });

  it('handles async source loader modes cleanly', async () => {
    await expect(loadEthicsSourceBundle({ mode: 'error' })).rejects.toThrow();
    expect((await loadEthicsSourceBundle({ mode: 'empty' })).status).toBe('empty');
    expect((await loadEthicsSourceBundle({ mode: 'stale' })).status).toBe('stale');
    expect((await loadEthicsSourceBundle({ mode: 'unavailable' })).status).toBe('unavailable');
    expect((await loadEthicsSourceBundle({ mode: 'default' })).status).toBe('ready');
  });

  it('persists non-sensitive workspace data locally and blocks sensitive strings (skipping internal IDs)', () => {
    clearLocalState('unit_test');
    const okRes = saveLocalState('unit_test', {
      applicationReference: 'IEC-2026-009',
      documentVersions: [
        { id: 'doc-1766812345678', docType: 'protocol', versionName: 'Protocol v1.0', versionDate: '2026-12-27' },
      ],
    });
    expect(okRes.ok).toBe(true);
    expect(okRes.blockedByPrivacy).toBe(false);
    expect(loadLocalState('unit_test').state.applicationReference).toBe('IEC-2026-009');

    const blockedRes = saveLocalState('unit_test', {
      applicationReference: 'patient name Alice',
    });
    expect(blockedRes.ok).toBe(false);
    expect(blockedRes.blockedByPrivacy).toBe(true);
    expect(blockedRes.findings.length).toBeGreaterThan(0);
    clearLocalState('unit_test');
  });
});
