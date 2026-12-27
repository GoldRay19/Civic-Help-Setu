import { describe, expect, it } from 'vitest';
import {
  LEGAL_NEUTRALITY_DISCLAIMER,
  MAX_CUSTOM_TEXT_LENGTH,
  auditAnnexuresAndLinks,
  auditSingleUrl,
  buildAccessibleComparisonReport,
  compareDocuments,
  computeWordDiff,
  detectOcrAmbiguities,
  detectSensitivePii,
  extractAnnexureReferences,
  formatUtcTimestamp,
  getAvailableFilterOptions,
  linkProjectDocuments,
  parseCustomExtract,
  sanitizeOfficialUrl,
} from './compareEngine';
import { SAMPLE_DOCUMENTS, SAMPLE_ISSUES, SAMPLE_PROJECTS } from './sampleCatalog';

const getDoc = (id) => SAMPLE_DOCUMENTS.find((d) => d.id === id);
const getProject = (id) => SAMPLE_PROJECTS.find((p) => p.id === id);

describe('sanitizeOfficialUrl & auditSingleUrl', () => {
  it('allows clean https/http URLs and blocks javascript, data, ftp, control chars, and embedded credentials', () => {
    expect(sanitizeOfficialUrl('https://records.env-board.example/doc.pdf')).toBe(
      'https://records.env-board.example/doc.pdf',
    );
    expect(sanitizeOfficialUrl('http://mirror.env-board.example/doc.pdf')).toBe(
      'http://mirror.env-board.example/doc.pdf',
    );
    expect(sanitizeOfficialUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeOfficialUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeOfficialUrl('https://user:pass@records.env-board.example/doc.pdf')).toBeNull();
    expect(sanitizeOfficialUrl('https://records.env-board.example/\tdoc.pdf')).toBeNull();
    expect(sanitizeOfficialUrl('not-a-url')).toBeNull();
    expect(sanitizeOfficialUrl('')).toBeNull();
  });

  it('flags insecure HTTP and stale checks locally via auditSingleUrl', () => {
    const httpAudit = auditSingleUrl('http://mirror.env-board.example/report.pdf', {
      lastChecked: '2026-01-01T00:00:00Z',
      referenceDate: '2026-12-26',
    });
    expect(httpAudit.status).toBe('insecure_http');
    expect(httpAudit.staleCheck).toBe(true);

    const jsAudit = auditSingleUrl('javascript:alert(1)');
    expect(jsAudit.status).toBe('invalid_url');
    expect(jsAudit.safeUrl).toBeNull();
  });
});

