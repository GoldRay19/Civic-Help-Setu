import DeadlineMonitor from './DeadlineMonitor';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Flag,
  GitCompare,
  Lock,
  Printer,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  CORRECTION_TYPES,
  DEFAULT_REFERENCE_DATE,
  JURISDICTION_RULES,
  NON_AUTHORITY_DISCLAIMER,
  PRIVACY_NOTICE,
  PROCESS_STAGES,
  RECORD_TIERS,
  SAMPLE_OBSERVATIONS,
  SAMPLE_TENDER_RECORDS,
  STATUS_GLOSSARY,
} from './catalog.js';
import {
  buildAmendmentTimeline,
  buildExportChecklistJson,
  buildExportChecklistText,
  computeMilestoneProgress,
  createCorrectionReport,
  createObservationEntry,
  evaluateRecordFlags,
  evaluateStageTransition,
  filterTenderRecords,
  getJurisdictionRule,
  getProcessStage,
} from './engine.js';
import { redactSensitiveText, scanSensitiveInput, validateOfficialUrl } from './privacy.js';
import { clearWorkspaceState, loadWorkspaceState, saveWorkspaceState } from './storage.js';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'official', label: 'Official Disclosures', icon: FileText },
  { id: 'observations', label: 'User Observations (Unverified)', icon: Flag },
  { id: 'private', label: 'Private Notes (Local Only)', icon: Lock },
]);

function triggerTextDownload(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof window === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return true;
}

