/**
 * @file SchoolRecognitionExplorer.jsx
 * @description Main accessible workspace for the Public Government School
 * Recognition Renewal and Inspection Record Version Explorer (#5620).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { getCurrentActor, subscribeActor } from '../../services/accessControl.js';
import { sanitizeErrorMessage } from '../../services/asyncRetryPolicyService.js';
import {
  AUTHORITIES,
  DOCUMENTS,
  EDITORIAL_REVIEW_QUEUE,
  FACILITIES,
  JURISDICTIONS,
  MODULE_META,
  STATUSES,
  USER_OBSERVATIONS,
} from './catalog.js';
import {
  buildLookupMaps,
  buildTimelineView,
  enrichDocuments,
  applyEditorialDecision,
} from './engine.js';
import { applyDocumentIngestion } from './ingestion.js';
import { canPerformEditorialReview, redactSensitiveText } from './privacy.js';
import {
  DATA_ORIGINS,
  EDITORIAL_STATES,
  EDITORIAL_TRIGGERS,
  SOURCE_LAYERS,
  validateUserObservation,
} from './schemas.js';
import {
  clearLocalExplorerData,
  createEmptyLocalState,
  loadLocalExplorerState,
  saveLocalExplorerState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  CompareExportPanel,
  IngestionPanel,
  ObservationsReviewPanel,
  OverviewPanel,
  TimelineExplorerPanel,
} from './ExplorerPanels.jsx';
import './explorer.css';

const TAB_KEYS = Object.freeze(['overview', 'explorer', 'compare', 'ingest', 'review']);

const INITIAL_FILTERS = Object.freeze({
  search: '',
  stateName: '',
  districtName: '',
  blockOrZoneName: '',
  authorityId: '',
  facilityId: '',
  documentType: '',
  recordScope: 'all',
  dataState: '',
  statusCode: '',
});

export default function SchoolRecognitionExplorer() {
  const [initialLoaded] = useState(() => loadLocalExplorerState());
  const [localState, setLocalState] = useState(initialLoaded.state);
  const [sessionOnly, setSessionOnly] = useState(initialLoaded.state.sessionOnly);
  const [storageNotice, setStorageNotice] = useState(() =>
    initialLoaded.recoveredFromCorruption
      ? 'Previous saved browser data appeared corrupted and was safely reset.'
      : '',
  );

  const [language, setLanguage] = useState('en');
  const [plainLanguage, setPlainLanguage] = useState(true);
  const [printMode, setPrintMode] = useState(false);
  const [activeTab, setActiveTab] = useState('explorer');
  const [announcement, setAnnouncement] = useState('');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [docAId, setDocAId] = useState('doc-mh-rec-v2');
  const [docBId, setDocBId] = useState('doc-mh-rec-v3');
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteStepConfirmed, setDeleteStepConfirmed] = useState(false);

  const [actor, setActor] = useState(() => getCurrentActor());
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? !navigator.onLine
      : false,
  );

  const tabRefs = useRef([]);

  useEffect(() => {
    const unsubscribe = subscribeActor(() => {
      setActor(getCurrentActor());
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const copy = UI_COPY[language] || UI_COPY.en;
  const isAdmin = canPerformEditorialReview(actor);

  const persist = (nextLocal, nextSessionOnly = sessionOnly) => {
    setLocalState(nextLocal);
    const result = saveLocalExplorerState(nextLocal, { sessionOnly: nextSessionOnly });
    if (!result.ok && result.error) {
      setStorageNotice(sanitizeErrorMessage(result.error));
    }
  };

  // Merge bundled reference records with locally ingested preview additions (immutably).
  const allDocuments = useMemo(() => {
    if (localState.ingestedDocuments.length === 0) return [...DOCUMENTS];
    const seen = new Set(localState.ingestedDocuments.map((d) => d.id));
    return [...DOCUMENTS.filter((d) => !seen.has(d.id)), ...localState.ingestedDocuments];
  }, [localState.ingestedDocuments]);

  const allStatuses = useMemo(() => {
    if (localState.ingestedStatuses.length === 0) return [...STATUSES];
    const seen = new Set(localState.ingestedStatuses.map((s) => s.id));
    return [...STATUSES.filter((s) => !seen.has(s.id)), ...localState.ingestedStatuses];
  }, [localState.ingestedStatuses]);

  const allObservations = useMemo(
    () => [...localState.userObservations, ...USER_OBSERVATIONS],
    [localState.userObservations],
  );

  const allEditorialQueue = useMemo(() => {
    const combined = [...localState.editorialQueueAdditions, ...EDITORIAL_REVIEW_QUEUE];
    return combined.map((item) => {
      const override = localState.editorialDecisions[item.id];
      return override ? { ...item, ...override } : item;
    });
  }, [localState.editorialQueueAdditions, localState.editorialDecisions]);

  const maps = useMemo(
    () => buildLookupMaps({ jurisdictions: JURISDICTIONS, authorities: AUTHORITIES, facilities: FACILITIES }),
    [],
  );

  const enrichedDocuments = useMemo(
    () => enrichDocuments(allDocuments, maps, MODULE_META.referenceDate),
    [allDocuments, maps],
  );

  const timelineView = useMemo(
    () =>
      buildTimelineView({
        documents: allDocuments,
        userObservations: allObservations,
        jurisdictions: JURISDICTIONS,
        authorities: AUTHORITIES,
        facilities: FACILITIES,
        filters,
        referenceDate: MODULE_META.referenceDate,
      }),
    [allDocuments, allObservations, filters],
  );

  const announce = (msg) => setAnnouncement(msg);

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleSelectForComparison = (documentId) => {
    const doc = enrichedDocuments.find((d) => d.id === documentId);
    setDocBId(documentId);
    if (doc?.previousVersionId) {
      setDocAId(doc.previousVersionId);
    } else if (doc?.supersedesId) {
      setDocAId(doc.supersedesId);
    } else {
      const sibling = enrichedDocuments.find(
        (d) => d.facilityId === doc?.facilityId && d.id !== documentId,
      );
      if (sibling) setDocAId(sibling.id);
    }
    setActiveTab('compare');
    announce(`Opened version comparison for ${documentId}.`);
  };

  const handleApplyIngestion = (rawPayload) => {
    const baseState = {
      documents: allDocuments,
      statuses: allStatuses,
      editorialQueue: allEditorialQueue,
      ingestionLog: localState.ingestionLog,
    };
    const { evaluation, nextState } = applyDocumentIngestion(baseState, rawPayload, {
      facilities: FACILITIES,
      authorities: AUTHORITIES,
      jurisdictions: JURISDICTIONS,
      referenceDate: MODULE_META.referenceDate,
    });

    const addedQueue = nextState.editorialQueue.filter(
      (item) => !allEditorialQueue.some((existing) => existing.id === item.id),
    );

    const updatedLocal = {
      ...localState,
      ingestedDocuments: nextState.documents.filter(
        (doc) =>
          doc.dataOrigin === DATA_ORIGINS.LOCAL_INGESTED_PREVIEW ||
          DOCUMENTS.some((orig) => orig.id === doc.id && (orig.isCurrent !== doc.isCurrent || orig.explicitState !== doc.explicitState)),
      ),
      ingestedStatuses: nextState.statuses.filter(
        (st) => !STATUSES.some((orig) => orig.id === st.id && orig.isCurrent === st.isCurrent && orig.explicitState === st.explicitState),
      ),
      editorialQueueAdditions: [...addedQueue, ...localState.editorialQueueAdditions],
      ingestionLog: nextState.ingestionLog,
    };

    persist(updatedLocal);
    announce(`Applied ingestion update: ${evaluation.action}.`);
  };

  const handleSubmitObservation = ({
    facilityId,
    observationType,
    summary,
    referenceUrl,
    sensitiveContentRedacted,
    sensitiveReasons = [],
    legalReasons = [],
  }) => {
    const validation = validateUserObservation({ facilityId, observationType, summary, referenceUrl });
    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }

    const facility = FACILITIES.find((f) => f.id === facilityId);
    const nowIso = new Date().toISOString();
    const obsId = `obs-local-${Date.now()}`;
    const cleanSummary = redactSensitiveText(summary, { max: 1200 });
    const needsEditorial =
      observationType === 'legal_ambiguity' ||
      observationType === 'conflicting_notice_board' ||
      sensitiveContentRedacted ||
      legalReasons.length > 0;

    const newObs = {
      id: obsId,
      facilityId,
      jurisdictionId: facility?.jurisdictionId || '',
      authorityId: facility?.authorityId || '',
      sourceLayer: SOURCE_LAYERS.USER_OBSERVATION,
      dataOrigin: DATA_ORIGINS.USER_SUBMITTED,
      verifiedByAuthority: false,
      observationType,
      submittedAt: nowIso,
      summary: cleanSummary,
      referenceUrl: referenceUrl || '',
      sensitiveContentRedacted: Boolean(sensitiveContentRedacted),
      editorialStatus: needsEditorial ? EDITORIAL_STATES.PENDING_REVIEW : EDITORIAL_STATES.IN_REVIEW,
    };

    const extraQueue = [];
    if (legalReasons.length > 0 || observationType === 'legal_ambiguity') {
      extraQueue.push({
        id: `edr-obs-${obsId}-legal`,
        trigger: EDITORIAL_TRIGGERS.LEGAL_AMBIGUITY,
        targetEntityType: 'user_observation',
        targetId: obsId,
        facilityId,
        jurisdictionId: facility?.jurisdictionId || '',
        authorityId: facility?.authorityId || '',
        title: `User observation flagged for legal ambiguity (${facility?.maskedCode || facilityId})`,
        reason: legalReasons.join('; ') || 'Submitted under legal ambiguity category.',
        status: EDITORIAL_STATES.ESCALATED,
        createdAt: nowIso,
        reviewedBy: null,
        reviewedAt: null,
        rationale: '',
      });
    } else if (sensitiveContentRedacted) {
      extraQueue.push({
        id: `edr-obs-${obsId}-sens`,
        trigger: EDITORIAL_TRIGGERS.SENSITIVE_CONTENT,
        targetEntityType: 'user_observation',
        targetId: obsId,
        facilityId,
        jurisdictionId: facility?.jurisdictionId || '',
        authorityId: facility?.authorityId || '',
        title: `Redacted user observation (${facility?.maskedCode || facilityId})`,
        reason: sensitiveReasons.join('; ') || 'Sensitive tokens were redacted before saving.',
        status: EDITORIAL_STATES.PENDING_REVIEW,
        createdAt: nowIso,
        reviewedBy: null,
        reviewedAt: null,
        rationale: '',
      });
    } else if (observationType === 'conflicting_notice_board') {
      extraQueue.push({
        id: `edr-obs-${obsId}-flag`,
        trigger: EDITORIAL_TRIGGERS.USER_FLAG,
        targetEntityType: 'user_observation',
        targetId: obsId,
        facilityId,
        jurisdictionId: facility?.jurisdictionId || '',
        authorityId: facility?.authorityId || '',
        title: `Community conflict flag (${facility?.maskedCode || facilityId})`,
        reason: 'Observation reports discrepancy between local notice board and portal record.',
        status: EDITORIAL_STATES.PENDING_REVIEW,
        createdAt: nowIso,
        reviewedBy: null,
        reviewedAt: null,
        rationale: '',
      });
    }

    persist({
      ...localState,
      userObservations: [newObs, ...localState.userObservations],
      editorialQueueAdditions: [...extraQueue, ...localState.editorialQueueAdditions],
    });
    announce('Saved separate unverified user observation.');
    return { ok: true };
  };

  const handleEditorialDecision = ({ item, nextStatus, rationale }) => {
    const result = applyEditorialDecision({ item, nextStatus, rationale, actor });
    if (!result.ok) return result;

    persist({
      ...localState,
      editorialDecisions: {
        ...localState.editorialDecisions,
        [item.id]: {
          status: result.updatedItem.status,
          rationale: result.updatedItem.rationale,
          reviewedBy: result.updatedItem.reviewedBy,
          reviewedAt: result.updatedItem.reviewedAt,
        },
      },
      editorialAuditLog: [result.auditEntry, ...localState.editorialAuditLog],
    });
    announce(`Editorial decision recorded for ${item.id}.`);
    return { ok: true };
  };

  const handleToggleSessionOnly = (checked) => {
    setSessionOnly(checked);
    persist({ ...localState, sessionOnly: checked }, checked);
    announce(checked ? 'Session-only mode enabled. Data stays in memory only.' : 'Local browser storage enabled.');
  };

  const handleConfirmDeleteLocal = () => {
    clearLocalExplorerData();
    const fresh = createEmptyLocalState();
    setLocalState(fresh);
    setSessionOnly(false);
    setShowDeleteDialog(false);
    setDeleteStepConfirmed(false);
    setStorageNotice('All locally saved explorer observations, previews, and review decisions have been deleted.');
    announce('Deleted all saved local explorer data.');
  };

  return (
    <div className={`sre-workspace${printMode ? ' sre-print-mode' : ''}`}>
      <a href="#sre-main-content" className="sre-skip-link">
        {copy.skipLink}
      </a>

      <div className="sre-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'School Recognition Version Explorer' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="sre-toolbar sre-no-print">
            <div className="sre-control-group">
              <label htmlFor="sre-lang-select">{copy.languageLabel}</label>
              <select
                id="sre-lang-select"
                className="sre-select sre-select--inline"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeLabel}
                  </option>
                ))}
              </select>
            </div>

            <label className="sre-control-group">
              <input
                type="checkbox"
                checked={plainLanguage}
                onChange={(e) => setPlainLanguage(e.target.checked)}
              />
              <span>{plainLanguage ? copy.plainToggleLabel : copy.detailedToggleLabel}</span>
            </label>

            <label className="sre-control-group">
              <input
                type="checkbox"
                checked={sessionOnly}
                onChange={(e) => handleToggleSessionOnly(e.target.checked)}
              />
              <span>{copy.sessionOnlyLabel}</span>
            </label>

            <button
              type="button"
              className="sre-btn sre-btn--sm"
              onClick={() => setPrintMode((prev) => !prev)}
            >
              {printMode ? copy.exitPrintButton : copy.printButton}
            </button>

            <button
              type="button"
              className="sre-btn sre-btn--sm sre-btn--danger"
              onClick={() => {
                setDeleteStepConfirmed(false);
                setShowDeleteDialog(true);
              }}
            >
              {copy.deleteLocalBtn}
            </button>
          </div>
        </StandardPageHeader>

        <div className="sre-sr-only" aria-live="polite" role="status">
          {announcement}
        </div>

        <main id="sre-main-content" className="sre-stack">
          {isOffline && (
            <div className="sre-banner sre-banner--warning" role="alert">
              <h2>{copy.offlineTitle}</h2>
              <p>{copy.offlineBody}</p>
            </div>
          )}

          {storageNotice && (
            <div className="sre-banner sre-banner--info" role="status">
              <p>{storageNotice}</p>
            </div>
          )}

          <div className="sre-banner sre-banner--info" role="note">
            <h2>{copy.nonGovTitle}</h2>
            <p>{plainLanguage ? copy.nonGovPlain : copy.nonGovDetailed}</p>
          </div>

          <div
            className="sre-tablist sre-no-print"
            role="tablist"
            aria-label="School Recognition Explorer Views"
          >
            {TAB_KEYS.map((key, idx) => (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`sre-tab-${key}`}
                type="button"
                role="tab"
                className="sre-tab"
                aria-selected={activeTab === key}
                aria-controls={`sre-panel-${key}`}
                tabIndex={activeTab === key ? 0 : -1}
                onClick={() => setActiveTab(key)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {copy.tabs[key]}
              </button>
            ))}
          </div>

          <div
            id={`sre-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`sre-tab-${activeTab}`}
          >
            {activeTab === 'overview' && (
              <OverviewPanel authorities={AUTHORITIES} plainLanguage={plainLanguage} />
            )}

            {activeTab === 'explorer' && (
              <TimelineExplorerPanel
                records={timelineView.officialTimeline}
                separateObservations={timelineView.separateObservations}
                crossAuthority={timelineView.crossAuthority}
                jurisdictions={JURISDICTIONS}
                authorities={AUTHORITIES}
                facilities={FACILITIES}
                editorialQueue={allEditorialQueue}
                filters={filters}
                onFiltersChange={setFilters}
                onResetFilters={() => setFilters(INITIAL_FILTERS)}
                onSelectForComparison={handleSelectForComparison}
                copy={copy}
              />
            )}

            {activeTab === 'compare' && (
              <CompareExportPanel
                enrichedDocuments={enrichedDocuments}
                statuses={allStatuses}
                userObservations={allObservations}
                editorialQueue={allEditorialQueue}
                facilities={FACILITIES}
                docAId={docAId}
                docBId={docBId}
                onDocAChange={setDocAId}
                onDocBChange={setDocBId}
                onAnnounce={announce}
              />
            )}

            {activeTab === 'ingest' && (
              <IngestionPanel
                documents={allDocuments}
                facilities={FACILITIES}
                authorities={AUTHORITIES}
                jurisdictions={JURISDICTIONS}
                ingestionLog={localState.ingestionLog}
                onApplyIngestion={handleApplyIngestion}
                onAnnounce={announce}
              />
            )}

            {activeTab === 'review' && (
              <ObservationsReviewPanel
                facilities={FACILITIES}
                userObservations={allObservations}
                editorialQueue={allEditorialQueue}
                editorialAuditLog={localState.editorialAuditLog}
                isAdmin={isAdmin}
                copy={copy}
                onSubmitObservation={handleSubmitObservation}
                onEditorialDecision={handleEditorialDecision}
              />
            )}
          </div>
        </main>
      </div>

      {showDeleteDialog && (
        <div
          className="sre-dialog-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sre-delete-title"
        >
          <div className="sre-dialog">
            <h2 id="sre-delete-title" style={{ marginTop: 0 }}>
              Delete Saved Local Data
            </h2>
            <p>
              This permanently clears locally saved observations, preview ingestions, and editorial review decisions
              from this browser. Bundled reference records are unaffected.
            </p>
            <label className="sre-control-group" style={{ marginBottom: '1rem' }}>
              <input
                type="checkbox"
                checked={deleteStepConfirmed}
                onChange={(e) => setDeleteStepConfirmed(e.target.checked)}
              />
              <span>Yes, permanently delete all local explorer data in this browser</span>
            </label>
            <div className="sre-actions-row">
              <button
                type="button"
                className="sre-btn"
                onClick={() => {
                  setShowDeleteDialog(false);
                  setDeleteStepConfirmed(false);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="sre-btn sre-btn--danger"
                disabled={!deleteStepConfirmed}
                onClick={handleConfirmDeleteLocal}
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
