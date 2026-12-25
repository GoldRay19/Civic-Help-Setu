// Pure comparison, linking, OCR-uncertainty, annexure/link verification, and summary engine
// for the Public Environmental Consent Hearing Document Version and Compliance Comparison Explorer (#5485).
//
// IMPORTANT: Automated text differences NEVER prove legal compliance or non-compliance.

export const LEGAL_NEUTRALITY_DISCLAIMER =
  'Automated text differences, OCR flags, and missing annexure or link alerts are informational comparison aids only. They never prove legal compliance or non-compliance. Verify every finding against signed original records and seek qualified guidance where needed.';

export const MAX_CUSTOM_TEXT_LENGTH = 30000;

const ANNEXURE_REF_REGEX = /\b((?:Annexure|Appendix|Schedule|Exhibit)\s+(?:[IVXLCDM]+|\d+|[A-Z])\b)/gi;

/**
 * Only permit http(s) URLs. Returns null for javascript:, data:, relative garbage, or invalid URLs.
 */
export function sanitizeOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[–—-]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSectionKey(section) {
  if (section?.id && String(section.id).trim()) {
    return String(section.id).trim().toUpperCase();
  }
  return normalizeText(section?.heading || 'untitled');
}

function normalizeHeading(heading) {
  return normalizeText(heading || '');
}

function tokenizeWords(text) {
  return String(text || '')
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Longest-common-subsequence word diff for short/medium legal clauses.
 * Falls back cleanly to block-level before/after if inputs are unusually large.
 */
export function computeWordDiff(beforeText, afterText) {
  const a = tokenizeWords(beforeText);
  const b = tokenizeWords(afterText);
  if (a.length * b.length > 40000) {
    return [
      { type: 'removed', value: beforeText },
      { type: 'added', value: afterText },
    ];
  }
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }
  const raw = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ type: 'equal', value: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: 'removed', value: a[i] });
      i += 1;
    } else {
      raw.push({ type: 'added', value: b[j] });
      j += 1;
    }
  }
  while (i < m) {
    raw.push({ type: 'removed', value: a[i] });
    i += 1;
  }
  while (j < n) {
    raw.push({ type: 'added', value: b[j] });
    j += 1;
  }
  // Merge consecutive tokens of the same type for readable rendering.
  const merged = [];
  for (const token of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === token.type) {
      prev.value = `${prev.value} ${token.value}`;
    } else {
      merged.push({ ...token });
    }
  }
  return merged;
}

/**
 * Extract numeric/unit changes (e.g., "50 mg/L" -> "30 mg/L", "4" -> "6") for review prompts.
 */
function extractNumericTokens(text) {
  const regex = /\b\d+(?:[.,]\d+)?(?:\s*(?:mg\/L|ppm|%|days?|months?|years?|m|km|MLD|ha|saplings))?/gi;
  return [...String(text || '').matchAll(regex)].map((m) => m[0].trim());
}

/**
 * Detect OCR-like character ambiguity inside text spans (e.g., "4O", "3O", "7.l", "l20").
 */
export function detectOcrAmbiguities(text) {
  const hits = [];
  const pattern = /\b(?:\d+[OlI]\d*|[OlI]\d+|\d+\.[lI])\b/g;
  for (const match of String(text || '').matchAll(pattern)) {
    hits.push({
      token: match[0],
      reason: 'Mixed digit and look-alike letter ("O"/"0" or "l"/"I"/"1") — verify against scanned page.',
    });
  }
  return hits;
}

function shareSignificantPrefix(nameA, nameB) {
  const wordsA = normalizeText(nameA).split(' ').filter(Boolean);
  const wordsB = normalizeText(nameB).split(' ').filter(Boolean);
  if (wordsA.length < 2 || wordsB.length < 2) return false;
  let sharedPrefix = 0;
  const max = Math.min(wordsA.length, wordsB.length);
  for (let i = 0; i < max; i += 1) {
    if (wordsA[i] === wordsB[i]) sharedPrefix += 1;
    else break;
  }
  const overlap = wordsA.filter((w) => wordsB.includes(w)).length / Math.min(wordsA.length, wordsB.length);
  return sharedPrefix >= 2 || overlap >= 0.7;
}