export default function TenderClarificationHistoryWorkspace({
  initialRecords = SAMPLE_TENDER_RECORDS,
  initialObservations = SAMPLE_OBSERVATIONS,
  workspaceKey = 'default',
  referenceDate = DEFAULT_REFERENCE_DATE,
  loading = false,
  error = '',
  onRetry = null,
}) {
  const loaded = useMemo(() => loadWorkspaceState(workspaceKey), [workspaceKey]);
  const saved = loaded.state || {};

  const [query, setQuery] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [qualityFilter, setQualityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [activeTab, setActiveTab] = useState('official');

  const [completedByTender, setCompletedByTender] = useState(() => saved.completedByTender || {});
  const [notesByTender, setNotesByTender] = useState(() => saved.notesByTender || {});
  const [observations, setObservations] = useState(() =>
    Array.isArray(saved.observations) ? saved.observations : initialObservations,
  );
  const [correctionReports, setCorrectionReports] = useState(() =>
    Array.isArray(saved.correctionReports) ? saved.correctionReports : [],
  );
  const [includePrivateInExport, setIncludePrivateInExport] = useState(false);

  const [obsCategory, setObsCategory] = useState('date_discrepancy');
  const [obsSummary, setObsSummary] = useState('');
  const [obsRefUrl, setObsRefUrl] = useState('');
  const [obsError, setObsError] = useState('');

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportIssueType, setReportIssueType] = useState(CORRECTION_TYPES[0].id);
  const [reportDescription, setReportDescription] = useState('');
  const [reportSuggestedUrl, setReportSuggestedUrl] = useState('');
  const [reportError, setReportError] = useState('');

  const [statusMessage, setStatusMessage] = useState('');

  const reportButtonRef = useRef(null);
  const reportSelectRef = useRef(null);
  const tabRefs = useRef([]);

  const categories = useMemo(
    () => [...new Set(initialRecords.map((r) => r.category).filter(Boolean))].sort(),
    [initialRecords],
  );

  const filteredResults = useMemo(
    () =>
      filterTenderRecords(initialRecords, {
        query,
        jurisdictionId: jurisdictionFilter,
        stageId: stageFilter,
        qualityFilter,
        category: categoryFilter,
        referenceDate,
      }),
    [
      initialRecords,
      query,
      jurisdictionFilter,
      stageFilter,
      qualityFilter,
      categoryFilter,
      referenceDate,
    ],
  );

  const [selectedTenderId, setSelectedTenderId] = useState(
    () => initialRecords[0]?.id || '',
  );

  const effectiveSelectedId = useMemo(() => {
    if (filteredResults.some((item) => item.record.id === selectedTenderId)) {
      return selectedTenderId;
    }
    return filteredResults[0]?.record.id || '';
  }, [filteredResults, selectedTenderId]);

  const activeItem = useMemo(
    () => filteredResults.find((item) => item.record.id === effectiveSelectedId) || null,
    [filteredResults, effectiveSelectedId],
  );

  const activeTender = activeItem?.record || null;
  const activeFlags = activeItem?.flags || null;
  const activeStage = activeTender ? getProcessStage(activeTender.processStage) : null;
  const activeRule = activeTender ? getJurisdictionRule(activeTender.jurisdictionId) : null;
  const activeTimeline = useMemo(
    () => buildAmendmentTimeline(activeTender, { referenceDate }),
    [activeTender, referenceDate],
  );

  const activeCompletedIds = useMemo(
    () => (activeTender ? completedByTender[activeTender.id] || [] : []),
    [activeTender, completedByTender],
  );
  const activeProgress = useMemo(
    () => computeMilestoneProgress(activeTender, activeCompletedIds),
    [activeTender, activeCompletedIds],
  );
  const activeNote = activeTender ? notesByTender[activeTender.id] || '' : '';
  const activeNoteScan = useMemo(() => scanSensitiveInput(activeNote), [activeNote]);

  const activeObservations = useMemo(
    () => (activeTender ? observations.filter((o) => o.tenderId === activeTender.id) : []),
    [activeTender, observations],
  );
  const activeReports = useMemo(
    () => (activeTender ? correctionReports.filter((r) => r.tenderId === activeTender.id) : []),
    [activeTender, correctionReports],
  );

  const allEvaluations = useMemo(
    () => initialRecords.map((r) => evaluateRecordFlags(r, { referenceDate })),
    [initialRecords, referenceDate],
  );
  const staleCount = allEvaluations.filter((f) => f.isStale).length;
  const conflictCount = allEvaluations.filter((f) => f.hasConflict).length;

  useEffect(() => {
    saveWorkspaceState(workspaceKey, {
      completedByTender,
      notesByTender,
      observations,
      correctionReports,
    });
  }, [workspaceKey, completedByTender, notesByTender, observations, correctionReports]);

  useEffect(() => {
    if (!reportModalOpen) return undefined;
    reportSelectRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setReportModalOpen(false);
        reportButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [reportModalOpen]);

  function handleResetFilters() {
    setQuery('');
    setJurisdictionFilter('all');
    setStageFilter('all');
    setQualityFilter('all');
    setCategoryFilter('all');
    setStatusMessage('All search and filter controls reset.');
  }

  function handleToggleMilestone(milestoneId) {
    if (!activeTender) return;
    setCompletedByTender((prev) => {
      const current = prev[activeTender.id] || [];
      const next = current.includes(milestoneId)
        ? current.filter((id) => id !== milestoneId)
        : [...current, milestoneId];
      return { ...prev, [activeTender.id]: next };
    });
    setStatusMessage('Follow-up checklist updated locally.');
  }

  function handleNoteChange(value) {
    if (!activeTender) return;
    setNotesByTender((prev) => ({ ...prev, [activeTender.id]: value }));
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleAddObservation(event) {
    event.preventDefault();
    if (!activeTender) return;
    const result = createObservationEntry({
      tenderId: activeTender.id,
      category: obsCategory,
      summary: obsSummary,
      referenceUrl: obsRefUrl,
      date: referenceDate,
    });
    if (!result.ok) {
      setObsError(result.error);
      setStatusMessage(''); // The inline alert already announces this error.
      return;
    }
    setObservations((prev) => [result.entry, ...prev]);
    setObsSummary('');
    setObsRefUrl('');
    setObsError('');
    setStatusMessage('Unverified observation saved locally. It is not marked as an official finding.');
  }

  function handleOpenReportModal() {
    setReportError('');
    setReportModalOpen(true);
  }

  function handleCloseReportModal() {
    setReportModalOpen(false);
    reportButtonRef.current?.focus();
  }

  function handleSubmitReport(event) {
    event.preventDefault();
    if (!activeTender) return;
    const result = createCorrectionReport({
      tenderId: activeTender.id,
      issueType: reportIssueType,
      description: reportDescription,
      suggestedSourceUrl: reportSuggestedUrl,
      date: referenceDate,
    });
    if (!result.ok) {
      setReportError(result.error);
      setStatusMessage(result.error);
      return;
    }
    setCorrectionReports((prev) => [result.report, ...prev]);
    setReportDescription('');
    setReportSuggestedUrl('');
    setReportError('');
    setReportModalOpen(false);
    setStatusMessage(
      'Correction report logged locally for review. It does not directly alter official government records.',
    );
    reportButtonRef.current?.focus();
  }

  function handleExportText() {
    if (!activeTender) return;
    const text = buildExportChecklistText({
      tender: activeTender,
      completedMilestoneIds: activeCompletedIds,
      privateNote: activeNote,
      observations,
      includePrivateNote: includePrivateInExport,
      referenceDate,
    });
    const ok = triggerTextDownload(
      `tender-checklist-${activeTender.id}.txt`,
      text,
      'text/plain;charset=utf-8',
    );
    setStatusMessage(
      ok
        ? 'Redacted plain-text checklist exported.'
        : 'Export prepared (download unavailable in this environment).',
    );
  }

  function handleExportJson() {
    if (!activeTender) return;
    const json = buildExportChecklistJson({
      tender: activeTender,
      completedMilestoneIds: activeCompletedIds,
      privateNote: activeNote,
      observations,
      includePrivateNote: includePrivateInExport,
      referenceDate,
    });
    const ok = triggerTextDownload(
      `tender-history-${activeTender.id}.json`,
      json,
      'application/json;charset=utf-8',
    );
    setStatusMessage(
      ok
        ? 'Redacted JSON history exported.'
        : 'Export prepared (download unavailable in this environment).',
    );
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
      setStatusMessage('Opened print view for the active tender checklist.');
    }
  }

  function handleClearLocalData() {
    clearWorkspaceState(workspaceKey);
    setCompletedByTender({});
    setNotesByTender({});
    setObservations(initialObservations);
    setCorrectionReports([]);
    setIncludePrivateInExport(false);
    setStatusMessage('Local browser notes, checklists, and correction logs cleared.');
  }

  const supersededByRecord = useMemo(() => {
    if (!activeTender?.supersededById) return null;
    return initialRecords.find((r) => r.id === activeTender.supersededById) || null;
  }, [activeTender, initialRecords]);

  return (
    <main className="tch-page" id="tch-main">
      <a href="#tch-workspace-content" className="tch-skip-link">
        Skip to tender workspace content
      </a>

      <div className="tch-container">
        <header className="tch-hero">
          <span className="tch-kicker">Public Procurement Transparency · Follow-Up Workspace</span>
          <h1>Public Procurement Tender Clarification &amp; Bid Amendment History Viewer</h1>
          <p className="tch-hero-lead">
            Locate official tender disclosures, inspect versioned bid amendments and pre-bid
            clarifications, understand jurisdiction-specific terminology, and organize follow-up
            checklists — without replacing the responsible procuring authority.
          </p>

          <div className="tch-notice-grid">
            <div className="tch-banner tch-banner--info" role="note">
              <Scale size={18} aria-hidden="true" />
              <span>{NON_AUTHORITY_DISCLAIMER}</span>
            </div>
            <div className="tch-banner tch-banner--warn" role="note">
              <ShieldAlert size={18} aria-hidden="true" />
              <span>{PRIVACY_NOTICE}</span>
            </div>
          </div>
        </header>

        <p><a href="/learn/procurement-blackout-timeline">Explore historical tender timelines and contact restrictions</a></p>
        <DeadlineMonitor />

        {loading && (
          <section
            className="tch-state-box"
            aria-busy="true"
            aria-live="polite"
            data-testid="tch-loading-state"
          >
            <Clock size={28} aria-hidden="true" />
            <h2>Loading official tender disclosures…</h2>
            <p className="tch-muted">
              Checking jurisdiction rules, source metadata, and amendment histories.
            </p>
            <div className="tch-skeleton" aria-hidden="true" />
            <div className="tch-skeleton" aria-hidden="true" />
            <div className="tch-skeleton" aria-hidden="true" />
          </section>
        )}

        {!loading && error && (
          <section
            className="tch-state-box"
            role="alert"
            data-testid="tch-error-state"
          >
            <AlertTriangle size={28} aria-hidden="true" />
            <h2>Unable to load tender clarification records</h2>
            <p className="tch-muted">{error}</p>
            {onRetry && (
              <div className="tch-actions" style={{ justifyContent: 'center' }}>
                <button type="button" className="tch-btn tch-btn--primary" onClick={onRetry}>
                  <RefreshCw size={16} aria-hidden="true" /> Retry loading
                </button>
              </div>
            )}
          </section>
        )}

        {!loading && !error && (
          <div id="tch-workspace-content">
            <section className="tch-summary-strip" aria-label="Record quality summary">
              <div className="tch-kpi">
                <span className="tch-kpi-label">Indexed Reference Records</span>
                <span className="tch-kpi-value">{initialRecords.length}</span>
              </div>
              <div className="tch-kpi">
                <span className="tch-kpi-label">Jurisdiction Rule Profiles</span>
                <span className="tch-kpi-value">{JURISDICTION_RULES.length}</span>
              </div>
              <div className="tch-kpi">
                <span className="tch-kpi-label">Stale Flags (&gt; 90 days)</span>
                <span className="tch-kpi-value">{staleCount}</span>
              </div>
              <div className="tch-kpi">
                <span className="tch-kpi-label">Conflict Flags</span>
                <span className="tch-kpi-value">{conflictCount}</span>
              </div>
            </section>

            <section className="tch-filters" aria-label="Search and filter tender records">
              <div className="tch-filter-grid">
                <div className="tch-field">
                  <label htmlFor="tch-search">
                    <Search size={14} aria-hidden="true" /> Search notices, clauses, authorities
                  </label>
                  <input
                    id="tch-search"
                    type="search"
                    className="tch-input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g., IP65, KPPP, closing date, BOQ…"
                  />
                </div>

                <div className="tch-field">
                  <label htmlFor="tch-jurisdiction">Jurisdiction</label>
                  <select
                    id="tch-jurisdiction"
                    className="tch-select"
                    value={jurisdictionFilter}
                    onChange={(e) => setJurisdictionFilter(e.target.value)}
                  >
                    <option value="all">All jurisdictions</option>
                    {JURISDICTION_RULES.map((rule) => (
                      <option key={rule.id} value={rule.id}>
                        {rule.shortName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="tch-field">
                  <label htmlFor="tch-stage">Process stage</label>
                  <select
                    id="tch-stage"
                    className="tch-select"
                    value={stageFilter}
                    onChange={(e) => setStageFilter(e.target.value)}
                  >
                    <option value="all">All stages</option>
                    {PROCESS_STAGES.map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stage.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="tch-field">
                  <label htmlFor="tch-quality">Data quality</label>
                  <select
                    id="tch-quality"
                    className="tch-select"
                    value={qualityFilter}
                    onChange={(e) => setQualityFilter(e.target.value)}
                  >
                    <option value="all">All quality statuses</option>
                    <option value="verified_current">Verified &amp; current</option>
                    <option value="stale">Stale (&gt; 90 days)</option>
                    <option value="conflicting">Conflicting data</option>
                  </select>
                </div>

                <div className="tch-field">
                  <label htmlFor="tch-category">Category</label>
                  <select
                    id="tch-category"
                    className="tch-select"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="all">All categories</option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="tch-filter-actions">
                <span>
                  Showing <strong>{filteredResults.length}</strong> of{' '}
                  <strong>{initialRecords.length}</strong> records (reference date: {referenceDate})
                </span>
                <button type="button" className="tch-btn" onClick={handleResetFilters}>
                  Reset filters
                </button>
              </div>
            </section>

            {filteredResults.length === 0 ? (
              <section className="tch-state-box" data-testid="tch-empty-state">
                <Search size={28} aria-hidden="true" />
                <h2>No tender records match your filters</h2>
                <p className="tch-muted">
                  Try clearing a filter or broadening your search term.
                </p>
                <div className="tch-actions" style={{ justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="tch-btn tch-btn--primary"
                    onClick={handleResetFilters}
                  >
                    Clear search &amp; filters
                  </button>
                </div>
              </section>
            ) : (
              <div className="tch-layout">
                <aside className="tch-list-panel" aria-label="Matching tender records">
                  <h2>Tender Records ({filteredResults.length})</h2>
                  <ul className="tch-record-list">
                    {filteredResults.map(({ record, flags }) => {
                      const isSelected = record.id === effectiveSelectedId;
                      const stage = getProcessStage(record.processStage);
                      return (
                        <li key={record.id}>
                          <button
                            type="button"
                            className={`tch-record-btn${isSelected ? ' is-selected' : ''}`}
                            aria-pressed={isSelected}
                            onClick={() => setSelectedTenderId(record.id)}
                          >
                            <span className="tch-record-ref">{record.tenderRefNumber}</span>
                            <span className="tch-record-title">{record.title}</span>
                            <span className="tch-record-meta">
                              {record.jurisdictionLabel} · {stage?.label || record.processStage}
                            </span>
                            <span className="tch-badges">
                              <span className="tch-badge tch-badge--official">
                                {RECORD_TIERS.official.shortLabel}
                              </span>
                              {flags.hasConflict && (
                                <span className="tch-badge tch-badge--danger">Conflicting</span>
                              )}
                              {flags.isStale && (
                                <span className="tch-badge tch-badge--warn">
                                  Stale ({flags.ageDays ?? '?'}d)
                                </span>
                              )}
                              {!flags.hasConflict && !flags.isStale && (
                                <span className="tch-badge tch-badge--ok">Verified Current</span>
                              )}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </aside>

                {activeTender && activeFlags && (
                  <section
                    className="tch-detail-panel"
                    aria-labelledby="tch-active-title"
                  >
                    <div className="tch-detail-header">
                      <span className="tch-kicker">
                        {activeTender.isIllustrativeExample
                          ? 'Illustrative Workflow Reference · Verify Live Notice on Official Portal'
                          : 'Official Source-Linked Record'}
                      </span>
                      <h2 id="tch-active-title">{activeTender.title}</h2>

                      <div className="tch-badges">
                        <span className="tch-badge tch-badge--official">
                          Official Disclosure Tier
                        </span>
                        <span className="tch-badge tch-badge--neutral">
                          {activeTender.category}
                        </span>
                        <span className="tch-badge tch-badge--neutral">
                          {activeStage?.label || activeTender.processStage}
                        </span>
                        {activeFlags.hasConflict && (
                          <span className="tch-badge tch-badge--danger">
                            <AlertTriangle size={12} aria-hidden="true" /> Conflicting Data
                          </span>
                        )}
                        {activeFlags.isStale && (
                          <span className="tch-badge tch-badge--warn">
                            <Clock size={12} aria-hidden="true" /> Stale ({activeFlags.ageDays}d)
                          </span>
                        )}
                        {!activeFlags.hasConflict && !activeFlags.isStale && (
                          <span className="tch-badge tch-badge--ok">
                            <CheckCircle2 size={12} aria-hidden="true" /> Verified Current
                          </span>
                        )}
                      </div>

                      {activeFlags.hasConflict && (
                        <div
                          className="tch-banner tch-banner--danger"
                          role="alert"
                          style={{ marginTop: '0.75rem' }}
                        >
                          <AlertTriangle size={18} aria-hidden="true" />
                          <span>
                            <strong>Conflict flagged:</strong> Conflicting terms or deadlines were
                            detected across versions. Confirm directly with the Tender Inviting
                            Authority before relying on any date or clause.
                          </span>
                        </div>
                      )}

                      {activeFlags.isStale && (
                        <div
                          className="tch-banner tch-banner--warn"
                          role="alert"
                          style={{ marginTop: '0.75rem' }}
                        >
                          <Clock size={18} aria-hidden="true" />
                          <span>
                            <strong>Stale data warning:</strong> Last verified on{' '}
                            {activeTender.lastVerifiedDate} ({activeFlags.ageDays} days ago, over
                            the {activeFlags.staleThresholdDays}-day threshold). Re-check the
                            official portal directly.
                          </span>
                        </div>
                      )}

                      <dl className="tch-meta-grid">
                        <div>
                          <dt>Official Source Title</dt>
                          <dd>{activeTender.sourceTitle}</dd>
                        </div>
                        <div>
                          <dt>Official Source URL</dt>
                          <dd>
                            {activeFlags.sourceCheck.normalizedUrl ? (
                              <a
                                href={activeFlags.sourceCheck.normalizedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="tch-link"
                              >
                                {activeFlags.sourceCheck.normalizedUrl}
                                <ExternalLink size={13} aria-hidden="true" />
                              </a>
                            ) : (
                              'Unavailable / Invalid URL — verify manually'
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt>Jurisdiction &amp; Rule Version</dt>
                          <dd>
                            {activeTender.jurisdictionLabel}
                            {activeRule ? ` (${activeRule.ruleVersion})` : ''}
                          </dd>
                        </div>
                        <div>
                          <dt>Authority Ownership</dt>
                          <dd>
                            {activeTender.authorityName} —{' '}
                            {activeTender.authorityOwnership?.entityRole || 'Verify role'} (
                            {activeTender.authorityOwnership?.department || 'Department not listed'})
                          </dd>
                        </div>
                        <div>
                          <dt>Effective / Publication Date</dt>
                          <dd>
                            {activeTender.effectiveDate || activeTender.publishedDate || 'Unverified'}
                          </dd>
                        </div>
                        <div>
                          <dt>Last-Verified Date</dt>
                          <dd>{activeTender.lastVerifiedDate || 'Unverified'}</dd>
                        </div>
                        <div>
                          <dt>Fees / EMD Disclosure</dt>
                          <dd>{activeTender.feeDisclosure}</dd>
                        </div>
                        <div>
                          <dt>Outcome Disclosure</dt>
                          <dd>{activeTender.outcomeDisclosure}</dd>
                        </div>
                      </dl>

                      <div className="tch-actions no-print">
                        <button
                          ref={reportButtonRef}
                          type="button"
                          className="tch-btn tch-btn--danger"
                          onClick={handleOpenReportModal}
                        >
                          <Flag size={15} aria-hidden="true" /> Report stale / conflicting info
                        </button>
                        <button type="button" className="tch-btn" onClick={handlePrint}>
                          <Printer size={15} aria-hidden="true" /> Print checklist
                        </button>
                        <button type="button" className="tch-btn" onClick={handleExportText}>
                          <Download size={15} aria-hidden="true" /> Export .txt
                        </button>
                        <button type="button" className="tch-btn" onClick={handleExportJson}>
                          <Download size={15} aria-hidden="true" /> Export .json
                        </button>
                      </div>
                    </div>

                    {/* Three-layer separation tabs */}
                    <div
                      className="tch-tablist no-print"
                      role="tablist"
                      aria-label="Information provenance layers"
                    >
                      {TABS.map((tab, index) => {
                        const Icon = tab.icon;
                        const selected = activeTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            ref={(el) => {
                              tabRefs.current[index] = el;
                            }}
                            type="button"
                            role="tab"
                            id={`tch-tab-${tab.id}`}
                            aria-selected={selected}
                            aria-controls={`tch-panel-${tab.id}`}
                            tabIndex={selected ? 0 : -1}
                            className="tch-tab"
                            onClick={() => setActiveTab(tab.id)}
                            onKeyDown={(e) => handleTabKeyDown(e, index)}
                          >
                            <Icon size={15} aria-hidden="true" />
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* TAB 1: Official Disclosures */}
                    <div
                      id="tch-panel-official"
                      role="tabpanel"
                      aria-labelledby="tch-tab-official"
                      hidden={activeTab !== 'official'}
                    >
                      <section className="tch-section">
                        <h3>Process Stage &amp; Lifecycle Position</h3>
                        <p className="tch-muted">
                          {activeStage?.plainMeaning || 'Verify current stage directly on portal.'}
                        </p>
                        <div className="tch-stage-grid">
                          {PROCESS_STAGES.map((stage) => {
                            const isCurrent = stage.id === activeTender.processStage;
                            const transition = evaluateStageTransition(
                              activeTender.processStage,
                              stage.id,
                            );
                            return (
                              <div
                                key={stage.id}
                                className={`tch-stage-pill${isCurrent ? ' is-current' : ''}`}
                              >
                                <div>
                                  {stage.order}. {stage.label}
                                </div>
                                <small className="tch-muted">
                                  {isCurrent
                                    ? 'Current recorded stage'
                                    : transition.allowed
                                      ? 'Possible next official stage'
                                      : 'Not immediate next step'}
                                </small>
                              </div>
                            );
                          })}
                        </div>
                      </section>

                      <section className="tch-section">
                        <h3>
                          <GitCompare size={17} aria-hidden="true" /> Bid Amendment &amp; Version
                          Change History ({activeTimeline.versions.length} versions)
                        </h3>
                        {supersededByRecord && (
                          <div className="tch-banner tch-banner--warn" style={{ marginBottom: '0.6rem' }}>
                            <span>
                              This notice links to a superseding reference record:{' '}
                              <strong>{supersededByRecord.tenderRefNumber}</strong> — confirm
                              exact replacement notice ID on the official portal.
                            </span>
                          </div>
                        )}
                        <ol className="tch-timeline">
                          {activeTimeline.versions.map((ver) => (
                            <li
                              key={ver.id}
                              className={`tch-timeline-item${ver.hasConflict ? ' is-conflict' : ver.isStale ? ' is-stale' : ''}`}
                            >
                              <div className="tch-timeline-head">
                                <strong>
                                  v{ver.versionNumber} — {ver.ref}
                                </strong>
                                <span className="tch-badges" style={{ marginTop: 0 }}>
                                  {ver.isLatest ? (
                                    <span className="tch-badge tch-badge--official">
                                      Latest Recorded
                                    </span>
                                  ) : (
                                    <span className="tch-badge tch-badge--neutral">
                                      Superseded
                                    </span>
                                  )}
                                  {ver.hasConflict && (
                                    <span className="tch-badge tch-badge--danger">Conflict</span>
                                  )}
                                  {ver.isStale && (
                                    <span className="tch-badge tch-badge--warn">Stale</span>
                                  )}
                                </span>
                              </div>
                              <p className="tch-muted" style={{ margin: '0.2rem 0' }}>
                                {ver.summary}
                              </p>
                              <p className="tch-muted" style={{ margin: '0.2rem 0', fontSize: '0.82rem' }}>
                                Published: {ver.publishedDate} · Verified: {ver.lastVerifiedDate}{' '}
                                ·{' '}
                                {ver.normalizedUrl ? (
                                  <a
                                    href={ver.normalizedUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="tch-link"
                                  >
                                    {ver.sourceTitle} <ExternalLink size={12} aria-hidden="true" />
                                  </a>
                                ) : (
                                  'Source URL unavailable'
                                )}
                              </p>
                              <ul className="tch-diff-list">
                                {(ver.changes || []).map((chg, idx) => (
                                  <li key={`${ver.id}-${idx}`} className="tch-diff-item">
                                    <div>
                                      <strong>{chg.field}:</strong>{' '}
                                      <span className="tch-diff-before">Before: {chg.before}</span>{' '}
                                      → <span className="tch-diff-after">After: {chg.after}</span>
                                    </div>
                                    {chg.isConflicting && chg.conflictNote && (
                                      <div style={{ color: '#991b1b', marginTop: '0.25rem' }}>
                                        <strong>Conflict note:</strong> {chg.conflictNote}
                                      </div>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </li>
                          ))}
                        </ol>
                      </section>

                      <section className="tch-section">
                        <h3>
                          Pre-Bid Clarifications ({activeTender.clarifications?.length || 0})
                        </h3>
                        {(activeTender.clarifications || []).length === 0 ? (
                          <p className="tch-muted">
                            No published pre-bid clarifications indexed for this record. Verify
                            directly on the official portal.
                          </p>
                        ) : (
                          <ul className="tch-rule-list">
                            {activeTender.clarifications.map((clr) => {
                              const clrUrl = validateOfficialUrl(clr.sourceUrl);
                              return (
                                <li key={clr.id} className="tch-subcard">
                                  <strong>
                                    {clr.ref} — {clr.topic}
                                  </strong>
                                  <p style={{ margin: '0.3rem 0' }}>
                                    <strong>Query summary:</strong> {clr.questionSummary}
                                  </p>
                                  <p style={{ margin: '0.3rem 0' }}>
                                    <strong>Official response summary:</strong>{' '}
                                    {clr.officialResponse}
                                  </p>
                                  <p className="tch-muted" style={{ margin: 0, fontSize: '0.82rem' }}>
                                    Published: {clr.publishedDate} · Verified:{' '}
                                    {clr.lastVerifiedDate}{' '}
                                    {clrUrl && (
                                      <>
                                        ·{' '}
                                        <a
                                          href={clrUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="tch-link"
                                        >
                                          {clr.sourceTitle}{' '}
                                          <ExternalLink size={12} aria-hidden="true" />
                                        </a>
                                      </>
                                    )}
                                  </p>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </section>

                      <section className="tch-section">
                        <h3>Dependencies &amp; Supersession Links</h3>
                        {(activeTender.dependencies || []).length === 0 ? (
                          <p className="tch-muted">No cross-version dependencies recorded.</p>
                        ) : (
                          <ul className="tch-rule-list">
                            {activeTender.dependencies.map((dep) => (
                              <li key={dep.id} className="tch-subcard">
                                <span
                                  className={`tch-badge ${
                                    dep.relation === 'conflict'
                                      ? 'tch-badge--danger'
                                      : 'tch-badge--neutral'
                                  }`}
                                >
                                  {dep.relation}
                                </span>{' '}
                                <strong>
                                  {dep.fromRef} → {dep.toRef}
                                </strong>
                                <p className="tch-muted" style={{ margin: '0.3rem 0 0' }}>
                                  {dep.summary}
                                </p>
                              </li>
                            ))}
                          </ul>
                        )}
                      </section>

                      <section className="tch-section">
                        <h3>Follow-Up Milestones Checklist</h3>
                        <div className="tch-progress-wrap">
                          <div className="tch-progress-label">
                            <span>Checklist progress</span>
                            <span>
                              {activeProgress.completed}/{activeProgress.total} (
                              {activeProgress.percent}%) · Required:{' '}
                              {activeProgress.requiredCompleted}/{activeProgress.requiredTotal}
                            </span>
                          </div>
                          <div
                            className="tch-progress-track"
                            role="progressbar"
                            aria-valuenow={activeProgress.percent}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label="Follow-up milestone completion"
                          >
                            <div
                              className="tch-progress-fill"
                              style={{ width: `${activeProgress.percent}%` }}
                            />
                          </div>
                        </div>

                        <ul className="tch-checklist">
                          {(activeTender.milestones || []).map((ms) => {
                            const checked = activeCompletedIds.includes(ms.id);
                            return (
                              <li key={ms.id}>
                                <label
                                  className={`tch-check-item${checked ? ' is-done' : ''}`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => handleToggleMilestone(ms.id)}
                                  />
                                  <span>
                                    <strong>{ms.label}</strong>
                                    <br />
                                    <small className="tch-muted">
                                      {ms.required ? 'Required check' : 'Optional check'} ·{' '}
                                      {ms.dueHint}
                                    </small>
                                  </span>
                                </label>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    </div>

                    {/* TAB 2: User-Submitted Observations (Unverified) */}
                    <div
                      id="tch-panel-observations"
                      role="tabpanel"
                      aria-labelledby="tch-tab-observations"
                      hidden={activeTab !== 'observations'}
                    >
                      <div className="tch-banner tch-banner--warn" role="note" style={{ marginBottom: '0.9rem' }}>
                        <Flag size={18} aria-hidden="true" />
                        <span>
                          <strong>Unverified — not an official finding.</strong> Entries below are
                          local resident observations saved for follow-up. They never overwrite or
                          represent official government disclosures.
                        </span>
                      </div>

                      <form onSubmit={handleAddObservation} className="tch-form-stack tch-section">
                        <div className="tch-field">
                          <label htmlFor="tch-obs-category">Observation type</label>
                          <select
                            id="tch-obs-category"
                            className="tch-select"
                            value={obsCategory}
                            onChange={(e) => setObsCategory(e.target.value)}
                          >
                            <option value="date_discrepancy">Date discrepancy</option>
                            <option value="clause_change_spotted">Clause change spotted</option>
                            <option value="portal_availability">Portal link issue</option>
                            <option value="general_observation">General enquiry note</option>
                          </select>
                        </div>

                        <div className="tch-field">
                          <label htmlFor="tch-obs-summary">
                            Observation summary (no personal IDs, phones, emails, or OTPs)
                          </label>
                          <textarea
                            id="tch-obs-summary"
                            className="tch-textarea"
                            value={obsSummary}
                            onChange={(e) => setObsSummary(e.target.value)}
                            maxLength={1200}
                            placeholder="Describe what appears outdated, changed, or unclear — cite public document sections only."
                          />
                        </div>

                        <div className="tch-field">
                          <label htmlFor="tch-obs-url">Optional public source URL (https://)</label>
                          <input
                            id="tch-obs-url"
                            type="url"
                            className="tch-input"
                            value={obsRefUrl}
                            onChange={(e) => setObsRefUrl(e.target.value)}
                            placeholder="https://gem.gov.in/..."
                          />
                        </div>

                        {obsError && (
                          <div className="tch-banner tch-banner--danger" role="alert">
                            {obsError}
                          </div>
                        )}

                        <div className="tch-actions" style={{ marginTop: 0 }}>
                          <button type="submit" className="tch-btn tch-btn--primary">
                            Save unverified observation
                          </button>
                        </div>
                      </form>

                      <section className="tch-section">
                        <h3>Recorded Observations ({activeObservations.length})</h3>
                        {activeObservations.length === 0 ? (
                          <p className="tch-muted">
                            No unverified observations recorded for this tender yet.
                          </p>
                        ) : (
                          <ul className="tch-obs-list">
                            {activeObservations.map((obs) => {
                              const obsUrl = validateOfficialUrl(obs.referenceUrl);
                              return (
                                <li
                                  key={obs.id}
                                  className="tch-subcard tch-subcard--observation"
                                >
                                  <span className="tch-badge tch-badge--observation">
                                    Unverified — Not Official
                                  </span>{' '}
                                  <span className="tch-muted" style={{ fontSize: '0.82rem' }}>
                                    {obs.category} · {obs.submittedDate}
                                  </span>
                                  <p style={{ margin: '0.35rem 0 0' }}>{obs.summary}</p>
                                  {obsUrl && (
                                    <a
                                      href={obsUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="tch-link"
                                    >
                                      Referenced link <ExternalLink size={12} aria-hidden="true" />
                                    </a>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </section>
                    </div>

                    {/* TAB 3: Private Notes (Local Only) */}
                    <div
                      id="tch-panel-private"
                      role="tabpanel"
                      aria-labelledby="tch-tab-private"
                      hidden={activeTab !== 'private'}
                    >
                      <div className="tch-banner tch-banner--info" role="note" style={{ marginBottom: '0.9rem' }}>
                        <Lock size={18} aria-hidden="true" />
                        <span>
                          <strong>Private note (browser-only):</strong> Stored locally in this
                          browser (never sent to a server or shown as official data). Excluded from
                          exports unless you explicitly opt in, and automatically redacted if
                          sensitive patterns appear.
                        </span>
                      </div>

                      <div className="tch-field">
                        <label htmlFor="tch-private-note">
                          Personal follow-up notes for {activeTender.tenderRefNumber}
                        </label>
                        <textarea
                          id="tch-private-note"
                          className="tch-textarea"
                          value={activeNote}
                          onChange={(e) => handleNoteChange(e.target.value)}
                          maxLength={2500}
                          placeholder="Track questions to ask the issuing desk or reminders to re-check a corrigendum. Do not paste OTPs, passwords, or ID numbers."
                        />
                      </div>

                      {activeNoteScan.blocked && (
                        <div
                          className="tch-banner tch-banner--danger"
                          role="alert"
                          style={{ marginTop: '0.75rem' }}
                        >
                          <ShieldAlert size={18} aria-hidden="true" />
                          <span>
                            Sensitive data detected ({activeNoteScan.labels.join(', ')}). Please
                            remove it — exports will automatically redact these items.
                          </span>
                        </div>
                      )}

                      <div style={{ marginTop: '0.75rem' }}>
                        <label className="tch-check-item">
                          <input
                            type="checkbox"
                            checked={includePrivateInExport}
                            onChange={(e) => setIncludePrivateInExport(e.target.checked)}
                          />
                          <span>
                            Include redacted private note in .txt / .json exports (off by default)
                          </span>
                        </label>
                      </div>

                      {includePrivateInExport && activeNote.trim() && (
                        <div className="tch-subcard" style={{ marginTop: '0.75rem' }}>
                          <strong>Export preview (auto-redacted):</strong>
                          <p className="tch-muted" style={{ margin: '0.25rem 0 0' }}>
                            {redactSensitiveText(activeNote).text}
                          </p>
                        </div>
                      )}

                      <div className="tch-actions">
                        <button
                          type="button"
                          className="tch-btn"
                          onClick={handleClearLocalData}
                        >
                          Clear all local workspace data
                        </button>
                      </div>
                    </div>

                    {activeReports.length > 0 && (
                      <section
                        className="tch-section"
                        style={{ marginTop: '1.25rem', borderTop: '1px solid #cbd5e1', paddingTop: '1rem' }}
                      >
                        <h3>Local Correction Reports ({activeReports.length})</h3>
                        <ul className="tch-report-list">
                          {activeReports.map((rep) => (
                            <li key={rep.id} className="tch-subcard">
                              <span className="tch-badge tch-badge--warn">
                                {rep.status} (local review log)
                              </span>{' '}
                              <strong>{rep.issueType}</strong> · {rep.submittedDate}
                              <p style={{ margin: '0.3rem 0 0' }}>{rep.description}</p>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    <p className="tch-live-status" aria-live="polite">
                      {statusMessage ||
                        `Storage mode: ${loaded.storageMode}. Changes stay on this device only.`}
                    </p>
                  </section>
                )}
              </div>
            )}

            {/* Jurisdiction Rules & Terminology Glossary */}
            <div className="tch-secondary-grid">
              <section className="tch-card" aria-labelledby="tch-rules-heading">
                <h2 id="tch-rules-heading">
                  <Scale size={18} aria-hidden="true" /> Jurisdiction-Specific &amp; Versioned Rules
                </h2>
                <p className="tch-muted">
                  Procurement amendment rules and terminology vary by jurisdiction. Never assume a
                  single rule applies across Union and State portals.
                </p>
                <ul className="tch-rule-list">
                  {JURISDICTION_RULES.map((rule) => {
                    const ruleFlags = evaluateRecordFlags(rule, { referenceDate });
                    const url = validateOfficialUrl(rule.sourceUrl);
                    return (
                      <li key={rule.id} className="tch-subcard">
                        <div className="tch-timeline-head">
                          <strong>{rule.name}</strong>
                          <span className="tch-badges" style={{ marginTop: 0 }}>
                            <span className="tch-badge tch-badge--neutral">
                              {rule.ruleVersion}
                            </span>
                            {ruleFlags.isStale && (
                              <span className="tch-badge tch-badge--warn">Stale Rule Ref</span>
                            )}
                          </span>
                        </div>
                        <p className="tch-muted" style={{ margin: '0.25rem 0' }}>
                          {rule.frameworkNote}
                        </p>
                        <p style={{ margin: '0.25rem 0', fontSize: '0.86rem' }}>
                          <strong>Terms:</strong> Notice = {rule.terminology.notice} · Amendment ={' '}
                          {rule.terminology.amendment} · Clarification ={' '}
                          {rule.terminology.clarification}
                        </p>
                        <p className="tch-muted" style={{ margin: 0, fontSize: '0.82rem' }}>
                          Effective: {rule.effectiveDate} · Verified: {rule.lastVerifiedDate}{' '}
                          {url && (
                            <>
                              ·{' '}
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="tch-link"
                              >
                                {rule.sourceTitle} <ExternalLink size={12} aria-hidden="true" />
                              </a>
                            </>
                          )}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section className="tch-card" aria-labelledby="tch-glossary-heading">
                <h2 id="tch-glossary-heading">
                  <BookOpen size={18} aria-hidden="true" /> Status Terminology Glossary
                </h2>
                <p className="tch-muted">
                  Plain-language guide to common public procurement disclosure terms.
                </p>
                <ul className="tch-glossary-list">
                  {STATUS_GLOSSARY.map((item) => (
                    <li key={item.term} className="tch-subcard">
                      <strong>{item.term}</strong>
                      <p className="tch-muted" style={{ margin: '0.2rem 0 0' }}>
                        {item.meaning}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        )}
      </div>

      {/* Correction / Reporting Modal */}
      {reportModalOpen && (
        <div
          className="tch-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tch-report-title"
        >
          <div className="tch-modal">
            <div className="tch-modal-head">
              <h2 id="tch-report-title">Report Stale, Broken, or Conflicting Information</h2>
              <button
                type="button"
                className="tch-btn"
                aria-label="Close correction report dialog"
                onClick={handleCloseReportModal}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="tch-banner tch-banner--info" style={{ marginBottom: '0.85rem' }}>
              <span>
                Reports are logged locally in this browser for review. Submitting a correction does
                not alter official government procurement portals or replace the issuing authority.
              </span>
            </div>

            <form onSubmit={handleSubmitReport} className="tch-form-stack">
              <div className="tch-field">
                <label htmlFor="tch-report-type">Issue category</label>
                <select
                  ref={reportSelectRef}
                  id="tch-report-type"
                  className="tch-select"
                  value={reportIssueType}
                  onChange={(e) => setReportIssueType(e.target.value)}
                >
                  {CORRECTION_TYPES.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="tch-field">
                <label htmlFor="tch-report-desc">
                  Describe the discrepancy (no OTPs, passwords, IDs, or personal contacts)
                </label>
                <textarea
                  id="tch-report-desc"
                  className="tch-textarea"
                  value={reportDescription}
                  onChange={(e) => setReportDescription(e.target.value)}
                  maxLength={1500}
                  placeholder="Cite the public notice section, amendment number, or portal wording that appears outdated or conflicting."
                />
              </div>

              <div className="tch-field">
                <label htmlFor="tch-report-url">
                  Suggested official source URL (optional, https://)
                </label>
                <input
                  id="tch-report-url"
                  type="url"
                  className="tch-input"
                  value={reportSuggestedUrl}
                  onChange={(e) => setReportSuggestedUrl(e.target.value)}
                  placeholder="https://eprocure.gov.in/..."
                />
              </div>

              {reportError && (
                <div className="tch-banner tch-banner--danger" role="alert">
                  {reportError}
                </div>
              )}

              <div className="tch-actions" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="tch-btn"
                  onClick={handleCloseReportModal}
                >
                  Cancel
                </button>
                <button type="submit" className="tch-btn tch-btn--primary">
                  Submit local correction report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
