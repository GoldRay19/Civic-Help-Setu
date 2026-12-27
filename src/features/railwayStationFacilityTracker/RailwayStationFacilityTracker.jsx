/**
 * @file RailwayStationFacilityTracker.jsx
 * @description Accessible, modular Railway Station Passenger Facility Complaint
 * and Divisional Escalation Tracker (#6105).
 *
 * Strictly separates official published sources, general guidance, and
 * user-entered notes. Never submits complaints, fabricates live status, or
 * requests sensitive personal credentials.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { isFormDirty } from '../../utils/formDraft.js';
import { fillTextPrintWindow, PETITION_PRINT_BODY_STYLE } from '../../utils/printHtml.js';
import {
  DATA_LAYER_LABELS,
  FACILITY_CATEGORIES,
  FACILITY_LABELS,
  JURISDICTION_LABELS,
  JURISDICTION_LEVELS,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_LABELS,
  validateCitizenDraft,
} from './schemas.js';
import { detectSensitiveData, sanitizeRailwayText } from './privacy.js';
import { getMessages, GLOSSARY_TERMS, SUPPORTED_LANGUAGES } from './i18n.js';
import {
  EVIDENCE_CHECKLIST,
  GUIDED_JOURNEY_STEPS,
  INITIAL_AUDIT_LOG,
  INITIAL_RECORDS,
  JURISDICTION_BOUNDARY_MATRIX,
  REFERENCE_CLOCK,
} from './catalog.js';
import {
  applyReviewerNote,
  applyStatusReview,
  buildEnrichedRecords,
  buildPrintableSummary,
  detectDuplicateDraftNote,
  detectDuplicateRecords,
  exportRecordsToCsv,
  exportRecordsToJson,
  filterRecords,
  resolveEscalationPath,
} from './trackerEngine.js';
import {
  clearTrackerStorage,
  createEmptyDraft,
  loadTrackerState,
  saveTrackerState,
} from './storage.js';
import './tracker.css';

const TAB_KEYS = ['directory', 'journey', 'chronology', 'review', 'glossary'];

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function getStatusBadgeClass(status) {
  return `rsft-badge rsft-badge--${status || 'unverified'}`;
}

export default function RailwayStationFacilityTracker({
  initialRecords = INITIAL_RECORDS,
  initialLoading = false,
  initialError = null,
  referenceNow = REFERENCE_CLOCK,
}) {
  const [language, setLanguage] = useState('en');
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [role, setRole] = useState('citizen');
  const [activeTab, setActiveTab] = useState('directory');
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [loadError, setLoadError] = useState(initialError);
  const [isOffline, setIsOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false,
  );
  const [announcement, setAnnouncement] = useState('');

  const [persisted, setPersisted] = useState(() =>
    loadTrackerState({ auditLog: INITIAL_AUDIT_LOG }),
  );
  const baselineDraftRef = useRef(persisted.draft);

  // Filters for directory tab
  const [query, setQuery] = useState('');
  const [facilityFilter, setFacilityFilter] = useState('all');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [layerFilter, setLayerFilter] = useState('all');

  // Guided journey validation
  const [draftErrors, setDraftErrors] = useState({});

  // User chronology form
  const [noteDate, setNoteDate] = useState('');
  const [noteStation, setNoteStation] = useState('');
  const [noteFacility, setNoteFacility] = useState('lifts');
  const [noteText, setNoteText] = useState('');
  const [noteError, setNoteError] = useState('');

  // Reviewer controls
  const [reviewRecordId, setReviewRecordId] = useState(
    initialRecords[0]?.id || '',
  );
  const [reviewNoteText, setReviewNoteText] = useState('');
  const [reviewStatusValue, setReviewStatusValue] = useState('verified');
  const [reviewStatusReason, setReviewStatusReason] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState('');

  const tabRefs = useRef({});
  const t = useMemo(() => getMessages(language), [language]);

  // Listen to real online/offline browser events.
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => {
      setIsOffline(false);
      setAnnouncement('Connection restored.');
    };
    const handleOffline = () => {
      setIsOffline(true);
      setAnnouncement('You are offline. Local drafts remain available.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Persist local state whenever drafts/notes/review entries change.
  useEffect(() => {
    saveTrackerState(persisted);
  }, [persisted]);

  const enrichedRecords = useMemo(
    () =>
      buildEnrichedRecords({
        records: initialRecords,
        reviewerNotes: persisted.reviewerNotes,
        statusOverrides: persisted.statusOverrides,
        nowIso: referenceNow,
      }),
    [initialRecords, persisted.reviewerNotes, persisted.statusOverrides, referenceNow],
  );

  const filteredRecords = useMemo(
    () =>
      filterRecords(enrichedRecords, {
        query,
        facilityCategory: facilityFilter,
        jurisdictionLevel: jurisdictionFilter,
        status: statusFilter,
        dataLayer: layerFilter,
      }),
    [enrichedRecords, query, facilityFilter, jurisdictionFilter, statusFilter, layerFilter],
  );

  const flaggedRecords = useMemo(
    () => enrichedRecords.filter((rec) => rec.health.needsReview),
    [enrichedRecords],
  );

  const duplicateRecords = useMemo(
    () => detectDuplicateRecords(enrichedRecords),
    [enrichedRecords],
  );

  const duplicateDraftMatch = useMemo(
    () => detectDuplicateDraftNote(persisted.draft, persisted.userNotes),
    [persisted.draft, persisted.userNotes],
  );

  const sensitiveDraftCheck = useMemo(
    () =>
      detectSensitiveData(
        [
          persisted.draft.stationName,
          persisted.draft.platformOrArea,
          persisted.draft.issueSummary,
          persisted.draft.officialReferenceId,
        ].join(' '),
      ),
    [persisted.draft],
  );

  const sensitiveNoteCheck = useMemo(
    () => detectSensitiveData(`${noteStation} ${noteText}`),
    [noteStation, noteText],
  );

  const escalationPlan = useMemo(
    () =>
      resolveEscalationPath(
        enrichedRecords,
        persisted.draft.facilityCategory,
        persisted.draft.jurisdictionLevel,
      ),
    [enrichedRecords, persisted.draft.facilityCategory, persisted.draft.jurisdictionLevel],
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableSummary({
        draft: persisted.draft,
        checklist: EVIDENCE_CHECKLIST,
        checkedEvidenceIds: persisted.checkedEvidenceIds,
        userNotes: persisted.userNotes,
        escalationRefs: escalationPlan.primaryReferences,
      }),
    [persisted.draft, persisted.checkedEvidenceIds, persisted.userNotes, escalationPlan],
  );

  const draftIsDirty = isFormDirty(persisted.draft, baselineDraftRef.current);
  const requiredEvidence = EVIDENCE_CHECKLIST.filter((item) => item.required);
  const completedCount = persisted.checkedEvidenceIds.length;
  const completedPercent = Math.round((completedCount / EVIDENCE_CHECKLIST.length) * 100);
  const completedRequiredCount = requiredEvidence.filter((item) =>
    persisted.checkedEvidenceIds.includes(item.id),
  ).length;

  function announce(msg) {
    setAnnouncement(msg);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;

    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  }

  function updateDraftField(field, value) {
    setPersisted((prev) => ({
      ...prev,
      draft: { ...prev.draft, [field]: value },
    }));
    setDraftErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  }

  function handleSaveDraftSnapshot() {
    const check = validateCitizenDraft(persisted.draft);
    if (!check.valid) {
      setDraftErrors(check.errors);
      announce('Please fix draft validation errors before saving a snapshot.');
      return;
    }
    const timestamp = new Date().toISOString();
    baselineDraftRef.current = { ...persisted.draft };
    setPersisted((prev) => ({ ...prev, savedDraftAt: timestamp }));
    setDraftErrors({});
    announce('Local draft snapshot saved. It is not submitted to any government authority.');
  }

  function handleResetDraft() {
    const empty = createEmptyDraft();
    baselineDraftRef.current = empty;
    setPersisted((prev) => ({
      ...prev,
      draft: empty,
      savedDraftAt: null,
      checkedEvidenceIds: [],
    }));
    setDraftErrors({});
    announce('Local draft and checklist reset.');
  }

  function handleToggleChecklist(id) {
    setPersisted((prev) => {
      const exists = prev.checkedEvidenceIds.includes(id);
      const next = exists
        ? prev.checkedEvidenceIds.filter((item) => item !== id)
        : [...prev.checkedEvidenceIds, id];
      return { ...prev, checkedEvidenceIds: next };
    });
  }

  function handleAddUserNote(event) {
    event.preventDefault();
    const cleanStation = sanitizeRailwayText(noteStation.trim());
    const cleanSummary = sanitizeRailwayText(noteText.trim());
    if (cleanStation.length < 2) {
      setNoteError('Enter a station name (at least 2 characters).');
      return;
    }
    if (cleanSummary.length < 5) {
      setNoteError('Enter a factual observation (at least 5 characters).');
      return;
    }
    const entry = {
      id: `un-${Date.now()}`,
      dataLayer: 'user_note',
      observedDate: noteDate || 'Date not set',
      stationName: cleanStation,
      facilityCategory: noteFacility,
      summary: cleanSummary,
      createdAt: new Date().toISOString(),
    };
    setPersisted((prev) => ({
      ...prev,
      userNotes: [entry, ...prev.userNotes],
    }));
    setNoteStation('');
    setNoteText('');
    setNoteDate('');
    setNoteError('');
    announce('Added user-entered note to your local evidence chronology. This is not official status.');
  }

  function handleDeleteUserNote(id) {
    setPersisted((prev) => ({
      ...prev,
      userNotes: prev.userNotes.filter((item) => item.id !== id),
    }));
    announce('Removed note from your local evidence chronology.');
  }

  function handleFlagOutdated(recordId) {
    const timestamp = new Date().toISOString();
    setPersisted((prev) => ({
      ...prev,
      outdatedFlags: prev.outdatedFlags.includes(recordId)
        ? prev.outdatedFlags
        : [...prev.outdatedFlags, recordId],
      auditLog: [
        {
          id: `audit-flag-${Date.now()}`,
          timestamp,
          actorRole: role,
          recordId,
          action: 'flagged_for_review',
          summary: 'Flagged by user as potentially outdated or needing re-verification.',
        },
        ...prev.auditLog,
      ],
    }));
    announce(`Flagged ${recordId} for re-verification review.`);
  }

  function handleAddReviewerNote(event) {
    event.preventDefault();
    const res = applyReviewerNote({
      role,
      recordId: reviewRecordId,
      noteText: reviewNoteText,
      reviewerNotes: persisted.reviewerNotes,
      auditLog: persisted.auditLog,
    });
    if (!res.ok) {
      setReviewFeedback(res.error);
      announce(res.error);
      return;
    }
    setPersisted((prev) => ({
      ...prev,
      reviewerNotes: res.reviewerNotes,
      auditLog: res.auditLog,
    }));
    setReviewNoteText('');
    setReviewFeedback('Reviewer note recorded in audit history.');
    announce('Reviewer note added.');
  }

  function handleUpdateRecordStatus(event) {
    event.preventDefault();
    const res = applyStatusReview({
      role,
      recordId: reviewRecordId,
      newStatus: reviewStatusValue,
      reason: reviewStatusReason,
      statusOverrides: persisted.statusOverrides,
      auditLog: persisted.auditLog,
    });
    if (!res.ok) {
      setReviewFeedback(res.error);
      announce(res.error);
      return;
    }
    setPersisted((prev) => ({
      ...prev,
      statusOverrides: res.statusOverrides,
      auditLog: res.auditLog,
    }));
    setReviewStatusReason('');
    setReviewFeedback(`Record ${reviewRecordId} marked as ${reviewStatusValue}.`);
    announce(`Updated verification status for ${reviewRecordId}.`);
  }

  function handlePrintSummary() {
    if (typeof window === 'undefined') return;
    const printWindow = window.open('', '_blank', 'noopener,noreferrer');
    if (printWindow) {
      fillTextPrintWindow(
        printWindow,
        'Railway Facility Complaint Summary',
        printableSummary,
        PETITION_PRINT_BODY_STYLE,
      );
      printWindow.print?.();
      announce('Opened printable plain-text summary window.');
    } else {
      window.print?.();
    }
  }

  function handleRetryLoad() {
    setLoadError(null);
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      announce('Facility reference records loaded.');
    }, 10);
  }

  function handleClearFilters() {
    setQuery('');
    setFacilityFilter('all');
    setJurisdictionFilter('all');
    setStatusFilter('all');
    setLayerFilter('all');
    announce('Cleared all directory filters.');
  }

  function handleClearAllLocalData() {
    clearTrackerStorage();
    const empty = createEmptyDraft();
    baselineDraftRef.current = empty;
    setPersisted({
      draft: empty,
      savedDraftAt: null,
      checkedEvidenceIds: [],
      userNotes: [],
      reviewerNotes: {},
      statusOverrides: {},
      auditLog: INITIAL_AUDIT_LOG,
      outdatedFlags: [],
    });
    announce('Cleared all local browser data for this tracker.');
  }

  return (
    <main
      className={lowBandwidth ? 'rsft-page rsft-low-bandwidth' : 'rsft-page'}
      aria-labelledby="rsft-heading"
    >
      <div className="rsft-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      <header className="rsft-hero">
        <span className="rsft-kicker">{t.kicker}</span>
        <h1 id="rsft-heading">{t.title}</h1>
        <p className="rsft-subtitle">{t.subtitle}</p>

        <div className="rsft-banner rsft-banner--warning" role="note">
          <strong>{t.disclaimerTitle}:</strong> {t.disclaimerBody}
        </div>

        <div className="rsft-banner" role="note">
          {t.privacyNote}
        </div>

        <div className="rsft-toolbar rsft-no-print">
          <div className="rsft-field">
            <label htmlFor="rsft-lang">Language</label>
            <select
              id="rsft-lang"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="rsft-field">
            <label htmlFor="rsft-role">{t.roleLabel}</label>
            <select
              id="rsft-role"
              value={role}
              onChange={(event) => {
                setRole(event.target.value);
                setReviewFeedback('');
              }}
            >
              <option value="citizen">{t.roleCitizen}</option>
              <option value="reviewer">{t.roleReviewer}</option>
            </select>
          </div>

          <button
            type="button"
            className="rsft-btn"
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((prev) => !prev)}
          >
            {lowBandwidth ? t.lowBandwidthOn : t.lowBandwidthOff}
          </button>

          <button
            type="button"
            className="rsft-btn"
            onClick={handlePrintSummary}
          >
            {t.printSummary}
          </button>

          <button
            type="button"
            className="rsft-btn"
            onClick={() =>
              downloadTextFile(
                'railway-facility-summary.txt',
                printableSummary,
                'text/plain;charset=utf-8',
              )
            }
          >
            {t.exportText}
          </button>
        </div>

        <nav className="rsft-related-links rsft-no-print" aria-label="Related railway guides">
          <span>Related tools (separate scope):</span>
          <Link to="/railway-divyangjan-assistance">
            Divyangjan Assistance &amp; Accessibility Guide (#4778)
          </Link>
          <Link to="/learn/railway-parcel-complaint-channel">
            Railway Parcel Complaint Channel Guide (#5564)
          </Link>
        </nav>
      </header>

      {isOffline && (
        <div className="rsft-banner rsft-banner--offline" role="status">
          <strong>Offline mode:</strong> {t.offlineBanner}
        </div>
      )}

      <div className="rsft-tabs rsft-no-print" role="tablist" aria-label="Tracker sections">
        {TAB_KEYS.map((key, index) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[key] = el;
            }}
            id={`rsft-tab-${key}`}
            type="button"
            role="tab"
            className="rsft-tab"
            aria-selected={activeTab === key}
            aria-controls={`rsft-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            onClick={() => setActiveTab(key)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {t.tabs[key]}
          </button>
        ))}
      </div>

      {/* TAB 1: FACILITY & ESCALATION DIRECTORY */}
      {activeTab === 'directory' && (
        <section
          id="rsft-panel-directory"
          role="tabpanel"
          aria-labelledby="rsft-tab-directory"
          className="rsft-panel"
        >
          <div className="rsft-stats" aria-label="Record freshness summary">
            <div className="rsft-stat">
              <strong>{enrichedRecords.length}</strong>
              <span>Total reference records</span>
            </div>
            <div className="rsft-stat">
              <strong>
                {enrichedRecords.filter((r) => r.health.effectiveStatus === 'verified').length}
              </strong>
              <span>Verified sources</span>
            </div>
            <div className="rsft-stat">
              <strong>{flaggedRecords.length}</strong>
              <span>Flagged for review</span>
            </div>
            <div className="rsft-stat">
              <strong>{duplicateRecords.length}</strong>
              <span>Potential duplicates</span>
            </div>
          </div>

          <section className="rsft-card rsft-no-print" aria-label="Filter facility references">
            <div className="rsft-filters">
              <div className="rsft-field">
                <label htmlFor="rsft-search">Search references</label>
                <input
                  id="rsft-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Lift, water, DRM, GRP, municipal…"
                />
              </div>

              <div className="rsft-field">
                <label htmlFor="rsft-filter-facility">Facility category</label>
                <select
                  id="rsft-filter-facility"
                  value={facilityFilter}
                  onChange={(event) => setFacilityFilter(event.target.value)}
                >
                  <option value="all">All facilities</option>
                  {FACILITY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {FACILITY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rsft-field">
                <label htmlFor="rsft-filter-jurisdiction">Jurisdiction layer</label>
                <select
                  id="rsft-filter-jurisdiction"
                  value={jurisdictionFilter}
                  onChange={(event) => setJurisdictionFilter(event.target.value)}
                >
                  <option value="all">All layers</option>
                  {JURISDICTION_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {JURISDICTION_LABELS[lvl]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rsft-field">
                <label htmlFor="rsft-filter-status">Verification status</label>
                <select
                  id="rsft-filter-status"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                >
                  <option value="all">All statuses</option>
                  {VERIFICATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {VERIFICATION_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rsft-field">
                <label htmlFor="rsft-filter-layer">Source vs guidance</label>
                <select
                  id="rsft-filter-layer"
                  value={layerFilter}
                  onChange={(event) => setLayerFilter(event.target.value)}
                >
                  <option value="all">All content types</option>
                  <option value="official_record">Published official sources</option>
                  <option value="general_guidance">General guidance only</option>
                </select>
              </div>
            </div>

            <div className="rsft-toolbar">
              <button type="button" className="rsft-btn" onClick={handleClearFilters}>
                {t.clearFilters}
              </button>
              <button
                type="button"
                className="rsft-btn"
                onClick={() =>
                  downloadTextFile(
                    'railway-facility-references.csv',
                    exportRecordsToCsv(filteredRecords),
                    'text/csv;charset=utf-8',
                  )
                }
              >
                {t.exportCsv}
              </button>
              <button
                type="button"
                className="rsft-btn"
                onClick={() =>
                  downloadTextFile(
                    'railway-facility-references.json',
                    exportRecordsToJson(filteredRecords),
                    'application/json;charset=utf-8',
                  )
                }
              >
                {t.exportJson}
              </button>
            </div>
          </section>

          {isLoading ? (
            <section className="rsft-card" role="status" aria-busy="true">
              <h2>{t.loadingTitle}</h2>
              <p className="rsft-muted">Fetching local facility routing references…</p>
            </section>
          ) : loadError ? (
            <section className="rsft-card rsft-banner--error" role="alert">
              <h2>{t.errorTitle}</h2>
              <p>{loadError}</p>
              <button type="button" className="rsft-btn rsft-btn--primary" onClick={handleRetryLoad}>
                {t.retryButton}
              </button>
            </section>
          ) : filteredRecords.length === 0 ? (
            <section className="rsft-card" role="status">
              <h2>{t.emptyTitle}</h2>
              <p className="rsft-muted">{t.emptyBody}</p>
              <button type="button" className="rsft-btn" onClick={handleClearFilters}>
                {t.clearFilters}
              </button>
            </section>
          ) : (
            <div className="rsft-grid">
              {filteredRecords.map((rec) => {
                const eff = rec.health.effectiveStatus;
                return (
                  <article key={rec.id} className="rsft-card">
                    <div className="rsft-badges">
                      <span className={getStatusBadgeClass(eff)}>
                        {VERIFICATION_STATUS_LABELS[eff] || eff}
                      </span>
                      <span className="rsft-badge">{FACILITY_LABELS[rec.facilityCategory]}</span>
                      <span className="rsft-badge">{JURISDICTION_LABELS[rec.jurisdictionLevel]}</span>
                      <span className="rsft-badge">
                        {rec.dataLayer === 'official_record'
                          ? t.verifiedSourceBadge
                          : t.generalGuidanceBadge}
                      </span>
                      {rec.isIllustrativeSample && (
                        <span className="rsft-badge rsft-badge--unverified">
                          Illustrative example
                        </span>
                      )}
                      {persisted.outdatedFlags.includes(rec.id) && (
                        <span className="rsft-badge rsft-badge--stale">
                          Flagged outdated
                        </span>
                      )}
                    </div>

                    <h3>{rec.title}</h3>
                    <p className="rsft-muted">{rec.plainSummary}</p>

                    <div className="rsft-meta-grid">
                      <div>
                        <span className="rsft-meta-label">Issuing authority</span>
                        <span>{rec.issuingAuthority}</span>
                      </div>
                      <div>
                        <span className="rsft-meta-label">Jurisdiction scope</span>
                        <span>{rec.jurisdictionScope}</span>
                      </div>
                      <div>
                        <span className="rsft-meta-label">Published / effective</span>
                        <span>{rec.provenance?.publishedAt || 'Missing — incomplete'}</span>
                      </div>
                      <div>
                        <span className="rsft-meta-label">Last verified</span>
                        <span>
                          {rec.provenance?.lastVerifiedAt
                            ? `${rec.provenance.lastVerifiedAt.slice(0, 10)}${rec.health.ageDays !== null ? ` (${rec.health.ageDays}d ago)` : ''}`
                            : 'Not verified'}
                        </span>
                      </div>
                      <div>
                        <span className="rsft-meta-label">Source version</span>
                        <span>{rec.provenance?.documentVersion || 'Missing'}</span>
                      </div>
                      <div>
                        <span className="rsft-meta-label">Authoritative link</span>
                        {rec.provenance?.sourceUrl ? (
                          <a
                            href={rec.provenance.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {rec.provenance.sourceName || rec.provenance.sourceUrl}
                          </a>
                        ) : (
                          <span>Unavailable</span>
                        )}
                      </div>
                    </div>

                    {rec.boundaryNote && (
                      <p className="rsft-muted">
                        <strong>Boundary:</strong> {rec.boundaryNote}
                      </p>
                    )}

                    {rec.supersededBy && (
                      <div className="rsft-banner rsft-banner--warning">
                        Superseded by record <code>{rec.supersededBy}</code>. Retained for amendment history only.
                      </div>
                    )}

                    {rec.health.flags.length > 0 && (
                      <p className="rsft-muted">
                        <strong>Review flags:</strong> {rec.health.flags.join(', ')}
                      </p>
                    )}

                    {!lowBandwidth && rec.routingSteps.length > 0 && (
                      <details>
                        <summary>Plain-language routing steps ({rec.routingSteps.length})</summary>
                        <ol>
                          {rec.routingSteps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </details>
                    )}

                    {!lowBandwidth && rec.amendmentHistory?.length > 0 && (
                      <details>
                        <summary>Version &amp; amendment history ({rec.amendmentHistory.length})</summary>
                        <ul>
                          {rec.amendmentHistory.map((item) => (
                            <li key={`${item.version}-${item.effectiveDate}`}>
                              <strong>v{item.version}</strong> ({item.effectiveDate}): {item.summary}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}

                    {rec.reviewerNotes?.length > 0 && (
                      <details>
                        <summary>Reviewer notes ({rec.reviewerNotes.length})</summary>
                        <ul>
                          {rec.reviewerNotes.map((rn) => (
                            <li key={rn.id}>
                              [{rn.createdAt.slice(0, 10)}] {rn.note}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}

                    <div className="rsft-toolbar rsft-no-print">
                      <button
                        type="button"
                        className="rsft-btn"
                        onClick={() => handleFlagOutdated(rec.id)}
                      >
                        Report outdated / needs review
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: GUIDED CITIZEN JOURNEY */}
      {activeTab === 'journey' && (
        <section
          id="rsft-panel-journey"
          role="tabpanel"
          aria-labelledby="rsft-tab-journey"
          className="rsft-panel"
        >
          <section className="rsft-card">
            <h2>Plain-language steps</h2>
            <ol>
              {GUIDED_JOURNEY_STEPS.map((step) => (
                <li key={step.id} style={{ marginBottom: '0.6rem' }}>
                  <strong>{step.title}:</strong> {step.detail}
                </li>
              ))}
            </ol>
          </section>

          <div className="rsft-grid">
            <section className="rsft-card">
              <h2>Prepare your local draft</h2>
              <p className="rsft-muted">
                Saved only in your browser for draft recovery. Nothing here is submitted to Indian Railways.
              </p>

              {persisted.savedDraftAt && (
                <div className="rsft-banner" role="status">
                  Draft snapshot saved locally at {persisted.savedDraftAt.slice(0, 19).replace('T', ' ')} UTC.
                  {draftIsDirty ? ' (You have unsaved edits since the last snapshot.)' : ''}
                </div>
              )}

              {sensitiveDraftCheck.hasSensitiveData && (
                <div className="rsft-banner rsft-banner--error" role="alert">
                  <strong>Sensitive data warning:</strong> Remove before saving or printing:{' '}
                  {sensitiveDraftCheck.findings.map((f) => f.label).join('; ')}. Exports redact these automatically.
                </div>
              )}

              {duplicateDraftMatch && (
                <div className="rsft-banner rsft-banner--warning" role="alert">
                  <strong>Possible duplicate:</strong> This draft looks similar to your existing note for{' '}
                  <em>{duplicateDraftMatch.stationName}</em> ({duplicateDraftMatch.observedDate}).
                </div>
              )}

              <div className="rsft-field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="rsft-draft-facility">Facility category</label>
                <select
                  id="rsft-draft-facility"
                  value={persisted.draft.facilityCategory}
                  onChange={(event) => updateDraftField('facilityCategory', event.target.value)}
                >
                  {FACILITY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {FACILITY_LABELS[cat]}
                    </option>
                  ))}
                </select>
                {draftErrors.facilityCategory && (
                  <p className="rsft-field-error" role="alert">{draftErrors.facilityCategory}</p>
                )}
              </div>

              <div className="rsft-field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="rsft-draft-jurisdiction">Where is the issue located?</label>
                <select
                  id="rsft-draft-jurisdiction"
                  value={persisted.draft.jurisdictionLevel}
                  onChange={(event) => updateDraftField('jurisdictionLevel', event.target.value)}
                >
                  {JURISDICTION_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {JURISDICTION_LABELS[lvl]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rsft-field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="rsft-draft-zone">Railway Zone / Division (optional)</label>
                <input
                  id="rsft-draft-zone"
                  value={persisted.draft.zoneOrDivision}
                  onChange={(event) => updateDraftField('zoneOrDivision', event.target.value)}
                  placeholder="e.g., Central Railway / Divisional office"
                />
              </div>

              <div className="rsft-field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="rsft-draft-station">Station name or public code *</label>
                <input
                  id="rsft-draft-station"
                  value={persisted.draft.stationName}
                  aria-invalid={Boolean(draftErrors.stationName)}
                  onChange={(event) => updateDraftField('stationName', event.target.value)}
                  placeholder="Public station name (no home address)"
                />
                {draftErrors.stationName && (
                  <p className="rsft-field-error" role="alert">{draftErrors.stationName}</p>
                )}
              </div>

              <div className="rsft-field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="rsft-draft-platform">Platform / FOB / area label</label>
                <input
                  id="rsft-draft-platform"
                  value={persisted.draft.platformOrArea}
                  onChange={(event) => updateDraftField('platformOrArea', event.target.value)}
                  placeholder="e.g., Platform 2 east FOB lift"
                />
              </div>

              <div className="rsft-field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="rsft-draft-date">Observation date</label>
                <input
                  id="rsft-draft-date"
                  type="date"
                  value={persisted.draft.observedDate}
                  onChange={(event) => updateDraftField('observedDate', event.target.value)}
                />
                {draftErrors.observedDate && (
                  <p className="rsft-field-error" role="alert">{draftErrors.observedDate}</p>
                )}
              </div>

              <div className="rsft-field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="rsft-draft-summary">Factual issue summary *</label>
                <textarea
                  id="rsft-draft-summary"
                  value={persisted.draft.issueSummary}
                  aria-invalid={Boolean(draftErrors.issueSummary)}
                  onChange={(event) => updateDraftField('issueSummary', event.target.value)}
                  placeholder="Describe only what you observed. Do not enter OTPs, passwords, bank numbers, full PNR, or medical details."
                />
                {draftErrors.issueSummary && (
                  <p className="rsft-field-error" role="alert">{draftErrors.issueSummary}</p>
                )}
              </div>

              <div className="rsft-field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="rsft-draft-ref">Masked official reference note (optional)</label>
                <input
                  id="rsft-draft-ref"
                  value={persisted.draft.officialReferenceId}
                  onChange={(event) => updateDraftField('officialReferenceId', event.target.value)}
                  placeholder="Optional masked note, e.g., RM-****12"
                />
              </div>

              <div className="rsft-toolbar">
                <button
                  type="button"
                  className="rsft-btn rsft-btn--primary"
                  onClick={handleSaveDraftSnapshot}
                >
                  Save draft snapshot
                </button>
                <button type="button" className="rsft-btn" onClick={handleResetDraft}>
                  Reset draft
                </button>
              </div>
            </section>

            <section className="rsft-card">
              <h2>Evidence checklist</h2>
              <p className="rsft-muted">
                Progress: {completedCount}/{EVIDENCE_CHECKLIST.length} ({completedPercent}%) · Required completed:{' '}
                {completedRequiredCount}/{requiredEvidence.length}
              </p>
              <div
                className="rsft-progress-track"
                role="progressbar"
                aria-valuenow={completedPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Evidence checklist progress"
              >
                <div className="rsft-progress-fill" style={{ width: `${completedPercent}%` }} />
              </div>

              <ul className="rsft-list">
                {EVIDENCE_CHECKLIST.map((item) => (
                  <li key={item.id} className="rsft-check-item">
                    <input
                      id={`rsft-ev-${item.id}`}
                      type="checkbox"
                      checked={persisted.checkedEvidenceIds.includes(item.id)}
                      onChange={() => handleToggleChecklist(item.id)}
                    />
                    <label htmlFor={`rsft-ev-${item.id}`}>
                      <strong>{item.label}</strong>{' '}
                      <span className="rsft-badge">
                        {item.required ? 'Required' : 'Optional'}
                      </span>
                      <br />
                      <span className="rsft-muted">{item.detail}</span>
                    </label>
                  </li>
                ))}
              </ul>

              <h3 style={{ marginTop: '1.1rem' }}>Recommended official escalation references</h3>
              <p className="rsft-muted">{escalationPlan.boundaryReminder}</p>
              <ul>
                {escalationPlan.primaryReferences.map((ref) => (
                  <li key={ref.id} style={{ marginBottom: '0.45rem' }}>
                    <strong>{ref.title}</strong> ({VERIFICATION_STATUS_LABELS[ref.health.effectiveStatus]}) —{' '}
                    <a href={ref.provenance.sourceUrl} target="_blank" rel="noopener noreferrer">
                      Open source
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="rsft-card">
            <h2>Printable summary preview (redacted)</h2>
            <pre className="rsft-summary-pre">{printableSummary}</pre>
          </section>
        </section>
      )}

      {/* TAB 3: EVIDENCE CHRONOLOGY (USER NOTES) */}
      {activeTab === 'chronology' && (
        <section
          id="rsft-panel-chronology"
          role="tabpanel"
          aria-labelledby="rsft-tab-chronology"
          className="rsft-panel"
        >
          <div className="rsft-banner rsft-banner--warning" role="note">
            <strong>{t.userNoteWarning}:</strong> Entries below are private browser-side observations you type yourself. They never modify official railway records and do not represent live complaint status.
          </div>

          <section className="rsft-card">
            <h2>Add a factual observation</h2>
            {sensitiveNoteCheck.hasSensitiveData && (
              <div className="rsft-banner rsft-banner--error" role="alert">
                Sensitive values detected and will be redacted on save:{' '}
                {sensitiveNoteCheck.findings.map((f) => f.label).join('; ')}.
              </div>
            )}
            <form onSubmit={handleAddUserNote}>
              <div className="rsft-filters">
                <div className="rsft-field">
                  <label htmlFor="rsft-note-date">Date observed</label>
                  <input
                    id="rsft-note-date"
                    type="date"
                    value={noteDate}
                    onChange={(event) => setNoteDate(event.target.value)}
                  />
                </div>
                <div className="rsft-field">
                  <label htmlFor="rsft-note-station">Station name *</label>
                  <input
                    id="rsft-note-station"
                    value={noteStation}
                    onChange={(event) => setNoteStation(event.target.value)}
                    placeholder="e.g., Sample Junction"
                  />
                </div>
                <div className="rsft-field">
                  <label htmlFor="rsft-note-facility">Facility</label>
                  <select
                    id="rsft-note-facility"
                    value={noteFacility}
                    onChange={(event) => setNoteFacility(event.target.value)}
                  >
                    {FACILITY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {FACILITY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="rsft-field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="rsft-note-text">Observation note *</label>
                <textarea
                  id="rsft-note-text"
                  value={noteText}
                  onChange={(event) => setNoteText(event.target.value)}
                  placeholder="Example: Platform 1 lift showed out-of-service sign at 10:15 AM."
                />
              </div>
              {noteError && (
                <p className="rsft-field-error" role="alert">{noteError}</p>
              )}
              <button type="submit" className="rsft-btn rsft-btn--primary">
                Add user-entered note
              </button>
            </form>
          </section>

          <section className="rsft-card">
            <h2>Your evidence chronology ({persisted.userNotes.length})</h2>
            {persisted.userNotes.length === 0 ? (
              <p className="rsft-muted">
                No user-entered notes saved yet. Add observations above to build a chronological record.
              </p>
            ) : (
              <ul className="rsft-list">
                {persisted.userNotes.map((note) => (
                  <li key={note.id} className="rsft-card" style={{ marginBottom: 0 }}>
                    <div className="rsft-badges">
                      <span className="rsft-badge rsft-badge--user">
                        {DATA_LAYER_LABELS.user_note}
                      </span>
                      <span className="rsft-badge">{FACILITY_LABELS[note.facilityCategory]}</span>
                      <span className="rsft-badge">{note.observedDate}</span>
                    </div>
                    <p style={{ margin: '0.35rem 0' }}>
                      <strong>{note.stationName}:</strong> {note.summary}
                    </p>
                    <button
                      type="button"
                      className="rsft-btn"
                      onClick={() => handleDeleteUserNote(note.id)}
                    >
                      Remove note
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>
      )}

      {/* TAB 4: REVIEW & AUDIT HISTORY */}
      {activeTab === 'review' && (
        <section
          id="rsft-panel-review"
          role="tabpanel"
          aria-labelledby="rsft-tab-review"
          className="rsft-panel"
        >
          <section className="rsft-card">
            <h2>Flagged records requiring review ({flaggedRecords.length})</h2>
            {flaggedRecords.length === 0 ? (
              <p className="rsft-muted">All records are currently verified and fresh.</p>
            ) : (
              <ul>
                {flaggedRecords.map((rec) => (
                  <li key={rec.id} style={{ marginBottom: '0.45rem' }}>
                    <strong>{rec.title}</strong> (<code>{rec.id}</code>) — flags:{' '}
                    {rec.health.flags.join(', ')}
                  </li>
                ))}
              </ul>
            )}

            <h3>Duplicate detection</h3>
            {duplicateRecords.length === 0 ? (
              <p className="rsft-muted">No duplicate or near-duplicate public records detected.</p>
            ) : (
              <ul>
                {duplicateRecords.map((dup) => (
                  <li key={`${dup.recordAId}-${dup.recordBId}`}>
                    <code>{dup.recordAId}</code> &amp; <code>{dup.recordBId}</code>: {dup.reason}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rsft-card">
            <h2>Reviewer workspace controls</h2>
            {role !== 'reviewer' ? (
              <div className="rsft-banner rsft-banner--warning" role="note">
                Read-only in <strong>Citizen view</strong>. Switch “Workspace view” to{' '}
                <strong>Reviewer view (demo)</strong> in the header to test role-gated reviewer notes and status checks.
              </div>
            ) : (
              <div className="rsft-grid">
                <form onSubmit={handleAddReviewerNote}>
                  <h3>Add reviewer note</h3>
                  <div className="rsft-field" style={{ marginBottom: '0.6rem' }}>
                    <label htmlFor="rsft-rev-record">Target record</label>
                    <select
                      id="rsft-rev-record"
                      value={reviewRecordId}
                      onChange={(event) => setReviewRecordId(event.target.value)}
                    >
                      {enrichedRecords.map((rec) => (
                        <option key={rec.id} value={rec.id}>
                          {rec.id} — {rec.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="rsft-field" style={{ marginBottom: '0.6rem' }}>
                    <label htmlFor="rsft-rev-note">Reviewer note</label>
                    <textarea
                      id="rsft-rev-note"
                      value={reviewNoteText}
                      onChange={(event) => setReviewNoteText(event.target.value)}
                      placeholder="Document verification check or amendment reason (no PII)."
                    />
                  </div>
                  <button type="submit" className="rsft-btn rsft-btn--primary">
                    Save reviewer note
                  </button>
                </form>

                <form onSubmit={handleUpdateRecordStatus}>
                  <h3>Update verification status</h3>
                  <div className="rsft-field" style={{ marginBottom: '0.6rem' }}>
                    <label htmlFor="rsft-rev-status">New verification status</label>
                    <select
                      id="rsft-rev-status"
                      value={reviewStatusValue}
                      onChange={(event) => setReviewStatusValue(event.target.value)}
                    >
                      {VERIFICATION_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {VERIFICATION_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="rsft-field" style={{ marginBottom: '0.6rem' }}>
                    <label htmlFor="rsft-rev-reason">Audit reason</label>
                    <input
                      id="rsft-rev-reason"
                      value={reviewStatusReason}
                      onChange={(event) => setReviewStatusReason(event.target.value)}
                      placeholder="e.g., Re-verified HTTPS portal notice"
                    />
                  </div>
                  <button type="submit" className="rsft-btn">
                    Update status &amp; log audit
                  </button>
                </form>
              </div>
            )}
            {reviewFeedback && (
              <p className="rsft-muted" role="status" style={{ marginTop: '0.75rem' }}>
                {reviewFeedback}
              </p>
            )}
          </section>

          <section className="rsft-card">
            <h2>Auditable change history ({persisted.auditLog.length})</h2>
            <div className="rsft-table-wrap">
              <table className="rsft-table">
                <thead>
                  <tr>
                    <th scope="col">Timestamp</th>
                    <th scope="col">Role</th>
                    <th scope="col">Record</th>
                    <th scope="col">Action</th>
                    <th scope="col">Summary (redacted)</th>
                  </tr>
                </thead>
                <tbody>
                  {persisted.auditLog.map((entry) => (
                    <tr key={entry.id}>
                      <td>{String(entry.timestamp || '').slice(0, 19).replace('T', ' ')}</td>
                      <td>{entry.actorRole}</td>
                      <td><code>{entry.recordId}</code></td>
                      <td>{entry.action}</td>
                      <td>{sanitizeRailwayText(entry.summary)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rsft-toolbar rsft-no-print" style={{ marginTop: '1rem' }}>
              <button type="button" className="rsft-btn" onClick={handleClearAllLocalData}>
                Clear all saved local browser data
              </button>
            </div>
          </section>
        </section>
      )}

      {/* TAB 5: GLOSSARY & JURISDICTION BOUNDARIES */}
      {activeTab === 'glossary' && (
        <section
          id="rsft-panel-glossary"
          role="tabpanel"
          aria-labelledby="rsft-tab-glossary"
          className="rsft-panel"
        >
          <section className="rsft-card">
            <h2>Jurisdiction boundaries</h2>
            <p className="rsft-muted">
              Rules are separated by authority level so national portals, state police, district relief, municipal bodies, and railway divisions are never mixed up.
            </p>
            <div className="rsft-table-wrap">
              <table className="rsft-table">
                <thead>
                  <tr>
                    <th scope="col">Layer</th>
                    <th scope="col">Responsible authority</th>
                    <th scope="col">Typically handles</th>
                    <th scope="col">Does not handle</th>
                  </tr>
                </thead>
                <tbody>
                  {JURISDICTION_BOUNDARY_MATRIX.map((row) => (
                    <tr key={row.level}>
                      <td><strong>{JURISDICTION_LABELS[row.level]}</strong></td>
                      <td>{row.authority}</td>
                      <td>{row.handles}</td>
                      <td>{row.doesNotHandle}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rsft-card">
            <h2>Plain-language glossary of official terms</h2>
            <div className="rsft-grid">
              {GLOSSARY_TERMS.map((item) => (
                <article key={item.key} className="rsft-card" style={{ marginBottom: 0 }}>
                  <h3>{item.term}</h3>
                  <p className="rsft-muted">{item.plainMeaning}</p>
                  <a href={item.officialUrl} target="_blank" rel="noopener noreferrer">
                    Reference portal
                  </a>
                </article>
              ))}
            </div>
          </section>
        </section>
      )}
    </main>
  );
}
