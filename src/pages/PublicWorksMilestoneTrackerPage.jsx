import WorksRecords from '../features/worksRecords/WorksRecords';
import { useContext, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileWarning,
  Lock,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { LanguageContext } from '../context/LanguageContext.jsx';
import {
  AUTHORITIES_BY_ID,
  CATEGORIES_BY_ID,
  CITIZEN_CHECKLIST_ITEMS,
  DEFAULT_REFERENCE_DATE,
  JOURNEY_STEPS,
  JURISDICTION_PROFILES,
  OBSERVATION_CONDITIONS,
  WORK_ORDER_STATUSES,
} from '../data/publicWorksTrackerData.js';
import {
  TRACKER_SUPPORTED_LOCALES,
  getTrackerMessage,
  localeHasFallbacks,
} from '../data/publicWorksTrackerMessages.js';
import {
  analyzeRecordCompletenessAndConflicts,
  buildPrintableCaseSummary,
  createInitialTrackerState,
  detectDuplicateWorks,
  listPublicWorks,
  lookupPublicWorkById,
  resolveHumanReviewItem,
  submitCitizenObservation,
  submitHumanReviewRequest,
} from '../services/publicWorksTrackerService.js';
import {
  addPrivateEvidenceNote,
  deletePrivateEvidenceNote,
  exportPublicWorksLocalData,
  loadPublicWorksLocalState,
  purgePublicWorksLocalState,
  savePublicWorksLocalState,
} from '../services/publicWorksTrackerStorage.js';
import { safeHttpUrl } from '../utils/safeContent.js';
import PublicWorksGlossaryPanel from '../components/publicWorks/PublicWorksGlossaryPanel.jsx';
import PublicWorksHumanReviewPanel from '../components/publicWorks/PublicWorksHumanReviewPanel.jsx';
import PublicWorksCaseSummaryModal from '../components/publicWorks/PublicWorksCaseSummaryModal.jsx';
import './PublicWorksMilestoneTrackerPage.css';

const LOCALE_LABELS = Object.freeze({
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  ta: 'தமிழ் (Tamil)',
  bn: 'বাংলা (Bengali)',
});

function formatCurrencyInr(amount) {
  if (typeof amount !== 'number') return 'Not published in official source';
  return `INR ${amount.toLocaleString('en-IN')}`;
}

export default function PublicWorksMilestoneTrackerPage({
  initialRecords = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
  simulateLookupFailure = false,
}) {
  const langCtx = useContext(LanguageContext);
  const [localeOverride, setLocaleOverride] = useState(null);
  const activeLocale = TRACKER_SUPPORTED_LOCALES.includes(localeOverride || langCtx?.language)
    ? localeOverride || langCtx?.language
    : 'en';

  const msg = (key) => getTrackerMessage(activeLocale, key).text;
  const hasTranslationFallback = localeHasFallbacks(activeLocale);

  const [plainLanguage, setPlainLanguage] = useState(() => Boolean(langCtx?.isPlainLanguage));
  const [lowBandwidth, setLowBandwidth] = useState(() => {
    if (typeof navigator !== 'undefined' && navigator.connection?.saveData) return true;
    return false;
  });
  const isOffline = typeof navigator !== 'undefined' ? navigator.onLine === false : false;

  // Stepper & keyboard navigation
  const [activeStepId, setActiveStepId] = useState('step1');
  const stepRefs = useRef([]);

  // Seeded + local consented state
  const [localDeviceState, setLocalDeviceState] = useState(() => loadPublicWorksLocalState());
  const [trackerState, setTrackerState] = useState(() => {
    const base = createInitialTrackerState(initialRecords || undefined);
    if (localDeviceState.consentGranted) {
      return {
        ...base,
        observations: [...localDeviceState.userObservations, ...base.observations],
        reviewQueue: [...localDeviceState.userReviewItems, ...base.reviewQueue],
        auditHistory: [...localDeviceState.auditHistory, ...base.auditHistory],
      };
    }
    return base;
  });

  // Filters & exact lookup state
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [authorityFilter, setAuthorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [lookupError, setLookupError] = useState(null);
  const [selectedProjectId, setSelectedProjectId] = useState(
    () => trackerState.records[0]?.projectId || ''
  );

  // Forms & modals
  const [privateNoteInput, setPrivateNoteInput] = useState('');
  const [obsDate, setObsDate] = useState(referenceDate);
  const [obsCondition, setObsCondition] = useState(OBSERVATION_CONDITIONS[0]);
  const [obsNote, setObsNote] = useState('');
  const [obsFlagSensitive, setObsFlagSensitive] = useState(false);
  const [actionNotice, setActionNotice] = useState(null);
  const [printableSummary, setPrintableSummary] = useState(null);

  const { filteredWorks, listError } = useMemo(() => {
    try {
      const works = listPublicWorks({
        jurisdiction: jurisdictionFilter,
        authorityId: authorityFilter,
        categoryId: categoryFilter,
        status: statusFilter,
        search: searchQuery,
        referenceDate,
        records: trackerState.records,
        simulateFailure: simulateLookupFailure,
      });
      return { filteredWorks: works, listError: null };
    } catch (err) {
      return { filteredWorks: [], listError: err.message || 'Failed to load public works.' };
    }
  }, [
    jurisdictionFilter,
    authorityFilter,
    categoryFilter,
    statusFilter,
    searchQuery,
    referenceDate,
    trackerState.records,
    simulateLookupFailure,
  ]);

  const dupMap = useMemo(() => detectDuplicateWorks(trackerState.records), [trackerState.records]);

  const activeWork = useMemo(() => {
    const found =
      trackerState.records.find((r) => r.projectId === selectedProjectId) ||
      filteredWorks[0] ||
      trackerState.records[0] ||
      null;
    if (!found) return null;
    return {
      ...found,
      jurisdictionProfile: JURISDICTION_PROFILES[found.geography?.jurisdictionCode] || null,
      health: analyzeRecordCompletenessAndConflicts(found, {
        referenceDate,
        duplicateProjectIds: dupMap.get(found.projectId) || [],
      }),
    };
  }, [trackerState.records, selectedProjectId, filteredWorks, referenceDate, dupMap]);

  const projectObservations = useMemo(() => {
    if (!activeWork) return [];
    return trackerState.observations.filter((o) => o.projectId === activeWork.projectId);
  }, [trackerState.observations, activeWork]);

  const activeChecklist = useMemo(() => {
    if (!activeWork) return {};
    return localDeviceState.checklistsByProject?.[activeWork.projectId] || {};
  }, [localDeviceState.checklistsByProject, activeWork]);

  const activePrivateNotes = useMemo(() => {
    if (!activeWork) return [];
    return localDeviceState.privateNotesByProject?.[activeWork.projectId] || [];
  }, [localDeviceState.privateNotesByProject, activeWork]);

  const handleStepKeyDown = (event, index) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIdx = (index + 1) % JOURNEY_STEPS.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIdx = (index - 1 + JOURNEY_STEPS.length) % JOURNEY_STEPS.length;
    } else if (event.key === 'Home') {
      nextIdx = 0;
    } else if (event.key === 'End') {
      nextIdx = JOURNEY_STEPS.length - 1;
    }
    if (nextIdx !== null) {
      event.preventDefault();
      setActiveStepId(JOURNEY_STEPS[nextIdx].id);
      stepRefs.current[nextIdx]?.focus();
    }
  };

  const handleExactLookup = (e) => {
    e.preventDefault();
    setLookupError(null);
    const res = lookupPublicWorkById(searchQuery, {
      records: trackerState.records,
      referenceDate,
      simulateFailure: simulateLookupFailure,
    });
    if (!res.ok) {
      setLookupError(res.message);
      return;
    }
    setSelectedProjectId(res.record.projectId);
    setActiveStepId('step2');
    setActionNotice({
      type: 'success',
      text: `Loaded official record ${res.record.projectId} (${res.record.tenderRef || 'no tender ref'}).`,
    });
  };

  const handleResetFilters = () => {
    setJurisdictionFilter('all');
    setAuthorityFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
    setLookupError(null);
  };

  const persistLocalUpdates = (updatedLocal) => {
    setLocalDeviceState(updatedLocal);
    if (updatedLocal.consentGranted) {
      savePublicWorksLocalState(updatedLocal);
    }
  };

  const handleToggleConsent = (checked) => {
    if (!checked) {
      const purged = purgePublicWorksLocalState();
      setLocalDeviceState(purged);
      setActionNotice({
        type: 'success',
        text: 'Local storage consent withdrawn and device-only checklists/notes purged.',
      });
      return;
    }
    const nextLocal = { ...localDeviceState, consentGranted: true };
    const res = savePublicWorksLocalState(nextLocal);
    setLocalDeviceState(nextLocal);
    setActionNotice({
      type: res.saved ? 'success' : 'error',
      text: res.saved
        ? 'Consent recorded: checklists and private non-PII notes will stay on this device only.'
        : res.reason,
    });
  };

  const handleToggleChecklistItem = (itemId) => {
    if (!activeWork) return;
    const prevMap = localDeviceState.checklistsByProject?.[activeWork.projectId] || {};
    const nextLocal = {
      ...localDeviceState,
      checklistsByProject: {
        ...(localDeviceState.checklistsByProject || {}),
        [activeWork.projectId]: {
          ...prevMap,
          [itemId]: !prevMap[itemId],
        },
      },
    };
    persistLocalUpdates(nextLocal);
  };

  const handleAddPrivateNote = (e) => {
    e.preventDefault();
    if (!activeWork) return;
    setActionNotice(null);
    try {
      const { nextState } = addPrivateEvidenceNote(localDeviceState, {
        projectId: activeWork.projectId,
        noteText: privateNoteInput,
      });
      setLocalDeviceState(nextState);
      setPrivateNoteInput('');
      setActionNotice({
        type: 'success',
        text: nextState.consentGranted
          ? 'Saved private field note on this device only.'
          : 'Added private field note for this session (grant device consent to persist across reloads).',
      });
    } catch (err) {
      setActionNotice({ type: 'error', text: err.message || 'Could not save private note.' });
    }
  };

  const handleDeletePrivateNote = (noteId) => {
    if (!activeWork) return;
    const nextLocal = deletePrivateEvidenceNote(localDeviceState, {
      projectId: activeWork.projectId,
      noteId,
    });
    setLocalDeviceState(nextLocal);
  };

  const handleSubmitObservation = (e) => {
    e.preventDefault();
    if (!activeWork) return;
    setActionNotice(null);
    try {
      const { observation, quarantined, nextState } = submitCitizenObservation(trackerState, {
        projectId: activeWork.projectId,
        observedDate: obsDate,
        condition: obsCondition,
        corridorNote: obsNote,
        flagSensitiveForReview: obsFlagSensitive,
      });
      setTrackerState(nextState);
      setObsNote('');
      setObsFlagSensitive(false);
      if (localDeviceState.consentGranted) {
        savePublicWorksLocalState({
          ...localDeviceState,
          userObservations: [observation, ...(localDeviceState.userObservations || [])],
          userReviewItems: nextState.reviewQueue.filter(
            (r) => !trackerState.reviewQueue.some((prev) => prev.reviewId === r.reviewId)
          ).concat(localDeviceState.userReviewItems || []),
          auditHistory: nextState.auditHistory.slice(0, 20),
        });
      }
      setActionNotice({
        type: quarantined ? 'warn' : 'success',
        text: quarantined
          ? `Observation ${observation.observationId} was quarantined for human redaction review before public display.`
          : `Recorded citizen observation ${observation.observationId} (marked separately from official records).`,
      });
    } catch (err) {
      setActionNotice({ type: 'error', text: err.message || 'Observation rejected.' });
    }
  };

  const handleSubmitReviewRequest = (payload) => {
    const { reviewItem, nextState } = submitHumanReviewRequest(trackerState, payload);
    setTrackerState(nextState);
    if (localDeviceState.consentGranted) {
      savePublicWorksLocalState({
        ...localDeviceState,
        userReviewItems: [reviewItem, ...(localDeviceState.userReviewItems || [])],
        auditHistory: nextState.auditHistory.slice(0, 20),
      });
    }
  };

  const handleResolveReviewItem = (payload) => {
    const { nextState } = resolveHumanReviewItem(trackerState, payload);
    setTrackerState(nextState);
    if (localDeviceState.consentGranted) {
      savePublicWorksLocalState({
        ...localDeviceState,
        auditHistory: nextState.auditHistory.slice(0, 20),
      });
    }
  };

  const handleOpenPrintableSummary = () => {
    if (!activeWork) return;
    const summary = buildPrintableCaseSummary({
      record: activeWork,
      health: activeWork.health,
      observations: trackerState.observations,
      reviewItems: trackerState.reviewQueue,
      auditHistory: trackerState.auditHistory,
      checklistProgress: activeChecklist,
      referenceDate,
    });
    setPrintableSummary(summary);
  };

  const handleExportLocalJson = () => {
    const json = exportPublicWorksLocalData(localDeviceState);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'public-works-device-notes.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="pwt-page" lang={activeLocale}>
      <header className="pwt-header">
        <div className="pwt-eyebrow">{msg('page.eyebrow')}</div>
        <h1 className="pwt-title">{msg('page.title')}</h1>
        <p className="pwt-subtitle">{msg('page.subtitle')}</p>
      </header>

      <WorksRecords />

      {/* Accessibility, Language & Low-Bandwidth Controls */}
      <section className="pwt-toolbar" aria-label="Language, plain-language, and bandwidth controls">
        <div className="pwt-toolbar-group">
          <div className="pwt-inline-field">
            <label htmlFor="pwt-lang-select" className="pwt-label-inline">
              {msg('controls.languageLabel')}
            </label>
            <select
              id="pwt-lang-select"
              className="pwt-input"
              value={activeLocale}
              onChange={(e) => {
                setLocaleOverride(e.target.value);
                langCtx?.setLanguage?.(e.target.value);
              }}
            >
              {TRACKER_SUPPORTED_LOCALES.map((loc) => (
                <option key={loc} value={loc}>
                  {LOCALE_LABELS[loc]}
                </option>
              ))}
            </select>
          </div>

          <label className="pwt-inline-field">
            <input
              type="checkbox"
              checked={plainLanguage}
              onChange={(e) => setPlainLanguage(e.target.checked)}
            />
            <span>{msg('controls.plainLanguage')}</span>
          </label>

          <label className="pwt-inline-field">
            <input
              type="checkbox"
              checked={lowBandwidth}
              onChange={(e) => setLowBandwidth(e.target.checked)}
            />
            <span>{msg('controls.lowBandwidth')}</span>
          </label>
        </div>

        <div className="pwt-toolbar-group">
          <button
            type="button"
            className="pwt-btn pwt-btn-primary"
            onClick={handleOpenPrintableSummary}
            disabled={!activeWork}
          >
            <Printer size={15} aria-hidden="true" />
            <span>{msg('actions.printSummary')}</span>
          </button>
        </div>
      </section>

      {/* Guardrail & Mode Banners */}
      <div role="note" className="pwt-banner pwt-banner-info" aria-label={msg('guardrail.title')}>
        <strong>{msg('guardrail.title')}:</strong> {msg('guardrail.body')}
      </div>

      {(isOffline || lowBandwidth) && (
        <div role="status" className="pwt-banner pwt-banner-warn">
          <WifiOff size={15} aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {msg('controls.offlineNotice')}
        </div>
      )}

      {hasTranslationFallback && (
        <div role="status" className="pwt-banner pwt-banner-info">
          {msg('controls.translationFallback')}
        </div>
      )}

      {actionNotice && (
        <div
          role={actionNotice.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`pwt-banner ${
            actionNotice.type === 'error'
              ? 'pwt-banner-danger'
              : actionNotice.type === 'warn'
                ? 'pwt-banner-warn'
                : 'pwt-banner-success'
          }`}
        >
          {actionNotice.text}
        </div>
      )}

      {/* Plain-Language Step-by-Step Journey Navigation */}
      <nav aria-label={msg('journey.heading')}>
        <h2 className="pwt-subsection-title">{msg('journey.heading')}</h2>
        <ol className="pwt-stepper">
          {JOURNEY_STEPS.map((step, index) => {
            const isActive = activeStepId === step.id;
            return (
              <li key={step.id}>
                <button
                  ref={(el) => {
                    stepRefs.current[index] = el;
                  }}
                  type="button"
                  className="pwt-step-btn"
                  aria-current={isActive ? 'step' : undefined}
                  onClick={() => setActiveStepId(step.id)}
                  onKeyDown={(e) => handleStepKeyDown(e, index)}
                >
                  <span className="pwt-step-title">{msg(step.titleKey)}</span>
                  {!lowBandwidth && (
                    <span className="pwt-step-desc">{msg(step.descKey)}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Filters & Exact Lookup */}
      <section className="pwt-panel" aria-label="Filter and look up public works">
        <form onSubmit={handleExactLookup} className="pwt-grid-filters">
          <div>
            <label htmlFor="pwt-jurisdiction" className="pwt-label">
              {msg('filters.jurisdiction')}
            </label>
            <select
              id="pwt-jurisdiction"
              className="pwt-input"
              value={jurisdictionFilter}
              onChange={(e) => setJurisdictionFilter(e.target.value)}
            >
              <option value="all">All jurisdictions</option>
              {Object.values(JURISDICTION_PROFILES).map((j) => (
                <option key={j.jurisdictionCode} value={j.jurisdictionCode}>
                  {j.stateName} ({j.jurisdictionCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pwt-authority" className="pwt-label">
              {msg('filters.authority')}
            </label>
            <select
              id="pwt-authority"
              className="pwt-input"
              value={authorityFilter}
              onChange={(e) => setAuthorityFilter(e.target.value)}
            >
              <option value="all">All authorities</option>
              {Object.values(AUTHORITIES_BY_ID).map((a) => (
                <option key={a.authorityId} value={a.authorityId}>
                  {a.shortName} ({a.jurisdictionCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pwt-category" className="pwt-label">
              {msg('filters.category')}
            </label>
            <select
              id="pwt-category"
              className="pwt-input"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All categories</option>
              {Object.values(CATEGORIES_BY_ID).map((c) => (
                <option key={c.categoryId} value={c.categoryId}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pwt-status" className="pwt-label">
              {msg('filters.status')}
            </label>
            <select
              id="pwt-status"
              className="pwt-input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {Object.values(WORK_ORDER_STATUSES).map((st) => (
                <option key={st} value={st}>
                  {st.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pwt-search" className="pwt-label">
              {msg('filters.search')}
            </label>
            <input
              id="pwt-search"
              type="search"
              className="pwt-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. PW-KA-BLR-2026-101 or BBMP/W150..."
            />
          </div>

          <div className="pwt-btn-row" style={{ alignItems: 'flex-end' }}>
            <button type="submit" className="pwt-btn pwt-btn-primary">
              <Search size={14} aria-hidden="true" /> {msg('filters.lookupBtn')}
            </button>
            <button type="button" className="pwt-btn pwt-btn-secondary" onClick={handleResetFilters}>
              {msg('filters.resetBtn')}
            </button>
          </div>
        </form>

        {(lookupError || listError) && (
          <div role="alert" className="pwt-banner pwt-banner-danger" style={{ marginTop: '0.85rem', marginBottom: 0 }}>
            <strong>{msg('states.lookupErrorTitle')}:</strong> {lookupError || listError}{' '}
            <button type="button" className="pwt-btn pwt-btn-secondary" onClick={handleResetFilters}>
              {msg('states.retry')}
            </button>
          </div>
        )}
      </section>

      {/* Main Content + Contextual Glossary Sidebar */}
      <div className={lowBandwidth ? 'pwt-layout-compact' : 'pwt-layout'}>
        <div>
          {/* Project Selector Cards */}
          <section className="pwt-panel" aria-label="Matched public works records">
            <h2 className="pwt-subsection-title">
              Matched Public Works Records ({filteredWorks.length})
            </h2>
            {filteredWorks.length === 0 ? (
              <div role="status" className="pwt-banner pwt-banner-warn" style={{ marginBottom: 0 }}>
                <p style={{ margin: '0 0 0.5rem 0' }}>{msg('states.empty')}</p>
                <button type="button" className="pwt-btn pwt-btn-secondary" onClick={handleResetFilters}>
                  {msg('states.retry')}
                </button>
              </div>
            ) : (
              <div className="pwt-card-list">
                {filteredWorks.map((work) => {
                  const isSelected = activeWork?.projectId === work.projectId;
                  return (
                    <article
                      key={work.projectId}
                      className={`pwt-card ${isSelected ? 'pwt-card-selected' : ''}`}
                    >
                      <div className="pwt-card-top">
                        <div>
                          <strong>
                            {work.projectId} — {work.title}
                          </strong>
                          <div className="pwt-meta-inline">
                            {work.geography.state} ({work.geography.jurisdictionCode}) ·{' '}
                            {work.geography.wardLabel} · Authority: {work.authority.shortName}
                          </div>
                        </div>
                        <div className="pwt-btn-row">
                          <span className="pwt-badge pwt-badge-official">
                            {work.status.workOrderStatus.replace(/_/g, ' ')}
                          </span>
                          {work.health.hasWarnings && (
                            <span className="pwt-badge pwt-badge-warn">
                              <AlertTriangle size={12} aria-hidden="true" /> Warnings
                            </span>
                          )}
                          <button
                            type="button"
                            className="pwt-btn pwt-btn-secondary"
                            aria-pressed={isSelected}
                            onClick={() => {
                              setSelectedProjectId(work.projectId);
                              setActionNotice(null);
                            }}
                          >
                            {isSelected ? 'Selected' : 'Inspect Record'}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {activeWork && (
            <>
              {/* Missing, Stale, Duplicate & Conflict Warnings */}
              {activeWork.health.hasWarnings && (
                <section
                  className="pwt-banner pwt-banner-warn"
                  role="region"
                  aria-labelledby="pwt-warnings-heading"
                >
                  <h2 id="pwt-warnings-heading" className="pwt-subsection-title">
                    <FileWarning size={17} aria-hidden="true" />
                    <span>{msg('sections.warningsTitle')}</span>
                  </h2>
                  <ul style={{ margin: '0.35rem 0 0 0', paddingLeft: '1.25rem' }}>
                    {activeWork.health.nonInferenceNotices.map((notice, idx) => (
                      <li key={idx}>{notice}</li>
                    ))}
                    {activeWork.health.missingFields.length > 0 && (
                      <li>
                        <strong>Missing fields in official source:</strong>{' '}
                        {activeWork.health.missingFields.join(', ')}
                      </li>
                    )}
                    {activeWork.health.conflicts.map((cf) => (
                      <li key={cf.conflictId}>
                        <strong>Conflict ({cf.severity}):</strong> {cf.description}{' '}
                        {cf.resolved ? '[Resolved]' : '[Unresolved]'}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* SECTION A: OFFICIAL LEDGER */}
              <section
                className="pwt-panel pwt-panel-official"
                aria-labelledby="pwt-official-heading"
              >
                <div className="pwt-panel-header">
                  <h2 id="pwt-official-heading" className="pwt-section-title">
                    <ShieldCheck size={18} aria-hidden="true" />
                    <span>{msg('sections.officialTitle')}</span>
                  </h2>
                  <span className="pwt-badge pwt-badge-official">{msg('sections.officialBadge')}</span>
                </div>

                <p style={{ marginTop: 0 }}>
                  {plainLanguage
                    ? activeWork.plainSummary
                    : `${activeWork.title} (${activeWork.geography.approximateCorridor}).`}
                </p>

                <dl className="pwt-kv-grid">
                  <div className="pwt-kv-box">
                    <dt>Contracting Authority</dt>
                    <dd>{activeWork.authority.name}</dd>
                  </div>
                  <div className="pwt-kv-box">
                    <dt>Geography &amp; Corridor</dt>
                    <dd>
                      {activeWork.geography.wardLabel}, {activeWork.geography.district} (
                      {activeWork.geography.jurisdictionCode})
                    </dd>
                  </div>
                  <div className="pwt-kv-box">
                    <dt>Tender Ref &amp; Status</dt>
                    <dd>
                      {activeWork.tenderRef || 'Not published'} ·{' '}
                      {activeWork.status.tenderStatus}
                    </dd>
                  </div>
                  <div className="pwt-kv-box">
                    <dt>Work Order Ref &amp; Status</dt>
                    <dd>
                      {activeWork.workOrderRef || 'Not published in official source'} ·{' '}
                      {activeWork.status.workOrderStatus}
                    </dd>
                  </div>
                  <div className="pwt-kv-box">
                    <dt>Publication / Effective Date</dt>
                    <dd>
                      Pub: {activeWork.effectiveDates.publicationDate || 'Not stated'} · Eff:{' '}
                      {activeWork.effectiveDates.effectiveDate || 'Not stated'}
                    </dd>
                  </div>
                  <div className="pwt-kv-box">
                    <dt>Last Verification &amp; Deadline</dt>
                    <dd>
                      Verified: {activeWork.effectiveDates.verificationDate || 'Unverified'} ·
                      Target End: {activeWork.effectiveDates.expectedCompletionDate || 'Not published'}
                    </dd>
                  </div>
                </dl>

                {/* Jurisdiction Rule Box */}
                {activeWork.jurisdictionProfile && (
                  <div className="pwt-banner pwt-banner-info" style={{ marginTop: '0.5rem' }}>
                    <strong>Jurisdiction Rule ({activeWork.jurisdictionProfile.stateName}):</strong>{' '}
                    {activeWork.jurisdictionProfile.disclosureScope}{' '}
                    {activeWork.jurisdictionProfile.citizenRightsNote}{' '}
                    {safeHttpUrl(activeWork.jurisdictionProfile.sourceUrl) && (
                      <a
                        href={safeHttpUrl(activeWork.jurisdictionProfile.sourceUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {activeWork.jurisdictionProfile.portalName} (verified{' '}
                        {activeWork.jurisdictionProfile.verificationDate})
                      </a>
                    )}
                  </div>
                )}

                {/* Spend Analysis (strictly comparable only) */}
                <div
                  className={`pwt-banner ${
                    activeWork.health.spendAnalysis.comparable ? 'pwt-banner-success' : 'pwt-banner-warn'
                  }`}
                >
                  {activeWork.health.spendAnalysis.comparable ? (
                    <span>
                      <strong>Comparable Budget &amp; Disbursement:</strong> Sanctioned{' '}
                      {formatCurrencyInr(activeWork.health.spendAnalysis.sanctionedAmountInr)} vs.
                      Disbursed{' '}
                      {formatCurrencyInr(activeWork.health.spendAnalysis.disbursedAmountInr)} (
                      {activeWork.health.spendAnalysis.utilizationPercent}%)
                    </span>
                  ) : (
                    <span>
                      <strong>Budget Comparison Omitted:</strong>{' '}
                      {activeWork.health.spendAnalysis.notice}
                    </span>
                  )}
                </div>

                {/* Official Dated Sources */}
                <h3 className="pwt-subsection-title">Dated Official Sources</h3>
                <ul className="pwt-stack" style={{ paddingLeft: '1.25rem', marginTop: 0 }}>
                  {activeWork.officialSources.map((src) => {
                    const safeUrl = safeHttpUrl(src.url);
                    return (
                      <li key={src.sourceId}>
                        <strong>{src.title}</strong> — Published: {src.publicationDate || 'N/A'} ·
                        Verified: {src.verificationDate || 'N/A'}
                        {safeUrl && (
                          <>
                            {' · '}
                            <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                              Official URL <ExternalLink size={12} aria-hidden="true" />
                            </a>
                          </>
                        )}
                        {!lowBandwidth && src.documentHash && (
                          <div className="pwt-hash">SHA-256: {src.documentHash}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {/* Supersession History */}
                <h3 className="pwt-subsection-title" style={{ marginTop: '0.9rem' }}>
                  Supersession &amp; Amendment History
                </h3>
                {activeWork.supersessionHistory.length === 0 ? (
                  <p className="pwt-muted">No superseding corrigenda recorded for this notice.</p>
                ) : (
                  <ul className="pwt-stack" style={{ paddingLeft: '1.25rem', marginTop: 0 }}>
                    {activeWork.supersessionHistory.map((item) => (
                      <li key={`${item.sourceId}-${item.version}`}>
                        <strong>
                          v{item.version} ({item.publishedAt}) [{item.status}]
                        </strong>
                        : {item.summary}
                        {item.supersededBy ? ` (Superseded by ${item.supersededBy} on ${item.supersededAt})` : ''}
                      </li>
                    ))}
                  </ul>
                )}

                {/* Extracted Clauses */}
                {activeWork.extractedClauses.length > 0 && (
                  <>
                    <h3 className="pwt-subsection-title" style={{ marginTop: '0.9rem' }}>
                      Extracted Clauses (Human Verification Status Labeled)
                    </h3>
                    <div className="pwt-stack">
                      {activeWork.extractedClauses.map((cl) => (
                        <div key={cl.clauseId} className="pwt-card">
                          <div className="pwt-card-top">
                            <strong>{cl.title}</strong>
                            <span
                              className={`pwt-pill ${
                                cl.verificationStatus === 'verified_clause'
                                  ? 'pwt-pill-neutral'
                                  : 'pwt-pill-warn'
                              }`}
                            >
                              {cl.verificationStatus.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <p style={{ margin: '0.35rem 0 0 0' }}>{cl.clauseText}</p>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {/* Milestones Table */}
                <h3 className="pwt-subsection-title" style={{ marginTop: '1rem' }}>
                  Official Physical &amp; Administrative Milestones
                </h3>
                <div className="pwt-table-wrap">
                  <table className="pwt-table">
                    <thead>
                      <tr>
                        <th scope="col">Step</th>
                        <th scope="col">Milestone</th>
                        <th scope="col">Status</th>
                        <th scope="col">Target Date</th>
                        <th scope="col">Verified Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeWork.milestones.map((ms) => (
                        <tr key={ms.milestoneId}>
                          <th scope="row">{ms.sequence}</th>
                          <td>{ms.title}</td>
                          <td>{ms.status.replace(/_/g, ' ')}</td>
                          <td>{ms.targetDate || 'Not published'}</td>
                          <td>{ms.verificationDate || 'Unverified'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* SECTION B: CITIZEN CHECKLIST & DEVICE-ONLY PRIVATE EVIDENCE NOTES */}
              <section className="pwt-panel" aria-labelledby="pwt-checklist-heading">
                <div className="pwt-panel-header">
                  <h2 id="pwt-checklist-heading" className="pwt-section-title">
                    <ClipboardCheck size={18} aria-hidden="true" />
                    <span>{msg('sections.checklistTitle')}</span>
                  </h2>
                  <div className="pwt-btn-row">
                    <button
                      type="button"
                      className="pwt-btn pwt-btn-secondary"
                      onClick={handleExportLocalJson}
                    >
                      <Download size={14} aria-hidden="true" /> Export Notes (JSON)
                    </button>
                    <button
                      type="button"
                      className="pwt-btn pwt-btn-danger"
                      onClick={() => handleToggleConsent(false)}
                    >
                      <Trash2 size={14} aria-hidden="true" /> Purge Device Data
                    </button>
                  </div>
                </div>

                <label className="pwt-inline-field" style={{ marginBottom: '0.85rem' }}>
                  <input
                    type="checkbox"
                    checked={localDeviceState.consentGranted}
                    onChange={(e) => handleToggleConsent(e.target.checked)}
                  />
                  <span>
                    Save checklists and private notes in local browser storage on this device only
                    (consent-gated; zero credentials or PII).
                  </span>
                </label>

                <ul className="pwt-checklist">
                  {CITIZEN_CHECKLIST_ITEMS.map((item) => (
                    <li key={item.id} className="pwt-checklist-item">
                      <input
                        id={`chk-${item.id}`}
                        type="checkbox"
                        checked={Boolean(activeChecklist[item.id])}
                        onChange={() => handleToggleChecklistItem(item.id)}
                      />
                      <label htmlFor={`chk-${item.id}`}>
                        <strong>{item.label}</strong>
                        {!lowBandwidth && (
                          <div className="pwt-meta-inline">{item.plainHint}</div>
                        )}
                      </label>
                    </li>
                  ))}
                </ul>

                <div style={{ marginTop: '1rem' }}>
                  <h3 className="pwt-subsection-title">
                    <Lock size={15} aria-hidden="true" /> {msg('sections.privateNotesTitle')}
                  </h3>
                  <form onSubmit={handleAddPrivateNote} className="pwt-form-box">
                    <div>
                      <label htmlFor="pwt-private-note" className="pwt-label">
                        Private field note (device-only, excluded from printable/public summaries; no PII/credentials)
                      </label>
                      <input
                        id="pwt-private-note"
                        type="text"
                        className="pwt-input"
                        value={privateNoteInput}
                        onChange={(e) => setPrivateNoteInput(e.target.value)}
                        placeholder="e.g., Checked Junction A board photo date; follow up next Tuesday..."
                      />
                    </div>
                    <div>
                      <button type="submit" className="pwt-btn pwt-btn-secondary">
                        Save Private Note
                      </button>
                    </div>
                  </form>

                  {activePrivateNotes.length > 0 && (
                    <ul className="pwt-audit-list" style={{ marginTop: '0.75rem' }}>
                      {activePrivateNotes.map((note) => (
                        <li key={note.noteId} className="pwt-audit-item">
                          <div className="pwt-card-top">
                            <span>{note.text}</span>
                            <button
                              type="button"
                              className="pwt-btn pwt-btn-secondary"
                              onClick={() => handleDeletePrivateNote(note.noteId)}
                              aria-label={`Delete private note ${note.noteId}`}
                            >
                              Delete
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>

              {/* SECTION C: CITIZEN OBSERVATIONS (USER-SUBMITTED — CLEARLY SEPARATED) */}
              <section
                className="pwt-panel pwt-panel-citizen"
                aria-labelledby="pwt-citizen-obs-heading"
              >
                <div className="pwt-panel-header">
                  <h2 id="pwt-citizen-obs-heading" className="pwt-section-title">
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>{msg('sections.citizenTitle')}</span>
                  </h2>
                  <span className="pwt-badge pwt-badge-citizen">{msg('sections.citizenBadge')}</span>
                </div>

                <p className="pwt-muted" style={{ marginTop: 0 }}>
                  Observations below come from citizens and are kept strictly separate from
                  official tender/work-order records. Unverified observations do not alter official
                  completion status.
                </p>

                <div className="pwt-stack" style={{ marginBottom: '1rem' }}>
                  {projectObservations.length === 0 ? (
                    <p className="pwt-muted">No citizen observations recorded for this work yet.</p>
                  ) : (
                    projectObservations.map((obs) => (
                      <article key={obs.observationId} className="pwt-card">
                        <div className="pwt-card-top">
                          <strong>
                            {obs.observedDate} · {obs.condition.replace(/_/g, ' ')}
                          </strong>
                          <span className="pwt-pill pwt-pill-warn">{obs.uncertaintyLabel}</span>
                        </div>
                        <p style={{ margin: '0.35rem 0 0 0' }}>{obs.corridorNote}</p>
                      </article>
                    ))
                  )}
                </div>

                <form onSubmit={handleSubmitObservation} className="pwt-form-box" aria-label="Submit citizen site observation">
                  <h3 className="pwt-subsection-title">Add Non-PII Site Observation</h3>
                  <div className="pwt-grid-2">
                    <div>
                      <label htmlFor="pwt-obs-date" className="pwt-label">
                        Observed date
                      </label>
                      <input
                        id="pwt-obs-date"
                        type="date"
                        className="pwt-input"
                        value={obsDate}
                        onChange={(e) => setObsDate(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="pwt-obs-cond" className="pwt-label">
                        Observed site condition
                      </label>
                      <select
                        id="pwt-obs-cond"
                        className="pwt-input"
                        value={obsCondition}
                        onChange={(e) => setObsCondition(e.target.value)}
                      >
                        {OBSERVATION_CONDITIONS.map((cond) => (
                          <option key={cond} value={cond}>
                            {cond.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="pwt-obs-note" className="pwt-label">
                      Corridor observation (10–400 chars; no names, addresses, Aadhaar, phones, or credentials)
                    </label>
                    <input
                      id="pwt-obs-note"
                      type="text"
                      className="pwt-input"
                      value={obsNote}
                      onChange={(e) => setObsNote(e.target.value)}
                      placeholder="Describe visible physical work progress near public corridor..."
                      required
                    />
                  </div>
                  <label className="pwt-inline-field">
                    <input
                      type="checkbox"
                      checked={obsFlagSensitive}
                      onChange={(e) => setObsFlagSensitive(e.target.checked)}
                    />
                    <span>
                      Hold in human review queue for redaction check before displaying
                    </span>
                  </label>
                  <div>
                    <button type="submit" className="pwt-btn pwt-btn-primary">
                      Submit Citizen Observation
                    </button>
                  </div>
                </form>
              </section>

              {/* SECTION D: HUMAN REVIEW & AUDIT HISTORY */}
              <PublicWorksHumanReviewPanel
                projectId={activeWork.projectId}
                reviewItems={trackerState.reviewQueue}
                auditHistory={trackerState.auditHistory}
                heading={msg('sections.reviewTitle')}
                onSubmitReviewRequest={handleSubmitReviewRequest}
                onResolveReviewItem={handleResolveReviewItem}
              />
            </>
          )}
        </div>

        {/* Contextual Glossary Sidebar */}
        <aside aria-label="Contextual Glossary">
          <PublicWorksGlossaryPanel
            activeStepId={activeStepId}
            heading={msg('sections.glossaryTitle')}
            lowBandwidth={lowBandwidth}
          />
        </aside>
      </div>

      {/* Printable Neutral Case Summary Modal */}
      <PublicWorksCaseSummaryModal
        summary={printableSummary}
        onClose={() => setPrintableSummary(null)}
      />
    </main>
  );
}
