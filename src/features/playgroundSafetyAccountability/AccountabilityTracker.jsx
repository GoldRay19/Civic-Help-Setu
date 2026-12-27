import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ACCOUNTABILITY_STAGES,
  CITIZEN_WORKFLOW_STEPS,
  DEFAULT_REFERENCE_DATE,
  JURISDICTIONS,
  OFFICIAL_TERMS_GLOSSARY,
  STAGE_META,
  STAGE_TRANSITIONS,
  VERIFICATION_STATUSES,
} from './catalog.js';
import {
  CHILD_SAFETY_INSTRUCTION,
  EQUIPMENT_CATEGORIES,
  PRIVACY_BOUNDARY_NOTICE,
  addReviewerNote,
  buildPrintableSummary,
  checkJurisdictionBoundary,
  computeChecklistProgress,
  createDefectRecord,
  detectDuplicateRecords,
  evaluateAllSources,
  getChecklistForJurisdiction,
  getEquipmentLabel,
  getJurisdictionById,
  getParksForJurisdiction,
  recordSourceAmendment,
  transitionAccountabilityStage,
} from './accountabilityEngine.js';
import {
  clearTrackerState,
  createEmptyDraft,
  exportRedactedJson,
  loadTrackerState,
  saveTrackerState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, getTranslation } from './translations.js';
import './tracker.css';

