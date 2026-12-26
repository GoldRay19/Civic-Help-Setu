// Pure comparison, linking, OCR-uncertainty, annexure/link verification, privacy-guard,
// and accessible summary engine for the Public Environmental Consent Hearing Document
// Version and Compliance Comparison Explorer (#5505).
//
// IMPORTANT: Automated text differences NEVER prove legal compliance or non-compliance.

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const LEGAL_NEUTRALITY_DISCLAIMER =
  'Automated text differences, OCR flags, and missing annexure or link alerts are informational comparison aids only. They never prove legal compliance or non-compliance. Verify every finding against signed original records and seek qualified guidance where needed.';

export const MAX_CUSTOM_TEXT_LENGTH = 30000;
export const DEFAULT_LINK_STALE_DAYS = 90;

const ANNEXURE_REF_REGEX =
  /\b((?:[Aa]nnexure|[Aa]nnex\.?|[Aa]ppendix|[Ss]chedule|[Ee]xhibit)(?:\s+[Nn][Oo]\.?)?(?:\s+|[-–—]+)(?:[IVXLCDM]+(?:[-–—][A-Z0-9]+)?|\d+[A-Z]?(?:[-–—][A-Z0-9]+)?|[A-Z](?:-\d+)?))\b/g;

const PII_PATTERNS = [
  { key: 'email', label: 'email address', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i },
  { key: 'phone', label: 'phone number', regex: /(?:\+91[\s-]?)?[6-9]\d{9}\b/ },
  { key: 'aadhaar', label: '12- or 16-digit Aadhaar/VID pattern', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}(?:[\s-]?\d{4})?\b/ },
  { key: 'pan', label: 'PAN identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i },
];