/**
 * Link documents strictly by canonical projectId + authority + location.
 * Never auto-merge similarly named projects! Instead emit namesakeWarnings for human disambiguation.
 */
export function linkProjectDocuments(projects, documents, options = {}) {
  const { filterAuthority = '', filterLocation = '', filterType = '', filterLifecycle = '' } = options;
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const groups = projects.map((project) => {
    const linked = documents
      .filter(
        (doc) =>
          doc.projectId === project.id &&
          normalizeText(doc.authority) === normalizeText(project.authority) &&
          normalizeText(doc.location) === normalizeText(project.location),
      )
      .filter((doc) => (!filterAuthority ? true : doc.authority === filterAuthority))
      .filter((doc) => (!filterLocation ? true : doc.location === filterLocation))
      .filter((doc) => (!filterType ? true : doc.documentType === filterType))
      .filter((doc) => (!filterLifecycle ? true : doc.lifecycleStatus === filterLifecycle))
      .sort((a, b) => a.publicationDate.localeCompare(b.publicationDate));

    const mismatchedProjectDocs = documents.filter(
      (doc) =>
        doc.projectId === project.id &&
        (normalizeText(doc.authority) !== normalizeText(project.authority) ||
          normalizeText(doc.location) !== normalizeText(project.location)),
    );

    return {
      project,
      documents: linked,
      mismatchedProjectDocs,
    };
  });

  // Detect similarly named but distinct projects so UI warns users not to conflate them.
  const namesakeWarnings = [];
  for (let i = 0; i < projects.length; i += 1) {
    for (let j = i + 1; j < projects.length; j += 1) {
      const a = projects[i];
      const b = projects[j];
      if (a.id !== b.id && shareSignificantPrefix(a.name, b.name)) {
        const reasons = [];
        if (normalizeText(a.location) === normalizeText(b.location)) reasons.push('same location');
        if (normalizeText(a.authority) !== normalizeText(b.authority)) reasons.push('different authority');
        if (a.docketNumber !== b.docketNumber) reasons.push('different docket number');
        namesakeWarnings.push({
          id: `namesake-${a.id}-${b.id}`,
          projectA: { id: a.id, name: a.name, docketNumber: a.docketNumber, authority: a.authority },
          projectB: { id: b.id, name: b.name, docketNumber: b.docketNumber, authority: b.authority },
          message: `Similarly named projects kept separate (${reasons.join(', ')}). Confirm project ID and docket before linking records.`,
        });
      }
    }
  }

  // Flag orphan documents that cannot be strictly matched to any registered project.
  const orphanDocuments = documents.filter((doc) => !projectMap.has(doc.projectId));

  return { groups, namesakeWarnings, orphanDocuments };
}

/**
 * Extract annexure citations from both explicit metadata and inline section text.
 */
export function extractAnnexureReferences(doc) {
  const seen = new Map();
  for (const ref of doc.referencedAnnexures || []) {
    const key = normalizeText(ref.code);
    if (!seen.has(key)) {
      seen.set(key, {
        code: ref.code,
        label: ref.label || ref.code,
        page: ref.page ?? null,
        sectionId: ref.sectionId || null,
        source: 'metadata',
      });
    }
  }
  for (const section of doc.sections || []) {
    const matches = String(section.text || '').matchAll(ANNEXURE_REF_REGEX);
    for (const match of matches) {
      const code = match[1].replace(/\s+/g, ' ').trim();
      const key = normalizeText(code);
      if (!seen.has(key)) {
        seen.set(key, {
          code,
          label: `Referenced in ${section.heading || section.id}`,
          page: section.page ?? null,
          sectionId: section.id || null,
          source: 'inline_text',
        });
      }
    }
  }
  return [...seen.values()];
}

/**
 * Flag missing referenced annexures and broken/unreachable/insecure/invalid official links.
 */