const TAB_KEYS = ['overview', 'records', 'report', 'sources', 'review', 'summary'];

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function AccountabilityTracker({ referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  const initialLoadRef = useRef(null);
  if (initialLoadRef.current === null) {
    initialLoadRef.current = loadTrackerState();
  }
  const initialLoad = initialLoadRef.current;

  const [trackerState, setTrackerState] = useState(initialLoad.state);
  const [storageMode, setStorageMode] = useState(initialLoad.storageMode);
  const [storageCorrupt, setStorageCorrupt] = useState(initialLoad.corrupted);
  const [draftRecovered, setDraftRecovered] = useState(initialLoad.recoveredDraft);
  const [activeTab, setActiveTab] = useState('overview');
  const [actorRole, setActorRole] = useState('resident');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
      : true
  );
  const [loading, setLoading] = useState(false);
  const [alertMessage, setAlertMessage] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [showAllJurisdictions, setShowAllJurisdictions] = useState(false);
  const [allowDuplicate, setAllowDuplicate] = useState(false);

  // Reviewer transition controls state (per-record selection)
  const [selectedRecordId, setSelectedRecordId] = useState('');
  const [transitionStage, setTransitionStage] = useState('');
  const [transitionNote, setTransitionNote] = useState('');
  const [refInput, setRefInput] = useState('');
  const [unitInput, setUnitInput] = useState('');
  const [scopeInput, setScopeInput] = useState('');
  const [closureCheckText, setClosureCheckText] = useState('Post-repair stability and fastener check confirmed');
  const [reviewNoteInput, setReviewNoteInput] = useState('');

  // Source review state
  const [sourceReviewNote, setSourceReviewNote] = useState('');
  const [sourceNextStatus, setSourceNextStatus] = useState(VERIFICATION_STATUSES.VERIFIED);
  const [sourceVerifyDate, setSourceVerifyDate] = useState(referenceDate);

  const tabRefs = useRef({});
  const t = getTranslation(trackerState.language);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const jurisdiction = useMemo(
    () => getJurisdictionById(trackerState.selectedJurisdictionId) || JURISDICTIONS[0],
    [trackerState.selectedJurisdictionId]
  );

  const parksForJurisdiction = useMemo(
    () => getParksForJurisdiction(jurisdiction.id),
    [jurisdiction.id]
  );

  const checklistItems = useMemo(
    () => getChecklistForJurisdiction(jurisdiction.id),
    [jurisdiction.id]
  );

  const checklistProgress = useMemo(
    () => computeChecklistProgress(jurisdiction.id, trackerState.checkedChecklistIds),
    [jurisdiction.id, trackerState.checkedChecklistIds]
  );

  const evaluatedSources = useMemo(
    () => evaluateAllSources(trackerState.sources, referenceDate),
    [trackerState.sources, referenceDate]
  );

  const scopedSources = useMemo(
    () => evaluatedSources.filter((s) => s.jurisdictionId === jurisdiction.id),
    [evaluatedSources, jurisdiction.id]
  );

  const flaggedSources = useMemo(
    () => evaluatedSources.filter((s) => s.health.needsReview),
    [evaluatedSources]
  );

  const boundaryInfo = useMemo(
    () => checkJurisdictionBoundary(jurisdiction.id, trackerState.records),
    [jurisdiction.id, trackerState.records]
  );

  const visibleRecords = useMemo(() => {
    const base = showAllJurisdictions
      ? trackerState.records
      : trackerState.records.filter((r) => r.jurisdictionId === jurisdiction.id);
    if (stageFilter === 'all') return base;
    return base.filter((r) => r.stage === stageFilter);
  }, [trackerState.records, jurisdiction.id, showAllJurisdictions, stageFilter]);

  const draftDuplicates = useMemo(() => {
    if (!trackerState.draft.parkName.trim() || trackerState.draft.defectSummary.trim().length < 6) {
      return [];
    }
    return detectDuplicateRecords(trackerState.draft, trackerState.records);
  }, [trackerState.draft, trackerState.records]);

  const activeReviewRecord = useMemo(
    () =>
      trackerState.records.find((r) => r.recordId === selectedRecordId) ||
      visibleRecords[0] ||
      trackerState.records[0] ||
      null,
    [trackerState.records, visibleRecords, selectedRecordId]
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableSummary({
        jurisdictionId: jurisdiction.id,
        records: trackerState.records,
        sources: trackerState.sources,
        checkedChecklistIds: trackerState.checkedChecklistIds,
        referenceDate,
      }),
    [jurisdiction.id, trackerState.records, trackerState.sources, trackerState.checkedChecklistIds, referenceDate]
  );

  function persist(nextState, successText = '') {
    const result = saveTrackerState(nextState);
    if (!result.ok) {
      setAlertMessage({ type: result.code === 'EMERGENCY_REDIRECT' ? 'danger' : 'warn', text: result.error });
      return false;
    }
    setTrackerState(result.state);
    setStorageMode(result.storageMode);
    if (successText) setStatusMessage(successText);
    setAlertMessage(null);
    return true;
  }

  function handleTabKeyDown(event, currentIndex) {
    let targetIndex = null;
    if (event.key === 'ArrowRight') targetIndex = (currentIndex + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') targetIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') targetIndex = 0;
    if (event.key === 'End') targetIndex = TAB_KEYS.length - 1;
    if (targetIndex === null) return;
    event.preventDefault();
    const nextKey = TAB_KEYS[targetIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  }

  function handleJurisdictionChange(nextId) {
    setShowAllJurisdictions(false);
    setStageFilter('all');
    const parks = getParksForJurisdiction(nextId);
    const nextState = {
      ...trackerState,
      selectedJurisdictionId: nextId,
      draft: {
        ...trackerState.draft,
        jurisdictionId: nextId,
        parkId: parks.length === 1 ? parks[0].id : '',
        parkName: parks.length === 1 ? parks[0].name : '',
      },
    };
    persist(nextState, `Switched authority boundary to ${getJurisdictionById(nextId)?.shortLabel || nextId}.`);
  }

  function toggleChecklist(id) {
    const exists = trackerState.checkedChecklistIds.includes(id);
    const nextIds = exists
      ? trackerState.checkedChecklistIds.filter((item) => item !== id)
      : [...trackerState.checkedChecklistIds, id];
    persist({ ...trackerState, checkedChecklistIds: nextIds });
  }

  function updateDraftField(field, value) {
    setAllowDuplicate(false);
    setTrackerState((prev) => {
      const nextDraft = { ...prev.draft, [field]: value };
      if (field === 'parkId') {
        const match = parksForJurisdiction.find((p) => p.id === value);
        if (match) nextDraft.parkName = match.name;
      }
      return { ...prev, draft: nextDraft, hasUnsavedDraft: true };
    });
  }

  function handleSaveDraft() {
    persist(
      {
        ...trackerState,
        draft: { ...trackerState.draft, jurisdictionId: jurisdiction.id },
      },
      'Draft saved locally on this device.'
    );
  }

  function handleClearDraft() {
    setAllowDuplicate(false);
    setDraftRecovered(false);
    persist(
      {
        ...trackerState,
        draft: createEmptyDraft(jurisdiction.id),
        hasUnsavedDraft: false,
      },
      'Draft cleared.'
    );
  }

  function handleSubmitDefect(event) {
    event.preventDefault();
    setAlertMessage(null);
    try {
      const newRecord = createDefectRecord(
        {
          ...trackerState.draft,
          jurisdictionId: jurisdiction.id,
        },
        {
          existingRecords: trackerState.records,
          allowDuplicate,
          referenceDate,
        }
      );
      const nextState = {
        ...trackerState,
        records: [newRecord, ...trackerState.records],
        draft: createEmptyDraft(jurisdiction.id),
        hasUnsavedDraft: false,
      };
      if (persist(nextState, `Logged local defect ${newRecord.recordId} (user-entered note, not official status).`)) {
        setAllowDuplicate(false);
        setDraftRecovered(false);
        setSelectedRecordId(newRecord.recordId);
        setActiveTab('records');
      }
    } catch (err) {
      setAlertMessage({
        type: err.code === 'EMERGENCY_REDIRECT' ? 'danger' : 'warn',
        text: err.message,
      });
    }
  }

  function handleStageTransition(event) {
    event.preventDefault();
    if (!activeReviewRecord) return;
    const allowed = STAGE_TRANSITIONS[activeReviewRecord.stage] || [];
    const targetStage = allowed.includes(transitionStage) ? transitionStage : allowed[0];
    if (!targetStage) return;

    try {
      const updated = transitionAccountabilityStage(
        activeReviewRecord,
        {
          nextStage: targetStage,
          note: transitionNote,
          inspectionRef: refInput,
          workOrderRef: refInput,
          closureRef: refInput,
          authorityUnit: unitInput,
          verifiedByUnit: unitInput,
          scope: scopeInput || transitionNote,
          findings: transitionNote,
          checklistConfirmed: closureCheckText
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean),
        },
        { actorRole, referenceDate }
      );
      const nextRecords = trackerState.records.map((r) =>
        r.recordId === updated.recordId ? updated : r
      );
      if (
        persist(
          { ...trackerState, records: nextRecords },
          `Updated ${updated.recordId} to ${STAGE_META[updated.stage]?.label}.`
        )
      ) {
        setTransitionNote('');
        setRefInput('');
        setScopeInput('');
        setTransitionStage('');
      }
    } catch (err) {
      setAlertMessage({
        type: err.code === 'EMERGENCY_REDIRECT' ? 'danger' : 'warn',
        text: err.message,
      });
    }
  }

  function handleAddReviewerNote(event) {
    event.preventDefault();
    if (!activeReviewRecord) return;
    try {
      const updated = addReviewerNote(activeReviewRecord, {
        note: reviewNoteInput,
        actorRole,
        referenceDate,
      });
      const nextRecords = trackerState.records.map((r) =>
        r.recordId === updated.recordId ? updated : r
      );
      if (persist({ ...trackerState, records: nextRecords }, `Reviewer note recorded on ${updated.recordId}.`)) {
        setReviewNoteInput('');
      }
    } catch (err) {
      setAlertMessage({
        type: err.code === 'EMERGENCY_REDIRECT' ? 'danger' : 'warn',
        text: err.message,
      });
    }
  }

  function handleAmendSource(sourceId) {
    const target = trackerState.sources.find((s) => s.id === sourceId);
    if (!target) return;
    try {
      const amended = recordSourceAmendment(target, {
        nextStatus: sourceNextStatus,
        note: sourceReviewNote,
        actorRole,
        newLastVerifiedAt: sourceVerifyDate,
        referenceDate,
      });
      const nextSources = trackerState.sources.map((s) => (s.id === sourceId ? amended : s));
      if (persist({ ...trackerState, sources: nextSources }, `Recorded amendment ${amended.version} for ${amended.title}.`)) {
        setSourceReviewNote('');
      }
    } catch (err) {
      setAlertMessage({ type: 'warn', text: err.message });
    }
  }

  function handleRetryConnection() {
    setLoading(true);
    setTimeout(() => {
      setIsOnline(typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' ? navigator.onLine : true);
      setLoading(false);
      setStatusMessage('Connection status refreshed.');
    }, 150);
  }

  function handleResetWorkspace() {
    const resetState = clearTrackerState();
    setTrackerState(resetState);
    setStorageCorrupt(false);
    setDraftRecovered(false);
    setAllowDuplicate(false);
    setAlertMessage(null);
    setStatusMessage('Local tracker changes cleared; baseline demonstration records restored.');
  }

  const allowedNextStages = activeReviewRecord ? STAGE_TRANSITIONS[activeReviewRecord.stage] || [] : [];
  const effectiveNextStage = allowedNextStages.includes(transitionStage)
    ? transitionStage
    : allowedNextStages[0] || '';

  return (
    <main className={`psa-shell${trackerState.lowBandwidth ? ' is-low-bandwidth' : ''}`}>
      <div className="psa-topbar psa-no-print">
        <nav className="psa-links-row" aria-label="Related playground pages">
          <Link to="/learn">← Learn hub</Link>
          <span aria-hidden="true">·</span>
          <span>{t.companionLabel}</span>
          <Link to="/public-playground-equipment-safety-report">{t.companionReportLink}</Link>
          <span aria-hidden="true">·</span>
          <Link to="/park-equipment-repair">{t.companionBoardLink}</Link>
        </nav>

        <div className="psa-controls-row">
          <label className="psa-control-inline" htmlFor="psa-lang-select">
            {t.languageLabel}
            <select
              id="psa-lang-select"
              value={trackerState.language}
              onChange={(e) => persist({ ...trackerState, language: e.target.value })}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel}
                </option>
              ))}
            </select>
          </label>

          <label className="psa-control-inline" htmlFor="psa-role-select">
            {t.roleLabel}
            <select
              id="psa-role-select"
              value={actorRole}
              onChange={(e) => setActorRole(e.target.value)}
            >
              <option value="resident">{t.roleResident}</option>
              <option value="reviewer">{t.roleReviewer}</option>
            </select>
          </label>

          <label className="psa-control-inline">
            <input
              type="checkbox"
              checked={trackerState.plainLanguage}
              onChange={(e) => persist({ ...trackerState, plainLanguage: e.target.checked })}
            />
            {t.plainLanguageLabel}
          </label>

          <label className="psa-control-inline">
            <input
              type="checkbox"
              checked={trackerState.lowBandwidth}
              onChange={(e) => persist({ ...trackerState, lowBandwidth: e.target.checked })}
            />
            {t.lowBandwidthLabel}
          </label>
        </div>
      </div>

      <header className="psa-hero">
        <span className="psa-eyebrow">{t.eyebrow}</span>
        <h1>{t.title}</h1>
        <p>{t.subtitle}</p>
      </header>

      <aside className="psa-banner is-info" role="note">
        <strong>{t.nonAuthorityBannerTitle}</strong>
        <p>{t.nonAuthorityBannerBody}</p>
        <p>
          <strong>Child Safety:</strong> {CHILD_SAFETY_INSTRUCTION}
        </p>
        <p>
          <strong>Privacy:</strong> {PRIVACY_BOUNDARY_NOTICE}
        </p>
      </aside>

      {!isOnline && (
        <div className="psa-banner is-warn psa-no-print" role="status" aria-live="polite">
          <strong>Offline mode</strong>
          <p>{t.offlineBanner}</p>
          <button type="button" className="psa-btn is-secondary" onClick={handleRetryConnection}>
            {t.retryLabel}
          </button>
        </div>
      )}

      {storageMode === 'memory' && (
        <div className="psa-banner is-warn" role="status">
          <p>{t.storageMemoryNotice}</p>
        </div>
      )}

      {storageCorrupt && (
        <div className="psa-banner is-danger" role="alert">
          <p>{t.storageCorruptNotice}</p>
        </div>
      )}

      {draftRecovered && (
        <div className="psa-banner is-info psa-no-print" role="status">
          <p>{t.draftRecoveredNotice}</p>
        </div>
      )}

      {loading && (
        <div className="psa-banner is-info" role="status" aria-live="polite">
          <p>{t.loadingText}</p>
        </div>
      )}

      {alertMessage && (
        <div
          className={`psa-banner ${alertMessage.type === 'danger' ? 'is-danger' : 'is-warn'}`}
          role="alert"
        >
          <strong>{alertMessage.type === 'danger' ? 'Safety / Emergency Notice' : 'Action Needed'}</strong>
          <p>{alertMessage.text}</p>
        </div>
      )}

      {statusMessage && (
        <div className="psa-banner is-ok psa-no-print" role="status" aria-live="polite">
          <p>{statusMessage}</p>
        </div>
      )}

      <section className="psa-jurisdiction-bar" aria-label="Authority boundary selector">
        <label htmlFor="psa-jurisdiction-select">{t.jurisdictionLabel}</label>
        <select
          id="psa-jurisdiction-select"
          value={jurisdiction.id}
          onChange={(e) => handleJurisdictionChange(e.target.value)}
        >
          {JURISDICTIONS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
        <p className="psa-muted">
          <strong>{jurisdiction.authorityName}</strong> — {jurisdiction.boundaryRule}
        </p>
        <p className="psa-muted">{t.jurisdictionWarning}</p>
      </section>

      <div className="psa-tablist psa-no-print" role="tablist" aria-label="Tracker sections">
        {TAB_KEYS.map((key, idx) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[key] = el;
            }}
            id={`psa-tab-${key}`}
            type="button"
            role="tab"
            className="psa-tab"
            aria-selected={activeTab === key}
            aria-controls={`psa-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            onClick={() => setActiveTab(key)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {t.tabs[key]}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW & GUIDE */}
      {activeTab === 'overview' && (
        <div id="psa-panel-overview" role="tabpanel" aria-labelledby="psa-tab-overview">
          <section className="psa-panel">
            <h2>Accountability snapshot for {jurisdiction.shortLabel}</h2>
            <div className="psa-stats-grid">
              <div className="psa-stat">
                <strong>{boundaryInfo.matchingCount}</strong>
                <span>Records in this authority</span>
              </div>
              <div className="psa-stat">
                <strong>{scopedSources.length}</strong>
                <span>Scoped sources</span>
              </div>
              <div className="psa-stat">
                <strong>{flaggedSources.length}</strong>
                <span>Sources flagged for review</span>
              </div>
              <div className="psa-stat">
                <strong>
                  {checklistProgress.requiredDone}/{checklistProgress.requiredTotal}
                </strong>
                <span>Required checks done</span>
              </div>
            </div>
            <p className="psa-muted">{jurisdiction.inspectionRegisterNote}</p>
            <p className="psa-muted">
              Official starting portal:{' '}
              <a href={jurisdiction.officialPortalUrl} target="_blank" rel="noreferrer noopener">
                {jurisdiction.officialPortalUrl}
              </a>
            </p>
          </section>

          <section className="psa-panel">
            <h2>Plain-language accountability steps</h2>
            <ol className="psa-step-list">
              {CITIZEN_WORKFLOW_STEPS.map((item) => (
                <li key={item.step} className="psa-step">
                  <span className="psa-step-num" aria-hidden="true">
                    {item.step}
                  </span>
                  <div>
                    <h3>{item.title}</h3>
                    <p className="psa-muted">{item.plainDetail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="psa-panel">
            <h2>{t.checklistProgress} — {jurisdiction.shortLabel}</h2>
            <p className="psa-muted">
              Strictly scoped to <strong>{jurisdiction.authorityName}</strong>. Rules from other authorities are excluded.
            </p>
            <div className="psa-progress-wrap">
              <div className="psa-progress-copy">
                <span>
                  {checklistProgress.requiredDone}/{checklistProgress.requiredTotal} {t.requiredTag} ·{' '}
                  {checklistProgress.optionalDone}/{checklistProgress.optionalTotal} {t.optionalTag}
                </span>
                <strong>{checklistProgress.percent}%</strong>
              </div>
              <div
                className="psa-progress-track"
                role="progressbar"
                aria-label={t.checklistProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={checklistProgress.percent}
              >
                <span className="psa-progress-fill" style={{ width: `${checklistProgress.percent}%` }} />
              </div>
            </div>
            <div className="psa-checklist">
              {checklistItems.map((item) => {
                const checked = trackerState.checkedChecklistIds.includes(item.id);
                return (
                  <label key={item.id} className="psa-check-item">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleChecklist(item.id)}
                    />
                    <div>
                      <strong>{item.label}</strong>{' '}
                      <span className={`psa-badge ${item.required ? 'is-incomplete' : ''}`}>
                        {item.required ? t.requiredTag : t.optionalTag}
                      </span>
                      {trackerState.plainLanguage && (
                        <div className="psa-muted">{item.plainTip}</div>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          </section>

          <section className="psa-panel">
            <h2>{t.glossaryHeading}</h2>
            <div className="psa-glossary-grid">
              {OFFICIAL_TERMS_GLOSSARY.map((entry) => (
                <article key={entry.term} className="psa-card">
                  <h3>{entry.term}</h3>
                  <p className="psa-muted">{entry.plain}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: INSPECTIONS & WORK ORDERS */}
      {activeTab === 'records' && (
        <div id="psa-panel-records" role="tabpanel" aria-labelledby="psa-tab-records">
          <section className="psa-panel">
            <h2>Inspection records, repair work orders &amp; closure evidence</h2>
            <div className="psa-controls-row psa-no-print" style={{ marginBottom: 12 }}>
              <label className="psa-control-inline" htmlFor="psa-stage-filter">
                Stage filter
                <select
                  id="psa-stage-filter"
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value)}
                >
                  <option value="all">All stages</option>
                  {Object.values(ACCOUNTABILITY_STAGES).map((stage) => (
                    <option key={stage} value={stage}>
                      {STAGE_META[stage].label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="psa-control-inline">
                <input
                  type="checkbox"
                  checked={showAllJurisdictions}
                  onChange={(e) => setShowAllJurisdictions(e.target.checked)}
                />
                Compare all authorities (keep rules separated)
              </label>
            </div>

            {showAllJurisdictions && boundaryInfo.hasMixedAuthorities && (
              <div className="psa-banner is-warn" role="note">
                <strong>Mixed authority view</strong>
                <p>
                  Records from multiple authorities are displayed side by side. Never apply one authority’s repair process to another park owner.
                </p>
              </div>
            )}

            {!visibleRecords.length ? (
              <div className="psa-empty">{t.noRecordsEmpty}</div>
            ) : (
              <div className="psa-card-list">
                {visibleRecords.map((rec) => {
                  const stageMeta = STAGE_META[rec.stage];
                  const recJurisdiction = getJurisdictionById(rec.jurisdictionId);
                  return (
                    <article key={rec.recordId} className="psa-card">
                      <div className="psa-card-header">
                        <div>
                          <h3>
                            {rec.recordId} — {rec.parkName}
                          </h3>
                          <p className="psa-muted">
                            {recJurisdiction?.shortLabel || rec.jurisdictionId} · {getEquipmentLabel(rec.equipmentCategory)} · Observed {rec.observedDate}
                          </p>
                        </div>
                        <div className="psa-badge-row">
                          <span className={`psa-badge is-${rec.stage}`}>
                            {trackerState.plainLanguage ? stageMeta.plainLabel : stageMeta.label}
                          </span>
                          <span className={`psa-badge is-${rec.origin}`}>
                            {t.originBadges[rec.origin] || rec.origin}
                          </span>
                        </div>
                      </div>

                      <p>{rec.defectSummary}</p>
                      {rec.landmark && <p className="psa-muted">Landmark: {rec.landmark}</p>}
                      <p className="psa-muted">
                        Safety isolation noted: <strong>{rec.safetyIsolated ? 'Yes' : 'Not confirmed'}</strong>
                      </p>

                      {rec.inspectionRecord && (
                        <div className="psa-banner is-info">
                          <strong>Inspection Record: {rec.inspectionRecord.inspectionRef}</strong>
                          <p>
                            {rec.inspectionRecord.inspectedDate} · {rec.inspectionRecord.authorityUnit}
                          </p>
                          <p>{rec.inspectionRecord.findings}</p>
                        </div>
                      )}

                      {rec.workOrder && (
                        <div className="psa-banner is-info">
                          <strong>Repair Work Order: {rec.workOrder.workOrderRef}</strong>
                          <p>
                            {rec.workOrder.issuedDate} · {rec.workOrder.contractorLabel}
                          </p>
                          <p>{rec.workOrder.scope}</p>
                        </div>
                      )}

                      {rec.closureEvidence && (
                        <div className="psa-banner is-ok">
                          <strong>Closure Evidence: {rec.closureEvidence.closureRef}</strong>
                          <p>
                            {rec.closureEvidence.closedDate} · {rec.closureEvidence.verifiedByUnit}
                          </p>
                          <p>{rec.closureEvidence.notes}</p>
                        </div>
                      )}

                      {rec.reviewerNotes?.length > 0 && (
                        <div className="psa-muted" style={{ marginTop: 8 }}>
                          <strong>Local reviewer notes ({rec.reviewerNotes.length}):</strong>
                          {rec.reviewerNotes.map((rn) => (
                            <p key={rn.id} style={{ margin: '3px 0' }}>
                              {rn.timestamp.slice(0, 10)}: {rn.note}
                            </p>
                          ))}
                        </div>
                      )}

                      <details style={{ marginTop: 8 }}>
                        <summary>Audit trail ({rec.auditTrail?.length || 0} entries)</summary>
                        <div className="psa-timeline">
                          {(rec.auditTrail || []).map((entry) => (
                            <div key={entry.id} className="psa-timeline-item">
                              <strong>{entry.timestamp.slice(0, 10)}</strong> · {entry.actorRole} · {entry.action}
                              {entry.toStage ? ` → ${STAGE_META[entry.toStage]?.label || entry.toStage}` : ''}
                              <div className="psa-muted">{entry.note}</div>
                            </div>
                          ))}
                        </div>
                      </details>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: REPORT / DRAFT */}
      {activeTab === 'report' && (
        <div id="psa-panel-report" role="tabpanel" aria-labelledby="psa-tab-report">
          <section className="psa-panel">
            <h2>Log a local playground defect draft</h2>
            <p className="psa-muted">
              This form saves ONLY on your device. It does not file an official complaint or upload photos.
            </p>

            {draftDuplicates.length > 0 && (
              <div className="psa-banner is-warn" role="alert">
                <strong>{t.duplicateWarningTitle}</strong>
                <p>
                  Similar record: <strong>{draftDuplicates[0].recordId}</strong> ({draftDuplicates[0].observedDate}) —{' '}
                  {draftDuplicates[0].defectSummary}
                </p>
                <label className="psa-control-inline">
                  <input
                    type="checkbox"
                    checked={allowDuplicate}
                    onChange={(e) => setAllowDuplicate(e.target.checked)}
                  />
                  {t.duplicateOverrideLabel}
                </label>
              </div>
            )}

            <form onSubmit={handleSubmitDefect} className="psa-grid-2">
              {parksForJurisdiction.length > 0 && (
                <label className="psa-field" htmlFor="psa-park-select">
                  Mapped directory park ({jurisdiction.shortLabel})
                  <select
                    id="psa-park-select"
                    value={trackerState.draft.parkId}
                    onChange={(e) => updateDraftField('parkId', e.target.value)}
                  >
                    <option value="">Other park in {jurisdiction.shortLabel}</option>
                    {parksForJurisdiction.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="psa-field" htmlFor="psa-park-name">
                Park or playground name *
                <input
                  id="psa-park-name"
                  type="text"
                  maxLength={120}
                  value={trackerState.draft.parkName}
                  onChange={(e) => updateDraftField('parkName', e.target.value)}
                  placeholder="Enter public park name"
                />
              </label>

              <label className="psa-field" htmlFor="psa-equipment-cat">
                Equipment category *
                <select
                  id="psa-equipment-cat"
                  value={trackerState.draft.equipmentCategory}
                  onChange={(e) => updateDraftField('equipmentCategory', e.target.value)}
                >
                  {EQUIPMENT_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="psa-field" htmlFor="psa-observed-date">
                Date observed (YYYY-MM-DD) *
                <input
                  id="psa-observed-date"
                  type="date"
                  value={trackerState.draft.observedDate}
                  onChange={(e) => updateDraftField('observedDate', e.target.value)}
                />
              </label>

              <label className="psa-field" htmlFor="psa-landmark">
                Public landmark (optional)
                <input
                  id="psa-landmark"
                  type="text"
                  maxLength={160}
                  value={trackerState.draft.landmark}
                  onChange={(e) => updateDraftField('landmark', e.target.value)}
                  placeholder="e.g., North-east corner near walking loop"
                />
              </label>

              <label className="psa-field" htmlFor="psa-defect-summary" style={{ gridColumn: '1 / -1' }}>
                Visible defect summary (minimum 10 characters, zero personal data) *
                <textarea
                  id="psa-defect-summary"
                  maxLength={280}
                  value={trackerState.draft.defectSummary}
                  onChange={(e) => updateDraftField('defectSummary', e.target.value)}
                  placeholder="Describe only the equipment part and visible hazard. Do not include names, phone numbers, IDs, or photos."
                />
              </label>

              <label className="psa-control-inline" style={{ gridColumn: '1 / -1' }}>
                <input
                  type="checkbox"
                  checked={trackerState.draft.safetyIsolated}
                  onChange={(e) => updateDraftField('safetyIsolated', e.target.checked)}
                />
                Warning tape or temporary isolation is already visible at this site
              </label>

              <div className="psa-actions" style={{ gridColumn: '1 / -1' }}>
                <button type="submit" className="psa-btn">
                  {t.submitDraftButton}
                </button>
                <button type="button" className="psa-btn is-secondary" onClick={handleSaveDraft}>
                  {t.saveDraftButton}
                </button>
                <button type="button" className="psa-btn is-secondary" onClick={handleClearDraft}>
                  {t.clearDraftButton}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 4: SOURCES & CHANGES */}
      {activeTab === 'sources' && (
        <div id="psa-panel-sources" role="tabpanel" aria-labelledby="psa-tab-sources">
          <section className="psa-panel">
            <h2>Authoritative sources, freshness &amp; amendment history</h2>
            <p className="psa-muted">
              Reference date: <strong>{referenceDate}</strong>. Superseded, stale, conflicting, incomplete, and unavailable sources stay visible with explicit review flags rather than being silently overwritten.
            </p>
            <div className="psa-card-list">
              {evaluatedSources.map((src) => (
                <article key={src.id} className="psa-card">
                  <div className="psa-card-header">
                    <div>
                      <h3>
                        {src.title} (v{src.version})
                      </h3>
                      <p className="psa-muted">
                        {src.issuingAuthority} · Boundary: {getJurisdictionById(src.jurisdictionId)?.shortLabel || src.jurisdictionId}
                      </p>
                    </div>
                    <div className="psa-badge-row">
                      <span className={`psa-badge is-${src.health.effectiveStatus}`}>
                        {src.health.effectiveStatus}
                      </span>
                      <span className="psa-badge is-official_source_reference">
                        {src.jurisdictionLevel}
                      </span>
                    </div>
                  </div>

                  <p>{trackerState.plainLanguage ? src.plainSummary : src.summary}</p>
                  <p className="psa-muted">
                    Source:{' '}
                    {src.health.urlSafe ? (
                      <a href={src.sourceUrl} target="_blank" rel="noreferrer noopener">
                        {src.sourceUrl}
                      </a>
                    ) : (
                      'Invalid or non-official URL blocked'
                    )}{' '}
                    · Effective: {src.effectiveDate || 'Missing'} · Last verified:{' '}
                    {src.lastVerifiedAt || 'Missing'}
                    {src.health.ageDays !== null ? ` (${src.health.ageDays}d ago)` : ''}
                  </p>

                  {src.reviewFlag && (
                    <div className="psa-banner is-warn">
                      <strong>Flagged for review</strong>
                      <p>{src.reviewFlag}</p>
                    </div>
                  )}

                  {src.amendmentHistory?.length > 0 && (
                    <details>
                      <summary>Amendment history ({src.amendmentHistory.length})</summary>
                      <div className="psa-timeline">
                        {src.amendmentHistory.map((hist, i) => (
                          <div key={`${src.id}-h-${i}`} className="psa-timeline-item">
                            <strong>v{hist.version}</strong> ({hist.date}) — {hist.status}: {hist.note}
                          </div>
                        ))}
                      </div>
                    </details>
                  )}

                  {actorRole === 'reviewer' && (
                    <div className="psa-grid-2 psa-no-print" style={{ marginTop: 12 }}>
                      <label className="psa-field" htmlFor={`src-status-${src.id}`}>
                        New status
                        <select
                          id={`src-status-${src.id}`}
                          value={sourceNextStatus}
                          onChange={(e) => setSourceNextStatus(e.target.value)}
                        >
                          {Object.values(VERIFICATION_STATUSES).map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="psa-field" htmlFor={`src-date-${src.id}`}>
                        Last-verified date
                        <input
                          id={`src-date-${src.id}`}
                          type="date"
                          value={sourceVerifyDate}
                          onChange={(e) => setSourceVerifyDate(e.target.value)}
                        />
                      </label>
                      <label className="psa-field" htmlFor={`src-note-${src.id}`} style={{ gridColumn: '1 / -1' }}>
                        Amendment note
                        <input
                          id={`src-note-${src.id}`}
                          type="text"
                          value={sourceReviewNote}
                          onChange={(e) => setSourceReviewNote(e.target.value)}
                          placeholder="Reason for verification or status flag"
                        />
                      </label>
                      <button
                        type="button"
                        className="psa-btn is-secondary"
                        onClick={() => handleAmendSource(src.id)}
                      >
                        Append amendment
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: REVIEW QUEUE */}
      {activeTab === 'review' && (
        <div id="psa-panel-review" role="tabpanel" aria-labelledby="psa-tab-review">
          <section className="psa-panel">
            <h2>Review controls &amp; auditable stage transitions</h2>
            {actorRole !== 'reviewer' && (
              <div className="psa-banner is-info">
                <p>{t.reviewerOnlyHint}</p>
              </div>
            )}

            <label className="psa-field" htmlFor="psa-review-record-select" style={{ maxWidth: 540 }}>
              Select record to review
              <select
                id="psa-review-record-select"
                value={activeReviewRecord?.recordId || ''}
                onChange={(e) => {
                  setSelectedRecordId(e.target.value);
                  setTransitionStage('');
                }}
              >
                {trackerState.records.map((rec) => (
                  <option key={rec.recordId} value={rec.recordId}>
                    {rec.recordId} — {rec.parkName} ({STAGE_META[rec.stage]?.label})
                  </option>
                ))}
              </select>
            </label>

            {activeReviewRecord && (
              <div className="psa-grid-2" style={{ marginTop: 14 }}>
                <form onSubmit={handleStageTransition} className="psa-card">
                  <h3>Advance accountability stage</h3>
                  <p className="psa-muted">
                    Current stage: <strong>{STAGE_META[activeReviewRecord.stage]?.label}</strong>
                  </p>
                  {allowedNextStages.length === 0 ? (
                    <p className="psa-muted">This record is closed with evidence (terminal state).</p>
                  ) : (
                    <>
                      <label className="psa-field" htmlFor="psa-next-stage">
                        Next stage
                        <select
                          id="psa-next-stage"
                          value={effectiveNextStage}
                          onChange={(e) => setTransitionStage(e.target.value)}
                        >
                          {allowedNextStages.map((st) => (
                            <option key={st} value={st}>
                              {STAGE_META[st].label}
                            </option>
                          ))}
                        </select>
                      </label>

                      {STAGE_META[effectiveNextStage]?.requiresOfficialRef && (
                        <>
                          <label className="psa-field" htmlFor="psa-ref-id" style={{ marginTop: 8 }}>
                            Reference ID (Inspection / Work Order / Closure)
                            <input
                              id="psa-ref-id"
                              type="text"
                              value={refInput}
                              onChange={(e) => setRefInput(e.target.value)}
                              placeholder="e.g., INSP-2026-044"
                            />
                          </label>
                          <label className="psa-field" htmlFor="psa-unit-input" style={{ marginTop: 8 }}>
                            Authority unit
                            <input
                              id="psa-unit-input"
                              type="text"
                              value={unitInput}
                              onChange={(e) => setUnitInput(e.target.value)}
                              placeholder="e.g., Municipal Parks Engineering"
                            />
                          </label>
                        </>
                      )}

                      {effectiveNextStage === ACCOUNTABILITY_STAGES.WORK_ORDER_ISSUED && (
                        <label className="psa-field" htmlFor="psa-scope-input" style={{ marginTop: 8 }}>
                          Repair scope
                          <input
                            id="psa-scope-input"
                            type="text"
                            value={scopeInput}
                            onChange={(e) => setScopeInput(e.target.value)}
                            placeholder="Describe equipment repair work"
                          />
                        </label>
                      )}

                      {effectiveNextStage === ACCOUNTABILITY_STAGES.CLOSED_WITH_EVIDENCE && (
                        <label className="psa-field" htmlFor="psa-closure-checks" style={{ marginTop: 8 }}>
                          Closure evidence checks (one per line)
                          <textarea
                            id="psa-closure-checks"
                            value={closureCheckText}
                            onChange={(e) => setClosureCheckText(e.target.value)}
                          />
                        </label>
                      )}

                      <label className="psa-field" htmlFor="psa-transition-note" style={{ marginTop: 8 }}>
                        Factual note (zero personal data)
                        <textarea
                          id="psa-transition-note"
                          value={transitionNote}
                          onChange={(e) => setTransitionNote(e.target.value)}
                          placeholder="Document inspection finding, cordon status, or repair confirmation"
                        />
                      </label>

                      <div className="psa-actions">
                        <button type="submit" className="psa-btn">
                          Record stage transition
                        </button>
                      </div>
                    </>
                  )}
                </form>

                <form onSubmit={handleAddReviewerNote} className="psa-card">
                  <h3>Add local reviewer note</h3>
                  <p className="psa-muted">
                    Reviewer notes are append-only in the audit trail and never overwrite official source data.
                  </p>
                  <label className="psa-field" htmlFor="psa-reviewer-note">
                    Reviewer note
                    <textarea
                      id="psa-reviewer-note"
                      value={reviewNoteInput}
                      onChange={(e) => setReviewNoteInput(e.target.value)}
                      placeholder="Add verification note, conflict observation, or follow-up reminder"
                    />
                  </label>
                  <div className="psa-actions">
                    <button type="submit" className="psa-btn is-secondary">
                      Append reviewer note
                    </button>
                  </div>
                </form>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 6: SUMMARY & PRINT */}
      {activeTab === 'summary' && (
        <div id="psa-panel-summary" role="tabpanel" aria-labelledby="psa-tab-summary">
          <section className="psa-panel">
            <h2>Printable accountability summary (redacted)</h2>
            <p className="psa-muted">
              Scoped strictly to <strong>{jurisdiction.label}</strong>. All exports redact accidental sensitive patterns before saving.
            </p>
            <pre className="psa-summary-pre">{printableSummary}</pre>
            <div className="psa-actions psa-no-print">
              <button
                type="button"
                className="psa-btn"
                onClick={() => typeof window !== 'undefined' && window.print?.()}
              >
                {t.printButton}
              </button>
              <button
                type="button"
                className="psa-btn is-secondary"
                onClick={() =>
                  triggerDownload(
                    'playground-accountability-summary.txt',
                    printableSummary,
                    'text/plain;charset=utf-8'
                  )
                }
              >
                {t.exportTextButton}
              </button>
              <button
                type="button"
                className="psa-btn is-secondary"
                onClick={() =>
                  triggerDownload(
                    'playground-accountability-export.json',
                    exportRedactedJson(trackerState),
                    'application/json;charset=utf-8'
                  )
                }
              >
                {t.exportButton}
              </button>
              <button type="button" className="psa-btn is-danger" onClick={handleResetWorkspace}>
                {t.clearButton}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
