/**
 * @file MineRehabEntitlementNavigator.jsx
 * @description Public Mine Rehabilitation and Resettlement Entitlement Document Navigator (#6211).
 *
 * Strictly separates official source records from editorial plain-language explanations,
 * tracks revisions and authority jurisdiction changes across project phases, provides
 * accessible pathways for land acquisition, displacement, and livelihood restoration,
 * guards against collecting personal identity documents, separates verified meeting facts
 * from resident feedback, and exports printable evidence and question checklists.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CATALOG_METADATA,
  CHECKLIST_TEMPLATES,
  EDITORIAL_EXPLANATIONS,
  GRIEVANCE_CHANNELS,
  MEETING_SUMMARIES,
  PLAN_VERSION_COMPARISONS,
  PROJECTS,
  QUESTION_TEMPLATES,
  SOURCE_DOCUMENTS,
} from './catalog.js';
import {
  buildEditorialFollowUpQueue,
  buildPlanComparisons,
  buildPrintableChecklistPacket,
  detectJurisdictionChanges,
  filterSourceDocuments,
  loadDocumentIndex,
  pairEditorialWithSources,
} from './navigatorEngine.js';
import {
  checkDisallowedAttachmentName,
  maskReferenceCode,
  redactSensitiveText,
  scanSensitiveInput,
  validateOfficialUrl,
} from './privacy.js';
import { IMPACT_PATHWAYS } from './schemas.js';
import { clearLocalState, loadLocalState, saveLocalState } from './storage.js';
import { SUPPORTED_LANGUAGES, getLanguageMeta, getStrings } from './translations.js';
import './navigator.css';

const TAB_KEYS = ['documents', 'entitlements', 'revisions', 'grievances', 'meetings', 'checklist'];

function formatStatusLabel(value) {
  return String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getSafeExternalHref(url) {
  const check = validateOfficialUrl(url);
  return check.valid ? check.normalizedUrl : null;
}

export default function MineRehabEntitlementNavigator({
  initialLanguage = 'en',
  initialDocuments = SOURCE_DOCUMENTS,
  initialSimulateError = false,
  referenceDate = CATALOG_METADATA.referenceDate,
}) {
  const [language, setLanguage] = useState(initialLanguage);
  const [activeTab, setActiveTab] = useState('documents');
  const [selectedProjectId, setSelectedProjectId] = useState('all');
  const [selectedPhaseId, setSelectedPhaseId] = useState('all');
  const [selectedPathway, setSelectedPathway] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Retrieval lifecycle state: 'ready' | 'loading' | 'error' | 'empty'
  const [fetchResult, setFetchResult] = useState(() =>
    loadDocumentIndex({ simulateFailure: initialSimulateError, documents: initialDocuments }),
  );
  const [isLoading, setIsLoading] = useState(false);

  // Local persisted community state (never identity docs or personal case files)
  const initialStored = useMemo(() => loadLocalState('workspace').state || {}, []);
  const [flaggedDocIds, setFlaggedDocIds] = useState(() =>
    Array.isArray(initialStored.flaggedDocIds) ? initialStored.flaggedDocIds : [],
  );
  const [checkedIds, setCheckedIds] = useState(() =>
    Array.isArray(initialStored.checkedIds) ? initialStored.checkedIds : ['chk-notice-date'],
  );
  const [selectedQuestionIds, setSelectedQuestionIds] = useState(() =>
    Array.isArray(initialStored.selectedQuestionIds)
      ? initialStored.selectedQuestionIds
      : ['q-current-order', 'q-jurisdiction'],
  );
  const [logEntries, setLogEntries] = useState(() =>
    Array.isArray(initialStored.logEntries) ? initialStored.logEntries : [],
  );
  const [customMeetingNotes, setCustomMeetingNotes] = useState(() =>
    Array.isArray(initialStored.customMeetingNotes) ? initialStored.customMeetingNotes : [],
  );

  // Form drafts
  const [entryType, setEntryType] = useState('notice');
  const [entryDate, setEntryDate] = useState('');
  const [entryRef, setEntryRef] = useState('');
  const [entryNotes, setEntryNotes] = useState('');
  const [attachmentNameCheck, setAttachmentNameCheck] = useState('');
  const [attachmentFeedback, setAttachmentFeedback] = useState(null);
  const [piiAlert, setPiiAlert] = useState('');
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  const [meetingDraftType, setMeetingDraftType] = useState('resident_feedback');
  const [meetingDraftText, setMeetingDraftText] = useState('');
  const [meetingDraftWarning, setMeetingDraftWarning] = useState('');

  const tabRefs = useRef({});
  const t = getStrings(language);
  const langMeta = getLanguageMeta(language);

  useEffect(() => {
    saveLocalState('workspace', {
      flaggedDocIds,
      checkedIds,
      selectedQuestionIds,
      logEntries,
      customMeetingNotes,
    });
  }, [flaggedDocIds, checkedIds, selectedQuestionIds, logEntries, customMeetingNotes]);

  const selectedProject = useMemo(
    () => PROJECTS.find((proj) => proj.id === selectedProjectId) || null,
    [selectedProjectId],
  );

  const availablePhases = useMemo(
    () => (selectedProject ? selectedProject.phases : []),
    [selectedProject],
  );

  const activeJurisdictionChanges = useMemo(() => {
    const scope = selectedProject ? [selectedProject] : PROJECTS;
    return scope.flatMap((proj) =>
      detectJurisdictionChanges(proj).map((chg) => ({ ...chg, projectName: proj.name })),
    );
  }, [selectedProject]);

  const filteredDocuments = useMemo(
    () =>
      filterSourceDocuments(
        fetchResult.documents,
        {
          projectId: selectedProjectId,
          phaseId: selectedPhaseId,
          pathway: selectedPathway,
          freshnessFilter,
          query: searchQuery,
        },
        {
          referenceDate,
          staleThresholdDays: CATALOG_METADATA.staleThresholdDays,
        },
      ),
    [
      fetchResult.documents,
      selectedProjectId,
      selectedPhaseId,
      selectedPathway,
      freshnessFilter,
      searchQuery,
      referenceDate,
    ],
  );

  const pairedEntitlements = useMemo(
    () =>
      pairEditorialWithSources(EDITORIAL_EXPLANATIONS, fetchResult.documents, {
        projectId: selectedProjectId,
        pathway: selectedPathway,
        referenceDate,
        staleThresholdDays: CATALOG_METADATA.staleThresholdDays,
      }),
    [fetchResult.documents, selectedProjectId, selectedPathway, referenceDate],
  );

  const comparisons = useMemo(
    () =>
      buildPlanComparisons(PLAN_VERSION_COMPARISONS, fetchResult.documents, {
        projectId: selectedProjectId,
        pathway: selectedPathway,
      }),
    [fetchResult.documents, selectedProjectId, selectedPathway],
  );

  const filteredGrievances = useMemo(
    () =>
      GRIEVANCE_CHANNELS.filter(
        (ch) => selectedProjectId === 'all' || ch.projectId === selectedProjectId,
      ),
    [selectedProjectId],
  );

  const filteredMeetings = useMemo(
    () =>
      MEETING_SUMMARIES.filter((m) => {
        if (selectedProjectId !== 'all' && m.projectId !== selectedProjectId) return false;
        if (selectedPhaseId !== 'all' && m.phaseId !== selectedPhaseId) return false;
        return true;
      }),
    [selectedProjectId, selectedPhaseId],
  );

  const followUpQueue = useMemo(
    () =>
      buildEditorialFollowUpQueue(fetchResult.documents, flaggedDocIds, {
        referenceDate,
        staleThresholdDays: CATALOG_METADATA.staleThresholdDays,
      }),
    [fetchResult.documents, flaggedDocIds, referenceDate],
  );

  const hasStaleRecords = useMemo(
    () => filteredDocuments.some((d) => d._evaluation.freshness === 'stale'),
    [filteredDocuments],
  );

  const hasUnavailableRecords = useMemo(
    () => filteredDocuments.some((d) => d._evaluation.freshness === 'unavailable'),
    [filteredDocuments],
  );

  const printablePacket = useMemo(() => {
    const checkedLabels = CHECKLIST_TEMPLATES.filter((c) => checkedIds.includes(c.id)).map(
      (c) => c.label,
    );
    const chosenQuestions = QUESTION_TEMPLATES.filter((q) =>
      selectedQuestionIds.includes(q.id),
    ).map((q) => q.text);
    const pathwayLabel =
      selectedPathway === 'all' ? t.pathwayAll : t.pathways[selectedPathway] || selectedPathway;
    return buildPrintableChecklistPacket({
      projectName: selectedProject ? selectedProject.name : 'All indexed projects (demo)',
      jurisdiction: selectedProject
        ? selectedProject.currentJurisdiction
        : 'Multiple jurisdictions — verify per project order',
      pathwayLabel,
      checkedItems: checkedLabels,
      entries: logEntries,
      questions: chosenQuestions,
      referenceDate,
    });
  }, [checkedIds, selectedQuestionIds, logEntries, selectedProject, selectedPathway, t, referenceDate]);

  const handleProjectChange = (nextProjectId) => {
    setSelectedProjectId(nextProjectId);
    setSelectedPhaseId('all');
  };

  const handleResetFilters = () => {
    setSelectedProjectId('all');
    setSelectedPhaseId('all');
    setSelectedPathway('all');
    setFreshnessFilter('all');
    setSearchQuery('');
    setStatusAnnouncement('All filters reset.');
  };

  const handleToggleFlag = (docId) => {
    setFlaggedDocIds((prev) => {
      const exists = prev.includes(docId);
      const next = exists ? prev.filter((id) => id !== docId) : [...prev, docId];
      setStatusAnnouncement(
        exists
          ? `Removed editorial follow-up flag for ${docId}.`
          : `Flagged ${docId} for editorial follow-up.`,
      );
      return next;
    });
  };

  const handleSimulateFailure = () => {
    setIsLoading(true);
    setStatusAnnouncement('Loading public document index…');
    setFetchResult(loadDocumentIndex({ simulateFailure: true, documents: initialDocuments }));
    setIsLoading(false);
    setStatusAnnouncement('Source retrieval failed. Use Retry to recover.');
  };

  const handleRetryLoad = () => {
    setIsLoading(true);
    setStatusAnnouncement('Retrying document retrieval…');
    const restored = loadDocumentIndex({ simulateFailure: false, documents: initialDocuments });
    setFetchResult(restored);
    setIsLoading(false);
    setStatusAnnouncement(`Loaded ${restored.documents.length} source documents.`);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetKey = TAB_KEYS[nextIndex];
      setActiveTab(targetKey);
      tabRefs.current[targetKey]?.focus();
    }
  };

  const handleAddLogEntry = (event) => {
    event.preventDefault();
    if (!entryRef.trim() && !entryNotes.trim()) {
      setPiiAlert('Enter a notice/acknowledgement reference or brief public note before adding.');
      return;
    }

    const scanRef = scanSensitiveInput(entryRef);
    const scanNotes = scanSensitiveInput(entryNotes);
    const combinedCategories = [...new Set([...scanRef.categories, ...scanNotes.categories])];

    const redactedRef = redactSensitiveText(entryRef.trim()).text;
    const redactedNotes = redactSensitiveText(entryNotes.trim()).text;

    const newEntry = {
      id: `log-${Date.now()}`,
      type: entryType,
      date: entryDate || referenceDate,
      noticeRef: maskReferenceCode(redactedRef),
      notes: redactedNotes,
      redacted: combinedCategories.length > 0,
    };

    setLogEntries((prev) => [newEntry, ...prev]);
    setEntryRef('');
    setEntryNotes('');
    if (combinedCategories.length > 0) {
      setPiiAlert(
        `Sensitive pattern detected (${combinedCategories.join(', ')}) and automatically masked. Never store identity numbers or personal case details.`,
      );
    } else {
      setPiiAlert('');
    }
    setStatusAnnouncement('Added masked checklist entry locally.');
  };

  const handleCheckAttachmentName = () => {
    const check = checkDisallowedAttachmentName(attachmentNameCheck);
    setAttachmentFeedback(check);
  };

  const handleAddMeetingNote = (event) => {
    event.preventDefault();
    const raw = meetingDraftText.trim();
    if (!raw) return;
    const scan = scanSensitiveInput(raw);
    const safeText = redactSensitiveText(raw).text;
    setCustomMeetingNotes((prev) => [
      {
        id: `mnote-${Date.now()}`,
        kind: meetingDraftType,
        date: referenceDate,
        text: safeText,
      },
      ...prev,
    ]);
    setMeetingDraftText('');
    setMeetingDraftWarning(
      scan.blocked
        ? `Sensitive details (${scan.categories.join(', ')}) were masked before saving locally.`
        : '',
    );
    setStatusAnnouncement('Saved local community meeting note.');
  };

  const handleClearLocalData = () => {
    clearLocalState('workspace');
    setFlaggedDocIds([]);
    setCheckedIds([]);
    setSelectedQuestionIds([]);
    setLogEntries([]);
    setCustomMeetingNotes([]);
    setPiiAlert('');
    setMeetingDraftWarning('');
    setStatusAnnouncement('Cleared all locally saved notes and checklist progress.');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <main className="mrn-workspace" aria-label={t.title}>
      <Link to="/learn" className="mrn-back-link">
        {t.backToLearn}
      </Link>

      <header className="mrn-header">
        <div className="mrn-header-main">
          <p className="mrn-kicker">{t.kicker}</p>
          <h1>{t.title}</h1>
          <p className="mrn-lead">{t.lead}</p>
        </div>

        <div className="mrn-lang-box mrn-no-print">
          <label htmlFor="mrn-lang-select">{t.languageLabel}</label>
          <select
            id="mrn-lang-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
          <span
            className={`mrn-badge mrn-badge-${langMeta.reviewStatus}`}
            data-testid="translation-review-badge"
          >
            Translation: {formatStatusLabel(langMeta.reviewStatus)}
          </span>
        </div>
      </header>

      <div className="mrn-banner-grid">
        <section className="mrn-banner mrn-banner-warning" aria-label={t.disclaimerTitle}>
          <strong>{t.disclaimerTitle}</strong>
          <span>{t.disclaimerBody}</span>
        </section>
        <section className="mrn-banner mrn-banner-privacy" aria-label={t.privacyTitle}>
          <strong>{t.privacyTitle}</strong>
          <span>{t.privacyBody}</span>
        </section>
      </div>

      {activeJurisdictionChanges.length > 0 && (
        <section
          className="mrn-banner mrn-banner-jurisdiction"
          aria-label="Jurisdiction change alert"
        >
          <strong>Changed authority jurisdiction detected</strong>
          <span>
            {activeJurisdictionChanges.map((chg) => (
              <span key={`${chg.projectName}-${chg.phaseId}`} style={{ display: 'block' }}>
                {chg.projectName} ({chg.label}): transferred from <em>{chg.from}</em> to{' '}
                <em>{chg.to}</em>.
              </span>
            ))}
          </span>
        </section>
      )}

      <div aria-live="polite" className="mrn-muted" style={{ minHeight: '1.2rem', marginBottom: '0.4rem' }}>
        {statusAnnouncement}
      </div>

      <section className="mrn-controls-card mrn-no-print" aria-label="Filter documents and pathways">
        <div className="mrn-controls-grid">
          <div className="mrn-field">
            <label htmlFor="mrn-project-select">{t.projectLabel}</label>
            <select
              id="mrn-project-select"
              value={selectedProjectId}
              onChange={(e) => handleProjectChange(e.target.value)}
            >
              <option value="all">All indexed mine projects</option>
              {PROJECTS.map((proj) => (
                <option key={proj.id} value={proj.id}>
                  {proj.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mrn-field">
            <label htmlFor="mrn-phase-select">{t.phaseLabel}</label>
            <select
              id="mrn-phase-select"
              value={selectedPhaseId}
              onChange={(e) => setSelectedPhaseId(e.target.value)}
              disabled={availablePhases.length === 0}
            >
              <option value="all">{t.allPhases}</option>
              {availablePhases.map((phase) => (
                <option key={phase.id} value={phase.id}>
                  {phase.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mrn-field">
            <label htmlFor="mrn-freshness-select">Verification status</label>
            <select
              id="mrn-freshness-select"
              value={freshnessFilter}
              onChange={(e) => setFreshnessFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="current">Current</option>
              <option value="corrected">Corrected (Corrigendum)</option>
              <option value="superseded">Superseded</option>
              <option value="stale">Stale (&gt;180 days)</option>
              <option value="conflicting">Conflicting</option>
              <option value="unavailable">Unavailable / Missing</option>
            </select>
          </div>

          <div className="mrn-field">
            <label htmlFor="mrn-search-input">Search index</label>
            <input
              id="mrn-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
            />
          </div>
        </div>

        <div className="mrn-pathway-row" role="group" aria-label={t.pathwayHeading}>
          <button
            type="button"
            className={`mrn-btn mrn-btn-sm ${selectedPathway === 'all' ? 'mrn-btn-active' : ''}`}
            aria-pressed={selectedPathway === 'all'}
            onClick={() => setSelectedPathway('all')}
          >
            {t.pathwayAll}
          </button>
          {IMPACT_PATHWAYS.map((pathway) => (
            <button
              key={pathway}
              type="button"
              className={`mrn-btn mrn-btn-sm ${selectedPathway === pathway ? 'mrn-btn-active' : ''}`}
              aria-pressed={selectedPathway === pathway}
              onClick={() => setSelectedPathway(pathway)}
            >
              {t.pathways[pathway]}
            </button>
          ))}
          <button type="button" className="mrn-btn mrn-btn-sm" onClick={handleResetFilters}>
            {t.resetFiltersButton}
          </button>
          <button
            type="button"
            className="mrn-btn mrn-btn-sm mrn-btn-danger-outline"
            onClick={handleSimulateFailure}
          >
            Simulate source error
          </button>
        </div>
      </section>

      {isLoading && (
        <section className="mrn-banner" role="status">
          <strong>Loading public rehabilitation document index…</strong>
          <span>Checking effective dates, jurisdiction records, and official HTTPS links.</span>
        </section>
      )}

      {fetchResult.state === 'error' && (
        <section className="mrn-banner mrn-banner-error" role="alert">
          <strong>Source retrieval error</strong>
          <p style={{ margin: '0.25rem 0 0.5rem' }}>{fetchResult.error}</p>
          <p className="mrn-muted" style={{ color: '#7f1d1d', margin: '0 0 0.65rem' }}>
            Recovery guidance: {fetchResult.recoveryHint}
          </p>
          <button type="button" className="mrn-btn mrn-btn-primary" onClick={handleRetryLoad}>
            {t.retryButton}
          </button>
        </section>
      )}

      {fetchResult.state !== 'error' && hasStaleRecords && (
        <section className="mrn-banner mrn-banner-warning" role="status">
          <strong>Stale-data warning:</strong> One or more visible documents have not been verified
          within the last {CATALOG_METADATA.staleThresholdDays} days (reference date: {referenceDate}).
          Confirm against the linked official portal before relying on them.
        </section>
      )}

      {fetchResult.state !== 'error' && hasUnavailableRecords && (
        <section className="mrn-banner mrn-banner-error" role="status">
          <strong>Unavailable-source notice:</strong> Some indexed documents are missing or have
          failed official HTTPS URL checks. They are flagged below for manual editorial follow-up.
        </section>
      )}

      <div className="mrn-tablist" role="tablist" aria-label="Navigator sections">
        {TAB_KEYS.map((key, index) => (
          <button
            key={key}
            id={`mrn-tab-${key}`}
            ref={(el) => {
              tabRefs.current[key] = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            aria-controls={`mrn-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            className="mrn-tab"
            onClick={() => setActiveTab(key)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {t.tabs[key]}
          </button>
        ))}
      </div>

      {/* TAB 1: DOCUMENTS & CLAUSES */}
      <section
        id="mrn-panel-documents"
        role="tabpanel"
        aria-labelledby="mrn-tab-documents"
        hidden={activeTab !== 'documents'}
        className="mrn-panel"
      >
        <h2>{t.tabs.documents}</h2>
        <p className="mrn-muted">
          Official source metadata is kept separate from editorial explanations. Reference date:{' '}
          <strong>{referenceDate}</strong>.
        </p>

        {fetchResult.state === 'error' ? (
          <p className="mrn-muted">Documents cannot be shown until retrieval succeeds.</p>
        ) : filteredDocuments.length === 0 ? (
          <div className="mrn-banner" role="status">
            <strong>No matching documents found</strong>
            <p style={{ margin: '0.25rem 0 0.6rem' }}>
              Try clearing your search query, choosing All pathways, or switching verification status.
            </p>
            <button type="button" className="mrn-btn mrn-btn-sm" onClick={handleResetFilters}>
              {t.resetFiltersButton}
            </button>
          </div>
        ) : (
          <div className="mrn-card-list">
            {filteredDocuments.map((doc) => {
              const evalInfo = doc._evaluation;
              const safeHref = getSafeExternalHref(doc.sourceUrl);
              const isFlagged = flaggedDocIds.includes(doc.id);
              return (
                <article key={doc.id} className="mrn-card" data-testid={`doc-card-${doc.id}`}>
                  <div className="mrn-card-header">
                    <div>
                      <h3>{doc.title}</h3>
                      <div className="mrn-muted">
                        {doc.documentNumber} · Version {doc.version} · {doc.clauseRef}, p.{doc.pageNumber}
                      </div>
                    </div>
                    <div className="mrn-badges">
                      <span className={`mrn-badge mrn-badge-${evalInfo.freshness}`}>
                        {formatStatusLabel(evalInfo.freshness)}
                      </span>
                      <span className="mrn-badge">{formatStatusLabel(doc.availability)}</span>
                      <span className="mrn-badge">Illustrative demo</span>
                    </div>
                  </div>

                  <dl className="mrn-meta-grid">
                    <div>
                      <dt>Jurisdiction</dt>
                      <dd>{doc.jurisdiction}</dd>
                    </div>
                    <div>
                      <dt>Issuing authority</dt>
                      <dd>{doc.issuingAuthority}</dd>
                    </div>
                    <div>
                      <dt>Publication date</dt>
                      <dd>{doc.publicationDate}</dd>
                    </div>
                    <div>
                      <dt>Effective date</dt>
                      <dd>{doc.effectiveDate}</dd>
                    </div>
                    <div>
                      <dt>Last verified date</dt>
                      <dd>{doc.lastVerifiedDate}</dd>
                    </div>
                    <div>
                      <dt>Source URL</dt>
                      <dd>
                        {safeHref ? (
                          <a href={safeHref} target="_blank" rel="noopener noreferrer">
                            {doc.sourcePortalLabel || safeHref}
                          </a>
                        ) : (
                          <span>Unavailable / failed official HTTPS check</span>
                        )}
                      </dd>
                    </div>
                  </dl>

                  <p style={{ margin: '0.35rem 0', fontSize: '0.92rem' }}>{doc.officialExcerpt}</p>
                  <p className="mrn-muted" style={{ margin: '0.25rem 0' }}>
                    {evalInfo.reasons.join(' ')}
                  </p>

                  {doc.supersededBy && (
                    <p className="mrn-muted" style={{ margin: '0.25rem 0' }}>
                      <strong>Superseded by:</strong> {doc.supersededBy}
                    </p>
                  )}
                  {doc.correctsDocId && (
                    <p className="mrn-muted" style={{ margin: '0.25rem 0' }}>
                      <strong>Corrects / updates:</strong> {doc.correctsDocId}
                    </p>
                  )}
                  {doc.conflictNote && (
                    <p style={{ margin: '0.35rem 0', color: '#991b1b', fontWeight: 600 }}>
                      Conflict alert: {doc.conflictNote}
                    </p>
                  )}

                  <div className="mrn-toolbar-row mrn-no-print">
                    <button
                      type="button"
                      className={`mrn-btn mrn-btn-sm ${isFlagged ? 'mrn-btn-active' : ''}`}
                      onClick={() => handleToggleFlag(doc.id)}
                    >
                      {isFlagged ? t.flaggedLabel : t.flagUnavailableButton}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="mrn-queue-box" aria-label="Editorial follow-up queue">
          <h3>Editorial Follow-Up Queue ({followUpQueue.length})</h3>
          <p className="mrn-muted" style={{ margin: '0.2rem 0 0.5rem' }}>
            Documents that are unavailable, missing, broken, stale, conflicting, or flagged by
            communities for manual verification.
          </p>
          {followUpQueue.length === 0 ? (
            <p className="mrn-muted">No documents currently flagged for follow-up.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
              {followUpQueue.map((item) => (
                <li key={item.docId}>
                  <strong>{item.title}</strong> ({item.priority} priority) —{' '}
                  {item.reasonCodes.map(formatStatusLabel).join(', ')}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* TAB 2: ENTITLEMENTS (SEPARATED SOURCE VS EDITORIAL LAYERS) */}
      <section
        id="mrn-panel-entitlements"
        role="tabpanel"
        aria-labelledby="mrn-tab-entitlements"
        hidden={activeTab !== 'entitlements'}
        className="mrn-panel"
      >
        <h2>{t.tabs.entitlements}</h2>
        <p className="mrn-muted">
          Common entitlement categories mapped directly to source clause and page numbers. These
          editorial summaries do not substitute for project-specific legal determinations.
        </p>

        {pairedEntitlements.length === 0 ? (
          <div className="mrn-banner">
            <strong>No entitlement summaries match the current filter.</strong>
          </div>
        ) : (
          <div className="mrn-card-list">
            {pairedEntitlements.map(({ editorialRecord, sourceRecord, evaluation, traceabilityComplete }) => {
              const safeHref = sourceRecord ? getSafeExternalHref(sourceRecord.sourceUrl) : null;
              const localized =
                language !== 'en' && editorialRecord.localizedSummaries?.[language]
                  ? editorialRecord.localizedSummaries[language]
                  : null;
              return (
                <article key={editorialRecord.id} className="mrn-card">
                  <div className="mrn-card-header">
                    <div>
                      <h3>{editorialRecord.title}</h3>
                      <div className="mrn-muted">
                        Pathway: {t.pathways[editorialRecord.pathway]} · Category:{' '}
                        {editorialRecord.category}
                      </div>
                    </div>
                    <div className="mrn-badges">
                      <span className={`mrn-badge mrn-badge-${evaluation.freshness}`}>
                        Source: {formatStatusLabel(evaluation.freshness)}
                      </span>
                      <span className={`mrn-badge mrn-badge-${editorialRecord.reviewStatus}`}>
                        Editorial: {formatStatusLabel(editorialRecord.reviewStatus)}
                      </span>
                      {!traceabilityComplete && (
                        <span className="mrn-badge mrn-badge-unavailable">
                          Incomplete source trace
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mrn-split-grid">
                    <div className="mrn-layer-box mrn-layer-source">
                      <strong>{t.sourceLayerLabel}</strong>
                      {sourceRecord ? (
                        <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem' }}>
                          <li>Order: {sourceRecord.documentNumber} ({sourceRecord.version})</li>
                          <li>Exact trace: {sourceRecord.clauseRef}, p.{sourceRecord.pageNumber}</li>
                          <li>Jurisdiction: {sourceRecord.jurisdiction}</li>
                          <li>Last verified: {sourceRecord.lastVerifiedDate}</li>
                          <li>
                            URL:{' '}
                            {safeHref ? (
                              <a href={safeHref} target="_blank" rel="noopener noreferrer">
                                {safeHref}
                              </a>
                            ) : (
                              'Unavailable / unverified'
                            )}
                          </li>
                        </ul>
                      ) : (
                        <p>Linked source record unavailable.</p>
                      )}
                    </div>

                    <div className="mrn-layer-box mrn-layer-editorial">
                      <strong>{t.editorialLayerLabel}</strong>
                      <p style={{ margin: '0.35rem 0' }}>
                        {localized ? localized.text : editorialRecord.plainSummary}
                      </p>
                      {localized && (
                        <p className="mrn-muted" style={{ margin: '0.2rem 0' }}>
                          Localized summary status:{' '}
                          <strong>{formatStatusLabel(localized.reviewStatus)}</strong>
                        </p>
                      )}
                      <p className="mrn-muted" style={{ margin: '0.2rem 0 0' }}>
                        {editorialRecord.notLegalDeterminationNote} (Reviewed:{' '}
                        {editorialRecord.lastReviewedDate}, {editorialRecord.reviewerRole})
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* TAB 3: REVISIONS & PLAN VERSION COMPARISON */}
      <section
        id="mrn-panel-revisions"
        role="tabpanel"
        aria-labelledby="mrn-tab-revisions"
        hidden={activeTab !== 'revisions'}
        className="mrn-panel"
      >
        <h2>{t.tabs.revisions}</h2>
        <p className="mrn-muted">
          Track approved plan revisions, corrigenda, and authority jurisdiction transfers across
          project phases.
        </p>

        <h3>Plan Version Commitment Comparison</h3>
        {comparisons.length === 0 ? (
          <div className="mrn-banner">No version comparisons for the selected filter.</div>
        ) : (
          <div className="mrn-table-wrap">
            <table className="mrn-table">
              <thead>
                <tr>
                  <th scope="col">Topic & Pathway</th>
                  <th scope="col">Baseline Version</th>
                  <th scope="col">Revised / Target Version</th>
                  <th scope="col">Change Type & Notes</th>
                </tr>
              </thead>
              <tbody>
                {comparisons.map((cmp) => (
                  <tr key={cmp.id}>
                    <td>
                      <strong>{cmp.topic}</strong>
                      <div className="mrn-muted">{t.pathways[cmp.pathway]}</div>
                    </td>
                    <td>{cmp.baseCommitment}</td>
                    <td>{cmp.targetCommitment}</td>
                    <td>
                      <span className={`mrn-badge mrn-badge-${cmp.changeType}`}>
                        {formatStatusLabel(cmp.changeType)}
                      </span>
                      {cmp.jurisdictionChanged && (
                        <span className="mrn-badge mrn-badge-stale" style={{ marginLeft: '0.3rem' }}>
                          Jurisdiction changed
                        </span>
                      )}
                      <div className="mrn-muted" style={{ marginTop: '0.3rem' }}>
                        {cmp.note}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3 style={{ marginTop: '1.25rem' }}>Project Phase & Jurisdiction History</h3>
        <div className="mrn-card-list">
          {(selectedProject ? [selectedProject] : PROJECTS).map((proj) => (
            <article key={proj.id} className="mrn-card">
              <h3>{proj.name}</h3>
              <p className="mrn-muted" style={{ margin: '0.2rem 0 0.6rem' }}>
                {proj.mineralType} · {proj.state} · {proj.district}
              </p>
              <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                {proj.phases.map((phase) => (
                  <li key={phase.id} style={{ marginBottom: '0.4rem' }}>
                    <strong>{phase.label}</strong> ({phase.startDate} to {phase.endDate}) —
                    Jurisdiction: <em>{phase.jurisdiction}</em>
                    {phase.jurisdictionChangedFrom && (
                      <div className="mrn-muted">
                        Changed from: {phase.jurisdictionChangedFrom}. {phase.jurisdictionChangeNote}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* TAB 4: GRIEVANCE & APPEAL CHANNELS */}
      <section
        id="mrn-panel-grievances"
        role="tabpanel"
        aria-labelledby="mrn-tab-grievances"
        hidden={activeTab !== 'grievances'}
        className="mrn-panel"
      >
        <h2>{t.tabs.grievances}</h2>
        <p className="mrn-muted">
          Published grievance and statutory appeal channels only. Phone numbers, emails, and officer
          names are never fabricated when unavailable.
        </p>

        <div className="mrn-card-list">
          {filteredGrievances.map((ch) => {
            const safeHref = getSafeExternalHref(ch.officialUrl);
            return (
              <article key={ch.id} className="mrn-card">
                <div className="mrn-card-header">
                  <div>
                    <h3>{ch.level}: {ch.authorityName}</h3>
                    <div className="mrn-muted">Jurisdiction: {ch.jurisdiction}</div>
                  </div>
                  <span className={`mrn-badge mrn-badge-${ch.publishedStatus}`}>
                    {formatStatusLabel(ch.publishedStatus)}
                  </span>
                </div>
                <p style={{ margin: '0.35rem 0' }}>{ch.filingSteps}</p>
                <p className="mrn-muted" style={{ margin: '0.2rem 0' }}>
                  Contact availability: {ch.contactAvailability}
                </p>
                <p className="mrn-muted" style={{ margin: '0.2rem 0 0' }}>
                  Last verified: {ch.lastVerifiedDate} ·{' '}
                  {safeHref ? (
                    <a href={safeHref} target="_blank" rel="noopener noreferrer">
                      Official portal reference ({safeHref})
                    </a>
                  ) : (
                    'Official portal link pending verification'
                  )}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* TAB 5: COMMUNITY MEETINGS (VERIFIED FACTS VS RESIDENT FEEDBACK) */}
      <section
        id="mrn-panel-meetings"
        role="tabpanel"
        aria-labelledby="mrn-tab-meetings"
        hidden={activeTab !== 'meetings'}
        className="mrn-panel"
      >
        <h2>{t.tabs.meetings}</h2>
        <p className="mrn-muted">
          Community meeting summaries strictly separate source-verified facts from unverified
          resident feedback.
        </p>

        <div className="mrn-card-list">
          {filteredMeetings.map((mtg) => (
            <article key={mtg.id} className="mrn-card">
              <div className="mrn-card-header">
                <div>
                  <h3>{mtg.title}</h3>
                  <div className="mrn-muted">
                    Meeting date: {mtg.meetingDate} · Jurisdiction: {mtg.jurisdiction} · Source ID:{' '}
                    {mtg.sourceDocId}
                  </div>
                </div>
                <span className={`mrn-badge mrn-badge-${mtg.reviewStatus}`}>
                  {formatStatusLabel(mtg.reviewStatus)}
                </span>
              </div>
              <div className="mrn-split-grid">
                <div className="mrn-layer-box mrn-layer-facts">
                  <strong>{t.verifiedFactsLabel}</strong>
                  <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem' }}>
                    {mtg.verifiedFacts.map((fact, idx) => (
                      <li key={idx}>{fact}</li>
                    ))}
                  </ul>
                </div>
                <div className="mrn-layer-box mrn-layer-feedback">
                  <strong>{t.residentFeedbackLabel}</strong>
                  <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem' }}>
                    {mtg.residentFeedback.map((fb, idx) => (
                      <li key={idx}>{fb}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))}
        </div>

        <form onSubmit={handleAddMeetingNote} className="mrn-card mrn-no-print" style={{ marginTop: '1rem' }}>
          <h3>Add local meeting note (kept in this browser only)</h3>
          <div className="mrn-form-grid">
            <div className="mrn-field">
              <label htmlFor="mrn-meeting-kind">Note classification</label>
              <select
                id="mrn-meeting-kind"
                value={meetingDraftType}
                onChange={(e) => setMeetingDraftType(e.target.value)}
              >
                <option value="resident_feedback">Resident feedback (unverified)</option>
                <option value="verified_fact_draft">Fact citing public document (draft)</option>
              </select>
            </div>
            <div className="mrn-field">
              <label htmlFor="mrn-meeting-text">Summary note (no names, phones, or IDs)</label>
              <input
                id="mrn-meeting-text"
                type="text"
                value={meetingDraftText}
                onChange={(e) => setMeetingDraftText(e.target.value)}
                placeholder="e.g., Residents requested notice board copy of corrigendum"
              />
            </div>
          </div>
          {meetingDraftWarning && (
            <p style={{ color: '#b45309', fontSize: '0.86rem', margin: '0.25rem 0 0.5rem' }}>
              {meetingDraftWarning}
            </p>
          )}
          <button type="submit" className="mrn-btn mrn-btn-primary mrn-btn-sm">
            Save note locally
          </button>
        </form>

        {customMeetingNotes.length > 0 && (
          <div className="mrn-split-grid" style={{ marginTop: '0.85rem' }}>
            <div className="mrn-layer-box mrn-layer-facts">
              <strong>Local Draft Facts</strong>
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem' }}>
                {customMeetingNotes
                  .filter((n) => n.kind === 'verified_fact_draft')
                  .map((n) => (
                    <li key={n.id}>
                      [{n.date}] {n.text}
                    </li>
                  ))}
              </ul>
            </div>
            <div className="mrn-layer-box mrn-layer-feedback">
              <strong>Local Resident Feedback</strong>
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem' }}>
                {customMeetingNotes
                  .filter((n) => n.kind === 'resident_feedback')
                  .map((n) => (
                    <li key={n.id}>
                      [{n.date}] {n.text}
                    </li>
                  ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* TAB 6: CHECKLIST & PRINTABLE PACKET */}
      <section
        id="mrn-panel-checklist"
        role="tabpanel"
        aria-labelledby="mrn-tab-checklist"
        hidden={activeTab !== 'checklist'}
        className="mrn-panel"
      >
        <h2>{t.tabs.checklist}</h2>
        <p className="mrn-muted">
          Track public notices, meeting dates, and masked acknowledgement references locally. No
          beneficiary identity documents or personal case files are uploaded or stored.
        </p>

        <h3>Evidence & Notice Checklist</h3>
        <ul className="mrn-checklist">
          {CHECKLIST_TEMPLATES.map((item) => {
            const isChecked = checkedIds.includes(item.id);
            return (
              <li key={item.id}>
                <input
                  id={`mrn-${item.id}`}
                  type="checkbox"
                  checked={isChecked}
                  onChange={() =>
                    setCheckedIds((prev) =>
                      prev.includes(item.id)
                        ? prev.filter((id) => id !== item.id)
                        : [...prev, item.id],
                    )
                  }
                />
                <label htmlFor={`mrn-${item.id}`}>
                  <strong>{t.pathways[item.pathway]}:</strong> {item.label}
                </label>
              </li>
            );
          })}
        </ul>

        <form onSubmit={handleAddLogEntry} className="mrn-card mrn-no-print" style={{ marginTop: '1rem' }}>
          <h3>Record notice, meeting date, or acknowledgement reference (auto-masked)</h3>
          <div className="mrn-form-grid">
            <div className="mrn-field">
              <label htmlFor="mrn-entry-type">Record type</label>
              <select
                id="mrn-entry-type"
                value={entryType}
                onChange={(e) => setEntryType(e.target.value)}
              >
                <option value="notice">Public notice</option>
                <option value="meeting">Gram Sabha / Meeting date</option>
                <option value="acknowledgement">Acknowledgement reference</option>
              </select>
            </div>
            <div className="mrn-field">
              <label htmlFor="mrn-entry-date">Date</label>
              <input
                id="mrn-entry-date"
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
              />
            </div>
            <div className="mrn-field">
              <label htmlFor="mrn-entry-ref">Reference code (no IDs)</label>
              <input
                id="mrn-entry-ref"
                type="text"
                value={entryRef}
                onChange={(e) => setEntryRef(e.target.value)}
                placeholder="e.g., RR/NOTICE/2026/104"
              />
            </div>
            <div className="mrn-field">
              <label htmlFor="mrn-entry-notes">Public note</label>
              <input
                id="mrn-entry-notes"
                type="text"
                value={entryNotes}
                onChange={(e) => setEntryNotes(e.target.value)}
                placeholder="e.g., Posted on Panchayat notice board"
              />
            </div>
          </div>

          {piiAlert && (
            <div className="mrn-banner mrn-banner-warning" role="alert" style={{ marginBottom: '0.6rem' }}>
              {piiAlert}
            </div>
          )}

          <div className="mrn-toolbar-row">
            <button type="submit" className="mrn-btn mrn-btn-primary mrn-btn-sm">
              Add masked record
            </button>
            <button type="button" className="mrn-btn mrn-btn-sm" onClick={handleClearLocalData}>
              Clear local data
            </button>
          </div>
        </form>

        <div className="mrn-card mrn-no-print" style={{ marginTop: '0.85rem' }}>
          <h3>Identity-document filename guard (offline check)</h3>
          <div className="mrn-toolbar-row">
            <input
              type="text"
              aria-label="Check attachment filename before keeping"
              value={attachmentNameCheck}
              onChange={(e) => setAttachmentNameCheck(e.target.value)}
              placeholder="e.g., aadhaar_scan.pdf or public_notice_2026.pdf"
              style={{ flex: '1 1 16rem' }}
            />
            <button type="button" className="mrn-btn mrn-btn-sm" onClick={handleCheckAttachmentName}>
              Check filename safety
            </button>
          </div>
          {attachmentFeedback && (
            <p
              role="status"
              style={{
                margin: '0.45rem 0 0',
                fontSize: '0.86rem',
                color: attachmentFeedback.allowed ? '#14532d' : '#991b1b',
                fontWeight: 600,
              }}
            >
              {attachmentFeedback.reason}
            </p>
          )}
        </div>

        <h3 style={{ marginTop: '1rem' }}>Printable Question Checklist</h3>
        <ul className="mrn-checklist">
          {QUESTION_TEMPLATES.map((q) => {
            const isSelected = selectedQuestionIds.includes(q.id);
            return (
              <li key={q.id}>
                <input
                  id={`mrn-${q.id}`}
                  type="checkbox"
                  checked={isSelected}
                  onChange={() =>
                    setSelectedQuestionIds((prev) =>
                      prev.includes(q.id) ? prev.filter((id) => id !== q.id) : [...prev, q.id],
                    )
                  }
                />
                <label htmlFor={`mrn-${q.id}`}>
                  <strong>{t.pathways[q.pathway]}:</strong> {q.text}
                </label>
              </li>
            );
          })}
        </ul>

        <div className="mrn-toolbar-row mrn-no-print">
          <button type="button" className="mrn-btn mrn-btn-primary" onClick={handlePrint}>
            {t.printButton}
          </button>
        </div>

        <pre className="mrn-print-preview" data-testid="printable-packet">
          {printablePacket.text}
        </pre>
      </section>

      <footer className="mrn-footer-meta">
        <div>Dataset: {CATALOG_METADATA.datasetId} · Reference date: {referenceDate}</div>
        <div>{CATALOG_METADATA.provenanceNote}</div>
        <div>Maintainer: {CATALOG_METADATA.maintenanceOwner}</div>
      </footer>
    </main>
  );
}
