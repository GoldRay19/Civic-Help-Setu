import { describe, expect, it } from 'vitest';
import {
  APPLICATION_STAGES,
  DOCUMENT_CATALOG,
  GUIDE_METADATA,
  OFFICIAL_SOURCES,
  STATE_CONFIGS,
} from './catalog.js';
import {
  assessApplicationGuidance,
  buildClarificationDraft,
  buildPreparationSummary,
  computeChecklistProgress,
  detectSensitiveInput,
  evaluateDeadlineNotice,
  evaluateSourceFreshness,
  filterDocuments,
  parseIsoDate,
  redactSensitiveText,
  resolveStateConfig,
  validateApplicationData,
  validateCustomSource,
} from './engine.js';
import {
  STORAGE_KEY,
  clearSessionDraft,
  createEmptyDraft,
  loadSessionDraft,
  normalizeDraft,
  saveSessionDraft,
} from './storage.js';

const AS_OF = GUIDE_METADATA.defaultAsOfDate;

describe('catalog integrity', () => {
  it('uses unique IDs and authoritative HTTPS URLs for all available official sources', () => {
    const ids = OFFICIAL_SOURCES.map((src) => src.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const src of OFFICIAL_SOURCES) {
      expect(src.title.trim().length).toBeGreaterThan(0);
      expect(src.authority.trim().length).toBeGreaterThan(0);
      expect(src.jurisdiction.trim().length).toBeGreaterThan(0);

      if (src.availability === 'unavailable') {
        expect(src.url).toBe('');
      } else {
        const parsed = new URL(src.url);
        expect(parsed.protocol).toBe('https:');
        expect(
          /\.(gov|nic)\.in$/.test(parsed.hostname) || parsed.hostname === 'cms.rbi.org.in'
        ).toBe(true);
      }

      if (src.lastVerifiedDate !== null) {
        expect(parseIsoDate(src.lastVerifiedDate)).not.toBeNull();
      }
    }
  });

  it('references only known source IDs in every state config', () => {
    const sourceIdSet = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const cfg of STATE_CONFIGS) {
      expect(sourceIdSet.has(cfg.primarySourceId)).toBe(true);
      expect(sourceIdSet.has(cfg.grievanceSourceId)).toBe(true);
      expect(sourceIdSet.has(cfg.deadlineNotice.sourceId)).toBe(true);
      for (const id of cfg.sourceIds) {
        expect(sourceIdSet.has(id)).toBe(true);
      }
    }
  });
});