describe('similarly named projects, strict linking, and filtering', () => {
  it('keeps similarly named projects separate and emits a disambiguation warning', () => {
    const result = linkProjectDocuments(SAMPLE_PROJECTS, SAMPLE_DOCUMENTS);
    const p1Group = result.groups.find((g) => g.project.id === 'proj-vindhya-textile-p1');
    const p2Group = result.groups.find((g) => g.project.id === 'proj-vindhya-textile-p2');

    expect(p1Group.documents.every((d) => d.projectId === 'proj-vindhya-textile-p1')).toBe(true);
    expect(p2Group.documents.every((d) => d.projectId === 'proj-vindhya-textile-p2')).toBe(true);
    expect(p1Group.documents.length).toBe(6);
    expect(p2Group.documents.length).toBe(2);

    const warning = result.namesakeWarnings.find(
      (w) =>
        w.projectA.id === 'proj-vindhya-textile-p1' &&
        w.projectB.id === 'proj-vindhya-textile-p2',
    );
    expect(warning).toBeTruthy();
    expect(warning.message).toContain('same location');
    expect(warning.message).toContain('different authority');
    expect(warning.message).toContain('different docket number');
  });

  it('holds out mismatched authority, location, or docket documents and flags orphan/lineage gaps', () => {
    const p1 = getProject('proj-vindhya-textile-p1');
    const mismatchAuth = {
      ...getDoc('doc-p1-notice-final'),
      id: 'doc-mismatch-auth',
      authority: 'Different Regional Board',
    };
    const mismatchDocket = {
      ...getDoc('doc-p1-notice-final'),
      id: 'doc-mismatch-docket',
      provenance: {
        ...getDoc('doc-p1-notice-final').provenance,
        docketNumber: 'SPCB/OTHER/999',
      },
    };
    const orphanDoc = {
      ...getDoc('doc-p1-notice-final'),
      id: 'doc-orphan',
      projectId: 'proj-nonexistent',
    };
    const brokenLineageDoc = {
      ...getDoc('doc-p1-notice-final'),
      supersedes: 'doc-missing-predecessor',
    };

    const result = linkProjectDocuments(
      [p1],
      [mismatchAuth, mismatchDocket, orphanDoc, brokenLineageDoc],
    );
    expect(result.groups[0].documents).toHaveLength(1);
    expect(result.groups[0].mismatchedProjectDocs).toHaveLength(2);
    expect(result.groups[0].mismatchedProjectDocs[0].mismatchReasons).toContain('authority mismatch');
    expect(result.groups[0].mismatchedProjectDocs[1].mismatchReasons).toContain('docket number mismatch');
    expect(result.orphanDocuments.map((d) => d.id)).toEqual(['doc-orphan']);
    expect(result.groups[0].lineageWarnings[0]).toContain('doc-missing-predecessor');
  });

  it('filters by authority, location, type, lifecycle, and publication date range and sorts safely', () => {
    const opts = getAvailableFilterOptions(SAMPLE_PROJECTS, SAMPLE_DOCUMENTS);
    expect(opts.authorities.length).toBeGreaterThanOrEqual(3);
    expect(opts.locations.length).toBeGreaterThanOrEqual(2);

    const byDate = linkProjectDocuments(SAMPLE_PROJECTS, SAMPLE_DOCUMENTS, {
      filterAuthority: 'State Pollution Control Board – Central Zone',
      filterLocation: 'Dhar District, Madhya Pradesh',
      filterDateFrom: '2026-04-01',
      filterDateTo: '2026-08-01',
      sortOrder: 'desc',
    });
    const p1Docs = byDate.groups.find((g) => g.project.id === 'proj-vindhya-textile-p1').documents;
    expect(p1Docs.map((d) => d.id)).toEqual(['doc-p1-consent-amend', 'doc-p1-consent-orig']);

    const byTypeLife = linkProjectDocuments(SAMPLE_PROJECTS, SAMPLE_DOCUMENTS, {
      filterType: 'consent_order',
      filterLifecycle: 'amended',
    });
    const p1Group = byTypeLife.groups.find((g) => g.project.id === 'proj-vindhya-textile-p1');
    expect(p1Group.documents.map((d) => d.id)).toEqual(['doc-p1-consent-amend']);
  });
});

