import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DOCUMENT_TYPES,
  ISSUE_CATEGORIES,
  ISSUE_STATUSES,
  LIFECYCLE_STATUSES,
  SAMPLE_DOCUMENTS,
  SAMPLE_ISSUES,
  SAMPLE_PROJECTS,
} from './sampleCatalog';
import {
  LEGAL_NEUTRALITY_DISCLAIMER,
  MAX_CUSTOM_TEXT_LENGTH,
  auditAnnexuresAndLinks,
  auditSingleUrl,
  buildAccessibleComparisonReport,
  compareDocuments,
  detectSensitivePii,
  extractAnnexureReferences,
  formatUtcTimestamp,
  getAvailableFilterOptions,
  isValidIsoDate,
  linkProjectDocuments,
  parseCustomExtract,
  sanitizeOfficialUrl,
  sanitizeTextField,
} from './compareEngine';
import './consentExplorer.css';

const TABS = [
  { id: 'records', label: 'Records & Linking' },
  { id: 'compare', label: 'Compare Versions' },
  { id: 'issues', label: 'Issue Register' },
  { id: 'audits', label: 'Annexures & Links' },
  { id: 'custom', label: 'Compare Custom Extract' },
];

const DIFF_LABELS = {
  unchanged: { label: 'Unchanged', symbol: '=' },
  modified: { label: 'Modified text', symbol: '~' },
  moved: { label: 'Moved page (same text)', symbol: '⇄' },
  moved_modified: { label: 'Moved & edited', symbol: '⇅' },
  added: { label: 'Added section', symbol: '+' },
  removed: { label: 'Absent in target', symbol: '−' },
};

const LINK_STATUS_LABELS = {
  verified: 'Verified',
  broken: 'Broken link',
  unreachable: 'Unreachable',
  insecure_http: 'Insecure HTTP',
  invalid_url: 'Blocked unsafe URL',
  unverified: 'Unverified',
};

function LifecycleBadge({ status }) {
  const info = LIFECYCLE_STATUSES[status] || {
    label: status || 'Unknown',
    symbol: '?',
    description: '',
  };
  return (
    <span className={`ece-badge ece-badge--${status}`} title={info.description || undefined}>
      <span aria-hidden="true">{info.symbol}</span> {info.label}
    </span>
  );
}

function OcrBadge({ doc }) {
  if (!doc || (doc.sourceFormat !== 'scanned_pdf' && !doc.ocr?.applied)) {
    return (
      <span className="ece-badge ece-badge--digital">
        <span aria-hidden="true">▤</span> Digital text
      </span>
    );
  }
  const pct =
    typeof doc.ocr?.confidence === 'number' ? `${Math.round(doc.ocr.confidence * 100)}%` : 'unknown';
  return (
    <span className="ece-badge ece-badge--ocr">
      <span aria-hidden="true">⚠</span> Scanned PDF · OCR confidence {pct}
    </span>
  );
}

function SafeExternalLink({ url, label, className = '' }) {
  const safeUrl = sanitizeOfficialUrl(url);
  if (!safeUrl) {
    return (
      <span className="ece-blocked-link">
        Blocked unsafe/invalid link: <code>{String(url || '(empty)')}</code>
      </span>
    );
  }
  return (
    <a href={safeUrl} target="_blank" rel="noopener noreferrer" className={className}>
      {label}
    </a>
  );
}

function triggerTextDownload(filename, text) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

