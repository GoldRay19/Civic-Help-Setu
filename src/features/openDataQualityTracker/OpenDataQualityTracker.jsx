/**
 * @file OpenDataQualityTracker.jsx
 * @description Accessible, multilingual, offline-first workspace for identifying
 * government open data quality issues and preparing evidence-based, privacy-safe
 * correction requests (Issue #6215).
 */

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  CATALOG_DATASETS,
  CATALOG_REFERENCE_DATE,
  EDITORIAL_EXPLANATIONS,
  EDITORIAL_STATUSES,
  ISSUE_CATEGORIES,
  MAX_UPLOAD_BYTES,
  PUBLIC_STATUS_VALUES,
  SEED_REPORTS,
} from './catalog.js';
import {
  anonymizeCsvSample,
  applyEditorialDecision,
  buildStructuredCorrectionRequest,
  computeBoundedChecksum,
  computeIssueSignature,
  derivePublicStatus,
  evaluateDatasetFreshness,
  filterCatalogDatasets,
  getCatalogFilterOptions,
  groupReportsBySignature,
  inspectSchemaDrift,
  isSafeHttpUrl,
  parseCsvSample,
  scanSampleForPii,
  validateReportDraft,
  validateTrackingDates,
} from './qualityEngine.js';
import { loadTrackerState, saveTrackerState } from './storage.js';
import { getUiCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './tracker.css';

const TAB_KEYS = ['catalog', 'submit', 'request', 'queue'];

function SafeExternalLink({ url, children }) {
  if (!isSafeHttpUrl(url)) {
    return <span>{children} (URL unavailable or unsafe)</span>;
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function downloadBlob(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function badgeClassForFreshness(status) {
  if (status === 'current') return 'odq-badge odq-badge--current';
  if (status === 'superseded') return 'odq-badge odq-badge--superseded';
  if (status === 'unavailable') return 'odq-badge odq-badge--unavailable';
  return 'odq-badge odq-badge--stale';
}

function labelForFreshness(status, copy) {
  if (status === 'current') return copy.states.currentBadge;
  if (status === 'superseded') return copy.states.supersededBadge;
  if (status === 'unavailable') return copy.states.unavailableBadge;
  return copy.states.staleBadge;
}

export default function OpenDataQualityTracker({
  loadCatalog = null,
  storageKeySuffix = 'default',
  referenceDate = CATALOG_REFERENCE_DATE,
  initialLanguage = 'en',
  initialTab = 'catalog',
} = {}) {
  const titleId = useId();
  const tabRefs = useRef({});
  const [liveMessage, setLiveMessage] = useState('');

  const [language, setLanguage] = useState(initialLanguage);
  const copy = useMemo(() => getUiCopy(language), [language]);

  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'catalog'
  );

  // Catalogue loading / error / retry state
  const [catalogStatus, setCatalogStatus] = useState(loadCatalog ? 'loading' : 'ready');
  const [catalogError, setCatalogError] = useState('');
  const [datasets, setDatasets] = useState(loadCatalog ? [] : CATALOG_DATASETS);

  const loadPersisted = useMemo(() => loadTrackerState(storageKeySuffix), [storageKeySuffix]);
  const [storageMode] = useState(loadPersisted.storageMode);

  // Filters
  const [search, setSearch] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Selected dataset
  const [selectedDatasetId, setSelectedDatasetId] = useState(
    loadPersisted.state?.selectedDatasetId || CATALOG_DATASETS[0].id
  );

  // Reports list (seeded illustrative + user-created local reports; never raw PII CSVs)
  const [reports, setReports] = useState(() => {
    const saved = loadPersisted.state?.reports;
    if (Array.isArray(saved) && saved.length > 0) return saved;
    return SEED_REPORTS.map((r) => ({ ...r, userTracking: { ...r.userTracking } }));
  });
  const [activeReportId, setActiveReportId] = useState(
    () => loadPersisted.state?.activeReportId || SEED_REPORTS[0].id
  );

  // Report submission draft state (kept strictly in memory while unredacted)
  const [fieldName, setFieldName] = useState(CATALOG_DATASETS[0].schemaFields[0].name);
  const [customFieldName, setCustomFieldName] = useState('');
  const [category, setCategory] = useState('missing_values');
  const [summary, setSummary] = useState('');
  const [sampleText, setSampleText] = useState('');
  const [sampleSourceName, setSampleSourceName] = useState('');
  const [uploadedChecksum, setUploadedChecksum] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [sampleWasAnonymized, setSampleWasAnonymized] = useState(false);
  const [anonymizationReport, setAnonymizationReport] = useState(null);
  const [submitErrors, setSubmitErrors] = useState([]);
  const [hasValidatedSample, setHasValidatedSample] = useState(false);

  // User-entered tracking form state
  const activeReport = useMemo(
    () => reports.find((r) => r.id === activeReportId) || reports[0] || null,
    [reports, activeReportId]
  );
  const [trackSubmitted, setTrackSubmitted] = useState(
    activeReport?.userTracking?.submittedDate || ''
  );
  const [trackAck, setTrackAck] = useState(
    activeReport?.userTracking?.acknowledgementDate || ''
  );
  const [trackResp, setTrackResp] = useState(
    activeReport?.userTracking?.responseDate || ''
  );
  const [trackRefNote, setTrackRefNote] = useState(
    activeReport?.userTracking?.userReferenceNote || ''
  );
  const [trackNotes, setTrackNotes] = useState(activeReport?.userTracking?.notes || '');
  const [trackingFeedback, setTrackingFeedback] = useState({ errors: [], warnings: [], saved: false });

  // Editorial queue note inputs per report
  const [queueDraftNotes, setQueueDraftNotes] = useState({});
  const [queueFeedback, setQueueFeedback] = useState('');

  // Preview format toggle
  const [previewFormat, setPreviewFormat] = useState('markdown');

  const announce = useCallback((msg) => {
    setLiveMessage(msg);
  }, []);

  // Load catalogue if async loader provided
  const fetchCatalog = useCallback(async () => {
    if (!loadCatalog) {
      setDatasets(CATALOG_DATASETS);
      setCatalogStatus('ready');
      setCatalogError('');
      return;
    }
    setCatalogStatus('loading');
    setCatalogError('');
    try {
      const result = await loadCatalog();
      if (!Array.isArray(result)) {
        throw new Error('Catalogue response was not a list of dataset records.');
      }
      setDatasets(result);
      setCatalogStatus('ready');
      if (result.length > 0 && !result.some((d) => d.id === selectedDatasetId)) {
        setSelectedDatasetId(result[0].id);
      }
      announce(`Loaded ${result.length} dataset catalogue entries.`);
    } catch (err) {
      setCatalogStatus('error');
      setCatalogError(
        err?.message || 'Unable to retrieve catalogue source. Check network connectivity or retry.'
      );
      announce('Failed to load dataset catalogue.');
    }
  }, [loadCatalog, selectedDatasetId, announce]);

  useEffect(() => {
    if (loadCatalog) {
      fetchCatalog();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist only anonymized reports & selection metadata (never unredacted sampleText)
  useEffect(() => {
    saveTrackerState(storageKeySuffix, {
      selectedDatasetId,
      activeReportId,
      reports,
    });
  }, [storageKeySuffix, selectedDatasetId, activeReportId, reports]);

  // Keep tracking fields in sync when active report changes
  useEffect(() => {
    setTrackSubmitted(activeReport?.userTracking?.submittedDate || '');
    setTrackAck(activeReport?.userTracking?.acknowledgementDate || '');
    setTrackResp(activeReport?.userTracking?.responseDate || '');
    setTrackRefNote(activeReport?.userTracking?.userReferenceNote || '');
    setTrackNotes(activeReport?.userTracking?.notes || '');
    setTrackingFeedback({ errors: [], warnings: [], saved: false });
  }, [activeReport]);

  const filterOptions = useMemo(() => getCatalogFilterOptions(datasets), [datasets]);
  const filteredDatasets = useMemo(
    () =>
      filterCatalogDatasets(
        datasets,
        { search, jurisdiction: jurisdictionFilter, status: statusFilter },
        referenceDate
      ),
    [datasets, search, jurisdictionFilter, statusFilter, referenceDate]
  );

  const selectedDataset = useMemo(
    () => datasets.find((d) => d.id === selectedDatasetId) || datasets[0] || null,
    [datasets, selectedDatasetId]
  );
  const selectedFreshness = useMemo(
    () => evaluateDatasetFreshness(selectedDataset, referenceDate),
    [selectedDataset, referenceDate]
  );

  // Sync default field when dataset changes
  const handleSelectDataset = (ds) => {
    setSelectedDatasetId(ds.id);
    if (ds.schemaFields && ds.schemaFields.length > 0) {
      setFieldName(ds.schemaFields[0].name);
    }
    setCustomFieldName('');
    setHasValidatedSample(false);
    setSubmitErrors([]);
    announce(`Selected dataset ${ds.title} (${ds.version}).`);
  };

  // Sample parsing, schema drift, and PII checks (pure & read-only)
  const parsedSample = useMemo(
    () => parseCsvSample(sampleText),
    [sampleText]
  );
  const schemaDrift = useMemo(
    () =>
      sampleText.trim() && selectedDataset
        ? inspectSchemaDrift(parsedSample.headers, selectedDataset.schemaFields)
        : null,
    [sampleText, parsedSample.headers, selectedDataset]
  );
  const piiScan = useMemo(
    () => scanSampleForPii(sampleText, parsedSample.headers),
    [sampleText, parsedSample.headers]
  );
  const currentSampleChecksum = useMemo(() => {
    if (!sampleText.trim()) return null;
    return uploadedChecksum || computeBoundedChecksum(sampleText);
  }, [sampleText, uploadedChecksum]);

  const duplicateGroups = useMemo(() => groupReportsBySignature(reports), [reports]);

  // Structured correction request for active report
  const activeReportDataset = useMemo(() => {
    if (!activeReport) return selectedDataset;
    return datasets.find((d) => d.id === activeReport.datasetId) || selectedDataset;
  }, [activeReport, datasets, selectedDataset]);

  const structuredRequest = useMemo(() => {
    if (!activeReport || !activeReportDataset) return null;
    return buildStructuredCorrectionRequest({
      report: activeReport,
      dataset: activeReportDataset,
      editorialExplanation: EDITORIAL_EXPLANATIONS[activeReportDataset.id] || null,
      referenceDate,
    });
  }, [activeReport, activeReportDataset, referenceDate]);

  // Keyboard tab navigation (ArrowLeft, ArrowRight, Home, End)
  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIdx];
      setActiveTab(nextKey);
      tabRefs.current[nextKey]?.focus();
    }
  };

  // Read-only file upload handler (handles large files safely without mutating source file)
  const handleFileUpload = async (event) => {
    setUploadError('');
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setSampleSourceName(file.name);
      let text = '';
      if (file.size > MAX_UPLOAD_BYTES) {
        const prefixBlob = file.slice(0, MAX_UPLOAD_BYTES);
        text = await prefixBlob.text();
        setUploadError(
          `File is ${(file.size / (1024 * 1024)).toFixed(2)} MiB (exceeds 5 MiB browser limit). Loaded first 5 MiB read-only for bounded inspection; original file was not modified.`
        );
      } else {
        text = await file.text();
      }
      setSampleText(text);
      setUploadedChecksum(computeBoundedChecksum(text));
      setSampleWasAnonymized(false);
      setAnonymizationReport(null);
      setHasValidatedSample(true);
      announce(`Read ${file.name} locally for validation. Checksum recorded.`);
    } catch {
      setUploadError('Unable to read the selected file. Please try a UTF-8 CSV or text snippet.');
    }
  };

  const handleRunValidation = () => {
    setHasValidatedSample(true);
    const issuesCount = parsedSample.malformedIssues.length;
    const msg = piiScan.hasPii
      ? `Validation complete: ${piiScan.count} personal data warning(s) and ${issuesCount} CSV format issue(s) found.`
      : `Validation complete: no PII detected, ${issuesCount} CSV format issue(s) found.`;
    announce(msg);
  };

  const handleAnonymizeSample = () => {
    const result = anonymizeCsvSample(sampleText, parsedSample);
    setSampleText(result.anonymizedText);
    setUploadedChecksum(result.anonymizationChecksum);
    setSampleWasAnonymized(result.residualPiiCount === 0);
    setAnonymizationReport(result);
    setHasValidatedSample(true);
    setSubmitErrors([]);
    announce(
      `Anonymized sample: dropped ${result.droppedColumns.length} sensitive column(s), redacted ${result.redactedValuesCount} value(s).`
    );
  };

  const handleSubmitReport = (event) => {
    event.preventDefault();
    const effectiveField = customFieldName.trim() || fieldName;
    const validation = validateReportDraft(
      { fieldName: effectiveField, category, summary, sampleText },
      selectedDataset,
      piiScan
    );
    if (!validation.valid) {
      setSubmitErrors(validation.errors);
      setHasValidatedSample(true);
      announce('Cannot add report. Resolve validation errors first.');
      return;
    }

    const issueSignature = computeIssueSignature({
      datasetId: selectedDataset.id,
      version: selectedDataset.version,
      category,
      fieldName: effectiveField,
      normalizedDetail: summary.slice(0, 100),
    });

    const newReport = {
      id: `RPT-LOCAL-${String(reports.length + 1).padStart(4, '0')}`,
      datasetId: selectedDataset.id,
      version: selectedDataset.version,
      publicationDate: selectedDataset.publicationDate,
      fieldName: effectiveField,
      category,
      summary: summary.trim(),
      reproducibleExample: sampleText,
      sampleAnonymized: true,
      piiFindingsCount: 0,
      sourceChecksum: selectedDataset.sourceChecksum,
      sampleChecksum: (uploadedChecksum || computeBoundedChecksum(sampleText)).digest,
      issueSignature,
      submittedByKind: 'local_user_draft',
      editorialStatus: 'pending_review',
      editorialNotes: '',
      editorialCheckedAt: null,
      createdAt: referenceDate,
      userTracking: {
        submittedDate: '',
        acknowledgementDate: '',
        responseDate: '',
        userReferenceNote: '',
        notes: '',
      },
      officialResponse: null,
    };

    setReports((prev) => [newReport, ...prev]);
    setActiveReportId(newReport.id);
    setSubmitErrors([]);
    setActiveTab('request');
    announce(`Added anonymized report ${newReport.id} to local editorial queue.`);
  };

  const handleSaveTrackingDates = (event) => {
    event.preventDefault();
    if (!activeReport) return;
    const check = validateTrackingDates(
      {
        submittedDate: trackSubmitted,
        acknowledgementDate: trackAck,
        responseDate: trackResp,
      },
      referenceDate
    );
    if (!check.valid) {
      setTrackingFeedback({ errors: check.errors, warnings: check.warnings, saved: false });
      announce('Tracking dates contain validation errors.');
      return;
    }
    setReports((prev) =>
      prev.map((r) =>
        r.id === activeReport.id
          ? {
              ...r,
              userTracking: {
                submittedDate: trackSubmitted.trim(),
                acknowledgementDate: trackAck.trim(),
                responseDate: trackResp.trim(),
                userReferenceNote: trackRefNote.trim(),
                notes: trackNotes.trim(),
              },
            }
          : r
      )
    );
    setTrackingFeedback({ errors: [], warnings: check.warnings, saved: true });
    announce('Saved user-entered tracking dates locally.');
  };

  const handleEditorialDecision = (reportId, nextStatus) => {
    const target = reports.find((r) => r.id === reportId);
    const note = queueDraftNotes[reportId] || '';
    const outcome = applyEditorialDecision(target, {
      nextStatus,
      reviewerNote: note,
      checkedAt: referenceDate,
    });
    if (!outcome.ok) {
      setQueueFeedback(outcome.error);
      announce(outcome.error);
      return;
    }
    setReports((prev) => prev.map((r) => (r.id === reportId ? outcome.report : r)));
    setQueueFeedback(`Updated ${reportId} to editorial status "${nextStatus}".`);
    announce(`Updated ${reportId} editorial status to ${nextStatus}.`);
  };

  const handleCopyMarkdown = async () => {
    if (!structuredRequest) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(structuredRequest.markdown);
      }
      announce('Copied structured correction request text to clipboard.');
    } catch {
      announce('Copy failed; select text manually from the preview.');
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setJurisdictionFilter('all');
    setStatusFilter('all');
    announce('Filters reset.');
  };

  return (
    <main className="odq-wrapper" lang={language} aria-labelledby={titleId}>
      <div className="odq-sr-only" aria-live="polite" aria-atomic="true">
        {liveMessage}
      </div>

      <header className="odq-header">
        <div className="odq-header-top">
          <p className="odq-eyebrow">{copy.eyebrow}</p>
          <div className="odq-lang-control">
            <label htmlFor="odq-lang-select">{copy.languageLabel}</label>
            <select
              id="odq-lang-select"
              className="odq-select"
              style={{ width: 'auto' }}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native} ({l.label})
                </option>
              ))}
            </select>
          </div>
        </div>
        <h1 id={titleId} className="odq-title">
          {copy.title}
        </h1>
        <p className="odq-subtitle">{copy.subtitle}</p>
      </header>

      <section className="odq-banner odq-banner--info" aria-label={copy.disclaimerTitle}>
        <strong>{copy.disclaimerTitle}:</strong> {copy.disclaimerBody}{' '}
        <span className="odq-badge odq-badge--demo">
          Storage: {storageMode === 'localStorage' ? 'Local browser' : 'In-memory fallback'}
        </span>{' '}
        <span className="odq-badge odq-badge--demo">Reference date: {referenceDate}</span>
      </section>

      <div className="odq-tabs" role="tablist" aria-label="Tracker workflow sections">
        {TAB_KEYS.map((key, idx) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[key] = el;
            }}
            id={`odq-tab-${key}`}
            type="button"
            role="tab"
            className="odq-tab"
            aria-selected={activeTab === key}
            aria-controls={`odq-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            onClick={() => setActiveTab(key)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {copy.tabs[key]}
          </button>
        ))}
      </div>

      {/* TAB 1: DATASET CATALOGUE */}
      <section
        id="odq-panel-catalog"
        role="tabpanel"
        aria-labelledby="odq-tab-catalog"
        hidden={activeTab !== 'catalog'}
      >
        <h2>{copy.tabs.catalog}</h2>

        {catalogStatus === 'loading' && (
          <div className="odq-banner odq-banner--info" role="status">
            {copy.states.loading}
          </div>
        )}

        {catalogStatus === 'error' && (
          <div className="odq-banner odq-banner--danger" role="alert">
            <h3>{copy.states.errorTitle}</h3>
            <p>{catalogError}</p>
            <button type="button" className="odq-btn" onClick={fetchCatalog}>
              {copy.states.errorAction}
            </button>
          </div>
        )}

        {catalogStatus === 'ready' && (
          <>
            <div className="odq-filters">
              <div className="odq-field">
                <label className="odq-label" htmlFor="odq-search">
                  {copy.filters.search}
                </label>
                <input
                  id="odq-search"
                  type="search"
                  className="odq-input"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="LGD, NFSA, CPCB, UDISE…"
                />
              </div>
              <div className="odq-field">
                <label className="odq-label" htmlFor="odq-jurisdiction">
                  {copy.filters.jurisdiction}
                </label>
                <select
                  id="odq-jurisdiction"
                  className="odq-select"
                  value={jurisdictionFilter}
                  onChange={(e) => setJurisdictionFilter(e.target.value)}
                >
                  <option value="all">{copy.filters.all}</option>
                  {filterOptions.jurisdictions.map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </select>
              </div>
              <div className="odq-field">
                <label className="odq-label" htmlFor="odq-status-filter">
                  {copy.filters.status}
                </label>
                <select
                  id="odq-status-filter"
                  className="odq-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">{copy.filters.all}</option>
                  {filterOptions.statuses.map((s) => (
                    <option key={s} value={s}>
                      {labelForFreshness(s, copy)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredDatasets.length === 0 ? (
              <div className="odq-banner odq-banner--warn" role="status">
                <h3>{copy.states.emptyTitle}</h3>
                <p>Try broadening your search terms or clearing the jurisdiction/status filters.</p>
                <button type="button" className="odq-btn" onClick={handleResetFilters}>
                  {copy.states.emptyAction}
                </button>
              </div>
            ) : (
              <div className="odq-grid">
                {filteredDatasets.map((ds) => {
                  const freshness = evaluateDatasetFreshness(ds, referenceDate);
                  const editorial = EDITORIAL_EXPLANATIONS[ds.id];
                  const isSelected = ds.id === selectedDatasetId;
                  return (
                    <article
                      key={ds.id}
                      className={`odq-card${isSelected ? ' odq-card--selected' : ''}`}
                      data-dataset-id={ds.id}
                    >
                      <div className="odq-card-header">
                        <h3>{ds.title}</h3>
                        <div className="odq-badges">
                          <span className={badgeClassForFreshness(freshness.status)}>
                            {labelForFreshness(freshness.status, copy)}
                          </span>
                          <span className="odq-badge odq-badge--demo">
                            {ds.dataKind === 'illustrative_demo'
                              ? copy.states.demoBadge
                              : copy.states.officialBadge}
                          </span>
                        </div>
                      </div>

                      {/* Source record fields strictly separate from editorial explanation */}
                      <dl className="odq-meta" data-source-record="true">
                        <div>
                          <dt>Jurisdiction</dt>
                          <dd>{ds.jurisdiction}</dd>
                        </div>
                        <div>
                          <dt>Publisher</dt>
                          <dd>{ds.publisher}</dd>
                        </div>
                        <div>
                          <dt>Version</dt>
                          <dd>{ds.version}</dd>
                        </div>
                        <div>
                          <dt>Publication Date</dt>
                          <dd>{ds.publicationDate}</dd>
                        </div>
                        <div>
                          <dt>Effective Date</dt>
                          <dd>{ds.effectiveDate}</dd>
                        </div>
                        <div>
                          <dt>Last Verified</dt>
                          <dd>{ds.lastVerifiedDate}</dd>
                        </div>
                        <div>
                          <dt>Licence</dt>
                          <dd>{ds.licence}</dd>
                        </div>
                        <div>
                          <dt>Source URL</dt>
                          <dd>
                            <SafeExternalLink url={ds.sourceUrl}>{ds.sourceUrl}</SafeExternalLink>
                          </dd>
                        </div>
                        <div>
                          <dt>Source Checksum ({ds.checksumAlgorithm})</dt>
                          <dd className="odq-code">{ds.sourceChecksum}</dd>
                        </div>
                      </dl>

                      {freshness.recoveryGuidance && (
                        <div
                          className={`odq-banner ${
                            freshness.isUnavailable ? 'odq-banner--danger' : 'odq-banner--warn'
                          }`}
                          style={{ marginBottom: 0 }}
                        >
                          {freshness.recoveryGuidance}
                          {ds.supersededById && (
                            <div style={{ marginTop: '0.5rem' }}>
                              <button
                                type="button"
                                className="odq-btn odq-btn--secondary"
                                onClick={() => {
                                  const replacement = datasets.find((x) => x.id === ds.supersededById);
                                  if (replacement) handleSelectDataset(replacement);
                                }}
                              >
                                Switch to current version ({ds.supersededById})
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {editorial && (
                        <div className="odq-editorial-box" data-editorial-note="true">
                          <strong>Editorial explanation (separate from source record):</strong>
                          <p style={{ margin: '0.25rem 0' }}>{editorial.summary}</p>
                        </div>
                      )}

                      <div className="odq-actions">
                        <button
                          type="button"
                          className={`odq-btn${isSelected ? '' : ' odq-btn--secondary'}`}
                          onClick={() => handleSelectDataset(ds)}
                        >
                          {isSelected ? 'Selected' : 'Select dataset'}
                        </button>
                        <button
                          type="button"
                          className="odq-btn odq-btn--secondary"
                          onClick={() => {
                            handleSelectDataset(ds);
                            setActiveTab('submit');
                          }}
                        >
                          Report issue for this dataset
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>

      {/* TAB 2: REPORT & PII CHECK */}
      <section
        id="odq-panel-submit"
        role="tabpanel"
        aria-labelledby="odq-tab-submit"
        hidden={activeTab !== 'submit'}
      >
        <h2>{copy.submit.heading}</h2>

        {selectedDataset && (
          <div className="odq-banner odq-banner--info" data-source-record="true">
            <strong>{copy.submit.selectedDataset}:</strong> {selectedDataset.title} (
            <code>{selectedDataset.version}</code>, Published: {selectedDataset.publicationDate},
            Last verified: {selectedDataset.lastVerifiedDate})
            {selectedFreshness.recoveryGuidance && (
              <p style={{ margin: '0.35rem 0 0' }}>
                <strong>Notice:</strong> {selectedFreshness.recoveryGuidance}
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleSubmitReport} noValidate>
          <div className="odq-filters">
            <div className="odq-field">
              <label className="odq-label" htmlFor="odq-field-select">
                {copy.submit.fieldName}
              </label>
              <select
                id="odq-field-select"
                className="odq-select"
                value={fieldName}
                onChange={(e) => setFieldName(e.target.value)}
              >
                {(selectedDataset?.schemaFields || []).map((f) => (
                  <option key={f.name} value={f.name}>
                    {f.name} ({f.unit})
                  </option>
                ))}
              </select>
            </div>
            <div className="odq-field">
              <label className="odq-label" htmlFor="odq-custom-field">
                {copy.submit.customField}
              </label>
              <input
                id="odq-custom-field"
                type="text"
                className="odq-input"
                value={customFieldName}
                onChange={(e) => setCustomFieldName(e.target.value)}
                placeholder="e.g. district_code_v2"
              />
            </div>
            <div className="odq-field">
              <label className="odq-label" htmlFor="odq-category-select">
                {copy.submit.category}
              </label>
              <select
                id="odq-category-select"
                className="odq-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {ISSUE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {copy.categories[c.id]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="odq-field">
            <label className="odq-label" htmlFor="odq-summary">
              {copy.submit.summary}
            </label>
            <textarea
              id="odq-summary"
              className="odq-textarea"
              style={{ minHeight: '80px', fontFamily: 'inherit' }}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe what was observed factually (avoid blaming or accusatory claims)."
            />
          </div>

          <div className="odq-field">
            <label className="odq-label" htmlFor="odq-file-upload">
              {copy.submit.uploadLabel}
            </label>
            <input
              id="odq-file-upload"
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              className="odq-input"
              onChange={handleFileUpload}
            />
            {sampleSourceName && (
              <span className="odq-code">Source file inspected (read-only): {sampleSourceName}</span>
            )}
            {uploadError && (
              <div className="odq-banner odq-banner--warn" role="alert">
                {uploadError}
              </div>
            )}
          </div>

          <div className="odq-field">
            <label className="odq-label" htmlFor="odq-sample-text">
              {copy.submit.exampleLabel}
            </label>
            <textarea
              id="odq-sample-text"
              className="odq-textarea"
              value={sampleText}
              onChange={(e) => {
                setSampleText(e.target.value);
                setUploadedChecksum(null);
                setSampleWasAnonymized(false);
                setAnonymizationReport(null);
              }}
              placeholder="Paste a small anonymized CSV header + affected row(s)."
            />
          </div>

          <div className="odq-actions" style={{ marginBottom: '1rem' }}>
            <button
              type="button"
              className="odq-btn odq-btn--secondary"
              onClick={handleRunValidation}
            >
              {copy.submit.runChecks}
            </button>
            <button
              type="button"
              className="odq-btn odq-btn--warn"
              onClick={handleAnonymizeSample}
              disabled={!sampleText.trim()}
            >
              {copy.submit.anonymizeBtn}
            </button>
            <button
              type="button"
              className="odq-btn odq-btn--secondary"
              disabled={!sampleText.trim() || piiScan.hasPii}
              onClick={() =>
                downloadBlob(
                  `${selectedDataset?.id || 'dataset'}-anonymized-sample.csv`,
                  sampleText,
                  'text/csv;charset=utf-8'
                )
              }
            >
              {copy.submit.downloadAnonCsv}
            </button>
          </div>

          {/* Live Validation Results */}
          {(hasValidatedSample || sampleText.trim()) && (
            <div className="odq-card" style={{ marginBottom: '1rem' }}>
              <h3>Sample Inspection & Privacy Safeguards</h3>
              {currentSampleChecksum && (
                <p style={{ margin: 0 }}>
                  <strong>Sample Checksum ({currentSampleChecksum.algorithm}):</strong>{' '}
                  <span className="odq-code">{currentSampleChecksum.digest}</span> (
                  {currentSampleChecksum.scope === 'full_file'
                    ? `full ${currentSampleChecksum.totalBytes} bytes`
                    : `bounded prefix ${currentSampleChecksum.bytesHashed} of ${currentSampleChecksum.totalBytes} bytes`}
                  )
                </p>
              )}

              {piiScan.hasPii ? (
                <div className="odq-banner odq-banner--danger" role="alert">
                  <strong>Personal or sensitive data detected ({piiScan.count} item(s)):</strong>
                  <ul className="odq-list">
                    {piiScan.findings.map((f, i) => (
                      <li key={`${f.type}-${i}`}>
                        {f.label} ({f.count})
                      </li>
                    ))}
                  </ul>
                  <p style={{ margin: '0.4rem 0 0' }}>
                    Click &ldquo;{copy.submit.anonymizeBtn}&rdquo; or remove sensitive values before saving.
                  </p>
                </div>
              ) : (
                <div className="odq-banner odq-banner--success" role="status">
                  No obvious personal identifiers detected in the current sample.
                  {sampleWasAnonymized && anonymizationReport && (
                    <span>
                      {' '}
                      Dropped columns: {anonymizationReport.droppedColumns.length}; redacted values:{' '}
                      {anonymizationReport.redactedValuesCount}.
                    </span>
                  )}
                </div>
              )}

              {parsedSample.truncated && (
                <div className="odq-banner odq-banner--warn" role="status">
                  <strong>Large file guard:</strong> {parsedSample.truncationReason}
                </div>
              )}

              {parsedSample.malformedIssues.length > 0 && (
                <div className="odq-banner odq-banner--warn" role="status">
                  <strong>Malformed CSV warnings ({parsedSample.malformedIssues.length}):</strong>
                  <ul className="odq-list">
                    {parsedSample.malformedIssues.slice(0, 8).map((issue, idx) => (
                      <li key={`${issue.code}-${idx}`}>{issue.message}</li>
                    ))}
                  </ul>
                </div>
              )}

              {schemaDrift && schemaDrift.hasDrift && (
                <div className="odq-banner odq-banner--warn" role="status">
                  <strong>Schema change detected vs {selectedDataset.version}:</strong>
                  <ul className="odq-list">
                    {schemaDrift.missingFields.length > 0 && (
                      <li>Missing expected columns: {schemaDrift.missingFields.join(', ')}</li>
                    )}
                    {schemaDrift.addedFields.length > 0 && (
                      <li>Added unexpected columns: {schemaDrift.addedFields.join(', ')}</li>
                    )}
                    {schemaDrift.caseMismatchedFields.length > 0 && (
                      <li>
                        Case differences:{' '}
                        {schemaDrift.caseMismatchedFields
                          .map((m) => `${m.expected} → ${m.observed}`)
                          .join(', ')}
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </div>
          )}

          {submitErrors.length > 0 && (
            <div className="odq-banner odq-banner--danger" role="alert">
              <strong>Please resolve before submitting:</strong>
              <ul className="odq-list">
                {submitErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <button type="submit" className="odq-btn">
            {copy.submit.saveReport}
          </button>
        </form>
      </section>

      {/* TAB 3: CORRECTION REQUEST & TRACKING */}
      <section
        id="odq-panel-request"
        role="tabpanel"
        aria-labelledby="odq-tab-request"
        hidden={activeTab !== 'request'}
      >
        <h2>{copy.tracking.heading}</h2>

        <div className="odq-field" style={{ maxWidth: '520px' }}>
          <label className="odq-label" htmlFor="odq-active-report-select">
            Select report to view / track
          </label>
          <select
            id="odq-active-report-select"
            className="odq-select"
            value={activeReport?.id || ''}
            onChange={(e) => setActiveReportId(e.target.value)}
          >
            {reports.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id} — {r.datasetId} ({r.version}) — {r.fieldName}
              </option>
            ))}
          </select>
        </div>

        {structuredRequest && activeReport && (
          <div className="odq-grid">
            <article className="odq-card">
              <h3>{copy.tracking.channelHeading}</h3>
              <dl className="odq-meta">
                <div>
                  <dt>Channel</dt>
                  <dd>{structuredRequest.bundle.officialFeedbackChannel.channelName}</dd>
                </div>
                <div>
                  <dt>Official URL</dt>
                  <dd>
                    <SafeExternalLink url={structuredRequest.bundle.officialFeedbackChannel.channelUrl}>
                      {structuredRequest.bundle.officialFeedbackChannel.channelUrl}
                    </SafeExternalLink>
                  </dd>
                </div>
                <div>
                  <dt>Ticket number returned?</dt>
                  <dd>
                    <span className="odq-badge odq-badge--demo">
                      {structuredRequest.bundle.officialFeedbackChannel.ticketNumberReturned === 'yes_verified'
                        ? 'Yes (per official portal workflow)'
                        : 'Unconfirmed / varies by portal'}
                    </span>
                    <p style={{ margin: '0.25rem 0 0' }}>
                      {structuredRequest.bundle.officialFeedbackChannel.ticketNumberSummary}
                    </p>
                  </dd>
                </div>
              </dl>

              <div
                className={`odq-banner ${
                  structuredRequest.bundle.publicStatus.status ===
                  PUBLIC_STATUS_VALUES.OFFICIAL_RESPONSE_PUBLISHED
                    ? 'odq-banner--success'
                    : 'odq-banner--info'
                }`}
                style={{ marginBottom: 0 }}
              >
                <strong>Public status:</strong> {structuredRequest.bundle.publicStatus.label}
                {structuredRequest.bundle.publicStatus.verifiedSourceUrl && (
                  <p style={{ margin: '0.25rem 0 0' }}>
                    Verified source:{' '}
                    <SafeExternalLink url={structuredRequest.bundle.publicStatus.verifiedSourceUrl}>
                      {structuredRequest.bundle.publicStatus.verifiedSourceUrl}
                    </SafeExternalLink>{' '}
                    (Published: {structuredRequest.bundle.publicStatus.publishedDate}, Verified:{' '}
                    {structuredRequest.bundle.publicStatus.verifiedDate})
                  </p>
                )}
              </div>
            </article>

            <article className="odq-card">
              <h3>User-Entered Dates (Local Only)</h3>
              <div className="odq-banner odq-banner--warn" style={{ marginBottom: '0.5rem' }}>
                {copy.tracking.userDatesNotice}
              </div>
              <form onSubmit={handleSaveTrackingDates} noValidate>
                <div className="odq-field">
                  <label className="odq-label" htmlFor="odq-track-submitted">
                    {copy.tracking.submittedDate}
                  </label>
                  <input
                    id="odq-track-submitted"
                    type="date"
                    className="odq-input"
                    value={trackSubmitted}
                    onChange={(e) => setTrackSubmitted(e.target.value)}
                  />
                </div>
                <div className="odq-field">
                  <label className="odq-label" htmlFor="odq-track-ack">
                    {copy.tracking.acknowledgementDate}
                  </label>
                  <input
                    id="odq-track-ack"
                    type="date"
                    className="odq-input"
                    value={trackAck}
                    onChange={(e) => setTrackAck(e.target.value)}
                  />
                </div>
                <div className="odq-field">
                  <label className="odq-label" htmlFor="odq-track-resp">
                    {copy.tracking.responseDate}
                  </label>
                  <input
                    id="odq-track-resp"
                    type="date"
                    className="odq-input"
                    value={trackResp}
                    onChange={(e) => setTrackResp(e.target.value)}
                  />
                </div>
                <div className="odq-field">
                  <label className="odq-label" htmlFor="odq-track-ref">
                    Personal reference note (optional, never verified)
                  </label>
                  <input
                    id="odq-track-ref"
                    type="text"
                    className="odq-input"
                    value={trackRefNote}
                    onChange={(e) => setTrackRefNote(e.target.value)}
                  />
                </div>
                <div className="odq-field">
                  <label className="odq-label" htmlFor="odq-track-notes">
                    Notes
                  </label>
                  <textarea
                    id="odq-track-notes"
                    className="odq-textarea"
                    style={{ minHeight: '64px', fontFamily: 'inherit' }}
                    value={trackNotes}
                    onChange={(e) => setTrackNotes(e.target.value)}
                  />
                </div>

                {trackingFeedback.errors.length > 0 && (
                  <div className="odq-banner odq-banner--danger" role="alert">
                    <ul className="odq-list">
                      {trackingFeedback.errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {trackingFeedback.warnings.length > 0 && (
                  <div className="odq-banner odq-banner--warn" role="status">
                    <ul className="odq-list">
                      {trackingFeedback.warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {trackingFeedback.saved && (
                  <div className="odq-banner odq-banner--success" role="status">
                    Saved locally. No official agency status has been claimed.
                  </div>
                )}

                <button type="submit" className="odq-btn">
                  {copy.tracking.saveDates}
                </button>
              </form>
            </article>
          </div>
        )}

        {structuredRequest && activeReport && (
          <article className="odq-card" style={{ marginTop: '1rem' }}>
            <div className="odq-card-header">
              <h3>Generated Correction Request Bundle</h3>
              <div className="odq-actions">
                <button
                  type="button"
                  className={`odq-btn${previewFormat === 'markdown' ? '' : ' odq-btn--secondary'}`}
                  onClick={() => setPreviewFormat('markdown')}
                >
                  Markdown
                </button>
                <button
                  type="button"
                  className={`odq-btn${previewFormat === 'json' ? '' : ' odq-btn--secondary'}`}
                  onClick={() => setPreviewFormat('json')}
                >
                  JSON
                </button>
                <button type="button" className="odq-btn odq-btn--secondary" onClick={handleCopyMarkdown}>
                  {copy.tracking.copyRequest}
                </button>
                <button
                  type="button"
                  className="odq-btn odq-btn--secondary"
                  onClick={() =>
                    downloadBlob(
                      `${activeReport.id}-correction-request.json`,
                      JSON.stringify(structuredRequest.bundle, null, 2),
                      'application/json'
                    )
                  }
                >
                  {copy.tracking.downloadJson}
                </button>
                <button
                  type="button"
                  className="odq-btn odq-btn--secondary"
                  onClick={() =>
                    downloadBlob(
                      `${activeReport.id}-correction-request.md`,
                      structuredRequest.markdown,
                      'text/markdown;charset=utf-8'
                    )
                  }
                >
                  {copy.tracking.downloadMd}
                </button>
              </div>
            </div>
            <pre className="odq-pre">
              {previewFormat === 'markdown'
                ? structuredRequest.markdown
                : JSON.stringify(structuredRequest.bundle, null, 2)}
            </pre>
          </article>
        )}
      </section>

      {/* TAB 4: EDITORIAL QUEUE & DUPLICATES */}
      <section
        id="odq-panel-queue"
        role="tabpanel"
        aria-labelledby="odq-tab-queue"
        hidden={activeTab !== 'queue'}
      >
        <h2>{copy.queue.heading}</h2>

        <div className="odq-banner odq-banner--info">{copy.queue.notice}</div>
        {queueFeedback && (
          <div className="odq-banner odq-banner--success" role="status">
            {queueFeedback}
          </div>
        )}

        <h3>{copy.queue.groupsHeading}</h3>
        <div className="odq-table-wrap" style={{ marginBottom: '1.25rem' }}>
          <table className="odq-table">
            <thead>
              <tr>
                <th>Signature</th>
                <th>Dataset</th>
                <th>Version</th>
                <th>Category</th>
                <th>Field</th>
                <th>Reports</th>
                <th>IDs</th>
              </tr>
            </thead>
            <tbody>
              {duplicateGroups.map((g) => (
                <tr key={g.groupKey}>
                  <td className="odq-code">{g.signature}</td>
                  <td>{g.datasetId}</td>
                  <td>{g.version}</td>
                  <td>{copy.categories[g.category] || g.category}</td>
                  <td className="odq-code">{g.fieldName}</td>
                  <td>
                    <strong>{g.count}</strong>
                  </td>
                  <td>{g.reports.map((r) => r.id).join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3>Editorial Review Queue ({reports.length})</h3>
        <div className="odq-grid">
          {reports.map((r) => {
            const pubStatus = derivePublicStatus(r);
            return (
              <article key={r.id} className="odq-card" data-report-id={r.id}>
                <div className="odq-card-header">
                  <h4>{r.id}</h4>
                  <span className="odq-badge odq-badge--demo">{r.editorialStatus}</span>
                </div>
                <dl className="odq-meta">
                  <div>
                    <dt>Dataset / Version</dt>
                    <dd>
                      {r.datasetId} ({r.version})
                    </dd>
                  </div>
                  <div>
                    <dt>Field</dt>
                    <dd className="odq-code">{r.fieldName}</dd>
                  </div>
                  <div>
                    <dt>Public Status</dt>
                    <dd>{pubStatus.label}</dd>
                  </div>
                  <div>
                    <dt>PII Gate</dt>
                    <dd>
                      {r.sampleAnonymized && (r.piiFindingsCount || 0) === 0
                        ? 'Anonymized / clear'
                        : 'Blocked — PII detected'}
                    </dd>
                  </div>
                  <div>
                    <dt>Sample Checksum</dt>
                    <dd className="odq-code">{r.sampleChecksum}</dd>
                  </div>
                </dl>
                <p style={{ margin: 0 }}>{r.summary}</p>
                {r.editorialNotes && (
                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#475569' }}>
                    <strong>Last editorial note:</strong> {r.editorialNotes}
                  </p>
                )}

                <div className="odq-field" style={{ marginBottom: '0.4rem' }}>
                  <label className="odq-label" htmlFor={`odq-note-${r.id}`}>
                    Editorial review note
                  </label>
                  <input
                    id={`odq-note-${r.id}`}
                    type="text"
                    className="odq-input"
                    value={queueDraftNotes[r.id] || ''}
                    onChange={(e) =>
                      setQueueDraftNotes((prev) => ({ ...prev, [r.id]: e.target.value }))
                    }
                    placeholder="Record verification check or reason…"
                  />
                </div>

                <div className="odq-actions">
                  {EDITORIAL_STATUSES.slice(0, 5).map((status) => (
                    <button
                      key={status}
                      type="button"
                      className="odq-btn odq-btn--secondary"
                      onClick={() => handleEditorialDecision(r.id, status)}
                    >
                      {status.replace(/_/g, ' ')}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="odq-btn"
                    onClick={() =>
                      downloadBlob(
                        `${r.id}-anonymized-example.csv`,
                        r.reproducibleExample || '',
                        'text/csv;charset=utf-8'
                      )
                    }
                  >
                    Download anonymized example
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