describe('reordered pages, renumbered conditions, and amended conditions comparison', () => {
  it('recognizes reordered pages as moved / moved_modified and preserves source references & provenance', () => {
    const orig = getDoc('doc-p1-consent-orig');
    const amend = getDoc('doc-p1-consent-amend');
    const result = compareDocuments(orig, amend);

    expect(result.disclaimer).toBe(LEGAL_NEUTRALITY_DISCLAIMER);
    expect(result.warnings.some((w) => w.includes('Superseded'))).toBe(true);
    expect(result.plainLanguageSummary).toContain('do not prove legal compliance or non-compliance');

    const airCond = result.comparisons.find((c) => c.key === 'COND-AIR');
    expect(airCond.status).toBe('moved');
    expect(airCond.reordered).toBe(true);
    expect(airCond.baseRef.page).toBe(4);
    expect(airCond.baseRef.publicationDate).toBe('2026-04-02');
    expect(airCond.baseRef.docketNumber).toBe('SPCB/CZ/PH-2026/104');
    expect(airCond.targetRef.page).toBe(2);

    const gwCond = result.comparisons.find((c) => c.key === 'COND-GW');
    expect(gwCond.status).toBe('moved_modified');
    expect(gwCond.numericChanged).toBe(true);
    expect(gwCond.baseRef.page).toBe(5);
    expect(gwCond.targetRef.page).toBe(3);

    const effluent = result.comparisons.find((c) => c.key === 'COND-EFFLUENT');
    expect(effluent.status).toBe('moved_modified');
    expect(effluent.numericChanged).toBe(true);
    expect(effluent.wordDiff.some((p) => p.type === 'removed' && p.value.includes('50'))).toBe(true);
    expect(effluent.wordDiff.some((p) => p.type === 'added' && p.value.includes('30'))).toBe(true);

    const greenbelt = result.comparisons.find((c) => c.key === 'COND-GREENBELT');
    expect(greenbelt.status).toBe('modified');
    expect(greenbelt.reordered).toBe(false);

    const scope = result.comparisons.find((c) => c.key === 'SEC-SCOPE');
    expect(scope.status).toBe('unchanged');

    expect(result.comparisons.find((c) => c.key === 'COND-GRIEVANCE').status).toBe('added');
    expect(result.comparisons.find((c) => c.key === 'COND-TEMP').status).toBe('removed');

    expect(result.counts).toMatchObject({
      unchanged: 1,
      modified: 1,
      moved: 1,
      moved_modified: 2,
      added: 1,
      removed: 1,
    });
  });

  it('aligns renumbered conditions and duplicate section keys without false removed + added', () => {
    const docA = {
      id: 'doc-a',
      title: 'Order A',
      version: 'v1',
      lifecycleStatus: 'superseded',
      publicationDate: '2026-01-01',
      sections: [
        {
          id: 'COND-C-3',
          heading: 'Condition C-3: Ambient Air Monitoring',
          page: 4,
          text: 'Install two continuous ambient air quality monitoring stations near the perimeter.',
        },
        {
          id: 'SEC-NOTE',
          heading: 'Note',
          page: 5,
          text: 'Keep calibration records on site.',
        },
        {
          id: 'SEC-NOTE',
          heading: 'Note',
          page: 6,
          text: 'Publish quarterly stack summary.',
        },
      ],
    };
    const docB = {
      id: 'doc-b',
      title: 'Order B',
      version: 'v2',
      lifecycleStatus: 'amended',
      publicationDate: '2026-03-01',
      sections: [
        {
          id: 'COND-C-2',
          heading: 'Condition C-2: Ambient Air Monitoring',
          page: 2,
          text: 'Install two continuous ambient air quality monitoring stations near the perimeter.',
        },
        {
          id: 'SEC-NOTE',
          heading: 'Note',
          page: 5,
          text: 'Keep calibration records on site.',
        },
        {
          id: 'SEC-NOTE',
          heading: 'Note',
          page: 7,
          text: 'Publish quarterly stack summary.',
        },
      ],
    };

    const result = compareDocuments(docA, docB);
    expect(result.counts.added).toBe(0);
    expect(result.counts.removed).toBe(0);
    const renumbered = result.comparisons.find((c) => c.key === 'COND-C-3');
    expect(renumbered.status).toBe('moved');
    expect(renumbered.renumbered).toBe(true);
    expect(renumbered.reviewPrompt).toContain('Renumbered');
  });

  it('warns when comparing documents from different project IDs', () => {
    const result = compareDocuments(
      getDoc('doc-p1-notice-final'),
      getDoc('doc-p2-notice-final'),
    );
    expect(result.warnings.some((w) => w.includes('DIFFERENT project IDs'))).toBe(true);
  });

  it('computes clean word diffs for amended wording', () => {
    const diff = computeWordDiff('shall not exceed 50 mg/L', 'shall not exceed 30 mg/L');
    expect(diff).toEqual([
      { type: 'equal', value: 'shall not exceed' },
      { type: 'removed', value: '50' },
      { type: 'added', value: '30' },
      { type: 'equal', value: 'mg/L' },
    ]);
  });
});