export function auditAnnexuresAndLinks(project, documents) {
  const availableKeys = new Set(
    (project?.availableAnnexures || []).map((a) => normalizeText(a.code)),
  );
  const missingAnnexures = [];
  const verifiedAnnexures = [];
  const linkIssues = [];
  const checkedLinks = [];

  for (const doc of documents) {
    const refs = extractAnnexureReferences(doc);
    for (const ref of refs) {
      const key = normalizeText(ref.code);
      const entry = {
        ...ref,
        documentId: doc.id,
        documentTitle: doc.title,
        version: doc.version,
        lifecycleStatus: doc.lifecycleStatus,
        publicationDate: doc.publicationDate,
        retrievalTimestamp: doc.retrievalTimestamp,
      };
      if (availableKeys.has(key)) {
        verifiedAnnexures.push(entry);
      } else {
        missingAnnexures.push({
          ...entry,
          flagMessage: `${ref.code} is referenced in ${doc.title} (${doc.version}, p. ${ref.page ?? '?'}) but is missing from the linked project bundle. Request the signed attachment from the issuing office.`,
        });
      }
    }

    for (const link of doc.officialLinks || []) {
      const safeUrl = sanitizeOfficialUrl(link.url);
      let effectiveStatus = link.status || 'unverified';
      let note = link.note || '';

      if (!safeUrl) {
        effectiveStatus = 'invalid_url';
        note = note || 'Link uses an unsupported or malformed protocol and is blocked for safety.';
      } else if (safeUrl.startsWith('http://') && effectiveStatus === 'verified') {
        effectiveStatus = 'insecure_http';
        note = note || 'Link uses unencrypted HTTP instead of HTTPS.';
      }

      const record = {
        documentId: doc.id,
        documentTitle: doc.title,
        version: doc.version,
        lifecycleStatus: doc.lifecycleStatus,
        label: link.label || 'Official link',
        rawUrl: link.url,
        safeUrl,
        status: effectiveStatus,
        httpStatus: link.httpStatus ?? null,
        lastChecked: link.lastChecked || null,
        note,
      };
      checkedLinks.push(record);
      if (effectiveStatus !== 'verified') {
        linkIssues.push(record);
      }
    }
  }

  return { missingAnnexures, verifiedAnnexures, linkIssues, checkedLinks };
}

function sectionHasOcrUncertainty(doc, section) {
  if (!doc || !section) return false;
  if (doc.sourceFormat !== 'scanned_pdf' && !doc.ocr?.applied) return false;
  if (section.ocrUncertain) return true;
  if ((doc.ocr?.uncertainPages || []).includes(section.page)) return true;
  if ((doc.ocr?.uncertainSpans || []).some((s) => s.sectionId === section.id)) return true;
  if (typeof doc.ocr?.confidence === 'number' && doc.ocr.confidence < 0.85) return true;
  return detectOcrAmbiguities(section.text).length > 0;
}

function collectOcrNotes(doc, section) {
  if (!doc || !section) return [];
  const notes = [];
  if (doc.sourceFormat === 'scanned_pdf' || doc.ocr?.applied) {
    for (const span of doc.ocr?.uncertainSpans || []) {
      if (span.sectionId === section.id || span.page === section.page) {
        notes.push(`${span.text}: ${span.reason}`);
      }
    }
    for (const amb of detectOcrAmbiguities(section.text)) {
      if (!notes.some((n) => n.startsWith(amb.token))) {
        notes.push(`${amb.token}: ${amb.reason}`);
      }
    }
  }
  return notes;
}

/**
 * Compare two document versions, preserving original section IDs and page numbers.
 * Correctly detects reordered pages as `moved` or `moved_modified` instead of removed + added!
 */
