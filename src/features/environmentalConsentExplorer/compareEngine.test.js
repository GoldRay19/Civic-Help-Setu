import { describe, expect, it } from 'vitest';
import {
  LEGAL_NEUTRALITY_DISCLAIMER,
  MAX_CUSTOM_TEXT_LENGTH,
  auditAnnexuresAndLinks,
  compareDocuments,
  computeWordDiff,
  detectOcrAmbiguities,
  extractAnnexureReferences,
  linkProjectDocuments,
  parseCustomExtract,
  sanitizeOfficialUrl,
} from './compareEngine';
import { SAMPLE_DOCUMENTS, SAMPLE_PROJECTS } from './sampleCatalog';

const getDoc = (id) => SAMPLE_DOCUMENTS.find((d) => d.id === id);
const getProject = (id) => SAMPLE_PROJECTS.find((p) => p.id === id);

describe('sanitizeOfficialUrl', () => {
  it('allows https and http URLs and blocks javascript/data/invalid URLs', () => {
    expect(sanitizeOfficialUrl('https://records.env-board.example/doc.pdf')).toBe(
      'https://records.env-board.example/doc.pdf',
    );
    expect(sanitizeOfficialUrl('http://mirror.env-board.example/doc.pdf')).toBe(
      'http://mirror.env-board.example/doc.pdf',
    );
    expect(sanitizeOfficialUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeOfficialUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeOfficialUrl('not-a-url')).toBeNull();
    expect(sanitizeOfficialUrl('')).toBeNull();
  });
});

describe('similarly named projects and strict linking', () => {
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

  it('does not link a document whose authority differs from the project canonical record', () => {
    const fakeMismatchDoc = {
      ...getDoc('doc-p1-notice-final'),
      id: 'doc-mismatch-auth',
      authority: 'Different Regional Board',
    };
    const result = linkProjectDocuments(
      [getProject('proj-vindhya-textile-p1')],
      [fakeMismatchDoc],
    );
    expect(result.groups[0].documents).toHaveLength(0);
    expect(result.groups[0].mismatchedProjectDocs).toHaveLength(1);
  });

  it('filters linked documents by type and lifecycle status', () => {
    const result = linkProjectDocuments(SAMPLE_PROJECTS, SAMPLE_DOCUMENTS, {
      filterType: 'consent_order',
      filterLifecycle: 'amended',
    });
    const p1Group = result.groups.find((g) => g.project.id === 'proj-vindhya-textile-p1');
    expect(p1Group.documents.map((d) => d.id)).toEqual(['doc-p1-consent-amend']);
  });
});

describe('reordered pages and amended conditions comparison', () => {
  it('recognizes reordered pages as moved / moved_modified and preserves source page references', () => {
    const orig = getDoc('doc-p1-consent-orig');
    const amend = getDoc('doc-p1-consent-amend');
    const result = compareDocuments(orig, amend);

    expect(result.disclaimer).toBe(LEGAL_NEUTRALITY_DISCLAIMER);
    expect(result.warnings.some((w) => w.includes('Superseded'))).toBe(true);
    expect(result.plainLanguageSummary).toContain('do not prove legal compliance or non-compliance');

    // C-3 moved from p.4 to p.2 with identical wording -> moved (NOT removed + added)
    const airCond = result.comparisons.find((c) => c.key === 'COND-AIR');
    expect(airCond.status).toBe('moved');
    expect(airCond.reordered).toBe(true);
    expect(airCond.baseRef.page).toBe(4);
    expect(airCond.targetRef.page).toBe(2);

    // C-4 moved from p.5 to p.3 AND changed from 4 to 6 piezometers -> moved_modified
    const gwCond = result.comparisons.find((c) => c.key === 'COND-GW');
    expect(gwCond.status).toBe('moved_modified');
    expect(gwCond.numericChanged).toBe(true);
    expect(gwCond.baseRef.page).toBe(5);
    expect(gwCond.targetRef.page).toBe(3);

    // C-1 moved from p.2 to p.4 with 50 mg/L -> 30 mg/L
    const effluent = result.comparisons.find((c) => c.key === 'COND-EFFLUENT');
    expect(effluent.status).toBe('moved_modified');
    expect(effluent.numericChanged).toBe(true);
    expect(effluent.wordDiff.some((p) => p.type === 'removed' && p.value.includes('50'))).toBe(true);
    expect(effluent.wordDiff.some((p) => p.type === 'added' && p.value.includes('30'))).toBe(true);

    // C-2 stayed on p.3 with edited wording -> modified
    const greenbelt = result.comparisons.find((c) => c.key === 'COND-GREENBELT');
    expect(greenbelt.status).toBe('modified');
    expect(greenbelt.reordered).toBe(false);

    // SEC-SCOPE unchanged on p.1
    const scope = result.comparisons.find((c) => c.key === 'SEC-SCOPE');
    expect(scope.status).toBe('unchanged');

    // C-5 added, C-TEMP removed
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
  it('flags OCR uncertainty on scanned compliance report comparisons and never treats them as proof', () => {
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
  });

  it('detects mixed digit/letter OCR ambiguities in raw text', () => {
    const hits = detectOcrAmbiguities('Limit is 4O mg/L at pH 7.l within l20 m.');
    const tokens = hits.map((h) => h.token);
    expect(tokens).toContain('4O');
    expect(tokens).toContain('7.l');
    expect(tokens).toContain('l20');
  });
});

describe('missing annexures and broken official links', () => {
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

  it('extracts inline annexure/appendix/schedule/exhibit citations even without metadata', () => {
    const refs = extractAnnexureReferences({
      referencedAnnexures: [],
      sections: [
        {
          id: 'SEC-1',
          heading: 'Monitoring',
          page: 3,
          text: 'Refer to Appendix B and Schedule II as well as Exhibit 4.',
        },
      ],
    });
    expect(refs.map((r) => r.code)).toEqual(['Appendix B', 'Schedule II', 'Exhibit 4']);
    expect(refs.every((r) => r.source === 'inline_text')).toBe(true);
  });

  it('flags broken, unreachable, insecure HTTP, and unsafe invalid URLs', () => {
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
  });
});

describe('custom redacted extract parser', () => {
  it('parses PAGE markers and headings to detect reordered pages and OCR flags', () => {
    const docA = parseCustomExtract(
      'PAGE 1\nCondition C-1: Effluent\nMax TSS 50 mg/L.\nPAGE 2\nCondition C-2: Air\nInstall 2 stations.',
      { id: 'A', version: 'v1' },
    );
    const docB = parseCustomExtract(
      'PAGE 1\nCondition C-2: Air\nInstall 2 stations.\nPAGE 3\nCondition C-1: Effluent\nMax TSS 3O mg/L.',
      { id: 'B', version: 'v2', isScanned: true, ocrConfidence: 0.65 },
    );
    const result = compareDocuments(docA, docB);
    expect(result.comparisons.find((c) => c.key === 'CONDITION-C-2').status).toBe('moved');
    const c1 = result.comparisons.find((c) => c.key === 'CONDITION-C-1');
    expect(c1.status).toBe('moved_modified');
    expect(c1.ocrUncertain).toBe(true);
    expect(c1.baseRef.page).toBe(1);
    expect(c1.targetRef.page).toBe(3);
  });

  it('caps parsed custom input at MAX_CUSTOM_TEXT_LENGTH', () => {
    const parsed = parseCustomExtract('x'.repeat(MAX_CUSTOM_TEXT_LENGTH + 500));
    expect(parsed.sections[0].text.length).toBe(MAX_CUSTOM_TEXT_LENGTH);
  });
});