describe('scanned PDFs and OCR uncertainty labeling', () => {
  it('flags OCR uncertainty and suspected OCR-lookalike differences without inferring non-compliance', () => {
    const amend = getDoc('doc-p1-consent-amend');
    const q3Scan = getDoc('doc-p1-compliance-q3');
    const result = compareDocuments(amend, q3Scan);

    expect(result.counts.ocrFlagged).toBeGreaterThanOrEqual(2);
    expect(result.warnings.some((w) => w.includes('OCR uncertainty detected'))).toBe(true);
    expect(result.warnings.some((w) => w.includes('Draft'))).toBe(true);

    const effluent = result.comparisons.find((c) => c.key === 'COND-EFFLUENT');
    expect(effluent.ocrUncertain).toBe(true);
    expect(effluent.ocrNotes.some((n) => n.includes('3O mg/L'))).toBe(true);
    expect(effluent.reviewPrompt.toLowerCase()).toContain('ocr');
    expect(effluent.reviewPrompt.toLowerCase()).not.toContain('non-compliant');

    // Pure 0/O or 1/l OCR lookalike difference between digital and scanned copy
    const digitalDoc = {
      id: 'dig-1',
      title: 'Digital Order',
      version: 'v1',
      lifecycleStatus: 'final',
      publicationDate: '2026-06-01',
      sourceFormat: 'digital_pdf',
      sections: [{ id: 'COND-1', heading: 'Effluent', page: 1, text: 'Limit 30 mg/L at pH 7.1.' }],
    };
    const scanDoc = {
      id: 'scan-1',
      title: 'Scanned Report',
      version: 'v1-scan',
      lifecycleStatus: 'draft',
      publicationDate: '2026-07-01',
      sourceFormat: 'scanned_pdf',
      ocr: { applied: true, confidence: 0.72, uncertainPages: [1], uncertainSpans: [] },
      sections: [{ id: 'COND-1', heading: 'Effluent', page: 1, text: 'Limit 3O mg/L at pH 7.l.' }],
    };
    const ocrDiff = compareDocuments(digitalDoc, scanDoc);
    expect(ocrDiff.counts.ocrOnlySuspected).toBe(1);
    expect(ocrDiff.comparisons[0].ocrOnlySuspected).toBe(true);
    expect(ocrDiff.comparisons[0].reviewPrompt).toContain('OCR character confusion');
  });

  it('detects mixed digit/letter OCR ambiguities and unreadable glyph markers in raw text', () => {
    const hits = detectOcrAmbiguities(
      'Limit is 4O mg/L at pH 7.l5 within l20 m, flow 1,O00 KLD, marker [illegible] and \uFFFD.',
    );
    const tokens = hits.map((h) => h.token);
    expect(tokens).toContain('4O');
    expect(tokens).toContain('7.l5');
    expect(tokens).toContain('l20');
    expect(tokens).toContain('1,O00');
    expect(tokens).toContain('[illegible]');
    expect(tokens).toContain('\uFFFD');
  });
});

