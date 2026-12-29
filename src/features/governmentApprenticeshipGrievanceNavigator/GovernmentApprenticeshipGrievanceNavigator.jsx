/**
 * @file GovernmentApprenticeshipGrievanceNavigator.jsx
 * @description Reusable, responsive, accessible civic-service workflow for
 * government apprenticeship registration, contract verification, stipend
 * discrepancies, training-provider complaints, and completion certification
 * (#7300). Includes citizen and local-admin maintenance experiences.
 *
 * Independent informational platform — never implies government affiliation,
 * never claims live portal/DBT status, never guarantees outcomes, and never
 * collects sensitive personal data unnecessarily.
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
  LIFECYCLE_TRACKS,
  NAVIGATOR_META,
  PROVIDER_TYPES,
  STATE_PROFILES,
  STATUTORY_STATUSES,
  URGENT_HELPLINES,
} from './catalog.js';
import {
  EvidenceAndBriefPanel,
  EscalationAndLogPanel,
  GapReportPanel,
  GlossaryPanel,
  InlineSourceCitation,
  OfficialSourcesPanel,
  PortalVsEmployerPanel,
  SourceStatusBadge,
  StipendCheckPanel,
} from './CitizenPanels.jsx';
import {
  applyAdminOverride,
  getEvaluatedSources,
  resolveNavigatorPlan,
} from './engine.js';
import {
  DEFAULT_REFERENCE_DATE,
  createDefaultNavigatorState,
  isValidIsoDate,
} from './schema.js';
import {
  clearNavigatorStorage,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, getCopy } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'router',
  'compare',
  'stipend',
  'checklist',
  'escalation',
  'sources',
  'report',
  'glossary',
  'admin',
];

export default function GovernmentApprenticeshipGrievanceNavigator({
  initialViewState = 'ready',
  initialTab = 'router',
}) {
  const [workspace, setWorkspace] = useState(() => loadNavigatorState());
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'router'
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [referenceDate, setReferenceDate] = useState(DEFAULT_REFERENCE_DATE);
  const [announcement, setAnnouncement] = useState('');
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const tabRefs = useRef([]);
  const copy = getCopy(workspace.lang);
  const effectiveRefDate = isValidIsoDate(referenceDate)
    ? referenceDate
    : DEFAULT_REFERENCE_DATE;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    saveNavigatorState(workspace);
  }, [workspace]);

  const evaluatedSources = useMemo(
    () => getEvaluatedSources(workspace.adminOverrides, effectiveRefDate),
    [workspace.adminOverrides, effectiveRefDate]
  );

  const plan = useMemo(
    () =>
      resolveNavigatorPlan({
        trackId: workspace.trackId,
        statusId: workspace.statusId,
        stateId: workspace.stateId,
        providerType: workspace.providerType,
        areaType: workspace.areaType,
        flags: workspace.flags,
        adminOverrides: workspace.adminOverrides,
        referenceDate: effectiveRefDate,
      }),
    [workspace, effectiveRefDate]
  );

  function updateField(patch) {
    setWorkspace((prev) => ({ ...prev, ...patch }));
  }

  function toggleFlag(flagKey) {
    setWorkspace((prev) => ({
      ...prev,
      flags: { ...prev.flags, [flagKey]: !prev.flags[flagKey] },
    }));
  }

  function toggleEvidence(evidenceId) {
    setWorkspace((prev) => {
      const exists = prev.checkedEvidenceIds.includes(evidenceId);
      return {
        ...prev,
        checkedEvidenceIds: exists
          ? prev.checkedEvidenceIds.filter((id) => id !== evidenceId)
          : [...prev.checkedEvidenceIds, evidenceId],
      };
    });
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TAB_KEYS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleClearLocal() {
    clearNavigatorStorage();
    setWorkspace(createDefaultNavigatorState());
    setAnnouncement('All local workspace data cleared.');
  }

  function handleSaveOverride(input) {
    const result = applyAdminOverride(
      workspace.adminOverrides,
      workspace.adminAuditLog,
      input
    );
    if (result.valid) {
      setWorkspace((prev) => ({
        ...prev,
        adminOverrides: result.adminOverrides,
        adminAuditLog: result.adminAuditLog,
      }));
      setAnnouncement(`Saved local source override for ${input.sourceId}.`);
    }
    return result;
  }

  function handleRevertOverride(sourceId) {
    setWorkspace((prev) => {
      const nextOverrides = { ...prev.adminOverrides };
      delete nextOverrides[sourceId];
      const entry = {
        id: `aud_rev_${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorLabel: 'Catalog Reviewer',
        action: 'override_reverted',
        targetId: sourceId,
        summary: 'Reverted local override to repository baseline.',
      };
      return {
        ...prev,
        adminOverrides: nextOverrides,
        adminAuditLog: [entry, ...prev.adminAuditLog].slice(0, 100),
      };
    });
    setAnnouncement(`Reverted local override for ${sourceId}.`);
  }

  function handleResetAllOverrides() {
    setWorkspace((prev) => ({
      ...prev,
      adminOverrides: {},
      adminAuditLog: [
        {
          id: `aud_reset_${Date.now()}`,
          timestamp: new Date().toISOString(),
          actorLabel: 'Catalog Reviewer',
          action: 'overrides_reset_all',
          targetId: 'all',
          summary: 'Reset all local overrides to baseline catalog.',
        },
        ...prev.adminAuditLog,
      ].slice(0, 100),
    }));
    setAnnouncement('All local overrides reset.');
  }

  function handleUpdateGapStatus(reportId, nextStatus) {
    setWorkspace((prev) => ({
      ...prev,
      gapReports: prev.gapReports.map((r) =>
        r.id === reportId ? { ...r, status: nextStatus } : r
      ),
      adminAuditLog: [
        {
          id: `aud_gap_${Date.now()}`,
          timestamp: new Date().toISOString(),
          actorLabel: 'Catalog Reviewer',
          action: 'gap_status_updated',
          targetId: reportId,
          summary: `Gap report status -> ${nextStatus}`,
        },
        ...prev.adminAuditLog,
      ].slice(0, 100),
    }));
  }

  return (
    <div className="gag-shell">
      <a href="#gag-main-panel" className="gag-skip-link">
        {copy.skipLink}
      </a>

      <div className="gag-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <div className="gag-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={`Issue #${NAVIGATOR_META.issueNumber} • v${NAVIGATOR_META.ruleVersion}`}
          badgeType="accent"
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Apprenticeship Contract & Stipend Navigator' },
          ]}
        >
          <div className="gag-header-controls">
            <label className="gag-control-inline">
              <span>{copy.languageLabel}</span>
              <select
                value={workspace.lang}
                onChange={(e) => updateField({ lang: e.target.value })}
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="gag-control-inline">
              <span>Reference Date</span>
              <input
                type="date"
                value={effectiveRefDate}
                onChange={(e) => setReferenceDate(e.target.value)}
              />
            </label>

            <label className="gag-control-inline">
              <span>{copy.statePreviewLabel}</span>
              <select
                value={viewState}
                onChange={(e) => setViewState(e.target.value)}
              >
                <option value="ready">{copy.previewReady}</option>
                <option value="loading">{copy.previewLoading}</option>
                <option value="empty">{copy.previewEmpty}</option>
                <option value="error">{copy.previewError}</option>
              </select>
            </label>
          </div>
        </StandardPageHeader>

        <div className="gag-banner gag-banner--safeguard" role="note">
          <strong>{copy.safeguardBanner}</strong>
        </div>

        <div className="gag-banner gag-banner--warning" role="note">
          {copy.noLiveStatusNotice}
        </div>

        {isOffline && (
          <div className="gag-banner gag-banner--warning" role="status">
            {copy.offlineBanner}
          </div>
        )}

        <div className="gag-helpline-strip" aria-label="Urgent helplines">
          {URGENT_HELPLINES.map((h) => (
            <span key={h.id} className="gag-helpline-pill">
              <strong>{h.number}</strong> — {h.label}
            </span>
          ))}
        </div>

        <div className="gag-mode-bar">
          <div className="gag-mode-actions">
            <button
              type="button"
              className={`gag-btn ${activeTab !== 'admin' ? 'gag-btn--primary' : ''}`}
              onClick={() => setActiveTab('router')}
            >
              {copy.modeCitizen}
            </button>
            <button
              type="button"
              className={`gag-btn ${activeTab === 'admin' ? 'gag-btn--primary' : ''}`}
              onClick={() => setActiveTab('admin')}
            >
              {copy.modeAdmin}
            </button>
          </div>

          <div className="gag-mode-actions">
            <label className="gag-checkbox-label" style={{ padding: '0.35rem 0.65rem' }}>
              <input
                type="checkbox"
                checked={workspace.storageConsent}
                onChange={(e) => updateField({ storageConsent: e.target.checked })}
              />
              <span>{copy.consentLabel}</span>
            </label>
            <button type="button" className="gag-btn gag-btn--danger" onClick={handleClearLocal}>
              {copy.clearLocalBtn}
            </button>
          </div>
        </div>

        {viewState === 'loading' && (
          <LoadingState
            title="Loading Apprenticeship Navigator"
            message="Preparing verified statutory references and jurisdiction routes..."
          />
        )}

        {viewState === 'empty' && (
          <EmptyState
            title="No Matching Guidance Selected"
            message="Select a lifecycle track and State/UT jurisdiction to inspect portal steps, employer obligations, and escalation paths."
            actionLabel="Restore Default View"
            onAction={() => setViewState('ready')}
            provenanceNote={`Catalog v${NAVIGATOR_META.ruleVersion} — no live government API connected.`}
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to Load Guidance Snapshot"
            message="Simulated local load error preview. Retry to restore the embedded verified catalog."
            errorCode="LOCAL_PREVIEW"
            retryCount={retryCount}
            maxRetries={3}
            onRetry={() => {
              setRetryCount((c) => c + 1);
              setViewState('ready');
              setAnnouncement('Restored default guidance view.');
            }}
          />
        )}

        {viewState === 'ready' && (
          <>
            <div role="tablist" aria-label="Navigator sections" className="gag-tablist">
              {TAB_KEYS.map((key, idx) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`gag-tab-${key}`}
                  aria-selected={activeTab === key}
                  aria-controls="gag-main-panel"
                  tabIndex={activeTab === key ? 0 : -1}
                  className="gag-tab"
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {copy.tabs[key]}
                </button>
              ))}
            </div>

            <main
              id="gag-main-panel"
              role="tabpanel"
              aria-labelledby={`gag-tab-${activeTab}`}
              tabIndex={-1}
            >
              {activeTab === 'router' && (
                <section aria-labelledby="gag-router-heading">
                  <div className="gag-card">
                    <h2 id="gag-router-heading">Jurisdiction-Aware Apprenticeship Router</h2>
                    <div className="gag-grid-2">
                      <div className="gag-field">
                        <label htmlFor="gag-track-select">{copy.labels.track}</label>
                        <select
                          id="gag-track-select"
                          className="gag-select"
                          value={workspace.trackId}
                          onChange={(e) => updateField({ trackId: e.target.value })}
                        >
                          {LIFECYCLE_TRACKS.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="gag-field">
                        <label htmlFor="gag-status-select">{copy.labels.status}</label>
                        <select
                          id="gag-status-select"
                          className="gag-select"
                          value={workspace.statusId}
                          onChange={(e) => updateField({ statusId: e.target.value })}
                        >
                          {STATUTORY_STATUSES.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="gag-field">
                        <label htmlFor="gag-state-select">{copy.labels.state}</label>
                        <select
                          id="gag-state-select"
                          className="gag-select"
                          value={workspace.stateId}
                          onChange={(e) => updateField({ stateId: e.target.value })}
                        >
                          {STATE_PROFILES.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.name} ({st.code})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="gag-field">
                        <label htmlFor="gag-provider-select">{copy.labels.provider}</label>
                        <select
                          id="gag-provider-select"
                          className="gag-select"
                          value={workspace.providerType}
                          onChange={(e) => updateField({ providerType: e.target.value })}
                        >
                          {PROVIDER_TYPES.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <fieldset style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '0.75rem', marginBottom: '0.9rem' }}>
                      <legend style={{ fontWeight: 700, padding: '0 0.4rem' }}>
                        {copy.labels.area}
                      </legend>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
                        <label className="gag-control-inline">
                          <input
                            type="radio"
                            name="areaType"
                            value="urban"
                            checked={workspace.areaType === 'urban'}
                            onChange={() => updateField({ areaType: 'urban' })}
                          />
                          <span>{copy.labels.urban}</span>
                        </label>
                        <label className="gag-control-inline">
                          <input
                            type="radio"
                            name="areaType"
                            value="rural"
                            checked={workspace.areaType === 'rural'}
                            onChange={() => updateField({ areaType: 'rural' })}
                          />
                          <span>{copy.labels.rural}</span>
                        </label>
                      </div>
                    </fieldset>

                    <h3>{copy.labels.flagsHeading}</h3>
                    <div className="gag-checkbox-grid">
                      <label className="gag-checkbox-label">
                        <input
                          type="checkbox"
                          checked={workspace.flags.safetyRisk}
                          onChange={() => toggleFlag('safetyRisk')}
                        />
                        <span>Immediate safety hazard, injury, or coercion</span>
                      </label>
                      <label className="gag-checkbox-label">
                        <input
                          type="checkbox"
                          checked={workspace.flags.minorUnder18}
                          onChange={() => toggleFlag('minorUnder18')}
                        />
                        <span>Under-18 apprentice / late-shift issue</span>
                      </label>
                      <label className="gag-checkbox-label">
                        <input
                          type="checkbox"
                          checked={workspace.flags.retaliationRisk}
                          onChange={() => toggleFlag('retaliationRisk')}
                        />
                        <span>Retaliation risk (bypass direct HR desk)</span>
                      </label>
                      <label className="gag-checkbox-label">
                        <input
                          type="checkbox"
                          checked={workspace.flags.feeOrOtpScam}
                          onChange={() => toggleFlag('feeOrOtpScam')}
                        />
                        <span>Registration fee demand / OTP / DBT scam</span>
                      </label>
                    </div>
                  </div>

                  <div className="gag-card">
                    <h3>{plan.status.label}</h3>
                    <p>{plan.status.summary}</p>
                    <p>
                      <strong>Primary channel:</strong> {plan.status.authorityChannel}
                    </p>
                  </div>

                  {plan.transparencyAlerts.length > 0 && (
                    <div className="gag-card">
                      <h3>Transparent Data-Quality Alerts</h3>
                      {plan.transparencyAlerts.map((alert, idx) => (
                        <div key={`alert-${idx}`} className="gag-banner gag-banner--warning">
                          <div style={{ marginBottom: '0.25rem' }}>
                            <SourceStatusBadge status={alert.status} lang={workspace.lang} />{' '}
                            <strong>{alert.title}</strong>
                          </div>
                          <div>{alert.message}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="gag-card">
                    <h3>{copy.labels.authorityHeading}</h3>
                    <div className="gag-grid-2">
                      {plan.authorityMatrix.map((row) => (
                        <article key={row.tier} className="gag-split-panel">
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <strong>{row.tierLabel}</strong>
                            {row.bypassed && (
                              <span className="gag-badge gag-badge--expired">Bypassed (Safety)</span>
                            )}
                          </div>
                          <p style={{ margin: '0.35rem 0' }}>
                            <strong>{row.authority}</strong>
                          </p>
                          <p style={{ margin: '0.25rem 0' }}>{row.action}</p>
                          <InlineSourceCitation source={row.source} lang={workspace.lang} />
                        </article>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {activeTab === 'compare' && (
                <PortalVsEmployerPanel plan={plan} copy={copy} lang={workspace.lang} />
              )}

              {activeTab === 'stipend' && (
                <StipendCheckPanel
                  bandId={workspace.qualificationBandId}
                  onBandChange={(bandId) => updateField({ qualificationBandId: bandId })}
                  statusId={workspace.statusId}
                  plan={plan}
                  lang={workspace.lang}
                />
              )}

              {activeTab === 'checklist' && (
                <EvidenceAndBriefPanel
                  plan={plan}
                  checkedEvidenceIds={workspace.checkedEvidenceIds}
                  onToggleEvidence={toggleEvidence}
                  onAnnounce={setAnnouncement}
                />
              )}

              {activeTab === 'escalation' && (
                <EscalationAndLogPanel
                  plan={plan}
                  followUpEntries={workspace.followUpEntries}
                  onAddFollowUp={(entry) =>
                    setWorkspace((prev) => ({
                      ...prev,
                      followUpEntries: [entry, ...prev.followUpEntries].slice(0, 50),
                    }))
                  }
                  onDeleteFollowUp={(id) =>
                    setWorkspace((prev) => ({
                      ...prev,
                      followUpEntries: prev.followUpEntries.filter((item) => item.id !== id),
                    }))
                  }
                  lang={workspace.lang}
                />
              )}

              {activeTab === 'sources' && (
                <OfficialSourcesPanel sources={evaluatedSources} lang={workspace.lang} />
              )}

              {activeTab === 'report' && (
                <GapReportPanel
                  onSubmitGapReport={(report) =>
                    setWorkspace((prev) => ({
                      ...prev,
                      gapReports: [report, ...prev.gapReports].slice(0, 50),
                    }))
                  }
                />
              )}

              {activeTab === 'glossary' && <GlossaryPanel />}

              {activeTab === 'admin' && (
                <AdminPanel
                  evaluatedSources={evaluatedSources}
                  adminOverrides={workspace.adminOverrides}
                  adminAuditLog={workspace.adminAuditLog}
                  gapReports={workspace.gapReports}
                  onSaveOverride={handleSaveOverride}
                  onRevertOverride={handleRevertOverride}
                  onResetAllOverrides={handleResetAllOverrides}
                  onUpdateGapStatus={handleUpdateGapStatus}
                  lang={workspace.lang}
                />
              )}
            </main>
          </>
        )}
      </div>
    </div>
  );
}
