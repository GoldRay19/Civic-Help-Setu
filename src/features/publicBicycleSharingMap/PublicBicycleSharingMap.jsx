/**
 * @file PublicBicycleSharingMap.jsx
 * @description Main workspace for Public Bicycle Sharing Dock Availability and
 * Safety Defect Reporting Map (#6108).
 *
 * Independent civic-information tool:
 * - Reuses StandardPageHeader and AsyncStatePanel (Loading, Empty, Error/Retry).
 * - Never fabricates live availability, fees, deadlines, contacts, or approvals.
 * - Strictly separates national, state, district, municipal, and agency rules.
 * - Strictly separates user-entered unverified local notes from official records.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_AS_OF_DATE,
  DEMO_DEFECT_REPORTS,
  DEMO_DOCK_STATIONS,
  JURISDICTION_RULES,
  JURISDICTION_TIERS,
  OFFICIAL_SOURCE_REFERENCES,
  VERIFICATION_STATUSES,
} from './catalog.js';
import {
  appendChangeHistory,
  detectDuplicateDocks,
  evaluateRecordFreshness,
  filterDirectoryItems,
  getCategoryLabel,
  groupRulesByJurisdiction,
} from './engine.js';
import { redactSensitiveText, safeHttpUrl } from './privacy.js';
import { clearWorkspaceDraft, loadWorkspaceDraft, saveWorkspaceDraft } from './storage.js';
import { getCopy, PBS_GLOSSARY, SUPPORTED_LOCALES } from './translations.js';
import DockSchematicMap from './DockSchematicMap.jsx';
import CitizenJourney from './CitizenJourney.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import './workspace.css';

const TAB_KEYS = ['map', 'rules', 'journey', 'defects', 'audit', 'glossary'];

const INITIAL_DRAFT = {
  dockId: 'dock-d01',
  dockCode: 'PBS-DEMO-01',
  observedAt: DEFAULT_AS_OF_DATE,
  categoryId: 'dock_lock_failure',
  severity: 'moderate_safety',
  summary: '',
  safetyRiskNote: '',
  evidenceDescription: '',
  operatorRefNote: '',
  officialStatus: 'not_confirmed_by_authority',
};

function statusBadgeClass(status) {
  if (status === 'verified') return 'pbs-badge pbs-badge--verified';
  if (status === 'conflicting' || status === 'unavailable') return 'pbs-badge pbs-badge--conflicting';
  if (status === 'superseded') return 'pbs-badge pbs-badge--superseded';
  return 'pbs-badge pbs-badge--warning';
}

export default function PublicBicycleSharingMap({
  initialLoadState = 'ready',
  asOfDate = DEFAULT_AS_OF_DATE,
}) {
  const [locale, setLocale] = useState('en');
  const [role, setRole] = useState('resident');
  const [activeTab, setActiveTab] = useState('map');
  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [simulateOffline, setSimulateOffline] = useState(false);

  const [docks, setDocks] = useState(DEMO_DOCK_STATIONS);
  const [rules, setRules] = useState(JURISDICTION_RULES);
  const [selectedDockId, setSelectedDockId] = useState(DEMO_DOCK_STATIONS[0].id);

  const [filters, setFilters] = useState({
    query: '',
    jurisdiction: 'all',
    status: 'all',
    corridor: 'all',
    onlyFlagged: false,
  });

  const [storageInfo] = useState(() => loadWorkspaceDraft('default'));
  const [completedSteps, setCompletedSteps] = useState(
    () => storageInfo.data?.completedSteps || [],
  );
  const [checkedEvidence, setCheckedEvidence] = useState(
    () => storageInfo.data?.checkedEvidence || [],
  );
  const [draft, setDraft] = useState(() => ({
    ...INITIAL_DRAFT,
    ...(storageInfo.data?.draft || {}),
  }));
  const [localDefects, setLocalDefects] = useState(
    () => storageInfo.data?.localDefects || [],
  );
  const [lastSavedAt, setLastSavedAt] = useState(storageInfo.data?.savedAt || '');
  const [storageMode, setStorageMode] = useState(storageInfo.storageMode);
  const [saveNotice, setSaveNotice] = useState(null);

  const [reviewForm, setReviewForm] = useState({
    targetId: JURISDICTION_RULES[2].id,
    action: 'reviewer_note',
    newStatus: 'stale',
    summary: '',
  });
  const [reviewFeedback, setReviewFeedback] = useState(null);

  const tabRefs = useRef([]);
  const copy = getCopy(locale);
  const effectiveOffline = !isOnline || simulateOffline;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const savedAt = new Date().toISOString().slice(11, 19);
    const result = saveWorkspaceDraft('default', {
      completedSteps,
      checkedEvidence,
      draft,
      localDefects,
      savedAt,
    });
    setStorageMode(result.storageMode);
    setLastSavedAt(savedAt);
  }, [completedSteps, checkedEvidence, draft, localDefects]);

  const corridors = useMemo(
    () => Array.from(new Set(docks.map((d) => d.corridor))).sort(),
    [docks],
  );

  const filteredDocks = useMemo(
    () => filterDirectoryItems(docks, filters, asOfDate),
    [docks, filters, asOfDate],
  );

  const filteredRules = useMemo(
    () => filterDirectoryItems(rules, filters, asOfDate),
    [rules, filters, asOfDate],
  );

  const groupedRules = useMemo(
    () => groupRulesByJurisdiction(filteredRules, asOfDate),
    [filteredRules, asOfDate],
  );

  const duplicateDocks = useMemo(() => detectDuplicateDocks(docks), [docks]);

  const flaggedCount = useMemo(() => {
    const dockFlags = docks.filter((d) => evaluateRecordFreshness(d, asOfDate).needsReview).length;
    const ruleFlags = rules.filter((r) => evaluateRecordFreshness(r, asOfDate).needsReview).length;
    return dockFlags + ruleFlags;
  }, [docks, rules, asOfDate]);

  const selectedDock = useMemo(() => {
    const found = filteredDocks.find((d) => d.id === selectedDockId);
    if (found) return found;
    const fallback = docks.find((d) => d.id === selectedDockId);
    return fallback ? { ...fallback, freshness: evaluateRecordFreshness(fallback, asOfDate) } : null;
  }, [filteredDocks, docks, selectedDockId, asOfDate]);

  const combinedDefects = useMemo(
    () => [...localDefects, ...DEMO_DEFECT_REPORTS],
    [localDefects],
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleRetry = () => {
    setLoadState('loading');
    setRetryCount((c) => c + 1);
    setTimeout(() => {
      setLoadState('ready');
    }, 60);
  };

  const handleResetFilters = () => {
    setFilters({
      query: '',
      jurisdiction: 'all',
      status: 'all',
      corridor: 'all',
      onlyFlagged: false,
    });
  };

  const handleSaveLocalDefect = (validation) => {
    if (!validation.valid) return;
    const safeSummary = redactSensitiveText(draft.summary, { maxLength: 600 });
    const safeEvidence = redactSensitiveText(draft.evidenceDescription, { maxLength: 600 });
    const entry = {
      id: `local-${localDefects.length + 1}-${Date.now()}`,
      dockId: draft.dockId,
      dockCode: draft.dockCode || 'UNSPECIFIED',
      categoryId: draft.categoryId,
      severity: draft.severity,
      summary: safeSummary.text,
      evidenceNote: safeEvidence.text,
      observedAt: draft.observedAt,
      recordOrigin: 'user_entered_local',
      officialStatus: 'not_confirmed_by_authority',
      reviewerNotes: 'Local unverified draft only — never transmitted or treated as official case status.',
    };
    setLocalDefects((prev) => [entry, ...prev]);
    setSaveNotice({
      title: 'Saved to local unverified log',
      message: safeSummary.hadSensitiveData
        ? `Sensitive details were automatically redacted (${safeSummary.redactedKinds.join(', ')}).`
        : 'Stored only in your browser. Submit through an official channel when ready.',
    });
  };

  const handleClearDraft = () => {
    clearWorkspaceDraft('default');
    setDraft(INITIAL_DRAFT);
    setCompletedSteps([]);
    setCheckedEvidence([]);
    setLocalDefects([]);
    setSaveNotice({
      title: 'Local draft cleared',
      message: 'All locally saved journey steps, checklist marks, and local defect notes were removed.',
    });
  };

  const handleReviewerSubmit = (event) => {
    event.preventDefault();
    const isRule = rules.some((r) => r.id === reviewForm.targetId);
    const list = isRule ? rules : docks;
    const target = list.find((item) => item.id === reviewForm.targetId);
    if (!target) return;

    const result = appendChangeHistory(target, {
      actorRole: role,
      action: reviewForm.action,
      field: reviewForm.action === 'reviewer_note' ? 'reviewerNotes' : 'verificationStatus',
      summary: reviewForm.summary,
      timestamp: `${asOfDate}T12:00:00Z`,
      newStatus: reviewForm.action === 'verified' ? 'verified' : reviewForm.newStatus,
      newReviewerNote: reviewForm.action === 'reviewer_note' ? reviewForm.summary : null,
    });

    if (!result.ok) {
      setReviewFeedback({ ok: false, message: result.error });
      return;
    }

    if (isRule) {
      setRules((prev) => prev.map((r) => (r.id === target.id ? result.record : r)));
    } else {
      setDocks((prev) => prev.map((d) => (d.id === target.id ? result.record : d)));
    }
    setReviewForm((prev) => ({ ...prev, summary: '' }));
    setReviewFeedback({
      ok: true,
      message: `Recorded audit entry ${result.entry.id} for ${target.id} (local demo session only).`,
    });
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <div className="pbs-workspace">
      <a href="#pbs-main-panel" className="pbs-skip-link pbs-no-print">
        Skip to workspace content
      </a>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="warning"
        title={copy.title}
        subtitle={copy.subtitle}
      >
        <div className="pbs-toolbar pbs-no-print">
          <label className="pbs-control-group">
            <span>{copy.languageLabel}:</span>
            <select
              className="pbs-select"
              aria-label={copy.languageLabel}
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
            >
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.label}
                </option>
              ))}
            </select>
          </label>

          <label className="pbs-control-group">
            <span>{copy.roleLabel}:</span>
            <select
              className="pbs-select"
              aria-label={copy.roleLabel}
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="resident">{copy.roleResident}</option>
              <option value="reviewer">{copy.roleReviewer}</option>
            </select>
          </label>

          <button
            type="button"
            className="pbs-btn"
            aria-pressed={simulateOffline}
            onClick={() => setSimulateOffline((v) => !v)}
          >
            {simulateOffline ? copy.exitOfflinePreview : copy.simulateOffline}
          </button>

          <button
            type="button"
            className="pbs-btn"
            onClick={() => setLoadState('error')}
          >
            {copy.simulateError}
          </button>
        </div>
      </StandardPageHeader>

      <div className="pbs-banner pbs-banner--warning" role="note">
        <div>
          <strong>{copy.independenceTitle}</strong>
          <span>{copy.independenceBody}</span>
        </div>
      </div>

      {effectiveOffline && (
        <div className="pbs-banner pbs-banner--info" role="status" aria-live="polite">
          <div>
            <strong>Offline mode active</strong>
            <span>{copy.offlineBanner}</span>
          </div>
        </div>
      )}

      <section className="pbs-stats-grid" aria-label="Directory summary metrics">
        <div className="pbs-stat-card">
          <div className="pbs-stat-value">{docks.length}</div>
          <div className="pbs-stat-label">{copy.stats.totalDocks}</div>
        </div>
        <div className="pbs-stat-card">
          <div className="pbs-stat-value">{flaggedCount}</div>
          <div className="pbs-stat-label">{copy.stats.flaggedRecords}</div>
        </div>
        <div className="pbs-stat-card">
          <div className="pbs-stat-value">{OFFICIAL_SOURCE_REFERENCES.length}</div>
          <div className="pbs-stat-label">{copy.stats.officialSources}</div>
        </div>
        <div className="pbs-stat-card">
          <div className="pbs-stat-value">{localDefects.length}</div>
          <div className="pbs-stat-label">{copy.stats.localDrafts}</div>
        </div>
      </section>

      {loadState === 'loading' && (
        <LoadingState
          title="Loading bicycle-sharing directory"
          message="Checking source provenance, freshness dates, and jurisdiction rules..."
        />
      )}

      {loadState === 'error' && (
        <ErrorState
          title="Directory temporarily unavailable"
          message="Could not refresh the bicycle-sharing source catalog. Local drafts remain safe."
          errorCode="PBS-CATALOG-ERR"
          onRetry={handleRetry}
          retryLabel={copy.retryLabel}
          retryCount={retryCount}
          maxRetries={3}
        />
      )}

      {loadState === 'ready' && (
        <>
          <div className="pbs-tablist pbs-no-print" role="tablist" aria-label="Bicycle sharing directory views">
            {TAB_KEYS.map((key, idx) => (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`pbs-tab-${key}`}
                type="button"
                role="tab"
                className="pbs-tab"
                aria-selected={activeTab === key}
                aria-controls="pbs-main-panel"
                tabIndex={activeTab === key ? 0 : -1}
                onClick={() => setActiveTab(key)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {copy.tabs[key]}
              </button>
            ))}
          </div>

          {(activeTab === 'map' || activeTab === 'rules') && (
            <section className="pbs-filter-bar pbs-no-print" aria-label="Filter directory records">
              <div className="pbs-field">
                <label htmlFor="pbs-search">{copy.filters.searchLabel}</label>
                <input
                  id="pbs-search"
                  type="search"
                  className="pbs-input"
                  value={filters.query}
                  placeholder={copy.filters.searchPlaceholder}
                  onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                />
              </div>

              <div className="pbs-field">
                <label htmlFor="pbs-filter-tier">{copy.filters.jurisdictionLabel}</label>
                <select
                  id="pbs-filter-tier"
                  className="pbs-select"
                  value={filters.jurisdiction}
                  onChange={(e) => setFilters((f) => ({ ...f, jurisdiction: e.target.value }))}
                >
                  <option value="all">{copy.filters.allJurisdictions}</option>
                  {JURISDICTION_TIERS.map((tier) => (
                    <option key={tier} value={tier}>
                      {copy.jurisdictionLabels[tier]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pbs-field">
                <label htmlFor="pbs-filter-status">{copy.filters.statusLabel}</label>
                <select
                  id="pbs-filter-status"
                  className="pbs-select"
                  value={filters.status}
                  onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
                >
                  <option value="all">{copy.filters.allStatuses}</option>
                  {VERIFICATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {copy.statusLabels[st]}
                    </option>
                  ))}
                </select>
              </div>

              {activeTab === 'map' && (
                <div className="pbs-field">
                  <label htmlFor="pbs-filter-corridor">{copy.filters.corridorLabel}</label>
                  <select
                    id="pbs-filter-corridor"
                    className="pbs-select"
                    value={filters.corridor}
                    onChange={(e) => setFilters((f) => ({ ...f, corridor: e.target.value }))}
                  >
                    <option value="all">{copy.filters.allCorridors}</option>
                    {corridors.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pbs-field" style={{ justifyContent: 'flex-end' }}>
                <label className="pbs-checkbox-row">
                  <input
                    type="checkbox"
                    checked={filters.onlyFlagged}
                    onChange={(e) => setFilters((f) => ({ ...f, onlyFlagged: e.target.checked }))}
                  />
                  <span>{copy.filters.onlyFlagged}</span>
                </label>
                <button type="button" className="pbs-btn" onClick={handleResetFilters}>
                  {copy.filters.reset}
                </button>
              </div>
            </section>
          )}

          <div
            id="pbs-main-panel"
            role="tabpanel"
            aria-labelledby={`pbs-tab-${activeTab}`}
            tabIndex={-1}
          >
            {activeTab === 'map' && (
              <>
                {filteredDocks.length === 0 ? (
                  <EmptyState
                    title={copy.emptyTitle}
                    message={copy.emptyMessage}
                    actionLabel={copy.filters.reset}
                    onAction={handleResetFilters}
                    provenanceNote="No fabricated fallback docks are shown."
                  />
                ) : (
                  <>
                    <div className="pbs-map-layout">
                      <DockSchematicMap
                        docks={filteredDocks}
                        selectedDockId={selectedDock?.id}
                        onSelectDock={setSelectedDockId}
                        statusLabels={copy.statusLabels}
                      />

                      <section className="pbs-panel" aria-live="polite" aria-label="Selected dock details">
                        {selectedDock ? (
                          <>
                            <div className="pbs-badge-row" style={{ marginTop: 0 }}>
                              <span className="pbs-badge">{selectedDock.dockCode}</span>
                              <span className={statusBadgeClass(selectedDock.freshness.effectiveStatus)}>
                                {copy.statusLabels[selectedDock.freshness.effectiveStatus] ||
                                  selectedDock.freshness.effectiveStatus}
                              </span>
                              <span className="pbs-badge pbs-badge--warning">{copy.demoBadge}</span>
                            </div>
                            <h2 style={{ margin: '0.35rem 0' }}>{selectedDock.name}</h2>
                            <p className="pbs-meta">
                              <strong>Jurisdiction:</strong>{' '}
                              {copy.jurisdictionLabels[selectedDock.jurisdiction]} · {selectedDock.wardLabel}
                              <br />
                              <strong>Authority:</strong> {selectedDock.issuingAuthority}
                              <br />
                              <strong>Corridor:</strong> {selectedDock.corridor}
                              <br />
                              <strong>Published capacity:</strong>{' '}
                              {selectedDock.publishedCapacity === null
                                ? 'Not published (incomplete)'
                                : `${selectedDock.publishedCapacity} racks`}
                              <br />
                              <strong>Live availability:</strong> Not connected (never estimated)
                              <br />
                              <strong>Published / Effective / Verified:</strong> {selectedDock.publicationDate} /{' '}
                              {selectedDock.effectiveDate} / {selectedDock.lastVerifiedAt} (
                              {selectedDock.freshness.ageDays === null
                                ? 'date missing'
                                : `${selectedDock.freshness.ageDays} days old`}
                              )
                            </p>
                            <p className="pbs-meta">{selectedDock.accessNotes}</p>
                            <p className="pbs-meta">
                              <strong>Accessibility tags (demo):</strong>{' '}
                              {selectedDock.accessibility.stepFreeApproach ? 'Step-free ramp listed' : 'No step-free ramp confirmed'} ·{' '}
                              {selectedDock.accessibility.tactilePaving ? 'Tactile strip listed' : 'Tactile strip unconfirmed'} ·{' '}
                              {selectedDock.accessibility.lightingListed ? 'Lighting listed' : 'Lighting unconfirmed'}
                            </p>
                            {selectedDock.freshness.flags.length > 0 && (
                              <div className="pbs-banner pbs-banner--warning">
                                <div>
                                  <strong>Review flags: {selectedDock.freshness.flags.join(', ')}</strong>
                                  <span>{selectedDock.reviewerNotes}</span>
                                </div>
                              </div>
                            )}
                            <div className="pbs-actions-row pbs-no-print">
                              {safeHttpUrl(selectedDock.sourceUrl) && (
                                <a
                                  className="pbs-btn"
                                  href={safeHttpUrl(selectedDock.sourceUrl)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  View Source Reference
                                </a>
                              )}
                              <button
                                type="button"
                                className="pbs-btn pbs-btn--primary"
                                onClick={() => {
                                  setDraft((d) => ({
                                    ...d,
                                    dockId: selectedDock.id,
                                    dockCode: selectedDock.dockCode,
                                  }));
                                  setActiveTab('journey');
                                }}
                              >
                                Report Safety Defect Draft
                              </button>
                            </div>
                          </>
                        ) : (
                          <p className="pbs-meta">Select a dock pin or card to inspect its details.</p>
                        )}
                      </section>
                    </div>

                    <section aria-labelledby="pbs-dock-list-heading">
                      <h2 id="pbs-dock-list-heading">Dock Directory List ({filteredDocks.length})</h2>
                      <div className="pbs-card-grid">
                        {filteredDocks.map((dock) => {
                          const isSelected = selectedDock?.id === dock.id;
                          return (
                            <article
                              key={dock.id}
                              className={`pbs-card ${isSelected ? 'pbs-card--selected' : ''}`}
                            >
                              <div className="pbs-badge-row" style={{ margin: 0 }}>
                                <span className="pbs-badge">{dock.dockCode}</span>
                                <span className={statusBadgeClass(dock.freshness.effectiveStatus)}>
                                  {copy.statusLabels[dock.freshness.effectiveStatus]}
                                </span>
                                <span className="pbs-badge">
                                  {copy.jurisdictionLabels[dock.jurisdiction]}
                                </span>
                              </div>
                              <h3 style={{ margin: '0.2rem 0 0', fontSize: '1.05rem' }}>{dock.name}</h3>
                              <p className="pbs-meta" style={{ margin: 0 }}>
                                {dock.corridor} · {dock.wardLabel} · Verified: {dock.lastVerifiedAt}
                              </p>
                              <p className="pbs-meta" style={{ margin: 0 }}>
                                {dock.accessNotes}
                              </p>
                              <div className="pbs-actions-row pbs-no-print">
                                <button
                                  type="button"
                                  className="pbs-btn"
                                  aria-pressed={isSelected}
                                  onClick={() => setSelectedDockId(dock.id)}
                                >
                                  {isSelected ? 'Selected on Map' : 'Inspect Dock'}
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  </>
                )}
              </>
            )}

            {activeTab === 'rules' && (
              <div>
                {filteredRules.length === 0 ? (
                  <EmptyState
                    title={copy.emptyTitle}
                    message={copy.emptyMessage}
                    actionLabel={copy.filters.reset}
                    onAction={handleResetFilters}
                  />
                ) : (
                  JURISDICTION_TIERS.map((tier) => {
                    const tierRules = groupedRules[tier];
                    if (tierRules.length === 0) return null;
                    return (
                      <section
                        key={tier}
                        className="pbs-tier-section"
                        aria-labelledby={`pbs-tier-${tier}`}
                      >
                        <h2 id={`pbs-tier-${tier}`} style={{ marginTop: 0 }}>
                          {copy.jurisdictionLabels[tier]} Rules ({tierRules.length})
                        </h2>
                        <div className="pbs-card-grid">
                          {tierRules.map((rule) => {
                            const href = safeHttpUrl(rule.sourceUrl);
                            return (
                              <article key={rule.id} className="pbs-card">
                                <div className="pbs-badge-row" style={{ margin: 0 }}>
                                  <span className={statusBadgeClass(rule.freshness.effectiveStatus)}>
                                    {copy.statusLabels[rule.freshness.effectiveStatus]}
                                  </span>
                                  <span className="pbs-badge">v{rule.version}</span>
                                  <span className="pbs-badge">
                                    {rule.dataKind === 'official_reference'
                                      ? copy.officialBadge
                                      : copy.demoBadge}
                                  </span>
                                </div>
                                <h3 style={{ margin: '0.2rem 0 0', fontSize: '1.05rem' }}>
                                  {rule.title}
                                </h3>
                                <p className="pbs-meta" style={{ margin: 0 }}>
                                  <strong>Authority:</strong> {rule.issuingAuthority}
                                  <br />
                                  <strong>Jurisdiction:</strong> {rule.jurisdictionLabel}
                                  <br />
                                  <strong>Published:</strong> {rule.publicationDate} ·{' '}
                                  <strong>Effective:</strong> {rule.effectiveDate} ·{' '}
                                  <strong>Last verified:</strong> {rule.lastVerifiedAt}
                                </p>
                                <p style={{ margin: '0.25rem 0', lineHeight: 1.5 }}>{rule.summary}</p>
                                {rule.supersededById && (
                                  <p className="pbs-meta" style={{ margin: 0 }}>
                                    <strong>Superseded by:</strong> {rule.supersededById}
                                  </p>
                                )}
                                {rule.supersedesId && (
                                  <p className="pbs-meta" style={{ margin: 0 }}>
                                    <strong>Supersedes:</strong> {rule.supersedesId}
                                  </p>
                                )}
                                {rule.conflictWithId && (
                                  <p className="pbs-meta" style={{ margin: 0 }}>
                                    <strong>Conflict flagged with:</strong> {rule.conflictWithId}
                                  </p>
                                )}
                                <p className="pbs-meta" style={{ margin: 0 }}>
                                  <strong>Reviewer note:</strong> {rule.reviewerNotes}
                                </p>
                                <details>
                                  <summary className="pbs-meta" style={{ cursor: 'pointer' }}>
                                    Amendment history ({rule.amendmentHistory.length})
                                  </summary>
                                  <ul className="pbs-list pbs-meta">
                                    {rule.amendmentHistory.map((h) => (
                                      <li key={`${rule.id}-${h.version}-${h.date}`}>
                                        v{h.version} ({h.date}): {h.summary}
                                      </li>
                                    ))}
                                  </ul>
                                </details>
                                {href && (
                                  <a
                                    className="pbs-link"
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    Authoritative portal ({rule.sourceUrl})
                                  </a>
                                )}
                              </article>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })
                )}

                <section className="pbs-panel" aria-labelledby="pbs-official-refs-heading">
                  <h2 id="pbs-official-refs-heading">
                    Verified Official Portal References ({OFFICIAL_SOURCE_REFERENCES.length})
                  </h2>
                  <div className="pbs-table-wrap">
                    <table className="pbs-table">
                      <thead>
                        <tr>
                          <th>Reference</th>
                          <th>Issuing Authority</th>
                          <th>Scope</th>
                          <th>Last Verified</th>
                        </tr>
                      </thead>
                      <tbody>
                        {OFFICIAL_SOURCE_REFERENCES.map((ref) => (
                          <tr key={ref.id}>
                            <td>
                              <a
                                className="pbs-link"
                                href={safeHttpUrl(ref.sourceUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {ref.title}
                              </a>
                            </td>
                            <td>{ref.issuingAuthority}</td>
                            <td>{ref.scopeNote}</td>
                            <td>{ref.lastVerifiedAt}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'journey' && (
              <CitizenJourney
                copy={copy}
                docks={docks}
                rules={rules}
                selectedDock={selectedDock}
                existingDefects={combinedDefects}
                completedSteps={completedSteps}
                onToggleStep={(id) =>
                  setCompletedSteps((prev) =>
                    prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
                  )
                }
                checkedEvidence={checkedEvidence}
                onToggleEvidence={(id) =>
                  setCheckedEvidence((prev) =>
                    prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
                  )
                }
                draft={draft}
                onChangeDraft={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
                onSaveLocalDefect={handleSaveLocalDefect}
                onClearDraft={handleClearDraft}
                storageMode={storageMode}
                lastSavedAt={lastSavedAt}
                saveNotice={saveNotice}
                onPrint={handlePrint}
              />
            )}

            {activeTab === 'defects' && (
              <section className="pbs-panel" aria-labelledby="pbs-defects-heading">
                <h2 id="pbs-defects-heading">
                  Reported Defect Notes (Unverified & Demo — Never Official Status)
                </h2>
                <p className="pbs-meta">
                  Every entry below is either your local browser draft or an anonymized illustrative example.
                  Duplicate dock check found <strong>{duplicateDocks.length}</strong> duplicate dock entries in the
                  current catalog.
                </p>
                <div className="pbs-table-wrap">
                  <table className="pbs-table">
                    <thead>
                      <tr>
                        <th>Dock</th>
                        <th>Category / Severity</th>
                        <th>Summary (Redacted)</th>
                        <th>Origin Label</th>
                        <th>Official Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {combinedDefects.map((def) => (
                        <tr key={def.id}>
                          <td>
                            <strong>{def.dockCode}</strong>
                            <div className="pbs-meta">{def.observedAt}</div>
                          </td>
                          <td>
                            {getCategoryLabel(def.categoryId)}
                            <div>
                              <span
                                className={`pbs-badge ${
                                  def.severity === 'critical_safety'
                                    ? 'pbs-badge--critical'
                                    : 'pbs-badge--warning'
                                }`}
                              >
                                {def.severity}
                              </span>
                            </div>
                          </td>
                          <td>{def.summary}</td>
                          <td>
                            <span className="pbs-badge pbs-badge--warning">
                              {def.recordOrigin === 'user_entered_local'
                                ? copy.userEnteredBadge
                                : copy.demoBadge}
                            </span>
                          </td>
                          <td>Not confirmed by authority</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {activeTab === 'audit' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <section className="pbs-panel" aria-labelledby="pbs-review-form-heading">
                  <h2 id="pbs-review-form-heading">
                    Reviewer Moderation & Verification (Role: {role})
                  </h2>
                  <p className="pbs-meta">
                    Only reviewer accounts may append official verification updates or change flags. Switch the view
                    mode selector in the header to test permission enforcement. Changes stay in local demo memory only.
                  </p>

                  <form onSubmit={handleReviewerSubmit}>
                    <div className="pbs-grid-2">
                      <div className="pbs-field">
                        <label htmlFor="pbs-rev-target">Target record</label>
                        <select
                          id="pbs-rev-target"
                          className="pbs-select"
                          value={reviewForm.targetId}
                          onChange={(e) => setReviewForm((f) => ({ ...f, targetId: e.target.value }))}
                        >
                          {rules.map((r) => (
                            <option key={r.id} value={r.id}>
                              [Rule] {r.id} — {r.title}
                            </option>
                          ))}
                          {docks.map((d) => (
                            <option key={d.id} value={d.id}>
                              [Dock] {d.dockCode} — {d.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="pbs-field">
                        <label htmlFor="pbs-rev-action">Audit action</label>
                        <select
                          id="pbs-rev-action"
                          className="pbs-select"
                          value={reviewForm.action}
                          onChange={(e) => setReviewForm((f) => ({ ...f, action: e.target.value }))}
                        >
                          <option value="reviewer_note">Append reviewer note</option>
                          <option value="verified">Mark source verified</option>
                          <option value="flagged_status">Update review status flag</option>
                        </select>
                      </div>

                      {reviewForm.action === 'flagged_status' && (
                        <div className="pbs-field">
                          <label htmlFor="pbs-rev-status">New status</label>
                          <select
                            id="pbs-rev-status"
                            className="pbs-select"
                            value={reviewForm.newStatus}
                            onChange={(e) => setReviewForm((f) => ({ ...f, newStatus: e.target.value }))}
                          >
                            {VERIFICATION_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {copy.statusLabels[st]}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="pbs-field" style={{ marginTop: '0.8rem' }}>
                      <label htmlFor="pbs-rev-summary">Audit reason (redacted automatically)</label>
                      <input
                        id="pbs-rev-summary"
                        type="text"
                        className="pbs-input"
                        value={reviewForm.summary}
                        onChange={(e) => setReviewForm((f) => ({ ...f, summary: e.target.value }))}
                        placeholder="Explain what source was checked or why status changed"
                      />
                    </div>

                    <div className="pbs-actions-row">
                      <button type="submit" className="pbs-btn pbs-btn--primary">
                        Append Audit Entry
                      </button>
                    </div>
                  </form>

                  {reviewFeedback && (
                    <div
                      className={`pbs-banner ${
                        reviewFeedback.ok ? 'pbs-banner--info' : 'pbs-banner--error'
                      }`}
                      role={reviewFeedback.ok ? 'status' : 'alert'}
                      style={{ marginTop: '0.85rem' }}
                    >
                      <div>
                        <strong>{reviewFeedback.ok ? 'Audit updated' : 'Action blocked'}</strong>
                        <span>{reviewFeedback.message}</span>
                      </div>
                    </div>
                  )}
                </section>

                <section className="pbs-panel" aria-labelledby="pbs-audit-table-heading">
                  <h2 id="pbs-audit-table-heading">Auditable Change History Log</h2>
                  <div className="pbs-table-wrap">
                    <table className="pbs-table">
                      <thead>
                        <tr>
                          <th>Timestamp</th>
                          <th>Record</th>
                          <th>Actor Role</th>
                          <th>Action</th>
                          <th>Summary</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...rules, ...docks].flatMap((rec) =>
                          (rec.changeHistory || []).map((entry) => (
                            <tr key={entry.id}>
                              <td>{entry.timestamp}</td>
                              <td>{rec.dockCode || rec.id}</td>
                              <td>{entry.actorRole}</td>
                              <td>{entry.action}</td>
                              <td>{entry.summary}</td>
                            </tr>
                          )),
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'glossary' && (
              <section className="pbs-panel" aria-labelledby="pbs-glossary-heading">
                <h2 id="pbs-glossary-heading">Plain-Language Official Terminology Glossary</h2>
                <p className="pbs-meta">
                  Verified regulatory terms are distinguished from general civic guidance. Prepared for multilingual
                  expansion (English & Hindi included).
                </p>
                <div className="pbs-card-grid">
                  {PBS_GLOSSARY.map((item) => (
                    <article key={item.id} className="pbs-card">
                      <div className="pbs-badge-row" style={{ margin: 0 }}>
                        <span
                          className={`pbs-badge ${
                            item.kind === 'verified_term' ? 'pbs-badge--verified' : ''
                          }`}
                        >
                          {item.kind === 'verified_term' ? 'Official term' : 'General guidance'}
                        </span>
                      </div>
                      <h3 style={{ margin: '0.2rem 0 0', fontSize: '1.05rem' }}>
                        {item.term[locale] || item.term.en}
                      </h3>
                      <p style={{ margin: 0, lineHeight: 1.5 }}>
                        {item.plainDefinition[locale] || item.plainDefinition.en}
                      </p>
                      <p className="pbs-meta" style={{ margin: 0 }}>
                        <strong>Context:</strong> {item.officialContext[locale] || item.officialContext.en}
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        </>
      )}
    </div>
  );
}