export function compareDocuments(baseDoc, targetDoc) {
  const baseSections = baseDoc?.sections || [];
  const targetSections = targetDoc?.sections || [];

  const targetByKey = new Map();
  const targetByHeading = new Map();
  for (const sec of targetSections) {
    const key = normalizeSectionKey(sec);
    if (!targetByKey.has(key)) targetByKey.set(key, sec);
    const hKey = normalizeHeading(sec.heading);
    if (hKey && !targetByHeading.has(hKey)) targetByHeading.set(hKey, sec);
  }

  const matchedTargetRefs = new Set();
  const comparisons = [];

  for (const bSec of baseSections) {
    const key = normalizeSectionKey(bSec);
    const hKey = normalizeHeading(bSec.heading);
    let tSec = targetByKey.get(key);
    if (!tSec && hKey) {
      const candidate = targetByHeading.get(hKey);
      if (candidate && !matchedTargetRefs.has(candidate)) {
        tSec = candidate;
      }
    }

    const ocrBase = sectionHasOcrUncertainty(baseDoc, bSec);

    if (!tSec) {
      comparisons.push({
        key,
        heading: bSec.heading || bSec.id,
        status: 'removed',
        textChanged: true,
        reordered: false,
        baseRef: {
          documentId: baseDoc.id,
          version: baseDoc.version,
          page: bSec.page,
          sectionId: bSec.id,
          heading: bSec.heading,
          lifecycleStatus: baseDoc.lifecycleStatus,
        },
        targetRef: null,
        beforeText: bSec.text,
        afterText: '',
        wordDiff: computeWordDiff(bSec.text, ''),
        numericChanged: false,
        ocrUncertain: ocrBase,
        ocrNotes: collectOcrNotes(baseDoc, bSec),
        reviewPrompt: 'Section absent from compared version. Verify whether intentionally omitted, moved to an annexure, or missing from upload.',
      });
      continue;
    }

    matchedTargetRefs.add(tSec);
    const pageChanged = bSec.page !== tSec.page;
    const textChanged = normalizeText(bSec.text) !== normalizeText(tSec.text) || bSec.text.trim() !== tSec.text.trim();
    const ocrTarget = sectionHasOcrUncertainty(targetDoc, tSec);
    const ocrUncertain = ocrBase || ocrTarget;

    let status = 'unchanged';
    if (pageChanged && textChanged) status = 'moved_modified';
    else if (pageChanged && !textChanged) status = 'moved';
    else if (!pageChanged && textChanged) status = 'modified';

    const beforeNums = extractNumericTokens(bSec.text);
    const afterNums = extractNumericTokens(tSec.text);
    const numericChanged = textChanged && beforeNums.join('|') !== afterNums.join('|');
    const ocrNotes = [...collectOcrNotes(baseDoc, bSec), ...collectOcrNotes(targetDoc, tSec)];

    let reviewPrompt = 'No text difference detected in extracted copy.';
    if (status === 'moved') {
      reviewPrompt = `Moved from p. ${bSec.page} to p. ${tSec.page} with identical wording.`;
    } else if (status === 'moved_modified') {
      reviewPrompt = ocrUncertain
        ? `Moved from p. ${bSec.page} to p. ${tSec.page} with text differences — OCR uncertainty applies; verify against signed originals.`
        : `Moved from p. ${bSec.page} to p. ${tSec.page} and wording changed. Review difference against signed original; not proof of non-compliance.`;
    } else if (status === 'modified') {
      reviewPrompt = ocrUncertain
        ? 'Text difference detected on OCR-derived copy — possible scan/OCR artifact. Verify original PDF before relying.'
        : 'Wording difference detected. Check whether this reflects an amendment, clarification, or transcription update.';
    }

    comparisons.push({
      key,
      heading: tSec.heading || bSec.heading || key,
      status,
      textChanged,
      reordered: pageChanged,
      baseRef: {
        documentId: baseDoc.id,
        version: baseDoc.version,
        page: bSec.page,
        sectionId: bSec.id,
        heading: bSec.heading,
        lifecycleStatus: baseDoc.lifecycleStatus,
      },
      targetRef: {
        documentId: targetDoc.id,
        version: targetDoc.version,
        page: tSec.page,
        sectionId: tSec.id,
        heading: tSec.heading,
        lifecycleStatus: targetDoc.lifecycleStatus,
      },
      beforeText: bSec.text,
      afterText: tSec.text,
      wordDiff: textChanged ? computeWordDiff(bSec.text, tSec.text) : [{ type: 'equal', value: tSec.text }],
      numericChanged,
      ocrUncertain,
      ocrNotes,
      reviewPrompt,
    });
  }

  for (const tSec of targetSections) {
    if (matchedTargetRefs.has(tSec)) continue;
    const key = normalizeSectionKey(tSec);
    const ocrTarget = sectionHasOcrUncertainty(targetDoc, tSec);
    comparisons.push({
      key,
      heading: tSec.heading || tSec.id,
      status: 'added',
      textChanged: true,
      reordered: false,
      baseRef: null,
      targetRef: {
        documentId: targetDoc.id,
        version: targetDoc.version,
        page: tSec.page,
        sectionId: tSec.id,
        heading: tSec.heading,
        lifecycleStatus: targetDoc.lifecycleStatus,
      },
      beforeText: '',
      afterText: tSec.text,
      wordDiff: computeWordDiff('', tSec.text),
      numericChanged: false,
      ocrUncertain: ocrTarget,
      ocrNotes: collectOcrNotes(targetDoc, tSec),
      reviewPrompt: ocrTarget
        ? 'Section appears only in compared OCR text — confirm against scanned original.'
        : 'New section present in compared version. Review context and issuing authority note.',
    });
  }

  const counts = {
    total: comparisons.length,
    unchanged: comparisons.filter((c) => c.status === 'unchanged').length,
    modified: comparisons.filter((c) => c.status === 'modified').length,
    moved: comparisons.filter((c) => c.status === 'moved').length,
    moved_modified: comparisons.filter((c) => c.status === 'moved_modified').length,
    added: comparisons.filter((c) => c.status === 'added').length,
    removed: comparisons.filter((c) => c.status === 'removed').length,
    ocrFlagged: comparisons.filter((c) => c.ocrUncertain).length,
    numericChanges: comparisons.filter((c) => c.numericChanged).length,
  };

  const warnings = [];
  if (baseDoc?.lifecycleStatus === 'draft' || targetDoc?.lifecycleStatus === 'draft') {
    warnings.push('At least one compared record is marked Draft and may not represent operative terms.');
  }
  if (baseDoc?.lifecycleStatus === 'superseded' || targetDoc?.lifecycleStatus === 'superseded') {
    warnings.push('At least one compared record is marked Superseded. Check the newer version linked in provenance.');
  }
  if (baseDoc?.sourceFormat === 'scanned_pdf' || targetDoc?.sourceFormat === 'scanned_pdf' || counts.ocrFlagged > 0) {
    warnings.push(
      `OCR uncertainty detected on ${counts.ocrFlagged} section(s). Automated differences on scanned PDFs may be transcription artifacts — verify visually against original scans.`,
    );
  }
  if (
    baseDoc?.projectId &&
    targetDoc?.projectId &&
    baseDoc.projectId !== targetDoc.projectId
  ) {
    warnings.push(
      'Warning: Comparing documents from DIFFERENT project IDs. Verify authority, location, and docket numbers before interpreting changes.',
    );
  }

  const plainLanguageSummary = buildPlainLanguageSummary(baseDoc, targetDoc, counts, warnings);

  return {
    baseDoc,
    targetDoc,
    comparisons,
    counts,
    warnings,
    plainLanguageSummary,
    disclaimer: LEGAL_NEUTRALITY_DISCLAIMER,
  };
}

