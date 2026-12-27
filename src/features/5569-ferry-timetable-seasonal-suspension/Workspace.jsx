import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './workspace.css';
import {
  AUTHORITY_SOURCES,
  CATALOG_REFERENCE_DATE,
  EVIDENCE_CHECKLIST,
  FERRY_ROUTES,
  GUIDED_STEPS,
  INITIAL_AUDIT_LOG,
  JURISDICTION_RULES,
  SAFETY_NOTICES,
  TERM_GLOSSARY,
} from './catalog.js';
import {
  JURISDICTION_LEVELS,
  JURISDICTION_META,
  SEASON_TYPES,
  VERIFICATION_STATUSES,
  detectSensitiveData,
  safeSourceUrl,
  validateCitizenSubmission,
} from './schemas.js';
import {
  addPublicRecord,
  addReviewerNote,
  buildPrintableSummary,
  classifyReviewFlags,
  detectConflicts,
  detectDuplicates,
  filterRecords,
  getProgress,
  groupRulesByJurisdiction,
  matchesQuery,
} from './engine.js';
import {
  EMPTY_STATE,
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { SUPPORTED_LOCALES, t } from './translations.js';
import {
  DataKindBadge,
  JurisdictionSection,
  NoticeVersionPanel,
  ReviewerDesk,
  RouteCard,
  StatusBadge,
} from './WorkspaceParts.jsx';
import { isFormDirty } from '../../utils/formDraft.js';

const TAB_ORDER = ['routes', 'notices', 'jurisdictions', 'journey', 'reviewer', 'glossary'];

export default function Workspace({
  initialLoading = false,
  initialError = null,
  initialOffline = false,
  onRetryFeed = null,
} = {}) {
  const persisted = useMemo(() => loadWorkspaceState(), []);
  const [locale, setLocale] = useState(persisted.locale);
  const [role, setRole] = useState('citizen');
  const [activeTab, setActiveTab] = useState('routes');
  const [loading, setLoading] = useState(initialLoading);
  const [error, setError] = useState(initialError);
  const [offline, setOffline] = useState(() => {
    if (initialOffline) return true;
    return typeof navigator !== 'undefined' && navigator.onLine === false;
  });

  // Filters
  const [routeQuery, setRouteQuery] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [seasonFilter, setSeasonFilter] = useState('all');
  const [accessibleOnly, setAccessibleOnly] = useState(false);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [includeSuperseded, setIncludeSuperseded] = useState(true);

  // Selected route & journey state
  const [selectedRouteId, setSelectedRouteId] = useState(FERRY_ROUTES[0].id);
  const [checkQuery, setCheckQuery] = useState('');
  const [doneIds, setDoneIds] = useState(persisted.doneIds);
  const [draft, setDraft] = useState(persisted.draft);
  const [userNotes, setUserNotes] = useState(persisted.userNotes);
  const [noteFormRoute, setNoteFormRoute] = useState('');
  const [noteFormText, setNoteFormText] = useState('');
  const [personalNoteStatus, setPersonalNoteStatus] = useState('');

  // Local reviewer preview state
  const [customRecords, setCustomRecords] = useState(persisted.customRecords);
  const [reviewerNotes, setReviewerNotes] = useState(persisted.reviewerNotes);
  const [auditLog, setAuditLog] = useState(() =>
    persisted.auditLog.length > 0 ? persisted.auditLog : [...INITIAL_AUDIT_LOG],
  );
  const [message, setMessage] = useState('');

  const tabRefs = useRef({});
  const labels = useMemo(
    () => ({
      dataKindOfficial: t(locale, 'labels.dataKindOfficial'),
      dataKindDemo: t(locale, 'labels.dataKindDemo'),
      dataKindUser: t(locale, 'labels.dataKindUser'),
    }),
    [locale],
  );

  // Listen to browser online/offline state
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOnline = () => setOffline(false);
    const goOffline = () => setOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Persist user draft / checklist / preview records locally
  useEffect(() => {
    saveWorkspaceState({
      locale,
      doneIds,
      draft,
      userNotes,
      reviewerNotes,
      customRecords,
      auditLog,
    });
  }, [locale, doneIds, draft, userNotes, reviewerNotes, customRecords, auditLog]);

  const allRoutes = useMemo(
    () => [...customRecords, ...FERRY_ROUTES],
    [customRecords],
  );
  const allRecords = useMemo(
    () => [...allRoutes, ...SAFETY_NOTICES],
    [allRoutes],
  );

  const duplicates = useMemo(() => detectDuplicates(allRecords), [allRecords]);
  const conflicts = useMemo(() => detectConflicts(allRecords), [allRecords]);
  const duplicateIds = useMemo(
    () => new Set(duplicates.flatMap((d) => d.recordIds)),
    [duplicates],
  );
  const conflictIds = useMemo(
    () => new Set(conflicts.flatMap((c) => c.recordIds)),
    [conflicts],
  );
  const flagContext = useMemo(
    () => ({
      referenceDate: CATALOG_REFERENCE_DATE,
      duplicateIds,
      conflictIds,
    }),
    [duplicateIds, conflictIds],
  );

  const filteredRoutes = useMemo(
    () =>
      filterRecords(
        allRoutes,
        {
          query: routeQuery,
          jurisdiction: jurisdictionFilter,
          status: statusFilter,
          season: seasonFilter,
          accessibilityOnly: accessibleOnly,
          flaggedOnly,
          includeSuperseded,
        },
        flagContext,
      ),
    [
      allRoutes,
      routeQuery,
      jurisdictionFilter,
      statusFilter,
      seasonFilter,
      accessibleOnly,
      flaggedOnly,
      includeSuperseded,
      flagContext,
    ],
  );

  const groupedRules = useMemo(() => groupRulesByJurisdiction(JURISDICTION_RULES), []);
  const progress = getProgress(EVIDENCE_CHECKLIST, doneIds);
  const visibleChecklist = useMemo(
    () => EVIDENCE_CHECKLIST.filter((item) => matchesQuery(item, checkQuery)),
    [checkQuery],
  );
  const selectedRoute = useMemo(
    () => allRoutes.find((r) => r.id === selectedRouteId) || allRoutes[0] || null,
    [allRoutes, selectedRouteId],
  );
  const relevantNotices = useMemo(() => {
    if (!selectedRoute) return SAFETY_NOTICES;
    return SAFETY_NOTICES.filter(
      (n) =>
        n.routeId === selectedRoute.id ||
        (n.origin === selectedRoute.origin && n.destination === selectedRoute.destination),
    );
  }, [selectedRoute]);

  const printableSummary = useMemo(
    () =>
      buildPrintableSummary({
        title: t(locale, 'title'),
        selectedRoute,
        checklistItems: EVIDENCE_CHECKLIST,
        completedIds: doneIds,
        draft,
        userNotes,
        relevantNotices,
      }),
    [locale, selectedRoute, doneIds, draft, userNotes, relevantNotices],
  );

  const flaggedCount = useMemo(
    () => allRecords.filter((r) => classifyReviewFlags(r, flagContext).length > 0).length,
    [allRecords, flagContext],
  );
  const draftDirty = isFormDirty(draft, EMPTY_STATE.draft);
  const draftSensitiveHits = useMemo(
    () => detectSensitiveData(`${draft.route} ${draft.operator} ${draft.notes}`),
    [draft],
  );

  function toggleChecklist(id) {
    setDoneIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_ORDER.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_ORDER.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TAB_ORDER[nextIndex];
      setActiveTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  }

  function resetFilters() {
    setRouteQuery('');
    setJurisdictionFilter('all');
    setStatusFilter('all');
    setSeasonFilter('all');
    setAccessibleOnly(false);
    setFlaggedOnly(false);
    setIncludeSuperseded(true);
  }

  function handleRetry() {
    setError(null);
    setLoading(false);
    if (typeof onRetryFeed === 'function') {
      onRetryFeed();
    }
    setMessage('Fallback reference catalog refreshed.');
  }

  function handleSavePersonalNote(event) {
    event.preventDefault();
    const check = validateCitizenSubmission({
      routeLabel: noteFormRoute || draft.route || selectedRoute?.title || '',
      note: noteFormText,
    });
    if (!check.valid) {
      setPersonalNoteStatus(check.errors.join(' '));
      return;
    }
    const entry = {
      id: `user-${Date.now().toString(36)}`,
      ...check.sanitized,
      createdAt: CATALOG_REFERENCE_DATE,
    };
    setUserNotes((prev) => [entry, ...prev]);
    setNoteFormText('');
    setPersonalNoteStatus(
      check.warnings.length
        ? `Personal note saved locally (unverified). ${check.warnings.join(' ')}`
        : 'Personal note saved locally as unverified citizen note (never shown as official status).',
    );
  }

  function handleDownloadSummary() {
    const blob = new Blob([printableSummary], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ferry-safety-timetable-summary.txt';
    link.click();
    URL.revokeObjectURL(url);
    setMessage('Travel check summary downloaded. Always re-confirm sailing status before departure.');
  }

  function handlePrintSummary() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  function handleClearDraft() {
    setDraft({ ...EMPTY_STATE.draft });
    setDoneIds([]);
    setUserNotes([]);
    setNoteFormRoute('');
    setNoteFormText('');
    setCustomRecords([]);
    setReviewerNotes([]);
    setAuditLog([...INITIAL_AUDIT_LOG]);
    clearWorkspaceState();
    setMessage('Local draft, personal notes, and preview records cleared.');
  }

  function handleAddReviewerNote({ recordId, note, decision }) {
    const res = addReviewerNote({
      role,
      recordId,
      note,
      decision,
      existingNotes: reviewerNotes,
      auditLog,
    });
    if (res.ok) {
      setReviewerNotes(res.notes);
      setAuditLog(res.auditLog);
    }
    return res;
  }

  function handleAddPublicRecord(record) {
    const res = addPublicRecord({
      role,
      record,
      existingRecords: allRecords,
      auditLog,
    });
    if (res.ok) {
      setCustomRecords((prev) => [res.record, ...prev]);
      setAuditLog(res.auditLog);
    }
    return res;
  }

  return (
    <main className="fws-page">
      <a className="fws-skip" href="#fws-panel">
        Skip to workspace content
      </a>

      <header className="fws-hero">
        <div className="fws-hero-top">
          <div>
            <span className="fws-kicker">{t(locale, 'kicker')}</span>
            <h1>{t(locale, 'title')}</h1>
          </div>

          <div className="fws-controls-inline">
            <label className="fws-mini-label">
              {t(locale, 'labels.language')}
              <select
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
                aria-label={t(locale, 'labels.language')}
              >
                {SUPPORTED_LOCALES.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="fws-mini-label">
              {t(locale, 'labels.roleMode')}
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                aria-label={t(locale, 'labels.roleMode')}
              >
                <option value="citizen">{t(locale, 'labels.citizen')}</option>
                <option value="reviewer">{t(locale, 'labels.reviewer')}</option>
              </select>
            </label>
          </div>
        </div>

        <p>{t(locale, 'summary')}</p>

        <div className="fws-alert" role="note">
          <strong>{t(locale, 'disclaimerTitle')}</strong> {t(locale, 'disclaimerBody')}
        </div>

        <div className="fws-alert fws-alert-info" role="note">
          <strong>Data provenance:</strong> {t(locale, 'demoBanner')}
        </div>

        {offline && (
          <div className="fws-alert" role="status">
            <strong>Offline:</strong> {t(locale, 'states.offline')}
          </div>
        )}

        {error && (
          <div className="fws-alert fws-alert-error" role="alert">
            <div className="fws-banner-row">
              <span>{t(locale, 'states.error')}</span>
              <button type="button" className="fws-btn fws-btn-secondary fws-btn-small" onClick={handleRetry}>
                {t(locale, 'states.retry')}
              </button>
            </div>
          </div>
        )}

        <div className="fws-stats" aria-label="Verification summary counts">
          <div className="fws-stat">
            <strong>{AUTHORITY_SOURCES.length}</strong>
            <span>Verified authority links</span>
          </div>
          <div className="fws-stat">
            <strong>{allRoutes.length}</strong>
            <span>Route records (incl. demo)</span>
          </div>
          <div className="fws-stat">
            <strong>{flaggedCount}</strong>
            <span>Flagged for review</span>
          </div>
          <div className="fws-stat">
            <strong>{progress.percent}%</strong>
            <span>Checklist progress</span>
          </div>
        </div>

        <div className="fws-progress">
          <div>
            <span>
              Citizen verification checklist ({progress.completed}/{progress.total})
              {draftDirty || persisted.savedAt ? ' · Draft auto-saved locally' : ''}
            </span>
            <strong>{progress.percent}%</strong>
          </div>
          <div className="fws-track" aria-hidden="true">
            <span style={{ width: `${progress.percent}%` }} />
          </div>
        </div>

        <div className="fws-hero-links">
          <Link to="/public-ferry-disruption-board">{t(locale, 'backToBoard')}</Link>
          <Link to="/learn">All Civic Learning Tools</Link>
        </div>
      </header>

      <div className="fws-tabs" role="tablist" aria-label="Ferry verification sections">
        {TAB_ORDER.map((tabId, index) => (
          <button
            key={tabId}
            ref={(el) => {
              tabRefs.current[tabId] = el;
            }}
            id={`fws-tab-${tabId}`}
            type="button"
            role="tab"
            className="fws-tab"
            aria-selected={activeTab === tabId}
            aria-controls="fws-panel"
            tabIndex={activeTab === tabId ? 0 : -1}
            onClick={() => setActiveTab(tabId)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {t(locale, `tabs.${tabId}`)}
          </button>
        ))}
      </div>

      <section
        id="fws-panel"
        role="tabpanel"
        aria-labelledby={`fws-tab-${activeTab}`}
        tabIndex={0}
      >
        {loading ? (
          <div className="fws-card" role="status" aria-live="polite">
            <p>{t(locale, 'states.loading')}</p>
          </div>
        ) : (
          <div className="fws-layout">
            <div className="fws-main">
              {activeTab === 'routes' && (
                <section className="fws-card">
                  <h2>Ferry routes, seasonal schedules &amp; accessibility</h2>
                  <p className="fws-muted">
                    Reference date for freshness checks: <strong>{CATALOG_REFERENCE_DATE}</strong>.
                    Superseded, stale, conflicting, incomplete, and unavailable records are clearly flagged.
                  </p>

                  <div className="fws-filters">
                    <label>
                      Search routes
                      <input
                        value={routeQuery}
                        onChange={(e) => setRouteQuery(e.target.value)}
                        placeholder="Terminal, operator, or notice…"
                      />
                    </label>
                    <label>
                      Jurisdiction
                      <select
                        value={jurisdictionFilter}
                        onChange={(e) => setJurisdictionFilter(e.target.value)}
                      >
                        <option value="all">All tiers</option>
                        {JURISDICTION_LEVELS.map((level) => (
                          <option key={level} value={level}>
                            {JURISDICTION_META[level].label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Verification status
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option value="all">All statuses</option>
                        {VERIFICATION_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Season window
                      <select
                        value={seasonFilter}
                        onChange={(e) => setSeasonFilter(e.target.value)}
                      >
                        <option value="all">All seasons</option>
                        {SEASON_TYPES.map((s) => (
                          <option key={s} value={s}>
                            {s.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="fws-checkbox-inline">
                      <input
                        type="checkbox"
                        checked={accessibleOnly}
                        onChange={(e) => setAccessibleOnly(e.target.checked)}
                      />
                      Ramp / pontoon access only
                    </label>
                    <label className="fws-checkbox-inline">
                      <input
                        type="checkbox"
                        checked={flaggedOnly}
                        onChange={(e) => setFlaggedOnly(e.target.checked)}
                      />
                      Flagged for review only
                    </label>
                    <label className="fws-checkbox-inline">
                      <input
                        type="checkbox"
                        checked={includeSuperseded}
                        onChange={(e) => setIncludeSuperseded(e.target.checked)}
                      />
                      Show superseded versions
                    </label>
                  </div>

                  {filteredRoutes.length === 0 ? (
                    <div className="fws-empty" role="status">
                      <p>{t(locale, 'states.empty')}</p>
                      <button type="button" className="fws-btn fws-btn-secondary" onClick={resetFilters}>
                        Clear filters
                      </button>
                    </div>
                  ) : (
                    <div className="fws-record-list">
                      {filteredRoutes.map((record) => (
                        <RouteCard
                          key={record.id}
                          record={record}
                          selected={record.id === selectedRouteId}
                          onSelect={setSelectedRouteId}
                          flagContext={flagContext}
                          labels={labels}
                          reviewerNotes={reviewerNotes}
                        />
                      ))}
                    </div>
                  )}
                </section>
              )}

              {activeTab === 'notices' && (
                <NoticeVersionPanel
                  notices={SAFETY_NOTICES}
                  routes={allRoutes}
                  duplicates={duplicates}
                  conflicts={conflicts}
                  flagContext={flagContext}
                  labels={labels}
                />
              )}

              {activeTab === 'jurisdictions' && (
                <JurisdictionSection groupedRules={groupedRules} labels={labels} />
              )}

              {activeTab === 'journey' && (
                <>
                  <section className="fws-card">
                    <span className="fws-kicker">01 · Plain-language steps</span>
                    <h2>Guided citizen journey</h2>
                    <ol className="fws-steps">
                      {GUIDED_STEPS.map((step) => (
                        <li key={step.id} className="fws-step">
                          <span className="fws-step-num" aria-hidden="true">
                            {step.step}
                          </span>
                          <div>
                            <strong>{step.title}</strong>
                            <div className="fws-muted">{step.detail}</div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </section>

                  <section className="fws-card">
                    <div className="fws-head">
                      <div>
                        <span className="fws-kicker">02 · Evidence &amp; checks</span>
                        <h2>Required vs optional checklist</h2>
                      </div>
                      <strong className="fws-score">{progress.percent}%</strong>
                    </div>
                    <label className="fws-search">
                      Search checklist
                      <input
                        value={checkQuery}
                        onChange={(e) => setCheckQuery(e.target.value)}
                        placeholder="Search timetable checks…"
                      />
                    </label>
                    <div className="fws-items">
                      {visibleChecklist.map((item) => (
                        <label
                          key={item.id}
                          className={doneIds.includes(item.id) ? 'fws-item done' : 'fws-item'}
                        >
                          <input
                            type="checkbox"
                            checked={doneIds.includes(item.id)}
                            onChange={() => toggleChecklist(item.id)}
                          />
                          <span>
                            <b>
                              {item.label}{' '}
                              <span
                                className={
                                  item.required
                                    ? 'fws-badge fws-badge-official'
                                    : 'fws-badge fws-badge-superseded'
                                }
                              >
                                {item.required
                                  ? t(locale, 'labels.required')
                                  : t(locale, 'labels.optional')}
                              </span>
                            </b>
                            <small>{item.detail}</small>
                          </span>
                        </label>
                      ))}
                      {!visibleChecklist.length && (
                        <p className="fws-muted">No matching checks.</p>
                      )}
                    </div>
                  </section>

                  <section className="fws-card">
                    <span className="fws-kicker">03 · Local draft recovery</span>
                    <h2>Journey worksheet (user-entered, unverified)</h2>
                    <p className="fws-muted">
                      Do not enter passwords, OTPs, Aadhaar/PAN numbers, bank credentials, or ticket barcodes.
                      Sensitive values are automatically redacted in exports.
                    </p>
                    {draftSensitiveHits.length > 0 && (
                      <div className="fws-alert fws-alert-error" role="alert">
                        <strong>Privacy warning:</strong> Possible sensitive value detected (
                        {draftSensitiveHits.map((h) => h.label).join(', ')}). Remove it before printing or sharing.
                      </div>
                    )}
                    <div className="fws-fields">
                      <label>
                        Route / terminal pair
                        <input
                          value={draft.route}
                          maxLength={160}
                          onChange={(e) => setDraft({ ...draft, route: e.target.value })}
                          placeholder="Origin — destination"
                        />
                      </label>
                      <label>
                        Operator / port authority
                        <input
                          value={draft.operator}
                          maxLength={140}
                          onChange={(e) => setDraft({ ...draft, operator: e.target.value })}
                          placeholder="Name from official notice"
                        />
                      </label>
                      <label>
                        Intended travel date
                        <input
                          type="date"
                          value={draft.travelDate}
                          onChange={(e) => setDraft({ ...draft, travelDate: e.target.value })}
                        />
                      </label>
                      <label>
                        Notice status you observed
                        <select
                          value={draft.noticeStatus}
                          onChange={(e) => setDraft({ ...draft, noticeStatus: e.target.value })}
                        >
                          <option>No notice checked</option>
                          <option>Current timetable located</option>
                          <option>Seasonal suspension notice found</option>
                          <option>Temporary disruption notice found</option>
                          <option>Resumption notice found</option>
                          <option>Unclear — contact operator</option>
                        </select>
                      </label>
                      <label className="fws-wide">
                        Notice reference / personal questions
                        <textarea
                          value={draft.notes}
                          maxLength={900}
                          onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                          placeholder="Record notice date, effective dates, and official URL. Avoid personal IDs."
                        />
                      </label>
                    </div>

                    <div className="fws-actions">
                      <button type="button" className="fws-btn" onClick={handleDownloadSummary}>
                        {t(locale, 'labels.downloadSummary')}
                      </button>
                      <button
                        type="button"
                        className="fws-btn fws-btn-secondary"
                        onClick={handlePrintSummary}
                      >
                        {t(locale, 'labels.printSummary')}
                      </button>
                      <button
                        type="button"
                        className="fws-btn fws-btn-secondary"
                        onClick={handleClearDraft}
                      >
                        {t(locale, 'labels.clearDraft')}
                      </button>
                    </div>
                    <p className="fws-status" aria-live="polite">
                      {message ||
                        'Saved locally in this browser. Stores no live departure data and does not reserve a ticket.'}
                    </p>
                  </section>

                  <section className="fws-card">
                    <span className="fws-kicker">04 · Separate personal updates</span>
                    <h2>Add a personal note (never official status)</h2>
                    <form onSubmit={handleSavePersonalNote} className="fws-fields">
                      <label className="fws-wide">
                        Route / terminal label
                        <input
                          value={noteFormRoute}
                          maxLength={160}
                          onChange={(e) => setNoteFormRoute(e.target.value)}
                          placeholder={selectedRoute?.title || 'e.g. Jetty A ↔ Jetty B'}
                        />
                      </label>
                      <label className="fws-wide">
                        What did you observe or want to check?
                        <textarea
                          value={noteFormText}
                          maxLength={900}
                          onChange={(e) => setNoteFormText(e.target.value)}
                          placeholder="Do not include phone numbers, OTPs, IDs, or bank details."
                        />
                      </label>
                      <div className="fws-wide fws-actions">
                        <button type="submit" className="fws-btn">
                          {t(locale, 'labels.saveNote')}
                        </button>
                      </div>
                    </form>
                    {personalNoteStatus && (
                      <p className="fws-status" role="status">
                        {personalNoteStatus}
                      </p>
                    )}
                    {userNotes.length > 0 && (
                      <ul className="fws-note-list">
                        {userNotes.map((entry) => (
                          <li key={entry.id} className="fws-note-card">
                            <div className="fws-badges">
                              <DataKindBadge dataKind="user_note" labels={labels} />
                              <StatusBadge status="unverified" />
                            </div>
                            <strong>{entry.routeLabel}</strong>{' '}
                            <span className="fws-muted">({entry.createdAt})</span>
                            <div>{entry.note}</div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <section className="fws-card">
                    <h2>Printable summary preview</h2>
                    <p className="fws-muted">
                      Clearly separates reference records from user-entered unverified notes.
                    </p>
                    <pre className="fws-pre" aria-label="Printable summary preview">
                      {printableSummary}
                    </pre>
                  </section>
                </>
              )}

              {activeTab === 'reviewer' && (
                <ReviewerDesk
                  role={role}
                  records={allRecords}
                  reviewerNotes={reviewerNotes}
                  auditLog={auditLog}
                  onAddReviewerNote={handleAddReviewerNote}
                  onAddRecord={handleAddPublicRecord}
                />
              )}

              {activeTab === 'glossary' && (
                <>
                  <section className="fws-card">
                    <h2>Plain-language terminology</h2>
                    <p className="fws-muted">
                      General guidance explaining common maritime and ferry-notice terms without specialist jargon.
                    </p>
                    <dl className="fws-glossary">
                      {TERM_GLOSSARY.map((entry) => (
                        <div key={entry.term}>
                          <dt>{entry.term}</dt>
                          <dd>{entry.plain}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>

                  <section className="fws-card">
                    <h2>Authoritative government portals</h2>
                    <p className="fws-muted">
                      Official sources only — no fabricated phone numbers, ticket fees, or unverified contacts.
                    </p>
                    <div className="fws-record-list">
                      {AUTHORITY_SOURCES.map((auth) => {
                        const url = safeSourceUrl(auth.sourceUrl);
                        return (
                          <article key={auth.id} className="fws-record">
                            <div className="fws-badges">
                              <DataKindBadge dataKind={auth.dataKind} labels={labels} />
                              <StatusBadge status={auth.verificationStatus} />
                              <span className="fws-badge fws-badge-tier">
                                {JURISDICTION_META[auth.jurisdiction]?.label || auth.jurisdiction}
                              </span>
                            </div>
                            <h3>{auth.title}</h3>
                            <p>{auth.summary}</p>
                            <p className="fws-muted">
                              <strong>Official next step:</strong> {auth.officialNextStep}
                            </p>
                            <p className="fws-muted">
                              Last verified: {auth.lastVerifiedAt}{' '}
                              {url ? (
                                <a href={url} target="_blank" rel="noopener noreferrer">
                                  {t(locale, 'labels.openSource')}
                                </a>
                              ) : null}
                            </p>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                </>
              )}
            </div>

            <aside className="fws-side" aria-label="Quick safety and verification guidance">
              <article className="fws-card">
                <h2>Selected route snapshot</h2>
                {selectedRoute ? (
                  <>
                    <div className="fws-badges">
                      <DataKindBadge dataKind={selectedRoute.dataKind} labels={labels} />
                      <StatusBadge status={selectedRoute.verificationStatus} />
                    </div>
                    <h3 style={{ marginTop: '0.5rem' }}>{selectedRoute.title}</h3>
                    <p className="fws-muted">
                      {selectedRoute.origin} ↔ {selectedRoute.destination}
                    </p>
                    <p className="fws-muted">
                      Last verified: {selectedRoute.lastVerifiedAt || 'Missing'}
                    </p>
                    <button
                      type="button"
                      className="fws-btn fws-btn-small"
                      onClick={() => setActiveTab('journey')}
                    >
                      Open checklist &amp; summary
                    </button>
                  </>
                ) : (
                  <p className="fws-muted">Select a route to include it in your travel summary.</p>
                )}
              </article>

              <article className="fws-card">
                <h2>Before heading to the jetty</h2>
                <ul>
                  <li>Re-check operator status close to departure.</li>
                  <li>Do not board a ferry marked suspended by authorities.</li>
                  <li>Follow crew life-jacket and capacity instructions.</li>
                  <li>Keep a land-based backup route ready during monsoon or tidal windows.</li>
                </ul>
              </article>

              <article className="fws-card">
                <h2>What this tool does not do</h2>
                <ul>
                  <li>Does not sell tickets or reserve seats.</li>
                  <li>Does not show live boat tracking or guaranteed departures.</li>
                  <li>Does not collect passwords, OTPs, ID numbers, or bank details.</li>
                  <li>Does not represent a government authority or issue legal decisions.</li>
                </ul>
              </article>
            </aside>
          </div>
        )}
      </section>
    </main>
  );
}