const ISO_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_ONLY.test(value.trim())) return false;
  const parsed = new Date(`${value.trim()}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value.trim();
}

export function formatUtcTimestamp(iso) {
  if (!iso || iso === 'Not provided') return 'Not provided';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Invalid / unverified timestamp';
  return `${parsed.toISOString().replace('T', ' ').slice(0, 19)} UTC`;
}

/**
 * Only permit safe http(s) URLs with no embedded credentials or control characters.
 * Returns null for javascript:, data:, ftp:, credential-embedded, or invalid URLs.
 */
export function sanitizeOfficialUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  return safe || null;
}

/**
 * Inspect local text inputs so citizens do not accidentally paste personal contact details
 * or statutory ID numbers into an in-memory public-hearing note.
 */
export function detectSensitivePii(text) {
  const value = String(text || '');
  const matches = [];
  for (const pattern of PII_PATTERNS) {
    if (pattern.regex.test(value)) {
      matches.push({ key: pattern.key, label: pattern.label });
    }
  }
  return matches;
}

export function sanitizeTextField(value, options = {}) {
  return sanitizePlainText(value, options);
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

function stripHeadingPrefix(heading) {
  return normalizeText(
    String(heading || '').replace(
      /^(?:(?:condition|section|clause|article|para|paragraph)\s+[a-z0-9.-]+|\d+(?:\.\d+)*)\s*[:.)–—-]?\s*/i,
      '',
    ),
  );
}

function tokenizeWords(text) {
  return String(text || '')
    .split(/\s+/)
    .filter(Boolean);
}

function computeNormalizedSimilarity(textA, textB) {
  const wordsA = normalizeText(textA).split(' ').filter(Boolean);
  const wordsB = normalizeText(textB).split(' ').filter(Boolean);
  if (!wordsA.length || !wordsB.length) return { score: 0, shared: 0 };
  const setA = new Set(wordsA);
  const setB = new Set(wordsB);
  let shared = 0;
  for (const w of setA) {
    if (setB.has(w)) shared += 1;
  }
  const unionSize = setA.size + setB.size - shared;
  return { score: unionSize ? shared / unionSize : 0, shared };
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
 * Detect OCR-like character ambiguity inside text spans (e.g., "4O", "3O", "7.l", "l20", "1,O00", "O.5", U+FFFD).
 */
export function detectOcrAmbiguities(text) {
  const raw = String(text || '');
  const hits = [];
  const seen = new Set();
  const addHit = (token, reason) => {
    const key = `${token}::${reason}`;
    if (!seen.has(key)) {
      seen.add(key);
      hits.push({ token, reason });
    }
  };

  const pattern = /\b(?:\d+(?:,\d{3})*[OlI]\d*|\d+[,.][OlI]\d*|[OlI]\d+(?:\.\d+)?|[OlI]\.\d+|\d+\.[lI]\d*)\b/g;
  for (const match of raw.matchAll(pattern)) {
    addHit(
      match[0],
      'Mixed digit and look-alike letter ("O"/"0" or "l"/"I"/"1") — verify against scanned page.',
    );
  }
  if (raw.includes('\uFFFD')) {
    addHit(
      '\uFFFD',
      'Unreadable OCR replacement character detected — confirm wording directly on the scanned PDF.',
    );
  }
  const markerPattern = /\[(?:illegible|unclear|\?)\]/gi;
  for (const match of raw.matchAll(markerPattern)) {
    addHit(
      match[0],
      'Explicit OCR uncertainty marker in transcript — check original scan page.',
    );
  }
  return hits;
}

/**
 * Fold OCR lookalike tokens (0/O, 1/l/I inside numeric/unit tokens) to detect when a diff
 * could be solely an OCR character substitution rather than an actual text edit.
 */
function normalizeOcrLookalikes(text) {
  const raw = String(text || '');
  const tokenReplaced = raw.replace(
    /\b(?:\d+(?:,\d{3})*[OlI]\d*|\d+[,.][OlI]\d*|[OlI]\d+(?:\.\d+)?|[OlI]\.\d+|\d+\.[lI]\d*)\b/g,
    (tok) => tok.replace(/O/g, '0').replace(/[lI]/g, '1'),
  );
  return normalizeText(tokenReplaced);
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
 * Collect distinct authority and location values across registered projects and documents.
 */
export function getAvailableFilterOptions(projects = [], documents = []) {
  const authorities = new Set();
  const locations = new Set();
  for (const p of projects) {
    if (p?.authority) authorities.add(p.authority);
    if (p?.location) locations.add(p.location);
  }
  for (const d of documents) {
    if (d?.authority) authorities.add(d.authority);
    if (d?.location) locations.add(d.location);
  }
  return {
    authorities: [...authorities].sort((a, b) => a.localeCompare(b)),
    locations: [...locations].sort((a, b) => a.localeCompare(b)),
  };
}

function comparePublicationDates(dateA, dateB, sortOrder = 'asc') {
  const aValid = isValidIsoDate(dateA);
  const bValid = isValidIsoDate(dateB);
  if (!aValid && !bValid) return String(dateA || '').localeCompare(String(dateB || ''));
  if (!aValid) return 1;
  if (!bValid) return -1;
  const cmp = dateA.localeCompare(dateB);
  return sortOrder === 'desc' ? -cmp : cmp;
}

/**
 * Link documents strictly by canonical projectId + authority + location (+ docketNumber when present).
 * Never auto-merge similarly named projects! Instead emit namesakeWarnings and mismatchedProjectDocs.
 */
export function linkProjectDocuments(projects, documents, options = {}) {
  const {
    filterAuthority = '',
    filterLocation = '',
    filterType = '',
    filterLifecycle = '',
    filterDateFrom = '',
    filterDateTo = '',
    sortOrder = 'asc',
  } = options;
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const dateFromValid = isValidIsoDate(filterDateFrom);
  const dateToValid = isValidIsoDate(filterDateTo);

  const groups = projects.map((project) => {
    const projectMatched = [];
    const mismatchedProjectDocs = [];

    for (const doc of documents) {
      if (doc.projectId !== project.id) continue;
      const mismatchReasons = [];
      if (normalizeText(doc.authority) !== normalizeText(project.authority)) {
        mismatchReasons.push('authority mismatch');
      }
      if (normalizeText(doc.location) !== normalizeText(project.location)) {
        mismatchReasons.push('location mismatch');
      }
      if (
        project.docketNumber &&
        doc.provenance?.docketNumber &&
        normalizeText(doc.provenance.docketNumber) !== normalizeText(project.docketNumber)
      ) {
        mismatchReasons.push('docket number mismatch');
      }
      if (mismatchReasons.length > 0) {
        mismatchedProjectDocs.push({ ...doc, mismatchReasons });
      } else {
        projectMatched.push(doc);
      }
    }

    const filtered = projectMatched
      .filter((doc) => (!filterAuthority ? true : normalizeText(doc.authority) === normalizeText(filterAuthority)))
      .filter((doc) => (!filterLocation ? true : normalizeText(doc.location) === normalizeText(filterLocation)))
      .filter((doc) => (!filterType ? true : doc.documentType === filterType))
      .filter((doc) => (!filterLifecycle ? true : doc.lifecycleStatus === filterLifecycle))
      .filter((doc) => {
        if (!dateFromValid) return true;
        return isValidIsoDate(doc.publicationDate) && doc.publicationDate >= filterDateFrom;
      })
      .filter((doc) => {
        if (!dateToValid) return true;
        return isValidIsoDate(doc.publicationDate) && doc.publicationDate <= filterDateTo;
      })
      .sort((a, b) => comparePublicationDates(a.publicationDate, b.publicationDate, sortOrder));

    // Audit version lineage integrity within the canonical project bundle.
    const matchedIds = new Set(projectMatched.map((d) => d.id));
    const lineageWarnings = [];
    for (const doc of projectMatched) {
      if (doc.supersedes && !matchedIds.has(doc.supersedes)) {
        lineageWarnings.push(
          `${doc.title} (${doc.version}) lists predecessor ${doc.supersedes}, which is not in the linked project bundle.`,
        );
      }
      if (doc.supersededBy && !matchedIds.has(doc.supersededBy)) {
        lineageWarnings.push(
          `${doc.title} (${doc.version}) lists successor ${doc.supersededBy}, which is not in the linked project bundle.`,
        );
      }
    }

    return {
      project,
      documents: filtered,
      totalLinkedCount: projectMatched.length,
      mismatchedProjectDocs,
      lineageWarnings,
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
        else reasons.push('different location');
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

function canonicalizeAnnexureCode(rawCode) {
  return String(rawCode || '')
    .replace(/\bAnnex\.?(?=\s|$|[-–—])/i, 'Annexure')
    .replace(/\bNo\.?\s*/i, '')
    .replace(/[-–—]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extract annexure citations from both explicit metadata and inline section text.
 */
export function extractAnnexureReferences(doc) {
  const seen = new Map();
  for (const ref of doc?.referencedAnnexures || []) {
    const code = canonicalizeAnnexureCode(ref.code);
    const key = normalizeText(code);
    if (key && !seen.has(key)) {
      seen.set(key, {
        code,
        label: ref.label || code,
        page: ref.page ?? null,
        sectionId: ref.sectionId || null,
        source: 'metadata',
      });
    }
  }
  for (const section of doc?.sections || []) {
    const matches = String(section.text || '').matchAll(ANNEXURE_REF_REGEX);
    for (const match of matches) {
      const code = canonicalizeAnnexureCode(match[1]);
      const key = normalizeText(code);
      if (key && !seen.has(key)) {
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
 * Evaluate URL syntax, protocol safety, and HTTPS status locally without network calls.
 */
export function auditSingleUrl(rawUrl, options = {}) {
  const {
    recordedStatus = 'unverified',
    httpStatus = null,
    lastChecked = null,
    note = '',
    referenceDate = new Date().toISOString().slice(0, 10),
  } = options;

  const safeUrl = sanitizeOfficialUrl(rawUrl);
  let status = recordedStatus || 'unverified';
  let detail = note || '';

  if (!safeUrl) {
    status = 'invalid_url';
    detail =
      detail ||
      'Link uses an unsupported protocol, embedded credentials, control characters, or malformed syntax and is blocked for safety.';
  } else if (safeUrl.startsWith('http://') && (status === 'verified' || status === 'unverified')) {
    status = 'insecure_http';
    detail = detail || 'Link uses unencrypted HTTP instead of HTTPS.';
  }

  let staleCheck = false;
  if (lastChecked) {
    const checkedMs = new Date(lastChecked).getTime();
    const refMs = new Date(`${referenceDate}T23:59:59Z`).getTime();
    if (Number.isNaN(checkedMs)) {
      staleCheck = true;
    } else if (!Number.isNaN(refMs)) {
      const ageDays = Math.floor((refMs - checkedMs) / 86400000);
      staleCheck = ageDays > DEFAULT_LINK_STALE_DAYS;
    }
  }

  return {
    rawUrl,
    safeUrl,
    status,
    httpStatus: httpStatus ?? null,
    lastChecked: lastChecked || null,
    staleCheck,
    note: detail,
  };
}

/**
 * Flag missing referenced annexures and broken/unreachable/insecure/invalid official links.
 */
export function auditAnnexuresAndLinks(project, documents, options = {}) {
  const availableKeys = new Set(
    (project?.availableAnnexures || []).map((a) => normalizeText(canonicalizeAnnexureCode(a.code))),
  );
  const missingAnnexures = [];
  const verifiedAnnexures = [];
  const linkIssues = [];
  const checkedLinks = [];

  const recordLinkCheck = (docMeta, linkMeta) => {
    const audited = auditSingleUrl(linkMeta.url, {
      recordedStatus: linkMeta.status,
      httpStatus: linkMeta.httpStatus,
      lastChecked: linkMeta.lastChecked,
      note: linkMeta.note,
      referenceDate: options.referenceDate,
    });
    const record = {
      ...docMeta,
      label: linkMeta.label || 'Official link',
      ...audited,
    };
    checkedLinks.push(record);
    if (audited.status !== 'verified') {
      linkIssues.push(record);
    }
  };

  for (const annex of project?.availableAnnexures || []) {
    if (annex.sourceUrl) {
      recordLinkCheck(
        {
          documentId: annex.fileId || annex.code,
          documentTitle: `${annex.code}: ${annex.title}`,
          version: 'project-bundle',
          lifecycleStatus: 'final',
        },
        {
          label: `${annex.code} attachment`,
          url: annex.sourceUrl,
          status: annex.status || 'verified',
          lastChecked: annex.lastChecked || null,
          note: annex.note || '',
        },
      );
    }
  }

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

    const seenUrls = new Set();
    for (const link of doc.officialLinks || []) {
      seenUrls.add(String(link.url || '').trim());
      recordLinkCheck(
        {
          documentId: doc.id,
          documentTitle: doc.title,
          version: doc.version,
          lifecycleStatus: doc.lifecycleStatus,
        },
        link,
      );
    }

    const provUrl = String(doc.provenance?.officialUrl || '').trim();
    if (provUrl && !seenUrls.has(provUrl)) {
      recordLinkCheck(
        {
          documentId: doc.id,
          documentTitle: doc.title,
          version: doc.version,
          lifecycleStatus: doc.lifecycleStatus,
        },
        {
          label: 'Document provenance official URL',
          url: provUrl,
          status: 'unverified',
          note: 'Provenance URL has no independent link-check record.',
        },
      );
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
  const isOcr = doc.sourceFormat === 'scanned_pdf' || doc.ocr?.applied;
  if (isOcr) {
    for (const span of doc.ocr?.uncertainSpans || []) {
      if (span.sectionId === section.id || span.page === section.page) {
        notes.push(`${span.text}: ${span.reason}`);
      }
    }
  }
  for (const amb of detectOcrAmbiguities(section.text)) {
    if (!notes.some((n) => n.startsWith(amb.token))) {
      notes.push(`${amb.token}: ${amb.reason}`);
    }
  }
  return notes;
}

function buildSectionProvenanceRef(doc, section) {
  if (!doc || !section) return null;
  return {
    documentId: doc.id,
    title: doc.title,
    version: doc.version,
    page: section.page,
    sectionId: section.id,
    heading: section.heading,
    lifecycleStatus: doc.lifecycleStatus,
    publicationDate: doc.publicationDate || 'Not provided',
    retrievalTimestamp: doc.retrievalTimestamp || 'Not provided',
    docketNumber: doc.provenance?.docketNumber || null,
    recordId: doc.provenance?.recordId || null,
    officialUrl: sanitizeOfficialUrl(doc.provenance?.officialUrl),
  };
}

/**
 * Compare two document versions, preserving original section IDs, page numbers, and provenance.
 * Aligns by:
 *   1. Exact normalized section key (1-to-1 queue for duplicate keys)
 *   2. Exact normalized heading
 *   3. Stripped-prefix heading (handles renumbered conditions like C-3 -> C-2)
 *   4. High word-overlap similarity >= 0.70 (handles reordered + retitled sections)
 * Detects reordered pages as `moved` or `moved_modified` instead of false removed + added.
 */
export function compareDocuments(baseDoc, targetDoc) {
  const baseSections = baseDoc?.sections || [];
  const targetSections = targetDoc?.sections || [];

  const targetByKey = new Map();
  const targetByHeading = new Map();
  const targetByStrippedHeading = new Map();

  const pushMap = (map, key, sec) => {
    if (!key) return;
    const list = map.get(key);
    if (list) list.push(sec);
    else map.set(key, [sec]);
  };

  for (const sec of targetSections) {
    pushMap(targetByKey, normalizeSectionKey(sec), sec);
    pushMap(targetByHeading, normalizeHeading(sec.heading), sec);
    pushMap(targetByStrippedHeading, stripHeadingPrefix(sec.heading), sec);
  }

  const takeUnmatched = (map, key, matchedSet) => {
    const list = map.get(key);
    if (!list) return null;
    for (const candidate of list) {
      if (!matchedSet.has(candidate)) return candidate;
    }
    return null;
  };

  const matchedTargetRefs = new Set();
  const comparisons = [];

  for (const bSec of baseSections) {
    const key = normalizeSectionKey(bSec);
    const hKey = normalizeHeading(bSec.heading);
    const sKey = stripHeadingPrefix(bSec.heading);

    let renumbered = false;
    let tSec = takeUnmatched(targetByKey, key, matchedTargetRefs);
    if (!tSec && hKey) {
      tSec = takeUnmatched(targetByHeading, hKey, matchedTargetRefs);
    }
    if (!tSec && sKey && sKey.split(' ').length >= 2) {
      tSec = takeUnmatched(targetByStrippedHeading, sKey, matchedTargetRefs);
      if (tSec) renumbered = true;
    }
    if (!tSec) {
      let bestCandidate = null;
      let bestScore = 0;
      for (const candidate of targetSections) {
        if (matchedTargetRefs.has(candidate)) continue;
        const { score, shared } = computeNormalizedSimilarity(bSec.text, candidate.text);
        if (score >= 0.7 && shared >= 5 && score > bestScore) {
          bestScore = score;
          bestCandidate = candidate;
        }
      }
      if (bestCandidate) {
        tSec = bestCandidate;
        renumbered = normalizeSectionKey(bSec) !== normalizeSectionKey(bestCandidate);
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
        renumbered: false,
        baseRef: buildSectionProvenanceRef(baseDoc, bSec),
        targetRef: null,
        beforeText: bSec.text,
        afterText: '',
        wordDiff: computeWordDiff(bSec.text, ''),
        numericChanged: false,
        ocrUncertain: ocrBase,
        ocrOnlySuspected: false,
        ocrNotes: collectOcrNotes(baseDoc, bSec),
        reviewPrompt:
          'Section absent from compared version. Verify whether intentionally omitted, moved to an annexure, or missing from upload.',
      });
      continue;
    }

    matchedTargetRefs.add(tSec);
    const pageChanged = bSec.page !== tSec.page;
    const textChanged =
      normalizeText(bSec.text) !== normalizeText(tSec.text) || bSec.text.trim() !== tSec.text.trim();
    const ocrTarget = sectionHasOcrUncertainty(targetDoc, tSec);
    const ocrUncertain = ocrBase || ocrTarget;
    const ocrOnlySuspected =
      ocrUncertain &&
      textChanged &&
      normalizeOcrLookalikes(bSec.text) === normalizeOcrLookalikes(tSec.text);

    let status = 'unchanged';
    if (pageChanged && textChanged) status = 'moved_modified';
    else if (pageChanged && !textChanged) status = 'moved';
    else if (!pageChanged && textChanged) status = 'modified';

    const beforeNums = extractNumericTokens(bSec.text);
    const afterNums = extractNumericTokens(tSec.text);
    const numericChanged = textChanged && beforeNums.join('|') !== afterNums.join('|');
    const ocrNotes = [...collectOcrNotes(baseDoc, bSec), ...collectOcrNotes(targetDoc, tSec)];

    let reviewPrompt = 'No text difference detected in extracted copy.';
    if (ocrOnlySuspected) {
      reviewPrompt =
        'Difference matches common OCR character confusion (e.g. 0/O or 1/l/I) on a scanned PDF. Treat as an OCR artifact to verify visually against signed originals — never as proof of non-compliance.';
    } else if (status === 'moved') {
      reviewPrompt = renumbered
        ? `Renumbered (${bSec.id} -> ${tSec.id}) and moved from p. ${bSec.page} to p. ${tSec.page} with identical wording.`
        : `Moved from p. ${bSec.page} to p. ${tSec.page} with identical wording.`;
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
      renumbered,
      baseRef: buildSectionProvenanceRef(baseDoc, bSec),
      targetRef: buildSectionProvenanceRef(targetDoc, tSec),
      beforeText: bSec.text,
      afterText: tSec.text,
      wordDiff: textChanged ? computeWordDiff(bSec.text, tSec.text) : [{ type: 'equal', value: tSec.text }],
      numericChanged,
      ocrUncertain,
      ocrOnlySuspected,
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
      renumbered: false,
      baseRef: null,
      targetRef: buildSectionProvenanceRef(targetDoc, tSec),
      beforeText: '',
      afterText: tSec.text,
      wordDiff: computeWordDiff('', tSec.text),
      numericChanged: false,
      ocrUncertain: ocrTarget,
      ocrOnlySuspected: false,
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
    renumbered: comparisons.filter((c) => c.renumbered).length,
    ocrFlagged: comparisons.filter((c) => c.ocrUncertain).length,
    ocrOnlySuspected: comparisons.filter((c) => c.ocrOnlySuspected).length,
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
  } else if (
    (baseDoc?.authority && targetDoc?.authority && normalizeText(baseDoc.authority) !== normalizeText(targetDoc.authority)) ||
    (baseDoc?.location && targetDoc?.location && normalizeText(baseDoc.location) !== normalizeText(targetDoc.location))
  ) {
    warnings.push(
      'Warning: Compared records list differing issuing authorities or locations. Verify canonical docket before relying on alignment.',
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
    `Comparing "${baseDoc.title}" (${baseDoc.version}, ${baseDoc.lifecycleStatus}, published ${baseDoc.publicationDate || 'Not provided'}) with "${targetDoc.title}" (${targetDoc.version}, ${targetDoc.lifecycleStatus}, published ${targetDoc.publicationDate || 'Not provided'}).`,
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

  if (counts.renumbered > 0) {
    parts.push(`${counts.renumbered} section(s) matched across renumbered IDs.`);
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
 * Build a plain-text accessible comparison & provenance summary preserving original links.
 */
export function buildAccessibleComparisonReport({ project, comparison, audit, issues = [] }) {
  const lines = [
    'ENVIRONMENTAL CONSENT HEARING DOCUMENT COMPARISON SUMMARY',
    '=======================================================',
    `Important Notice: ${LEGAL_NEUTRALITY_DISCLAIMER}`,
    '',
  ];

  if (project) {
    lines.push(`Project: ${project.name} (${project.id})`);
    lines.push(`Docket: ${project.docketNumber} | Authority: ${project.authority} | Location: ${project.location}`);
    lines.push('');
  }

  if (comparison) {
    const { baseDoc, targetDoc } = comparison;
    lines.push('PROVENANCE');
    lines.push(
      `- Base (A): ${baseDoc.title} | Version: ${baseDoc.version} | Status: ${baseDoc.lifecycleStatus} | Published: ${baseDoc.publicationDate || 'Not provided'} | Retrieved: ${formatUtcTimestamp(baseDoc.retrievalTimestamp)} | Source: ${sanitizeOfficialUrl(baseDoc.provenance?.officialUrl) || 'Local / Not listed'}`,
    );
    lines.push(
      `- Target (B): ${targetDoc.title} | Version: ${targetDoc.version} | Status: ${targetDoc.lifecycleStatus} | Published: ${targetDoc.publicationDate || 'Not provided'} | Retrieved: ${formatUtcTimestamp(targetDoc.retrievalTimestamp)} | Source: ${sanitizeOfficialUrl(targetDoc.provenance?.officialUrl) || 'Local / Not listed'}`,
    );
    lines.push('');
    lines.push('PLAIN-LANGUAGE SUMMARY');
    lines.push(comparison.plainLanguageSummary);
    lines.push('');
    lines.push('SECTION FINDINGS');
    for (const c of comparison.comparisons) {
      const bStr = c.baseRef ? `p.${c.baseRef.page} ${c.baseRef.sectionId}` : 'absent';
      const tStr = c.targetRef ? `p.${c.targetRef.page} ${c.targetRef.sectionId}` : 'absent';
      lines.push(
        `- [${c.status.toUpperCase()}${c.ocrUncertain ? ' | OCR UNCERTAIN' : ''}] ${c.heading} (${bStr} -> ${tStr}): ${c.reviewPrompt}`,
      );
    }
    lines.push('');
  }

  if (audit) {
    lines.push(`MISSING ANNEXURES (${audit.missingAnnexures.length})`);
    for (const m of audit.missingAnnexures) {
      lines.push(`- ${m.code} (${m.label}) cited in ${m.documentTitle} (${m.version}, p. ${m.page ?? '?'})`);
    }
    lines.push(`FLAGGED OFFICIAL LINKS (${audit.linkIssues.length})`);
    for (const l of audit.linkIssues) {
      lines.push(`- [${l.status}] ${l.label}: ${l.safeUrl || '(blocked unsafe URL)'} — ${l.note}`);
    }
    lines.push('');
  }

  if (issues.length > 0) {
    lines.push(`TRACEABLE ISSUE REGISTER (${issues.length})`);
    for (const iss of issues) {
      lines.push(
        `- ${iss.id} [${iss.category} | ${iss.status}] ${iss.topic}: ${iss.summary} (Raised: ${iss.raisedRef.documentId} p.${iss.raisedRef.page} ${iss.raisedRef.sectionId})`,
      );
    }
  }

  return lines.join('\n');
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

  const pageMarker = /^[-=[\s]*page\s+(\d+)\b[-=\]\s]*$/i;
  const headingMarker =
    /^(?:(?:[Cc]ondition|[Ss]ection|[Cc]lause|[Aa]rticle|[Pp]ara)\s+[A-Za-z0-9.-]+\s*[:–—-]\s*.+|#+\s+.+|\d+(?:\.\d+)*\.\s+[A-Z][^\n]{2,80}[^.\n])$/;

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
      const idMatch = cleaned.match(/^(Condition|Section|Clause|Article|Para)\s+([A-Z0-9.-]+)/i);
      let id;
      if (idMatch) {
        id = `${idMatch[1].toUpperCase()}-${idMatch[2].toUpperCase()}`;
      } else {
        const slug = normalizeText(cleaned).replace(/\s+/g, '-').slice(0, 36);
        id = slug ? `HEADING-${slug}` : `SEC-${autoIndex++}`;
      }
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

  const rawConf = meta.ocrConfidence;
  const clampedConf =
    rawConf === null || rawConf === undefined || Number.isNaN(Number(rawConf))
      ? 0.72
      : Math.min(1, Math.max(0, Number(rawConf)));
  const isScanned = Boolean(meta.isScanned);
  const confidence = isScanned ? clampedConf : null;

  return {
    id: sanitizeTextField(meta.id || 'custom-doc', { max: 80, multiline: false }) || 'custom-doc',
    projectId: meta.projectId || 'custom-local',
    projectName: sanitizeTextField(meta.projectName || 'Local redacted extract', { max: 140, multiline: false }),
    authority: sanitizeTextField(meta.authority || 'Not specified', { max: 140, multiline: false }),
    location: sanitizeTextField(meta.location || 'Not specified', { max: 140, multiline: false }),
    documentType: meta.documentType || 'consent_order',
    title: sanitizeTextField(meta.title || 'Pasted redacted extract', { max: 160, multiline: false }),
    lifecycleStatus: meta.lifecycleStatus || 'draft',
    version: sanitizeTextField(meta.version || 'v1.0-local', { max: 60, multiline: false }),
    publicationDate: isValidIsoDate(meta.publicationDate) ? meta.publicationDate.trim() : 'Not provided',
    retrievalTimestamp: new Date().toISOString(),
    provenance: {
      portal: 'Local in-memory input (not uploaded)',
      docketNumber: sanitizeTextField(meta.docketNumber || 'Unspecified', { max: 80, multiline: false }),
      recordId: sanitizeTextField(meta.id || 'LOCAL', { max: 60, multiline: false }),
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