/**
 * Accessible plain-language summary keeping direct references to original records.
 */
export function buildPlainLanguageSummary(baseDoc, targetDoc, counts) {
  const parts = [];
  parts.push(
    `Comparing "${baseDoc.title}" (${baseDoc.version}, ${baseDoc.lifecycleStatus}, published ${baseDoc.publicationDate}) with "${targetDoc.title}" (${targetDoc.version}, ${targetDoc.lifecycleStatus}, published ${targetDoc.publicationDate}).`,
  );

  const changeBits = [];
  if (counts.modified) changeBits.push(`${counts.modified} modified in place`);
  if (counts.moved) changeBits.push(`${counts.moved} moved to a different page with identical text`);
  if (counts.moved_modified) changeBits.push(`${counts.moved_modified} both moved and edited`);
  if (counts.added) changeBits.push(`${counts.added} newly added`);
  if (counts.removed) changeBits.push(`${counts.removed} absent in the newer copy`);

  if (changeBits.length) {
    parts.push(`Across ${counts.total} matched sections: ${changeBits.join(', ')}.`);
  } else {
    parts.push(`All ${counts.total} sections match word-for-word.`);
  }

  if (counts.numericChanges > 0) {
    parts.push(
      `${counts.numericChanges} section(s) contain changed numbers or units; confirm whether these reflect amended limits or scan errors.`,
    );
  }
  if (counts.ocrFlagged > 0) {
    parts.push(
      `${counts.ocrFlagged} section(s) come from OCR-processed scanned PDFs and are labelled uncertain.`,
    );
  }
  parts.push('Automated differences do not prove legal compliance or non-compliance.');

  return parts.join(' ');
}