function ComparisonResults({ comparison, docLookup, project, audit, issues }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('inline');
  const [exportMessage, setExportMessage] = useState('');

  const visibleComparisons = useMemo(() => {
    if (statusFilter === 'all') return comparison.comparisons;
    if (statusFilter === 'ocr') return comparison.comparisons.filter((c) => c.ocrUncertain);
    if (statusFilter === 'renumbered') return comparison.comparisons.filter((c) => c.renumbered);
    return comparison.comparisons.filter((c) => c.status === statusFilter);
  }, [comparison.comparisons, statusFilter]);

  const { baseDoc, targetDoc, counts } = comparison;

  const handleDownloadSummary = () => {
    const report = buildAccessibleComparisonReport({
      project,
      comparison,
      audit,
      issues,
    });
    const safeSlug = String(project?.id || 'custom').replace(/[^a-z0-9-_]/gi, '-');
    triggerTextDownload(`${safeSlug}-comparison-summary.txt`, report);
    setExportMessage('Downloaded accessible plain-text summary with original source URLs.');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <div className="ece-comparison-results">
      {comparison.warnings.length > 0 && (
        <div className="ece-callout ece-callout--warn" role="region" aria-label="Comparison cautions">
          <h3>Review cautions</h3>
          <ul>
            {comparison.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <article className="ece-summary-card" aria-labelledby="ece-plain-summary-heading">
        <div className="ece-doc-header">
          <h3 id="ece-plain-summary-heading">Plain-language accessible summary</h3>
          <div className="ece-button-row ece-no-print">
            <button type="button" className="ece-btn ece-btn--secondary" onClick={handleDownloadSummary}>
              Download summary (.txt)
            </button>
            <button type="button" className="ece-btn ece-btn--secondary" onClick={handlePrint}>
              Print summary
            </button>
          </div>
        </div>
        <p>{comparison.plainLanguageSummary}</p>
        {exportMessage && (
          <p role="status" className="ece-status-line">
            {exportMessage}
          </p>
        )}
        <div className="ece-provenance-grid">
          <div>
            <strong>Base record (A):</strong> {baseDoc.title} ({baseDoc.version}){' '}
            <LifecycleBadge status={baseDoc.lifecycleStatus} /> <OcrBadge doc={baseDoc} />
            <div className="ece-meta-line">
              Docket: {baseDoc.provenance?.docketNumber || 'Unspecified'} · Record ID:{' '}
              {baseDoc.provenance?.recordId || baseDoc.id} · Published:{' '}
              {baseDoc.publicationDate || 'Not provided'} · Retrieved:{' '}
              {formatUtcTimestamp(baseDoc.retrievalTimestamp)}
            </div>
            {baseDoc.provenance?.officialUrl && (
              <div className="ece-meta-line">
                Original:{' '}
                <SafeExternalLink
                  url={baseDoc.provenance.officialUrl}
                  label={`${baseDoc.id} (${baseDoc.version})`}
                />
              </div>
            )}
          </div>
          <div>
            <strong>Compared record (B):</strong> {targetDoc.title} ({targetDoc.version}){' '}
            <LifecycleBadge status={targetDoc.lifecycleStatus} /> <OcrBadge doc={targetDoc} />
            <div className="ece-meta-line">
              Docket: {targetDoc.provenance?.docketNumber || 'Unspecified'} · Record ID:{' '}
              {targetDoc.provenance?.recordId || targetDoc.id} · Published:{' '}
              {targetDoc.publicationDate || 'Not provided'} · Retrieved:{' '}
              {formatUtcTimestamp(targetDoc.retrievalTimestamp)}
            </div>
            {targetDoc.provenance?.officialUrl && (
              <div className="ece-meta-line">
                Original:{' '}
                <SafeExternalLink
                  url={targetDoc.provenance.officialUrl}
                  label={`${targetDoc.id} (${targetDoc.version})`}
                />
              </div>
            )}
          </div>
        </div>
      </article>

      <div className="ece-filter-row ece-no-print">
        <div className="ece-filter-bar" role="group" aria-label="Filter compared sections by change status">
          {[
            { key: 'all', label: `All (${counts.total})` },
            { key: 'modified', label: `Modified (${counts.modified})` },
            { key: 'moved', label: `Moved (${counts.moved})` },
            { key: 'moved_modified', label: `Moved & edited (${counts.moved_modified})` },
            { key: 'added', label: `Added (${counts.added})` },
            { key: 'removed', label: `Absent (${counts.removed})` },
            { key: 'unchanged', label: `Unchanged (${counts.unchanged})` },
            { key: 'ocr', label: `OCR uncertain (${counts.ocrFlagged})` },
            ...(counts.renumbered > 0
              ? [{ key: 'renumbered', label: `Renumbered (${counts.renumbered})` }]
              : []),
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              className={`ece-chip ${statusFilter === item.key ? 'ece-chip--active' : ''}`}
              aria-pressed={statusFilter === item.key}
              onClick={() => setStatusFilter(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="ece-filter-bar" role="group" aria-label="Comparison display layout">
          <button
            type="button"
            className={`ece-chip ${viewMode === 'inline' ? 'ece-chip--active' : ''}`}
            aria-pressed={viewMode === 'inline'}
            onClick={() => setViewMode('inline')}
          >
            Inline diff
          </button>
          <button
            type="button"
            className={`ece-chip ${viewMode === 'side' ? 'ece-chip--active' : ''}`}
            aria-pressed={viewMode === 'side'}
            onClick={() => setViewMode('side')}
          >
            Side-by-side
          </button>
        </div>
      </div>

      <p role="status" aria-live="polite" className="ece-status-line">
        Showing {visibleComparisons.length} of {counts.total} section comparisons. Automated text
        differences are not proof of legal non-compliance.
      </p>

      {visibleComparisons.length === 0 ? (
        <p className="ece-empty">No sections match the selected filter.</p>
      ) : (
        <ul className="ece-diff-list">
          {visibleComparisons.map((item) => {
            const diffMeta = DIFF_LABELS[item.status] || { label: item.status, symbol: '•' };
            const baseSource = item.baseRef ? docLookup.get(item.baseRef.documentId) : null;
            const targetSource = item.targetRef ? docLookup.get(item.targetRef.documentId) : null;

            return (
              <li
                key={`${item.key}-${item.baseRef?.page ?? 'x'}-${item.targetRef?.page ?? 'y'}`}
                className="ece-diff-card"
              >
                <div className="ece-diff-header">
                  <h4>{item.heading}</h4>
                  <div className="ece-badge-row">
                    <span className={`ece-badge ece-badge--diff-${item.status}`}>
                      <span aria-hidden="true">{diffMeta.symbol}</span> {diffMeta.label}
                    </span>
                    {item.renumbered && (
                      <span className="ece-badge ece-badge--diff-moved">
                        <span aria-hidden="true">№</span> Renumbered ID
                      </span>
                    )}
                    {item.numericChanged && (
                      <span className="ece-badge ece-badge--numeric">
                        <span aria-hidden="true">#</span> Numeric/unit change
                      </span>
                    )}
                    {item.ocrUncertain && (
                      <span className="ece-badge ece-badge--ocr">
                        <span aria-hidden="true">⚠</span> OCR uncertainty
                      </span>
                    )}
                    {item.ocrOnlySuspected && (
                      <span className="ece-badge ece-badge--ocr">
                        <span aria-hidden="true">?</span> Possible OCR artifact
                      </span>
                    )}
                  </div>
                </div>

                <div className="ece-ref-strip">
                  <span>
                    <strong>Base ref:</strong>{' '}
                    {item.baseRef
                      ? `${item.baseRef.documentId} · ${item.baseRef.version} · p. ${item.baseRef.page} · ${item.baseRef.sectionId} · ${item.baseRef.publicationDate}`
                      : 'Not present'}
                    {baseSource?.provenance?.officialUrl && (
                      <>
                        {' '}
                        (<SafeExternalLink url={baseSource.provenance.officialUrl} label="source" />)
                      </>
                    )}
                  </span>
                  <span>
                    <strong>Target ref:</strong>{' '}
                    {item.targetRef
                      ? `${item.targetRef.documentId} · ${item.targetRef.version} · p. ${item.targetRef.page} · ${item.targetRef.sectionId} · ${item.targetRef.publicationDate}`
                      : 'Not present'}
                    {targetSource?.provenance?.officialUrl && (
                      <>
                        {' '}
                        (<SafeExternalLink url={targetSource.provenance.officialUrl} label="source" />)
                      </>
                    )}
                  </span>
                </div>

                <p className="ece-review-note">{item.reviewPrompt}</p>

                {item.ocrNotes.length > 0 && (
                  <div className="ece-ocr-note">
                    <strong>OCR caution:</strong>
                    <ul>
                      {item.ocrNotes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {viewMode === 'side' ? (
                  <div className="ece-side-by-side" aria-label="Side-by-side section comparison">
                    <div className="ece-diff-text">
                      <strong>Base ({baseDoc.version}):</strong>
                      <p>{item.beforeText || 'Section not present in base document.'}</p>
                    </div>
                    <div className="ece-diff-text">
                      <strong>Target ({targetDoc.version}):</strong>
                      <p>{item.afterText || 'Section not present in target document.'}</p>
                    </div>
                  </div>
                ) : (
                  <div className="ece-diff-text" aria-label="Word-level text comparison">
                    {item.wordDiff.map((part, idx) => {
                      if (part.type === 'added') {
                        return (
                          <ins key={idx} className="ece-ins">
                            <span className="ece-sr-only">added: </span>
                            {part.value}{' '}
                          </ins>
                        );
                      }
                      if (part.type === 'removed') {
                        return (
                          <del key={idx} className="ece-del">
                            <span className="ece-sr-only">removed: </span>
                            {part.value}{' '}
                          </del>
                        );
                      }
                      return <span key={idx}>{part.value} </span>;
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function getDefaultComparisonPair(docs) {
  if (!docs || docs.length === 0) return { base: SAMPLE_DOCUMENTS[0].id, target: SAMPLE_DOCUMENTS[1].id };
  const byId = new Map(docs.map((d) => [d.id, d]));
  const supersededWithTarget = docs.find((d) => d.supersededBy && byId.has(d.supersededBy));
  if (supersededWithTarget) {
    return { base: supersededWithTarget.id, target: supersededWithTarget.supersededBy };
  }
  const withPredecessor = docs.find((d) => d.supersedes && byId.has(d.supersedes));
  if (withPredecessor) {
    return { base: withPredecessor.supersedes, target: withPredecessor.id };
  }
  if (docs.length >= 2) {
    return { base: docs[0].id, target: docs[docs.length - 1].id };
  }
  return { base: docs[0].id, target: docs[0].id };
}

export default function ConsentHearingExplorer() {
  const [selectedProjectId, setSelectedProjectId] = useState(SAMPLE_PROJECTS[0].id);
  const [activeTab, setActiveTab] = useState('records');

  // Record filters (project, authority, location, document type, lifecycle status, publication date)
  const [authorityFilter, setAuthorityFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [lifecycleFilter, setLifecycleFilter] = useState('');
  const [dateFromFilter, setDateFromFilter] = useState('');
  const [dateToFilter, setDateToFilter] = useState('');
  const [dateSortOrder, setDateSortOrder] = useState('asc');

  // Version comparison selection
  const [baseDocId, setBaseDocId] = useState('doc-p1-consent-orig');
  const [targetDocId, setTargetDocId] = useState('doc-p1-consent-amend');

  // Issue register state (in-memory only — never saved to localStorage/sessionStorage)
  const [issues, setIssues] = useState(SAMPLE_ISSUES);
  const [issueCategoryFilter, setIssueCategoryFilter] = useState('');
  const [issueStatusFilter, setIssueStatusFilter] = useState('');
  const [issueSearch, setIssueSearch] = useState('');
  const [newIssueCategory, setNewIssueCategory] = useState('public_question');
  const [newIssueTopic, setNewIssueTopic] = useState('');
  const [newIssueSummary, setNewIssueSummary] = useState('');
  const [newIssueDocId, setNewIssueDocId] = useState('doc-p1-notice-final');
  const [newIssuePage, setNewIssuePage] = useState('1');
  const [newIssueSection, setNewIssueSection] = useState('');
  const [newIssueResponseDocId, setNewIssueResponseDocId] = useState('');
  const [newIssueResponsePage, setNewIssueResponsePage] = useState('1');
  const [newIssueResponseSection, setNewIssueResponseSection] = useState('');
  const [newIssueResponseQuote, setNewIssueResponseQuote] = useState('');
  const [issueFormMessage, setIssueFormMessage] = useState('');
  const [issueFormError, setIssueFormError] = useState('');

  // Local URL check input on Audits tab
  const [urlAuditInput, setUrlAuditInput] = useState('');

  // Custom redacted extract comparison state (in-memory only)
  const [customTitleA, setCustomTitleA] = useState('Original order extract');
  const [customVersionA, setCustomVersionA] = useState('v1.0-final');
  const [customDateA, setCustomDateA] = useState('');
  const [customLifecycleA, setCustomLifecycleA] = useState('superseded');
  const [customScannedA, setCustomScannedA] = useState(false);
  const [customConfA, setCustomConfA] = useState('0.72');
  const [customTextA, setCustomTextA] = useState('');

  const [customTitleB, setCustomTitleB] = useState('Amended or OCR extract');
  const [customVersionB, setCustomVersionB] = useState('v2.0-amended');
  const [customDateB, setCustomDateB] = useState('');
  const [customLifecycleB, setCustomLifecycleB] = useState('amended');
  const [customScannedB, setCustomScannedB] = useState(false);
  const [customConfB, setCustomConfB] = useState('0.70');
  const [customTextB, setCustomTextB] = useState('');
  const [customResult, setCustomResult] = useState(null);

  const docLookup = useMemo(() => new Map(SAMPLE_DOCUMENTS.map((d) => [d.id, d])), []);
  const filterOptions = useMemo(
    () => getAvailableFilterOptions(SAMPLE_PROJECTS, SAMPLE_DOCUMENTS),
    [],
  );

  const linkingResult = useMemo(
    () =>
      linkProjectDocuments(SAMPLE_PROJECTS, SAMPLE_DOCUMENTS, {
        filterAuthority: authorityFilter,
        filterLocation: locationFilter,
        filterType: typeFilter,
        filterLifecycle: lifecycleFilter,
        filterDateFrom: dateFromFilter,
        filterDateTo: dateToFilter,
        sortOrder: dateSortOrder,
      }),
    [
      authorityFilter,
      locationFilter,
      typeFilter,
      lifecycleFilter,
      dateFromFilter,
      dateToFilter,
      dateSortOrder,
    ],
  );

  const allLinkingResult = useMemo(
    () => linkProjectDocuments(SAMPLE_PROJECTS, SAMPLE_DOCUMENTS),
    [],
  );

  const activeGroup = useMemo(
    () =>
      linkingResult.groups.find((g) => g.project.id === selectedProjectId) ||
      linkingResult.groups[0],
    [linkingResult.groups, selectedProjectId],
  );

  const unfilteredProjectDocs = useMemo(
    () =>
      allLinkingResult.groups.find((g) => g.project.id === selectedProjectId)?.documents || [],
    [allLinkingResult.groups, selectedProjectId],
  );

  const activeNamesakeWarnings = useMemo(
    () =>
      allLinkingResult.namesakeWarnings.filter(
        (w) => w.projectA.id === selectedProjectId || w.projectB.id === selectedProjectId,
      ),
    [allLinkingResult.namesakeWarnings, selectedProjectId],
  );

  const activeProject = activeGroup?.project;

  const handleProjectChange = (nextProjectId) => {
    setSelectedProjectId(nextProjectId);
    const docs =
      allLinkingResult.groups.find((g) => g.project.id === nextProjectId)?.documents || [];
    const pair = getDefaultComparisonPair(docs);
    setBaseDocId(pair.base);
    setTargetDocId(pair.target);
    if (docs[0]) {
      setNewIssueDocId(docs[0].id);
    }
    setNewIssueResponseDocId('');
  };

  const handleResetRecordFilters = () => {
    setAuthorityFilter('');
    setLocationFilter('');
    setTypeFilter('');
    setLifecycleFilter('');
    setDateFromFilter('');
    setDateToFilter('');
    setDateSortOrder('asc');
  };

  const handleJumpToCompare = (docAId, docBId) => {
    setBaseDocId(docAId);
    setTargetDocId(docBId);
    setActiveTab('compare');
  };

  const activeBaseDoc = docLookup.get(baseDocId) || unfilteredProjectDocs[0] || SAMPLE_DOCUMENTS[0];
  const activeTargetDoc =
    docLookup.get(targetDocId) ||
    unfilteredProjectDocs[unfilteredProjectDocs.length - 1] ||
    SAMPLE_DOCUMENTS[1];

  const activeComparison = useMemo(
    () => compareDocuments(activeBaseDoc, activeTargetDoc),
    [activeBaseDoc, activeTargetDoc],
  );

  const auditResult = useMemo(
    () => auditAnnexuresAndLinks(activeProject, unfilteredProjectDocs),
    [activeProject, unfilteredProjectDocs],
  );

  const comparisonPresets = useMemo(() => {
    const presets = [];
    const byId = new Map(unfilteredProjectDocs.map((d) => [d.id, d]));
    for (const doc of unfilteredProjectDocs) {
      if (doc.supersededBy && byId.has(doc.supersededBy)) {
        const successor = byId.get(doc.supersededBy);
        presets.push({
          id: `preset-${doc.id}-${successor.id}`,
          label: `${doc.version} vs ${successor.version} (${DOCUMENT_TYPES[doc.documentType] || doc.documentType})`,
          baseId: doc.id,
          targetId: successor.id,
        });
      }
    }
    const latestOrder = [...unfilteredProjectDocs]
      .reverse()
      .find((d) => d.documentType === 'consent_order');
    const latestCompliance = [...unfilteredProjectDocs]
      .reverse()
      .find((d) => d.documentType === 'compliance_report');
    if (latestOrder && latestCompliance) {
      presets.push({
        id: `preset-${latestOrder.id}-${latestCompliance.id}`,
        label: `Consent (${latestOrder.version}) vs Compliance (${latestCompliance.version})`,
        baseId: latestOrder.id,
        targetId: latestCompliance.id,
      });
    }
    return presets;
  }, [unfilteredProjectDocs]);

  const projectIssues = useMemo(
    () => issues.filter((item) => item.projectId === selectedProjectId),
    [issues, selectedProjectId],
  );

  const filteredIssues = useMemo(() => {
    const q = issueSearch.trim().toLowerCase();
    return projectIssues
      .filter((item) => (!issueCategoryFilter ? true : item.category === issueCategoryFilter))
      .filter((item) => (!issueStatusFilter ? true : item.status === issueStatusFilter))
      .filter((item) => {
        if (!q) return true;
        return (
          item.id.toLowerCase().includes(q) ||
          item.topic.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          (item.reviewNote || '').toLowerCase().includes(q)
        );
      });
  }, [projectIssues, issueCategoryFilter, issueStatusFilter, issueSearch]);

  const dossierStats = useMemo(() => {
    const counts = { draft: 0, final: 0, amended: 0, superseded: 0, scanned: 0 };
    for (const d of unfilteredProjectDocs) {
      if (counts[d.lifecycleStatus] !== undefined) counts[d.lifecycleStatus] += 1;
      if (d.sourceFormat === 'scanned_pdf' || d.ocr?.applied) counts.scanned += 1;
    }
    return counts;
  }, [unfilteredProjectDocs]);

  const urlCheckResult = useMemo(() => {
    if (!urlAuditInput.trim()) return null;
    return auditSingleUrl(urlAuditInput, { recordedStatus: 'unverified' });
  }, [urlAuditInput]);

  const handleAddIssue = (e) => {
    e.preventDefault();
    setIssueFormError('');
    setIssueFormMessage('');

    const cleanTopic = sanitizeTextField(newIssueTopic, { max: 120, multiline: false });
    const cleanSummary = sanitizeTextField(newIssueSummary, { max: 800, multiline: true });
    const cleanSection = sanitizeTextField(newIssueSection, { max: 60, multiline: false });
    const cleanResponseSection = sanitizeTextField(newIssueResponseSection, {
      max: 60,
      multiline: false,
    });
    const cleanResponseQuote = sanitizeTextField(newIssueResponseQuote, {
      max: 400,
      multiline: true,
    });

    if (!cleanTopic || !cleanSummary) {
      setIssueFormError('Enter both a topic and a brief redacted summary.');
      return;
    }

    const piiFindings = detectSensitivePii(
      `${cleanTopic} ${cleanSummary} ${cleanResponseQuote}`,
    );
    if (piiFindings.length > 0) {
      const labels = piiFindings.map((p) => p.label).join(', ');
      setIssueFormError(
        `Entry blocked to protect privacy: detected ${labels}. Redact personal contact details or ID numbers before adding.`,
      );
      return;
    }

    const sourceDoc = docLookup.get(newIssueDocId);
    const responseDoc = newIssueResponseDocId ? docLookup.get(newIssueResponseDocId) : null;
    const nextNumber = issues.length + 1;
    const id = `ISS-${String(nextNumber).padStart(3, '0')}`;

    setIssues((prev) => [
      {
        id,
        projectId: selectedProjectId,
        category: newIssueCategory,
        topic: cleanTopic,
        status: responseDoc ? 'partially_addressed' : 'open',
        summary: cleanSummary,
        raisedRef: {
          documentId: newIssueDocId,
          version: sourceDoc?.version || 'unknown',
          page: Math.max(1, Number(newIssuePage) || 1),
          sectionId: cleanSection || 'GENERAL',
          quote: 'Added locally in session memory — verify against original document.',
          ocrUncertain: sourceDoc?.sourceFormat === 'scanned_pdf',
        },
        responseRef: responseDoc
          ? {
              documentId: responseDoc.id,
              version: responseDoc.version,
              page: Math.max(1, Number(newIssueResponsePage) || 1),
              sectionId: cleanResponseSection || 'GENERAL',
              quote:
                cleanResponseQuote ||
                'Linked response record — verify exact clause in original document.',
            }
          : null,
        reviewNote: 'Local in-memory entry (not saved or transmitted).',
      },
      ...prev,
    ]);
    setNewIssueTopic('');
    setNewIssueSummary('');
    setNewIssueSection('');
    setNewIssueResponseDocId('');
    setNewIssueResponseSection('');
    setNewIssueResponseQuote('');
    setIssueFormMessage(`Added ${id} to the local session register.`);
  };

  const handleIssueStatusUpdate = (issueId, nextStatus) => {
    setIssues((prev) =>
      prev.map((item) => (item.id === issueId ? { ...item, status: nextStatus } : item)),
    );
  };

  const customTooLong =
    customTextA.length > MAX_CUSTOM_TEXT_LENGTH || customTextB.length > MAX_CUSTOM_TEXT_LENGTH;

  const handleRunCustomCompare = () => {
    if (customTooLong || (!customTextA.trim() && !customTextB.trim())) return;
    const parsedA = parseCustomExtract(customTextA, {
      id: 'CUSTOM-A',
      title: customTitleA.trim() || 'Extract A',
      version: customVersionA.trim() || 'v1.0-local',
      publicationDate: customDateA,
      lifecycleStatus: customLifecycleA,
      isScanned: customScannedA,
      ocrConfidence: Number(customConfA) || 0.72,
    });
    const parsedB = parseCustomExtract(customTextB, {
      id: 'CUSTOM-B',
      title: customTitleB.trim() || 'Extract B',
      version: customVersionB.trim() || 'v2.0-local',
      publicationDate: customDateB,
      lifecycleStatus: customLifecycleB,
      isScanned: customScannedB,
      ocrConfidence: Number(customConfB) || 0.7,
    });
    const cmp = compareDocuments(parsedA, parsedB);
    const annexureRefs = [
      ...extractAnnexureReferences(parsedA).map((r) => ({ ...r, docLabel: parsedA.title })),
      ...extractAnnexureReferences(parsedB).map((r) => ({ ...r, docLabel: parsedB.title })),
    ];
    const localLookup = new Map([
      [parsedA.id, parsedA],
      [parsedB.id, parsedB],
    ]);
    setCustomResult({ comparison: cmp, annexureRefs, localLookup });
  };

  const handleClearCustom = () => {
    setCustomTextA('');
    setCustomTextB('');
    setCustomDateA('');
    setCustomDateB('');
    setCustomResult(null);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      const targetButton = document.getElementById(`ece-tab-${TABS[nextIndex].id}`);
      targetButton?.focus();
    }
  };

  const hasActiveRecordFilters = Boolean(
    authorityFilter ||
      locationFilter ||
      typeFilter ||
      lifecycleFilter ||
      dateFromFilter ||
      dateToFilter ||
      dateSortOrder !== 'asc',
  );

  return (
    <section className="section ece-explorer" aria-labelledby="ece-page-title">
      <a href="#ece-main-workspace" className="ece-skip-link">
        Skip to explorer workspace
      </a>

      <div className="container">
        <Link to="/learn" className="ece-back-link ece-no-print">
          ← Learn
        </Link>

        <header className="ece-header">
          <h1 id="ece-page-title">
            Environmental consent hearing document version and compliance comparison explorer
          </h1>
          <p className="ece-lead">
            Compare publicly available hearing notices, resident submissions, consent orders, and
            compliance reports across versions. Built with fictional illustrative records on{' '}
            <code>.example</code> domains. Everything runs in browser memory — nothing is uploaded
            or stored.
          </p>
        </header>

        <aside className="ece-callout ece-callout--disclaimer" aria-label="Legal neutrality notice">
          <strong>Important notice:</strong> {LEGAL_NEUTRALITY_DISCLAIMER}
        </aside>

        <section className="ece-project-bar" aria-labelledby="ece-project-picker-heading">
          <div className="ece-project-select-wrap">
            <label htmlFor="ece-project-select" id="ece-project-picker-heading">
              Select project dossier
            </label>
            <select
              id="ece-project-select"
              value={selectedProjectId}
              onChange={(e) => handleProjectChange(e.target.value)}
            >
              {SAMPLE_PROJECTS.map((proj) => (
                <option key={proj.id} value={proj.id}>
                  {proj.name} ({proj.docketNumber})
                </option>
              ))}
            </select>
          </div>
          {activeProject && (
            <div className="ece-project-meta">
              <p>
                <strong>Project ID:</strong> <code>{activeProject.id}</code> ·{' '}
                <strong>Docket:</strong> {activeProject.docketNumber} ·{' '}
                <strong>Authority:</strong> {activeProject.authority} ·{' '}
                <strong>Location:</strong> {activeProject.location}
              </p>
              <p>{activeProject.summary}</p>
              <div className="ece-badge-row" aria-label="Dossier snapshot">
                <span className="ece-badge ece-badge--digital">
                  {unfilteredProjectDocs.length} linked record(s)
                </span>
                <span className="ece-badge ece-badge--draft">Draft: {dossierStats.draft}</span>
                <span className="ece-badge ece-badge--final">Final: {dossierStats.final}</span>
                <span className="ece-badge ece-badge--amended">Amended: {dossierStats.amended}</span>
                <span className="ece-badge ece-badge--superseded">
                  Superseded: {dossierStats.superseded}
                </span>
                {dossierStats.scanned > 0 && (
                  <span className="ece-badge ece-badge--ocr">
                    OCR scanned: {dossierStats.scanned}
                  </span>
                )}
                <span className="ece-badge ece-badge--category">
                  Missing annexures: {auditResult.missingAnnexures.length}
                </span>
                <span className="ece-badge ece-badge--link-broken">
                  Flagged links: {auditResult.linkIssues.length}
                </span>
              </div>
            </div>
          )}
        </section>

        {activeNamesakeWarnings.length > 0 && (
          <aside className="ece-callout ece-callout--namesake" role="alert">
            <h2>Similarly named project disambiguation</h2>
            <ul>
              {activeNamesakeWarnings.map((w) => (
                <li key={w.id}>
                  <strong>{w.projectA.name}</strong> (<code>{w.projectA.id}</code>,{' '}
                  {w.projectA.docketNumber}) and <strong>{w.projectB.name}</strong> (
                  <code>{w.projectB.id}</code>, {w.projectB.docketNumber}): {w.message}
                </li>
              ))}
            </ul>
          </aside>
        )}

        {(activeGroup?.mismatchedProjectDocs?.length > 0 ||
          allLinkingResult.orphanDocuments.length > 0 ||
          activeGroup?.lineageWarnings?.length > 0) && (
          <aside className="ece-callout ece-callout--warn" role="region" aria-label="Linking alerts">
            <h2>Linking & version lineage alerts</h2>
            <ul>
              {activeGroup?.mismatchedProjectDocs?.map((doc) => (
                <li key={doc.id}>
                  Held out <strong>{doc.title}</strong> ({doc.id}):{' '}
                  {doc.mismatchReasons.join(', ')}.
                </li>
              ))}
              {allLinkingResult.orphanDocuments.map((doc) => (
                <li key={doc.id}>
                  Orphan record <strong>{doc.title}</strong> (<code>{doc.id}</code>) has no
                  matching project record.
                </li>
              ))}
              {activeGroup?.lineageWarnings?.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          </aside>
        )}

        <div id="ece-main-workspace" className="ece-tablist ece-no-print" role="tablist" aria-label="Explorer workspace sections">
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              id={`ece-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`ece-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={`ece-tab ${activeTab === tab.id ? 'ece-tab--active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: Records & Linking */}
        <div
          id="ece-panel-records"
          role="tabpanel"
          aria-labelledby="ece-tab-records"
          hidden={activeTab !== 'records'}
          className="ece-panel"
        >
          <h2>Linked documents & provenance</h2>
          <p>
            Records are linked strictly by canonical project ID, issuing authority, location, and
            docket number. Lifecycle badges distinguish draft, final, amended, and superseded
            records.
          </p>

          <details className="ece-details">
            <summary>Lifecycle status guide (Draft vs Final vs Amended vs Superseded)</summary>
            <ul className="ece-legend-list">
              {Object.entries(LIFECYCLE_STATUSES).map(([key, info]) => (
                <li key={key}>
                  <LifecycleBadge status={key} /> — {info.description}
                </li>
              ))}
            </ul>
          </details>

          <div className="ece-controls-grid ece-controls-grid--3">
            <label htmlFor="ece-authority-filter">
              Filter by authority
              <select
                id="ece-authority-filter"
                value={authorityFilter}
                onChange={(e) => setAuthorityFilter(e.target.value)}
              >
                <option value="">All authorities</option>
                {filterOptions.authorities.map((auth) => (
                  <option key={auth} value={auth}>
                    {auth}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor="ece-location-filter">
              Filter by location
              <select
                id="ece-location-filter"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
              >
                <option value="">All locations</option>
                {filterOptions.locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor="ece-type-filter">
              Filter by document type
              <select
                id="ece-type-filter"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="">All document types</option>
                {Object.entries(DOCUMENT_TYPES).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor="ece-lifecycle-filter">
              Filter by lifecycle status
              <select
                id="ece-lifecycle-filter"
                value={lifecycleFilter}
                onChange={(e) => setLifecycleFilter(e.target.value)}
              >
                <option value="">All lifecycle statuses</option>
                {Object.entries(LIFECYCLE_STATUSES).map(([value, info]) => (
                  <option key={value} value={value}>
                    {info.label}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor="ece-date-from">
              Published from (YYYY-MM-DD)
              <input
                id="ece-date-from"
                type="date"
                value={dateFromFilter}
                onChange={(e) => setDateFromFilter(e.target.value)}
              />
            </label>

            <label htmlFor="ece-date-to">
              Published to (YYYY-MM-DD)
              <input
                id="ece-date-to"
                type="date"
                value={dateToFilter}
                onChange={(e) => setDateToFilter(e.target.value)}
              />
            </label>

            <label htmlFor="ece-date-sort">
              Sort by publication date
              <select
                id="ece-date-sort"
                value={dateSortOrder}
                onChange={(e) => setDateSortOrder(e.target.value)}
              >
                <option value="asc">Oldest first</option>
                <option value="desc">Newest first</option>
              </select>
            </label>
          </div>

          {hasActiveRecordFilters && (
            <div className="ece-button-row">
              <button
                type="button"
                className="ece-btn ece-btn--secondary"
                onClick={handleResetRecordFilters}
              >
                Reset record filters
              </button>
            </div>
          )}

          <p role="status" aria-live="polite" className="ece-status-line">
            {activeGroup?.documents.length || 0} linked record(s) displayed for{' '}
            {activeProject?.docketNumber}.
          </p>

          {activeGroup?.documents.length ? (
            <ul className="ece-doc-list">
              {activeGroup.documents.map((doc) => {
                const successorDoc = doc.supersededBy ? docLookup.get(doc.supersededBy) : null;
                const predecessorDoc = doc.supersedes ? docLookup.get(doc.supersedes) : null;
                const dateDisplay = isValidIsoDate(doc.publicationDate)
                  ? doc.publicationDate
                  : doc.publicationDate || 'Not provided';

                return (
                  <li key={doc.id} className="ece-doc-card">
                    <div className="ece-doc-header">
                      <div>
                        <h3>{doc.title}</h3>
                        <p className="ece-meta-line">
                          {DOCUMENT_TYPES[doc.documentType] || doc.documentType} · Version{' '}
                          <strong>{doc.version}</strong> · ID <code>{doc.id}</code>
                        </p>
                      </div>
                      <div className="ece-badge-row">
                        <LifecycleBadge status={doc.lifecycleStatus} />
                        <OcrBadge doc={doc} />
                      </div>
                    </div>

                    <dl className="ece-dl">
                      <div>
                        <dt>Authority</dt>
                        <dd>{doc.authority}</dd>
                      </div>
                      <div>
                        <dt>Location</dt>
                        <dd>{doc.location}</dd>
                      </div>
                      <div>
                        <dt>Provenance</dt>
                        <dd>
                          {doc.provenance.portal} (Record <code>{doc.provenance.recordId}</code>,
                          Docket <code>{doc.provenance.docketNumber}</code>)
                        </dd>
                      </div>
                      <div>
                        <dt>Publication date</dt>
                        <dd>{dateDisplay}</dd>
                      </div>
                      <div>
                        <dt>Retrieval timestamp</dt>
                        <dd>{formatUtcTimestamp(doc.retrievalTimestamp)}</dd>
                      </div>
                      <div>
                        <dt>Original record</dt>
                        <dd>
                          <SafeExternalLink
                            url={doc.provenance.officialUrl}
                            label="Open official record"
                          />
                        </dd>
                      </div>
                    </dl>

                    {(doc.supersedes || doc.supersededBy) && (
                      <div className="ece-lineage-bar">
                        <p className="ece-lineage">
                          {doc.supersedes && (
                            <span>
                              Supersedes: <code>{doc.supersedes}</code>
                            </span>
                          )}
                          {doc.supersedes && doc.supersededBy && ' · '}
                          {doc.supersededBy && (
                            <span>
                              Superseded by: <code>{doc.supersededBy}</code>
                            </span>
                          )}
                        </p>
                        {successorDoc && (
                          <button
                            type="button"
                            className="ece-btn ece-btn--secondary ece-no-print"
                            onClick={() => handleJumpToCompare(doc.id, successorDoc.id)}
                          >
                            Compare with newer version
                          </button>
                        )}
                        {!successorDoc && predecessorDoc && (
                          <button
                            type="button"
                            className="ece-btn ece-btn--secondary ece-no-print"
                            onClick={() => handleJumpToCompare(predecessorDoc.id, doc.id)}
                          >
                            Compare with prior version
                          </button>
                        )}
                      </div>
                    )}

                    {doc.ocr?.applied && (
                      <div className="ece-ocr-note">
                        <strong>OCR uncertainty notice:</strong> Extracted with {doc.ocr.engine} (
                        overall confidence {Math.round((doc.ocr.confidence || 0) * 100)}%). Uncertain
                        pages: {doc.ocr.uncertainPages.join(', ') || 'none listed'}. Always confirm
                        figures and wording against the scanned original.
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="ece-empty">No documents match the current filters.</p>
          )}
        </div>

        {/* TAB 2: Compare Versions */}
        <div
          id="ece-panel-compare"
          role="tabpanel"
          aria-labelledby="ece-tab-compare"
          hidden={activeTab !== 'compare'}
          className="ece-panel"
        >
          <h2>Version & section comparison</h2>
          <p>
            Sections are aligned by section ID, normalized heading, renumbered heading, and text
            similarity so reordered pages are labelled as moved rather than falsely reported as
            removed and added. Original page numbers and source references are preserved for both
            copies.
          </p>

          {comparisonPresets.length > 0 && (
            <div className="ece-filter-bar ece-no-print" role="group" aria-label="Quick version comparison pairs">
              {comparisonPresets.map((preset) => {
                const isSelected = baseDocId === preset.baseId && targetDocId === preset.targetId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`ece-chip ${isSelected ? 'ece-chip--active' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setBaseDocId(preset.baseId);
                      setTargetDocId(preset.targetId);
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="ece-controls-grid">
            <label htmlFor="ece-base-doc">
              Base record (A)
              <select
                id="ece-base-doc"
                value={baseDocId}
                onChange={(e) => setBaseDocId(e.target.value)}
              >
                {SAMPLE_DOCUMENTS.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    [{LIFECYCLE_STATUSES[doc.lifecycleStatus]?.label}] {doc.title} ({doc.version})
                    {doc.projectId !== selectedProjectId ? ' — OTHER PROJECT' : ''}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor="ece-target-doc">
              Compared record (B)
              <select
                id="ece-target-doc"
                value={targetDocId}
                onChange={(e) => setTargetDocId(e.target.value)}
              >
                {SAMPLE_DOCUMENTS.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    [{LIFECYCLE_STATUSES[doc.lifecycleStatus]?.label}] {doc.title} ({doc.version})
                    {doc.projectId !== selectedProjectId ? ' — OTHER PROJECT' : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <ComparisonResults
            comparison={activeComparison}
            docLookup={docLookup}
            project={activeProject}
            audit={auditResult}
            issues={projectIssues}
          />
        </div>

        {/* TAB 3: Issue Register */}
        <div
          id="ece-panel-issues"
          role="tabpanel"
          aria-labelledby="ece-tab-issues"
          hidden={activeTab !== 'issues'}
          className="ece-panel"
        >
          <h2>Traceable issue & commitment register</h2>
          <p>
            Tracks public questions, proponent commitments, authority commitments, and consent
            conditions back to their exact document ID, version, page, and section. Statuses track
            textual coverage only — not legal compliance.
          </p>

          <div className="ece-controls-grid ece-controls-grid--3">
            <label htmlFor="ece-issue-cat-filter">
              Category
              <select
                id="ece-issue-cat-filter"
                value={issueCategoryFilter}
                onChange={(e) => setIssueCategoryFilter(e.target.value)}
              >
                <option value="">All categories</option>
                {Object.entries(ISSUE_CATEGORIES).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label htmlFor="ece-issue-status-filter">
              Status
              <select
                id="ece-issue-status-filter"
                value={issueStatusFilter}
                onChange={(e) => setIssueStatusFilter(e.target.value)}
              >
                <option value="">All statuses</option>
                {Object.entries(ISSUE_STATUSES).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label htmlFor="ece-issue-search">
              Search topic or text
              <input
                id="ece-issue-search"
                type="search"
                value={issueSearch}
                onChange={(e) => setIssueSearch(e.target.value)}
                placeholder="e.g. groundwater, TSS, greenbelt"
              />
            </label>
          </div>

          <p role="status" aria-live="polite" className="ece-status-line">
            Showing {filteredIssues.length} register entry(ies) for {activeProject?.docketNumber}.
          </p>

          {filteredIssues.length === 0 ? (
            <p className="ece-empty">No issue register entries match the current filters.</p>
          ) : (
            <ul className="ece-issue-list">
              {filteredIssues.map((issue) => {
                const raisedDoc = docLookup.get(issue.raisedRef?.documentId);
                const responseDoc = issue.responseRef
                  ? docLookup.get(issue.responseRef.documentId)
                  : null;
                const raisedIsOcr =
                  Boolean(issue.raisedRef?.ocrUncertain) ||
                  raisedDoc?.sourceFormat === 'scanned_pdf' ||
                  Boolean(raisedDoc?.ocr?.applied);
                const responseIsOcr =
                  Boolean(issue.responseRef?.ocrUncertain) ||
                  responseDoc?.sourceFormat === 'scanned_pdf' ||
                  Boolean(responseDoc?.ocr?.applied);

                return (
                  <li key={issue.id} className="ece-issue-card">
                    <div className="ece-doc-header">
                      <div>
                        <h3>
                          <code>{issue.id}</code> · {issue.topic}
                        </h3>
                        <p>{issue.summary}</p>
                      </div>
                      <span className="ece-badge ece-badge--category">
                        {ISSUE_CATEGORIES[issue.category] || issue.category}
                      </span>
                    </div>

                    <div className="ece-provenance-grid">
                      <div>
                        <strong>Raised / sourced in:</strong>{' '}
                        <code>
                          {issue.raisedRef.documentId} ({issue.raisedRef.version}, p.{' '}
                          {issue.raisedRef.page}, {issue.raisedRef.sectionId})
                        </code>{' '}
                        {raisedDoc && <LifecycleBadge status={raisedDoc.lifecycleStatus} />}
                        {raisedIsOcr && (
                          <span className="ece-badge ece-badge--ocr ece-inline-badge">
                            ⚠ OCR source
                          </span>
                        )}
                        <blockquote>{issue.raisedRef.quote}</blockquote>
                        {raisedDoc && (
                          <div className="ece-meta-line">
                            Published: {raisedDoc.publicationDate} · Retrieved:{' '}
                            {formatUtcTimestamp(raisedDoc.retrievalTimestamp)} ·{' '}
                            <SafeExternalLink
                              url={raisedDoc.provenance?.officialUrl}
                              label="Open source record"
                            />
                          </div>
                        )}
                      </div>
                      <div>
                        <strong>Linked response / commitment:</strong>{' '}
                        {issue.responseRef ? (
                          <>
                            <code>
                              {issue.responseRef.documentId} ({issue.responseRef.version}, p.{' '}
                              {issue.responseRef.page}, {issue.responseRef.sectionId})
                            </code>{' '}
                            {responseDoc && <LifecycleBadge status={responseDoc.lifecycleStatus} />}
                            {responseIsOcr && (
                              <span className="ece-badge ece-badge--ocr ece-inline-badge">
                                ⚠ OCR source
                              </span>
                            )}
                            <blockquote>{issue.responseRef.quote}</blockquote>
                            {responseDoc && (
                              <div className="ece-meta-line">
                                Published: {responseDoc.publicationDate} · Retrieved:{' '}
                                {formatUtcTimestamp(responseDoc.retrievalTimestamp)} ·{' '}
                                <SafeExternalLink
                                  url={responseDoc.provenance?.officialUrl}
                                  label="Open linked record"
                                />
                                {(responseDoc.lifecycleStatus === 'draft' ||
                                  responseDoc.lifecycleStatus === 'superseded') && (
                                  <span>
                                    {' '}
                                    · Note: linked response is {responseDoc.lifecycleStatus}.
                                  </span>
                                )}
                              </div>
                            )}
                          </>
                        ) : (
                          <span>No linked response reference in current bundle.</span>
                        )}
                      </div>
                    </div>

                    <div className="ece-issue-footer">
                      <label htmlFor={`ece-status-${issue.id}`}>
                        Tracking status
                        <select
                          id={`ece-status-${issue.id}`}
                          value={issue.status}
                          onChange={(e) => handleIssueStatusUpdate(issue.id, e.target.value)}
                        >
                          {Object.entries(ISSUE_STATUSES).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      {issue.reviewNote && <p className="ece-review-note">{issue.reviewNote}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <form className="ece-form-card ece-no-print" onSubmit={handleAddIssue}>
            <h3>Add a local question or commitment note</h3>
            <p className="ece-meta-line">
              Stored in page memory only. Enter redacted text without personal contact details or
              ID numbers.
            </p>
            <div className="ece-controls-grid ece-controls-grid--3">
              <label htmlFor="ece-new-category">
                Category
                <select
                  id="ece-new-category"
                  value={newIssueCategory}
                  onChange={(e) => setNewIssueCategory(e.target.value)}
                >
                  {Object.entries(ISSUE_CATEGORIES).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor="ece-new-topic">
                Topic
                <input
                  id="ece-new-topic"
                  type="text"
                  value={newIssueTopic}
                  onChange={(e) => setNewIssueTopic(e.target.value)}
                  placeholder="e.g. Air quality"
                />
              </label>
              <label htmlFor="ece-new-doc">
                Source document
                <select
                  id="ece-new-doc"
                  value={newIssueDocId}
                  onChange={(e) => setNewIssueDocId(e.target.value)}
                >
                  {unfilteredProjectDocs.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.title} ({doc.version})
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="ece-controls-grid">
              <label htmlFor="ece-new-page">
                Page number
                <input
                  id="ece-new-page"
                  type="number"
                  min="1"
                  value={newIssuePage}
                  onChange={(e) => setNewIssuePage(e.target.value)}
                />
              </label>
              <label htmlFor="ece-new-section">
                Section ID
                <input
                  id="ece-new-section"
                  type="text"
                  value={newIssueSection}
                  onChange={(e) => setNewIssueSection(e.target.value)}
                  placeholder="e.g. COND-AIR"
                />
              </label>
            </div>

            <div className="ece-controls-grid ece-controls-grid--3">
              <label htmlFor="ece-new-resp-doc">
                Linked response document (optional)
                <select
                  id="ece-new-resp-doc"
                  value={newIssueResponseDocId}
                  onChange={(e) => setNewIssueResponseDocId(e.target.value)}
                >
                  <option value="">None yet</option>
                  {unfilteredProjectDocs.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.title} ({doc.version})
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor="ece-new-resp-page">
                Response page (optional)
                <input
                  id="ece-new-resp-page"
                  type="number"
                  min="1"
                  value={newIssueResponsePage}
                  onChange={(e) => setNewIssueResponsePage(e.target.value)}
                />
              </label>
              <label htmlFor="ece-new-resp-section">
                Response section ID (optional)
                <input
                  id="ece-new-resp-section"
                  type="text"
                  value={newIssueResponseSection}
                  onChange={(e) => setNewIssueResponseSection(e.target.value)}
                  placeholder="e.g. COND-GW"
                />
              </label>
            </div>

            {newIssueResponseDocId && (
              <label htmlFor="ece-new-resp-quote" className="ece-full-label">
                Linked response excerpt (redacted, optional)
                <input
                  id="ece-new-resp-quote"
                  type="text"
                  value={newIssueResponseQuote}
                  onChange={(e) => setNewIssueResponseQuote(e.target.value)}
                  placeholder="Brief redacted quote from linked response record"
                />
              </label>
            )}

            <label htmlFor="ece-new-summary" className="ece-full-label">
              Redacted question or commitment summary
              <textarea
                id="ece-new-summary"
                rows={3}
                value={newIssueSummary}
                onChange={(e) => setNewIssueSummary(e.target.value)}
              />
            </label>
            <button type="submit" className="ece-btn">
              Add to session register
            </button>
            {issueFormError && (
              <p role="alert" className="ece-callout ece-callout--warn">
                {issueFormError}
              </p>
            )}
            <p role="status" aria-live="polite" className="ece-status-line">
              {issueFormMessage}
            </p>
          </form>
        </div>

        {/* TAB 4: Annexures & Link Checks */}
        <div
          id="ece-panel-audits"
          role="tabpanel"
          aria-labelledby="ece-tab-audits"
          hidden={activeTab !== 'audits'}
          className="ece-panel"
        >
          <h2>Missing annexures & official link checks</h2>
          <p>
            Flags annexures, appendices, schedules, or exhibits cited in metadata or inline text that
            are not present in the linked project bundle, plus broken, unreachable, insecure HTTP,
            stale, or unsafe official links.
          </p>

          <article className="ece-audit-card ece-callout--warn">
            <h3>Missing referenced annexures ({auditResult.missingAnnexures.length})</h3>
            {auditResult.missingAnnexures.length === 0 ? (
              <p>All cited annexures are matched in this project bundle.</p>
            ) : (
              <ul>
                {auditResult.missingAnnexures.map((item) => (
                  <li key={`${item.documentId}-${item.code}`}>
                    <strong>{item.code}</strong> ({item.label}) — cited in {item.documentTitle} (
                    {item.version}, p. {item.page ?? '?'}, {item.sectionId || 'general'}, source:{' '}
                    {item.source}).
                    <div className="ece-meta-line">{item.flagMessage}</div>
                  </li>
                ))}
              </ul>
            )}
          </article>

          <article className="ece-audit-card ece-callout--warn">
            <h3>Flagged official links ({auditResult.linkIssues.length})</h3>
            {auditResult.linkIssues.length === 0 ? (
              <p>No broken, unreachable, or unsafe official links flagged.</p>
            ) : (
              <ul>
                {auditResult.linkIssues.map((item, idx) => (
                  <li key={`${item.documentId}-${item.label}-${idx}`}>
                    <span className={`ece-badge ece-badge--link-${item.status}`}>
                      {LINK_STATUS_LABELS[item.status] || item.status}
                    </span>{' '}
                    <strong>{item.label}</strong> — {item.documentTitle} ({item.version})
                    {item.httpStatus ? ` · HTTP ${item.httpStatus}` : ''}
                    {item.staleCheck ? ' · Stale check (>90d)' : ''}
                    <div className="ece-meta-line">
                      {item.note}{' '}
                      {item.lastChecked && `Last checked: ${formatUtcTimestamp(item.lastChecked)}.`}
                    </div>
                    <div className="ece-meta-line">
                      <SafeExternalLink url={item.rawUrl} label={item.rawUrl} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </article>

          <div className="ece-form-card ece-no-print">
            <h3>Check an official document URL locally (syntax & safety)</h3>
            <p className="ece-meta-line">
              Validates URL syntax, HTTPS vs HTTP transport, embedded credentials, and unsafe
              schemes in browser memory without sending network requests.
            </p>
            <label htmlFor="ece-url-check-input" className="ece-full-label">
              Paste official URL to validate
              <input
                id="ece-url-check-input"
                type="text"
                value={urlAuditInput}
                onChange={(e) => setUrlAuditInput(e.target.value)}
                placeholder="https://records.env-board.example/..."
              />
            </label>
            {urlCheckResult && (
              <div role="status" aria-live="polite" className="ece-meta-line">
                <span className={`ece-badge ece-badge--link-${urlCheckResult.status}`}>
                  {LINK_STATUS_LABELS[urlCheckResult.status] || urlCheckResult.status}
                </span>{' '}
                {urlCheckResult.note || 'HTTPS URL format valid; confirm live reachability directly.'}
              </div>
            )}
          </div>

          <details className="ece-details">
            <summary>
              Matched annexures ({auditResult.verifiedAnnexures.length}) & verified links (
              {auditResult.checkedLinks.filter((l) => l.status === 'verified').length})
            </summary>
            <ul>
              {auditResult.verifiedAnnexures.map((item) => (
                <li key={`${item.documentId}-${item.code}-ok`}>
                  <strong>{item.code}</strong> matched for {item.documentTitle} ({item.version}, p.{' '}
                  {item.page ?? '?'}).
                </li>
              ))}
              {auditResult.checkedLinks
                .filter((l) => l.status === 'verified')
                .map((item, idx) => (
                  <li key={`${item.documentId}-${idx}-v`}>
                    Verified: <SafeExternalLink url={item.safeUrl} label={item.label} /> (
                    {item.documentTitle}
                    {item.lastChecked
                      ? `, checked ${formatUtcTimestamp(item.lastChecked)}`
                      : ''}
                    )
                  </li>
                ))}
            </ul>
          </details>
        </div>

        {/* TAB 5: Compare Custom Extract */}
        <div
          id="ece-panel-custom"
          role="tabpanel"
          aria-labelledby="ece-tab-custom"
          hidden={activeTab !== 'custom'}
          className="ece-panel"
        >
          <h2>Compare custom redacted extracts</h2>
          <p>
            Paste redacted English text only. Add <code>PAGE 2</code> lines and headings like{' '}
            <code>Condition C-1: Title</code> to detect reordered pages across pasted extracts.
            Nothing is uploaded or saved.
          </p>

          <div className="ece-controls-grid">
            <fieldset className="ece-fieldset">
              <legend>Extract A</legend>
              <label htmlFor="ece-custom-title-a">
                Title
                <input
                  id="ece-custom-title-a"
                  type="text"
                  value={customTitleA}
                  onChange={(e) => setCustomTitleA(e.target.value)}
                />
              </label>
              <div className="ece-controls-grid ece-controls-grid--3">
                <label htmlFor="ece-custom-ver-a">
                  Version
                  <input
                    id="ece-custom-ver-a"
                    type="text"
                    value={customVersionA}
                    onChange={(e) => setCustomVersionA(e.target.value)}
                  />
                </label>
                <label htmlFor="ece-custom-life-a">
                  Lifecycle status
                  <select
                    id="ece-custom-life-a"
                    value={customLifecycleA}
                    onChange={(e) => setCustomLifecycleA(e.target.value)}
                  >
                    {Object.entries(LIFECYCLE_STATUSES).map(([value, info]) => (
                      <option key={value} value={value}>
                        {info.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label htmlFor="ece-custom-date-a">
                  Publication date
                  <input
                    id="ece-custom-date-a"
                    type="date"
                    value={customDateA}
                    onChange={(e) => setCustomDateA(e.target.value)}
                  />
                </label>
              </div>
              <label className="ece-check-label" htmlFor="ece-custom-scan-a">
                <input
                  id="ece-custom-scan-a"
                  type="checkbox"
                  checked={customScannedA}
                  onChange={(e) => setCustomScannedA(e.target.checked)}
                />
                Treat as scanned PDF (OCR text)
              </label>
              {customScannedA && (
                <label htmlFor="ece-custom-conf-a">
                  OCR confidence (0–1)
                  <input
                    id="ece-custom-conf-a"
                    type="number"
                    min="0"
                    max="1"
                    step="0.01"
                    value={customConfA}
                    onChange={(e) => setCustomConfA(e.target.value)}
                  />
                </label>
              )}
              <label htmlFor="ece-custom-text-a">
                Redacted text A
                <textarea
                  id="ece-custom-text-a"
                  rows={8}
                  spellCheck={false}
                  autoComplete="off"
                  value={customTextA}
                  onChange={(e) => {
                    setCustomTextA(e.target.value);
                    setCustomResult(null);
                  }}
                />
              </label>
            </fieldset>

            <fieldset className="ece-fieldset">
              <legend>Extract B</legend>
              <label htmlFor="ece-custom-title-b">
                Title
                <input
                  id="ece-custom-title-b"
                  type="text"
                  value={customTitleB}
                  onChange={(e) => setCustomTitleB(e.target.value)}
                />
              </label>
              <div className="ece-controls-grid ece-controls-grid--3">
                <label htmlFor="ece-custom-ver-b">
                  Version
                  <input
                    id="ece-custom-ver-b"
                    type="text"
                    value={customVersionB}
                    onChange={(e) => setCustomVersionB(e.target.value)}
                  />
                </label>
                <label htmlFor="ece-custom-life-b">
                  Lifecycle status
                  <select
                    id="ece-custom-life-b"
                    value={customLifecycleB}
                    onChange={(e) => setCustomLifecycleB(e.target.value)}
                  >
                    {Object.entries(LIFECYCLE_STATUSES).map(([value, info]) => (
                      <option key={value} value={value}>
                        {info.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label htmlFor="ece-custom-date-b">
                  Publication date
                  <input
                    id="ece-custom-date-b"
                    type="date"
                    value={customDateB}
                    onChange={(e) => setCustomDateB(e.target.value)}
                  />
                </label>
              </div>
              <label className="ece-check-label" htmlFor="ece-custom-scan-b">
                <input
                  id="ece-custom-scan-b"
                  type="checkbox"
                  checked={customScannedB}
                  onChange={(e) => setCustomScannedB(e.target.checked)}
                />
                Treat as scanned PDF (OCR text)
              </label>
              {customScannedB && (
                <label htmlFor="ece-custom-conf-b">
                  OCR confidence (0–1)
                  <input
                    id="ece-custom-conf-b"
                    type="number"
                    min="0"
                    max="1"
                    step="0.01"
                    value={customConfB}
                    onChange={(e) => setCustomConfB(e.target.value)}
                  />
                </label>
              )}
              <label htmlFor="ece-custom-text-b">
                Redacted text B
                <textarea
                  id="ece-custom-text-b"
                  rows={8}
                  spellCheck={false}
                  autoComplete="off"
                  value={customTextB}
                  onChange={(e) => {
                    setCustomTextB(e.target.value);
                    setCustomResult(null);
                  }}
                />
              </label>
            </fieldset>
          </div>

          {customTooLong && (
            <p role="alert" className="ece-callout ece-callout--warn">
              Text exceeds the {MAX_CUSTOM_TEXT_LENGTH.toLocaleString()} character limit per extract.
              Use shorter sections and review omitted pages separately.
            </p>
          )}

          <div className="ece-button-row">
            <button
              type="button"
              className="ece-btn"
              disabled={customTooLong || (!customTextA.trim() && !customTextB.trim())}
              onClick={handleRunCustomCompare}
            >
              Compare extracts
            </button>
            <button type="button" className="ece-btn ece-btn--secondary" onClick={handleClearCustom}>
              Clear extracts
            </button>
          </div>

          {customResult && (
            <>
              <ComparisonResults
                comparison={customResult.comparison}
                docLookup={customResult.localLookup}
                project={null}
                audit={null}
                issues={[]}
              />
              {customResult.annexureRefs.length > 0 && (
                <article className="ece-audit-card ece-callout--warn">
                  <h3>Detected annexure citations to verify manually</h3>
                  <ul>
                    {customResult.annexureRefs.map((ref) => (
                      <li key={`${ref.docLabel}-${ref.code}`}>
                        <strong>{ref.code}</strong> cited in {ref.docLabel} (p. {ref.page ?? '?'},{' '}
                        {ref.sectionId || 'general'}). Confirm the signed attachment is available.
                      </li>
                    ))}
                  </ul>
                </article>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