describe('date parsing and source freshness', () => {
  it('rejects malformed or rolled-over calendar dates', () => {
    expect(parseIsoDate('2026-12-30')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('30-12-2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
  });

  it('classifies current, stale, unverified, and unavailable sources accurately', () => {
    expect(
      evaluateSourceFreshness(
        { url: 'https://scholarships.gov.in/', lastVerifiedDate: '2026-12-01', availability: 'available' },
        AS_OF
      )
    ).toBe('current');

    expect(
      evaluateSourceFreshness(
        { url: 'https://scholarship.up.gov.in/', lastVerifiedDate: '2026-04-10', availability: 'available' },
        AS_OF
      )
    ).toBe('stale');

    expect(
      evaluateSourceFreshness(
        { url: 'https://telanganaepass.cgg.gov.in/', lastVerifiedDate: null, availability: 'unverified' },
        AS_OF
      )
    ).toBe('unverified');

    expect(
      evaluateSourceFreshness(
        { url: 'https://scholarships.gov.in/', lastVerifiedDate: '2027-01-10', availability: 'available' },
        AS_OF
      )
    ).toBe('unverified');

    expect(
      evaluateSourceFreshness({ url: '', lastVerifiedDate: '2026-12-30', availability: 'unavailable' }, AS_OF)
    ).toBe('unavailable');

    expect(
      evaluateSourceFreshness(
        { url: 'javascript:alert(1)', lastVerifiedDate: '2026-12-30', availability: 'available' },
        AS_OF
      )
    ).toBe('unavailable');
  });
});

describe('state config fallback and incomplete application validation', () => {
  it('falls back to OTHER for unknown jurisdiction codes', () => {
    const resolved = resolveStateConfig('ZZ');
    expect(resolved.usedFallback).toBe(true);
    expect(resolved.config.code).toBe('OTHER');
  });

  it('flags missing required fields for incomplete application data', () => {
    const result = validateApplicationData({ stateCode: '', stageId: '' }, AS_OF);
    expect(result.valid).toBe(false);
    expect(result.isIncomplete).toBe(true);
    expect(result.errors.stateCode).toBeTruthy();
    expect(result.errors.stageId).toBeTruthy();
  });

  it('warns on missing submission date for submitted stages without blocking guidance', () => {
    const result = validateApplicationData(
      { stateCode: 'CENTRAL', stageId: 'submitted_pending_institute', submissionDate: '' },
      AS_OF
    );
    expect(result.valid).toBe(true);
    expect(result.isIncomplete).toBe(true);
    expect(result.warnings.some((w) => /submission date/i.test(w))).toBe(true);
  });

  it('rejects invalid and future submission dates and invalid cutoff dates', () => {
    const result = validateApplicationData(
      {
        stateCode: 'MH',
        stageId: 'submitted_pending_institute',
        submissionDate: '2027-05-01',
        portalCutoffDate: '2026-02-30',
      },
      AS_OF
    );
    expect(result.valid).toBe(false);
    expect(result.errors.submissionDate).toMatch(/future/i);
    expect(result.errors.portalCutoffDate).toMatch(/valid/i);
  });

  it('rejects sensitive identifiers placed inside maskedRef', () => {
    const result = validateApplicationData(
      { stateCode: 'CENTRAL', stageId: 'draft_registration', maskedRef: '1234 5678 9012' },
      AS_OF
    );
    expect(result.valid).toBe(false);
    expect(result.errors.maskedRef).toMatch(/real identifiers/i);
  });
});

describe('sensitive-data detection and redaction', () => {
  it('detects Aadhaar-like, PAN, IFSC, email, mobile, and OTP strings without flagging ISO dates', () => {
    expect(detectSensitiveInput('Submitted on 2026-12-30 at 14:30')).toEqual([]);
    expect(detectSensitiveInput('Aadhaar 1234 5678 9012')).toContain(
      'Possible 12-digit Aadhaar-like number'
    );
    expect(detectSensitiveInput('PAN ABCDE1234F')).toContain('Possible PAN identifier');
    expect(detectSensitiveInput('IFSC SBIN0001234')).toContain('Possible bank IFSC code');
    expect(detectSensitiveInput('mail student@example.org')).toContain('Possible email address');
    expect(detectSensitiveInput('OTP is 482910')).toContain(
      'Possible credential term (OTP / password / PIN)'
    );
    expect(detectSensitiveInput('Call 9876543210')).toContain('Possible mobile phone number');
  });

  it('redacts sensitive patterns from text outputs', () => {
    const redacted = redactSensitiveText(
      'Ref 1234 5678 9012 PAN ABCDE1234F IFSC SBIN0001234 otp: 123456 user@example.org'
    );
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('123456');
    expect(redacted).not.toContain('user@example.org');
    expect(redacted).toContain('[REDACTED-NUMBER]');
    expect(redacted).toContain('[REDACTED-ID]');
    expect(redacted).toContain('[REDACTED-IFSC]');
    expect(redacted).toContain('[REDACTED-EMAIL]');
  });
});

describe('deadline notices, documents, and custom source validation', () => {
  it('classifies user-entered cutoff dates as expired, due today, urgent, upcoming, or invalid', () => {
    const cfg = resolveStateConfig('CENTRAL').config;
    expect(evaluateDeadlineNotice(cfg, '2026-12-20', AS_OF).userCutoff.status).toBe('expired');
    expect(evaluateDeadlineNotice(cfg, '2026-12-30', AS_OF).userCutoff.status).toBe('due_today');
    expect(evaluateDeadlineNotice(cfg, '2027-01-04', AS_OF).userCutoff.status).toBe('urgent');
    expect(evaluateDeadlineNotice(cfg, '2027-01-20', AS_OF).userCutoff.status).toBe('upcoming');
    expect(evaluateDeadlineNotice(cfg, '2026-13-01', AS_OF).userCutoff.status).toBe('invalid');
  });

  it('filters documents and computes checklist progress accurately', () => {
    const statuses = {
      'doc-bonafide': 'ready',
      'doc-income': 'missing',
      'doc-fee-receipt': 'needs_correction',
      'doc-disability': 'not_applicable',
    };
    const progress = computeChecklistProgress(DOCUMENT_CATALOG, statuses);
    expect(progress.ready).toBe(1);
    expect(progress.missing).toBe(1);
    expect(progress.needs_correction).toBe(1);
    expect(progress.not_applicable).toBe(1);
    expect(progress.addressed).toBe(2);

    const missingOnly = filterDocuments(DOCUMENT_CATALOG, { status: 'missing' }, statuses);
    expect(missingOnly.map((d) => d.id)).toEqual(['doc-income']);

    const byQuery = filterDocuments(DOCUMENT_CATALOG, { query: 'bonafide' }, statuses);
    expect(byQuery.map((d) => d.id)).toEqual(['doc-bonafide']);
  });

  it('validates custom official sources strictly (HTTPS only, non-future date, no sensitive text)', () => {
    expect(
      validateCustomSource(
        {
          title: 'State circular',
          authority: 'State Dept',
          jurisdiction: 'State of Odisha',
          url: 'http://scholarship.odisha.gov.in/',
          lastVerifiedDate: '2026-12-20',
        },
        AS_OF
      ).valid
    ).toBe(false);

    expect(
      validateCustomSource(
        {
          title: 'Future notice',
          authority: 'State Dept',
          jurisdiction: 'State of Odisha',
          url: 'https://scholarship.odisha.gov.in/',
          lastVerifiedDate: '2027-01-15',
        },
        AS_OF
      ).valid
    ).toBe(false);

    expect(
      validateCustomSource(
        {
          title: 'Valid circular',
          authority: 'Dept of Higher Education',
          jurisdiction: 'State of Odisha',
          url: 'https://scholarship.odisha.gov.in/',
          lastVerifiedDate: '2026-12-28',
        },
        AS_OF
      ).valid
    ).toBe(true);
  });
});

describe('guidance assessment, drafts, summaries, and storage resilience', () => {
  it('falls back to unknown stage and exposes missing/correction docs in summary and draft', () => {
    const input = {
      stateCode: 'UP',
      stageId: '',
      submissionDate: '',
      notes: 'Remember OTP 654321 and check portal',
      docStatuses: {
        'doc-income': 'missing',
        'doc-previous-marksheet': 'needs_correction',
      },
    };
    const assessment = assessApplicationGuidance(input, AS_OF);
    expect(assessment.stage.id).toBe('unknown_incomplete');
    expect(assessment.stageResolvedFromFallback).toBe(true);
    expect(assessment.primaryFreshness).toBe('stale');

    const draft = buildClarificationDraft({
      stateConfig: assessment.stateConfig,
      stage: APPLICATION_STAGES.find((s) => s.id === 'defective_or_suspect'),
      maskedRef: 'APP-1234 5678 9012',
      issueSummary: 'Portal says suspect data; email test@example.org',
      missingDocs: assessment.missingDocs,
      correctionDocs: assessment.correctionDocs,
    });
    expect(draft.hadRedactions).toBe(true);
    expect(draft.text).not.toContain('1234 5678 9012');
    expect(draft.text).not.toContain('test@example.org');
    expect(draft.text).toContain('Missing: Valid Family Income Certificate');

    const summary = buildPreparationSummary({ input, assessment, asOfDate: AS_OF });
    expect(summary).toContain('https://scholarship.up.gov.in/');
    expect(summary).toContain('2026-04-10');
    expect(summary).toContain('cannot guarantee approval');
    expect(summary).not.toContain('654321');
  });

  it('handles blocked, unavailable, or corrupted session storage gracefully', () => {
    expect(loadSessionDraft(null).storageAvailable).toBe(false);

    const brokenStore = {
      getItem: () => '{bad json',
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
      removeItem: () => {
        throw new Error('Blocked');
      },
    };
    const loaded = loadSessionDraft(brokenStore);
    expect(loaded.storageAvailable).toBe(false);
    expect(loaded.warning).toMatch(/could not be read/i);
    expect(saveSessionDraft(createEmptyDraft(), brokenStore).saved).toBe(false);
    expect(clearSessionDraft(brokenStore).cleared).toBe(false);

    const mem = new Map();
    const okStore = {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, v),
      removeItem: (k) => mem.delete(k),
    };
    expect(saveSessionDraft({ stateCode: 'KA', stageId: 'rejected' }, okStore).saved).toBe(true);
    expect(JSON.parse(mem.get(STORAGE_KEY)).stateCode).toBe('KA');
    expect(normalizeDraft('bad').stateCode).toBe('CENTRAL');
    expect(clearSessionDraft(okStore).cleared).toBe(true);
  });
});