describe('missing annexures, broken links, privacy guards, and accessible summary', () => {
  it('flags missing referenced annexures from metadata and inline text', () => {
    const project = getProject('proj-vindhya-textile-p1');
    const docs = SAMPLE_DOCUMENTS.filter((d) => d.projectId === project.id);
    const audit = auditAnnexuresAndLinks(project, docs);

    const missingCodes = audit.missingAnnexures.map((a) => a.code);
    expect(missingCodes).toContain('Annexure III');
    expect(missingCodes).toContain('Annexure V');
    expect(missingCodes).toContain('Annexure VI');
    expect(missingCodes).not.toContain('Annexure I');
    expect(missingCodes).not.toContain('Annexure II');
    expect(missingCodes).not.toContain('Annexure IV');
  });

  it('extracts inline annexure/appendix/schedule/exhibit citations including hyphens and Annex abbreviations', () => {
    const refs = extractAnnexureReferences({
      referencedAnnexures: [],
      sections: [
        {
          id: 'SEC-1',
          heading: 'Monitoring',
          page: 3,
          text: 'Refer to Appendix B, Schedule-II, Exhibit 4, and Annex. C while ignoring Schedule a meeting.',
        },
      ],
    });
    expect(refs.map((r) => r.code)).toEqual([
      'Appendix B',
      'Schedule II',
      'Exhibit 4',
      'Annexure C',
    ]);
    expect(refs.every((r) => r.source === 'inline_text')).toBe(true);
  });

  it('flags broken, unreachable, insecure HTTP, and unsafe invalid URLs including provenance URLs', () => {
    const p1 = getProject('proj-vindhya-textile-p1');
    const p1Audit = auditAnnexuresAndLinks(
      p1,
      SAMPLE_DOCUMENTS.filter((d) => d.projectId === p1.id),
    );
    const statuses = p1Audit.linkIssues.map((l) => l.status);
    expect(statuses).toContain('broken');
    expect(statuses).toContain('unreachable');
    expect(statuses).toContain('insecure_http');

    const p3 = getProject('proj-kaveri-wtp-east');
    const p3Audit = auditAnnexuresAndLinks(
      p3,
      SAMPLE_DOCUMENTS.filter((d) => d.projectId === p3.id),
    );
    const invalid = p3Audit.linkIssues.find((l) => l.status === 'invalid_url');
    expect(invalid).toBeTruthy();
    expect(invalid.safeUrl).toBeNull();
    expect(p3Audit.missingAnnexures.map((m) => m.code)).toContain('Annexure B');
  });

  it('detects sensitive PII patterns and produces an accessible plain-text report with original URLs', () => {
    const pii = detectSensitivePii('Contact citizen@example.org or 9876543210, Aadhaar 1234 5678 9012');
    expect(pii.map((p) => p.key)).toEqual(['email', 'phone', 'aadhaar']);

    const project = getProject('proj-vindhya-textile-p1');
    const docs = SAMPLE_DOCUMENTS.filter((d) => d.projectId === project.id);
    const cmp = compareDocuments(getDoc('doc-p1-consent-orig'), getDoc('doc-p1-consent-amend'));
    const audit = auditAnnexuresAndLinks(project, docs);
    const report = buildAccessibleComparisonReport({
      project,
      comparison: cmp,
      audit,
      issues: SAMPLE_ISSUES.filter((i) => i.projectId === project.id),
    });

    expect(report).toContain(LEGAL_NEUTRALITY_DISCLAIMER);
    expect(report).toContain('https://records.env-board.example/dhar/p1/cte-104-v1.pdf');
    expect(report).toContain('https://records.env-board.example/dhar/p1/cte-104-v2-amended.pdf');
    expect(report).toContain('MISSING ANNEXURES');
    expect(report).toContain('ISS-001');
  });

  it('formats timestamps safely and rejects invalid timestamp strings', () => {
    expect(formatUtcTimestamp('2026-04-03T07:05:00Z')).toBe('2026-04-03 07:05:00 UTC');
    expect(formatUtcTimestamp('Not provided')).toBe('Not provided');
    expect(formatUtcTimestamp('garbage-date')).toBe('Invalid / unverified timestamp');
  });
});

describe('custom redacted extract parser', () => {
  it('parses PAGE markers, Condition headers, and numbered headings across reordered pages', () => {
    const docA = parseCustomExtract(
      'PAGE 1\nCondition C-1: Effluent\nMax TSS 50 mg/L.\nPAGE 2\nCondition C-2: Air\nInstall 2 stations.',
      { id: 'A', version: 'v1', publicationDate: '2026-03-01' },
    );
    const docB = parseCustomExtract(
      'PAGE 1\nCondition C-2: Air\nInstall 2 stations.\nPAGE 3\nCondition C-1: Effluent\nMax TSS 3O mg/L.',
      { id: 'B', version: 'v2', isScanned: true, ocrConfidence: 0.65, publicationDate: '2026-06-01' },
    );
    const result = compareDocuments(docA, docB);
    expect(result.comparisons.find((c) => c.key === 'CONDITION-C-2').status).toBe('moved');
    const c1 = result.comparisons.find((c) => c.key === 'CONDITION-C-1');
    expect(c1.status).toBe('moved_modified');
    expect(c1.ocrUncertain).toBe(true);
    expect(c1.baseRef.page).toBe(1);
    expect(c1.targetRef.page).toBe(3);

    const numberedA = parseCustomExtract(
      'PAGE 1\n1. Effluent Discharge\nMax 50 mg/L.\nPAGE 2\n2. Air Monitoring\nTwo stations.',
    );
    const numberedB = parseCustomExtract(
      'PAGE 1\n2. Air Monitoring\nTwo stations.\nPAGE 2\n1. Effluent Discharge\nMax 30 mg/L.',
    );
    const numCmp = compareDocuments(numberedA, numberedB);
    expect(numCmp.counts.moved).toBe(1);
    expect(numCmp.counts.moved_modified).toBe(1);
  });

  it('caps parsed custom input at MAX_CUSTOM_TEXT_LENGTH', () => {
    const parsed = parseCustomExtract('x'.repeat(MAX_CUSTOM_TEXT_LENGTH + 500));
    expect(parsed.sections[0].text.length).toBe(MAX_CUSTOM_TEXT_LENGTH);
  });
});
