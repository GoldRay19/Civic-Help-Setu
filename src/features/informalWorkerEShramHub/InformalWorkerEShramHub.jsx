/**
 * @file InformalWorkerEShramHub.jsx
 * @description Reusable, responsive, accessible civic-service workflow for
 * Informal Worker e-Shram Profile Correction and Benefit Discovery (#7298).
 *
 * Independent informational platform — never implies government affiliation,
 * never guarantees benefits/outcomes, never claims live portal status, and
 * never collects sensitive personal data unnecessarily.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import AdminPanel from './AdminPanel.jsx';
import {
  HUB_META,
  JURISDICTION_PROFILES,
  SERVICE_TRACKS,
  URGENT_HELPLINES,
  WORKER_CATEGORIES,
} from './catalog.js';
import {
  BenefitDiscoveryPanel,
  ChecklistAndBriefPanel,
  FollowUpDiaryPanel,
  GapReportPanel,
  GlossaryPanel,
  InlineSourceCitation,
  OfficialSourcesPanel,
  SourceStatusBadge,
  UpstreamMatrixPanel,
} from './CitizenPanels.jsx';
import {
  applyAdminOverride,
  getEvaluatedSources,
  resolveCitizenPlan,
  revertAdminOverride,
  updateGapReportStatus,
} from './engine.js';
import { createDefaultHubState } from './schema.js';
import { clearHubStorage, loadHubState, saveHubState } from './storage.js';
import { SUPPORTED_LANGUAGES, getCopy } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'matrix',
  'schemes',
  'checklist',
  'diary',
  'sources',
  'gap',
  'glossary',
  'admin',
];

export default function InformalWorkerEShramHub() {
  const [state, setState] = useState(() => loadHubState());
  const [activeTab, setActiveTab] = useState('route');
  const [uiState, setUiState] = useState('ready');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef({});

  const copy = useMemo(() => getCopy(state.language), [state.language]);

  const evaluatedSources = useMemo(
    () => getEvaluatedSources(state.adminOverrides, HUB_META.referenceDate),
    [state.adminOverrides]
  );

  const plan = useMemo(
    () => resolveCitizenPlan(state, evaluatedSources),
    [state, evaluatedSources]
  );

  // Persist strictly when user opts in via consent checkbox
  useEffect(() => {
    saveHubState(state);
  }, [state]);

  // Live online/offline awareness
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  function updateField(field, value) {
    setState((prev) => ({ ...prev, [field]: value }));
  }

  function handleTabKeyDown(e, index) {
    let targetIndex = -1;
    if (e.key === 'ArrowRight') targetIndex = (index + 1) % TAB_KEYS.length;
    else if (e.key === 'ArrowLeft') targetIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (e.key === 'Home') targetIndex = 0;
    else if (e.key === 'End') targetIndex = TAB_KEYS.length - 1;
    if (targetIndex < 0) return;
    e.preventDefault();
    const nextKey = TAB_KEYS[targetIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  }

  function handleToggleEvidence(id) {
    setState((prev) => {
      const current = new Set(prev.checkedEvidenceIds || []);
      if (current.has(id)) current.delete(id);
      else current.add(id);
      return { ...prev, checkedEvidenceIds: Array.from(current) };
    });
  }

  function handleAddFollowUp(entry) {
    setState((prev) => ({
      ...prev,
      followUps: [entry, ...(prev.followUps || [])],
    }));
    setAnnouncement(`Added follow-up: ${entry.label}`);
  }

  function handleDeleteFollowUp(id) {
    setState((prev) => ({
      ...prev,
      followUps: (prev.followUps || []).filter((e) => e.id !== id),
    }));
    setAnnouncement('Removed follow-up entry.');
  }

  function handleQueueGapReport(report) {
    setState((prev) => ({
      ...prev,
      gapReports: [report, ...(prev.gapReports || [])],
    }));
    setAnnouncement('Queued local gap report for Admin Console review.');
  }

  function handleApplyOverride(input) {
    const res = applyAdminOverride(state, input, HUB_META.referenceDate);
    if (res.ok) {
      setState(res.nextState);
      setAnnouncement(`Applied local override to ${input.sourceId}.`);
    }
    return res;
  }

  function handleRevertOverride(sourceId) {
    setState((prev) => revertAdminOverride(prev, sourceId, HUB_META.referenceDate));
    setAnnouncement(`Reverted override for ${sourceId}.`);
  }

  function handleResetAllOverrides() {
    setState((prev) => ({
      ...prev,
      adminOverrides: {},
      adminAuditLog: [
        {
          id: `aud_${Date.now()}`,
          timestamp: HUB_META.referenceDate,
          action: 'overrides_reset_all',
          targetId: 'all',
          summary: 'Reset all local-admin source overrides to catalog baseline.',
        },
        ...(prev.adminAuditLog || []),
      ].slice(0, 50),
    }));
    setAnnouncement('Reset all local overrides.');
  }

  function handleUpdateGapStatus(gapId, nextStatus) {
    setState((prev) => updateGapReportStatus(prev, gapId, nextStatus, HUB_META.referenceDate));
    setAnnouncement(`Updated gap report status to ${nextStatus}.`);
  }

  function handleWipeAll() {
    clearHubStorage();
    setState(createDefaultHubState());
    setAnnouncement(copy.wipeDone);
  }

  return (
    <div className="iwe-shell">
      <a href="#iwe-main-workspace" className="iwe-skip-link">
        {copy.skipLink}
      </a>

      <div className="iwe-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          title={copy.pageTitle}
          subtitle={copy.pageSubtitle}
          badgeText={copy.badgeText}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'e-Shram Profile Correction & Benefit Discovery' },
          ]}
        >
          <div className="iwe-header-controls">
            <label htmlFor="iwe-lang-select" className="sr-only">
              Language
            </label>
            <select
              id="iwe-lang-select"
              value={state.language}
              onChange={(e) => updateField('language', e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.label}
                </option>
              ))}
            </select>

            <div className="iwe-state-switcher" role="group" aria-label={copy.previewStates.label}>
              <span className="iwe-muted">{copy.previewStates.label}</span>
              {['ready', 'loading', 'empty', 'error'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`iwe-btn iwe-btn--small${uiState === mode ? ' is-active' : ''}`}
                  aria-pressed={uiState === mode}
                  onClick={() => setUiState(mode)}
                >
                  {copy.previewStates[mode]}
                </button>
              ))}
            </div>
          </div>
        </StandardPageHeader>

        {!isOnline && (
          <div className="iwe-callout iwe-callout--warning" role="status">
            {copy.offlineBanner}
          </div>
        )}

        <div className="iwe-callout iwe-callout--safeguard" role="note">
          <strong>{copy.noGuaranteeTitle}:</strong> {HUB_META.disclaimer}
        </div>

        <div className="iwe-callout iwe-callout--privacy" role="note">
          <strong>{copy.privacyTitle}:</strong> {HUB_META.privacyNotice}
          <div className="iwe-consent-row">
            <label className="iwe-checkbox">
              <input
                type="checkbox"
                checked={Boolean(state.consentToPersist)}
                onChange={(e) => updateField('consentToPersist', e.target.checked)}
              />
              <span>{copy.consentLabel}</span>
            </label>
            <button type="button" className="iwe-btn iwe-btn--small" onClick={handleWipeAll}>
              {copy.wipeButton}
            </button>
          </div>
        </div>

        <div className="sr-only" aria-live="polite">
          {announcement}
        </div>

        <nav aria-label="Workspace sections" className="iwe-tablist-wrap">
          <div role="tablist" className="iwe-tablist">
            {TAB_KEYS.map((key, index) => {
              const selected = activeTab === key;
              return (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[key] = el;
                  }}
                  id={`iwe-tab-${key}`}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  aria-controls={`iwe-panel-${key}`}
                  tabIndex={selected ? 0 : -1}
                  className={`iwe-tab${selected ? ' is-active' : ''}`}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[key]}
                </button>
              );
            })}
          </div>
        </nav>

        <main id="iwe-main-workspace" tabIndex={-1} className="iwe-main">
          {uiState === 'loading' && (
            <LoadingState
              title="Loading official-source catalog"
              message="Preparing jurisdiction rules and freshness disclosures locally (no live portal call)..."
            />
          )}

          {uiState === 'empty' && (
            <EmptyState
              title="No active profile selected"
              message="Return to Ready state to configure your e-Shram task, worker category, and State/UT jurisdiction."
              actionLabel="Restore Ready view"
              onAction={() => setUiState('ready')}
            />
          )}

          {uiState === 'error' && (
            <ErrorState
              title="Simulated offline/source-read error"
              errorCode="NO_LIVE_INTEGRATION"
              message="Unable to fetch live e-Shram, NPCI, or DBT status. Civic Help Setu is informational only — verify status directly on register.eshram.gov.in or call 14434."
              onRetry={() => setUiState('ready')}
              retryLabel="Return to local guide"
            />
          )}

          {uiState === 'ready' && (
            <div
              id={`iwe-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`iwe-tab-${activeTab}`}
            >
              {activeTab === 'route' && (
                <div className="iwe-stack">
                  <section className="iwe-card" aria-labelledby="iwe-setup-heading">
                    <h2 id="iwe-setup-heading">Configure Your Situation (Zero Personal IDs Needed)</h2>
                    <div className="iwe-grid iwe-grid--3">
                      <div className="iwe-field">
                        <label htmlFor="iwe-track">Service track</label>
                        <select
                          id="iwe-track"
                          value={state.trackId}
                          onChange={(e) => updateField('trackId', e.target.value)}
                        >
                          {SERVICE_TRACKS.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="iwe-field">
                        <label htmlFor="iwe-worker">Worker category</label>
                        <select
                          id="iwe-worker"
                          value={state.workerCategoryId}
                          onChange={(e) => updateField('workerCategoryId', e.target.value)}
                        >
                          {WORKER_CATEGORIES.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="iwe-field">
                        <label htmlFor="iwe-jurisdiction">State / Union Territory</label>
                        <select
                          id="iwe-jurisdiction"
                          value={state.jurisdictionCode}
                          onChange={(e) => updateField('jurisdictionCode', e.target.value)}
                        >
                          {JURISDICTION_PROFILES.map((j) => (
                            <option key={j.code} value={j.code}>
                              {j.name} ({j.freshnessState})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <fieldset className="iwe-fieldset">
                      <legend>Situation flags (used only for routing guidance)</legend>
                      <div className="iwe-flag-grid">
                        <label className="iwe-checkbox">
                          <input
                            type="checkbox"
                            checked={state.hasAadhaarMobileAccess === false}
                            onChange={(e) =>
                              updateField('hasAadhaarMobileAccess', !e.target.checked)
                            }
                          />
                          <span>My Aadhaar-linked mobile SIM is lost / inaccessible</span>
                        </label>
                        <label className="iwe-checkbox">
                          <input
                            type="checkbox"
                            checked={Boolean(state.alreadyHasUan)}
                            onChange={(e) => updateField('alreadyHasUan', e.target.checked)}
                          />
                          <span>I already have (or may have) an e-Shram UAN</span>
                        </label>
                        <label className="iwe-checkbox">
                          <input
                            type="checkbox"
                            checked={Boolean(state.hasStateBoardCard)}
                            onChange={(e) => updateField('hasStateBoardCard', e.target.checked)}
                          />
                          <span>I hold a State Welfare Board card (BOCW / Gig / TNUWWB)</span>
                        </label>
                        <label className="iwe-checkbox">
                          <input
                            type="checkbox"
                            checked={Boolean(state.hasExclusionFlag)}
                            onChange={(e) => updateField('hasExclusionFlag', e.target.checked)}
                          />
                          <span>Portal flagged EPFO / ESIC / income-tax exclusion</span>
                        </label>
                        <label className="iwe-checkbox">
                          <input
                            type="checkbox"
                            checked={Boolean(state.suspectedFraudOrFeeDemand)}
                            onChange={(e) =>
                              updateField('suspectedFraudOrFeeDemand', e.target.checked)
                            }
                          />
                          <span>Someone asked for OTP, APK install, or unofficial agent fee</span>
                        </label>
                      </div>
                    </fieldset>
                  </section>

                  {plan.alerts.length > 0 && (
                    <section className="iwe-stack" aria-label="Branch alerts and disclosures">
                      {plan.alerts.map((alert) => (
                        <div
                          key={alert.id}
                          className={`iwe-callout iwe-callout--${alert.severity === 'critical' ? 'error' : alert.severity === 'warning' ? 'warning' : 'info'}`}
                          role={alert.severity === 'critical' ? 'alert' : 'note'}
                        >
                          <strong>{alert.title}:</strong> {alert.detail}
                        </div>
                      ))}
                    </section>
                  )}

                  <section className="iwe-card" aria-labelledby="iwe-summary-heading">
                    <div className="iwe-subcard__head">
                      <SourceStatusBadge
                        status={plan.jurisdiction.freshnessState}
                        language={state.language}
                      />
                      <span className="iwe-chip">No live portal status</span>
                    </div>
                    <h2 id="iwe-summary-heading">{plan.track.label}</h2>
                    <p>{plan.track.summary}</p>
                    <p className="iwe-callout iwe-callout--warning">
                      <strong>Key warning:</strong> {plan.track.upstreamWarning}
                    </p>
                    <div className="iwe-grid iwe-grid--3">
                      <div className="iwe-subcard">
                        <h3>Fee Rule</h3>
                        <p>{plan.track.feeRule}</p>
                      </div>
                      <div className="iwe-subcard">
                        <h3>Deadline / SLA Rule</h3>
                        <p>{plan.track.deadlineRule}</p>
                      </div>
                      <div className="iwe-subcard">
                        <h3>Worker Category Guidance</h3>
                        <p>{plan.worker.guidance}</p>
                      </div>
                    </div>
                    <p className="iwe-muted">
                      <strong>Live status disclosure:</strong> {plan.liveStatusNote}
                    </p>
                  </section>

                  <section className="iwe-card" aria-labelledby="iwe-tiers-heading">
                    <h2 id="iwe-tiers-heading">
                      4-Tier Jurisdiction-Aware Routing ({plan.jurisdiction.name})
                    </h2>
                    <div className="iwe-grid iwe-grid--2">
                      {plan.tierRoutes.map((tier) => (
                        <article key={tier.id} className="iwe-subcard">
                          <h3>{tier.label}</h3>
                          <p>{tier.action}</p>
                          <p className="iwe-muted">
                            <strong>Does not handle:</strong> {tier.doesNotHandle}
                          </p>
                          <InlineSourceCitation source={tier.source} language={state.language} />
                        </article>
                      ))}
                    </div>
                  </section>

                  <section className="iwe-card" aria-labelledby="iwe-track-sources-heading">
                    <h2 id="iwe-track-sources-heading">Traceable Official Sources for This Track</h2>
                    <div className="iwe-stack">
                      {plan.trackSources.map((src) => (
                        <div key={src.id} className="iwe-subcard">
                          <strong>{src.title}</strong>
                          <p className="iwe-muted">{src.summary}</p>
                          <InlineSourceCitation source={src} language={state.language} />
                        </div>
                      ))}
                    </div>
                    <div className="iwe-helpline-strip" aria-label="Official helplines">
                      {URGENT_HELPLINES.map((h) => (
                        <span key={h.id} className="iwe-chip">
                          {h.label}: <strong>{h.number}</strong>
                        </span>
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {activeTab === 'matrix' && (
                <UpstreamMatrixPanel
                  evaluatedSources={evaluatedSources}
                  language={state.language}
                />
              )}

              {activeTab === 'schemes' && (
                <BenefitDiscoveryPanel
                  workerCategoryId={state.workerCategoryId}
                  evaluatedSources={evaluatedSources}
                  language={state.language}
                />
              )}

              {activeTab === 'checklist' && (
                <ChecklistAndBriefPanel
                  state={state}
                  plan={plan}
                  onToggleEvidence={handleToggleEvidence}
                />
              )}

              {activeTab === 'diary' && (
                <FollowUpDiaryPanel
                  state={state}
                  plan={plan}
                  onAddFollowUp={handleAddFollowUp}
                  onDeleteFollowUp={handleDeleteFollowUp}
                  language={state.language}
                />
              )}

              {activeTab === 'sources' && (
                <OfficialSourcesPanel
                  evaluatedSources={evaluatedSources}
                  language={state.language}
                />
              )}

              {activeTab === 'gap' && (
                <GapReportPanel
                  gapReports={state.gapReports}
                  onQueueGapReport={handleQueueGapReport}
                />
              )}

              {activeTab === 'glossary' && <GlossaryPanel />}

              {activeTab === 'admin' && (
                <AdminPanel
                  state={state}
                  evaluatedSources={evaluatedSources}
                  onApplyOverride={handleApplyOverride}
                  onRevertOverride={handleRevertOverride}
                  onResetAllOverrides={handleResetAllOverrides}
                  onUpdateGapStatus={handleUpdateGapStatus}
                  language={state.language}
                />
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