/**
 * Parse pasted redacted text into page- and section-aware structure so users can compare
 * reordered pages, amended conditions, and OCR-flagged extracts locally in memory.
 */
export function parseCustomExtract(rawText, meta = {}) {
  const text = String(rawText || '').slice(0, MAX_CUSTOM_TEXT_LENGTH);
  const lines = text.split(/\r?\n/);
  const sections = [];
  let currentPage = 1;
  let currentSection = null;

  const pageMarker = /^[-=\s]*page\s+(\d+)\b[-=\s]*$/i;
  const headingMarker = /^(?:(?:Condition\s+[A-Z0-9-]+|Section\s+[A-Z0-9-]+|Clause\s+[A-Z0-9-]+)\s*[:–—-]\s*.+|#+\s+.+)$/i;

  const flush = () => {
    if (currentSection) {
      const body = currentSection.lines.join('\n').trim();
      if (body || currentSection.heading) {
        sections.push({
          id: currentSection.id,
          heading: currentSection.heading,
          page: currentSection.page,
          text: body,
        });
      }
      currentSection = null;
    }
  };

  let autoIndex = 1;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    const pMatch = line.match(pageMarker);
    if (pMatch) {
      currentPage = Number(pMatch[1]);
      continue;
    }
    if (!line) {
      if (currentSection && currentSection.lines.length) {
        currentSection.lines.push('');
      }
      continue;
    }
    if (headingMarker.test(line)) {
      flush();
      const cleaned = line.replace(/^#+\s*/, '').trim();
      const idMatch = cleaned.match(/^(Condition|Section|Clause)\s+([A-Z0-9-]+)/i);
      const id = idMatch ? `${idMatch[1].toUpperCase()}-${idMatch[2].toUpperCase()}` : `SEC-${autoIndex++}`;
      currentSection = {
        id,
        heading: cleaned,
        page: currentPage,
        lines: [],
      };
      continue;
    }
    if (!currentSection) {
      currentSection = {
        id: `SEC-${autoIndex++}`,
        heading: `Page ${currentPage} extract`,
        page: currentPage,
        lines: [],
      };
    }
    currentSection.lines.push(line);
  }
  flush();

  const isScanned = Boolean(meta.isScanned);
  const confidence = isScanned ? Number(meta.ocrConfidence ?? 0.72) : null;

  return {
    id: meta.id || 'custom-doc',
    projectId: meta.projectId || 'custom-local',
    projectName: meta.projectName || 'Local redacted extract',
    authority: meta.authority || 'Not specified',
    location: meta.location || 'Not specified',
    documentType: meta.documentType || 'consent_order',
    title: meta.title || 'Pasted redacted extract',
    lifecycleStatus: meta.lifecycleStatus || 'draft',
    version: meta.version || 'v1.0-local',
    publicationDate: meta.publicationDate || 'Not provided',
    retrievalTimestamp: new Date().toISOString(),
    provenance: {
      portal: 'Local in-memory input (not uploaded)',
      docketNumber: meta.docketNumber || 'Unspecified',
      recordId: meta.id || 'LOCAL',
      officialUrl: sanitizeOfficialUrl(meta.officialUrl) || '',
    },
    sourceFormat: isScanned ? 'scanned_pdf' : 'plain_text',
    ocr: {
      applied: isScanned,
      engine: isScanned ? 'User-marked OCR extract' : null,
      confidence,
      uncertainPages: isScanned ? [...new Set(sections.map((s) => s.page))] : [],
      uncertainSpans: [],
    },
    referencedAnnexures: [],
    officialLinks: [],
    sections,
  };
}
