/**
 * @file OldAgePensionResolution.jsx
 * @description Comprehensive, reusable, responsive, keyboard-accessible
 * workflow for Old Age Pension Life Certificate submission channels,
 * authentication failures, delayed credits, bank corrections, escalation,
 * and local administrator source maintenance (#7293).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  AUTH_FAILURE_SCENARIOS,
  GUIDE_META,
  OFFICIAL_SOURCES,
  PAYMENT_ISSUE_SCENARIOS,
  SCHEME_PROFILES,
  STATE_PROFILES,
} from './catalog.js';
import {
  applyAdminSourceUpdate,
  mergeSourcesWithOverrides,
  resolvePensionRoute,
} from './engine.js';
import {
  AdminMaintenancePanel,
  ChecklistAndDraftPanel,
  EscalationPanel,
  FollowUpLogPanel,
  GlossaryPanel,
  SourceLinkCard,
  SourcesDirectoryPanel,
  StatusBadge,
  TroubleshootPanel,
} from './ResolutionPanels.jsx';
import {
  AGE_BANDS,
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
  MOBILITY_MODES,
  PROBLEM_AREAS,
} from './schema.js';
import {
  clearWorkspaceState,
  createDefaultState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'troubleshoot',
  'checklist',
  'followup',
  'escalation',
  'sources',
  'admin',
  'glossary',
];

export default function OldAgePensionResolution({
  initialViewState = 'ready',
  initialTab = 'route',
}) {
  const initialSaved = useMemo(() => loadWorkspaceState(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'route'
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [bannerMessage, setBannerMessage] = useState('');
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const [state, setState] = useState(initialSaved);
  const tabRefs = useRef([]);
  const copy = getCopy(lang);
  const effectiveRefDate = isValidIsoDate(state.referenceDate)
    ? state.referenceDate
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
    saveWorkspaceState(state);
  }, [state]);

  const mergedSources = useMemo(
    () => mergeSourcesWithOverrides(OFFICIAL_SOURCES, state.adminOverrides),
    [state.adminOverrides]
  );

  const routeResult = useMemo(
    () =>
      resolvePensionRoute(
        {
          schemeId: state.schemeId,
          stateId: state.stateId,
          problemArea: state.problemArea,
          ageBand: state.ageBand,
          mobilityMode: state.mobilityMode,
          authFailureId: state.authFailureId,
          paymentIssueId: state.paymentIssueId,
          monthsDelayed: state.monthsDelayed,
          daysSinceBankComplaint: state.daysSinceBankComplaint,
          bankRejectedComplaint: state.bankRejectedComplaint,
          referenceDate: state.referenceDate,
        },
        mergedSources
      ),
    [state, mergedSources]
  );

  function updateField(field, value) {
    setBannerMessage('');
    setState((prev) => ({ ...prev, [field]: value }));
  }

  function handleToggleDoc(docId) {
    setState((prev) => {
      const exists = prev.checkedDocIds.includes(docId);
      const checkedDocIds = exists
        ? prev.checkedDocIds.filter((id) => id !== docId)
        : [...prev.checkedDocIds, docId];
      return { ...prev, checkedDocIds };
    });
  }

  function handleAddFollowUp(entry) {
    setState((prev) => ({
      ...prev,
      followUpEntries: [entry, ...prev.followUpEntries].slice(0, 100),
    }));
  }

  function handleDeleteFollowUp(id) {
    setState((prev) => ({
      ...prev,
      followUpEntries: prev.followUpEntries.filter((e) => e.id !== id),
    }));
  }

  function handleAdminUpdate(rawUpdate) {
    const result = applyAdminSourceUpdate(
      state.adminOverrides,
      state.adminAuditLog,
      OFFICIAL_SOURCES,
      rawUpdate
    );
    if (result.valid) {
      setState((prev) => ({
        ...prev,
        adminOverrides: result.overrides,
        adminAuditLog: result.auditLog,
      }));
    }
    return result;
  }

  function handleResetAdminOverrides() {
    setState((prev) => ({ ...prev, adminOverrides: {}, adminAuditLog: [] }));
  }

  function handleResetAll() {
    clearWorkspaceState();
    setState(createDefaultState());
    setBannerMessage(copy.clearConfirmMsg);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleRetry() {
    setRetryCount((c) => c + 1);
    setViewState('ready');
  }

  if (viewState === 'loading') {
    return (
      <main className="oap-workspace">
        <StandardPageHeader eyebrow={copy.eyebrow} badgeText={copy.badge} title={copy.title} subtitle={copy.subtitle} />
        <LoadingState
          title="Loading pension resolution guide"
          message="Preparing verified channels, state variations, and offline checklists..."
        />
      </main>
    );
  }

  if (viewState === 'error') {
    return (
      <main className="oap-workspace">
        <StandardPageHeader eyebrow={copy.eyebrow} badgeText={copy.badge} title={copy.title} subtitle={copy.subtitle} />
        <ErrorState
          title="Unable to display workflow"
          message="A temporary display error interrupted the workspace. Retry to reload local reference data."
          errorCode="OAP_UI_ERR"
          onRetry={handleRetry}
          retryCount={retryCount}
          maxRetries={3}
        />
      </main>
    );
  }

  const route = routeResult.route;

  return (
    <main className="oap-workspace">
      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="accent"
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
        maxWidth="840px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Old Age Pension Resolution' },
        ]}
      >
        <div className="oap-header-bar">
          <div className="oap-lang-group" role="group" aria-label="Language selection">
            {SUPPORTED_LANGUAGES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`oap-btn oap-btn--small${lang === item.id ? ' oap-btn--primary' : ''}`}
                aria-pressed={lang === item.id}
                onClick={() => setLang(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <span className="oap-version-pill">
            Rule version: {GUIDE_META.ruleVersion} • Reviewed: {GUIDE_META.lastReviewedDate}
          </span>
        </div>
      </StandardPageHeader>

      {isOffline && (
        <div className="oap-alert oap-alert--warning" role="status" aria-live="polite">
          {copy.offlineBanner}
        </div>
      )}

      <section className="oap-safeguards" aria-label="Platform safeguards and privacy notice">
        <p><strong>Non-affiliation &amp; non-guarantee:</strong> {GUIDE_META.platformNotice}</p>
        <p><strong>No live status check:</strong> {copy.liveStatusWarning}</p>
        <p><strong>Privacy:</strong> {GUIDE_META.privacyNotice}</p>
      </section>

      {bannerMessage && (
        <div className="oap-alert oap-alert--success" role="status" aria-live="polite">
          {bannerMessage}
        </div>
      )}

      <div
        className="oap-tablist"
        role="tablist"
        aria-label="Old Age Pension Resolution sections"
      >
        {TAB_KEYS.map((key, index) => {
          const isSelected = activeTab === key;
          return (
            <button
              key={key}
              id={`oap-tab-${key}`}
              ref={(el) => { tabRefs.current[index] = el; }}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`oap-panel-${key}`}
              tabIndex={isSelected ? 0 : -1}
              className={`oap-tab${isSelected ? ' oap-tab--active' : ''}`}
              onClick={() => setActiveTab(key)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {copy.tabs[key]}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Route & Channels */}
      <div
        id="oap-panel-route"
        role="tabpanel"
        aria-labelledby="oap-tab-route"
        hidden={activeTab !== 'route'}
        className="oap-tabpanel"
      >
        <section className="oap-card" aria-labelledby="oap-form-heading">
          <div className="oap-card__head">
            <h2 id="oap-form-heading">{copy.formHeading}</h2>
            <button type="button" className="oap-btn oap-btn--small" onClick={handleResetAll}>
              {copy.resetBtn}
            </button>
          </div>

          <div className="oap-grid-2">
            <div className="oap-field">
              <label htmlFor="oap-scheme">{copy.schemeLabel}</label>
              <select
                id="oap-scheme"
                value={state.schemeId}
                onChange={(e) => updateField('schemeId', e.target.value)}
              >
                {SCHEME_PROFILES.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>

            <div className="oap-field">
              <label htmlFor="oap-state">{copy.stateLabel}</label>
              <select
                id="oap-state"
                value={state.stateId}
                onChange={(e) => updateField('stateId', e.target.value)}
              >
                {STATE_PROFILES.map((st) => (
                  <option key={st.id} value={st.id}>{st.name}</option>
                ))}
              </select>
            </div>

            <div className="oap-field">
              <label htmlFor="oap-problem">{copy.problemLabel}</label>
              <select
                id="oap-problem"
                value={state.problemArea}
                onChange={(e) => updateField('problemArea', e.target.value)}
              >
                {PROBLEM_AREAS.map((pa) => (
                  <option key={pa} value={pa}>{copy.problemOptions[pa]}</option>
                ))}
              </select>
            </div>

            <div className="oap-field">
              <label htmlFor="oap-age">{copy.ageLabel}</label>
              <select
                id="oap-age"
                value={state.ageBand}
                onChange={(e) => updateField('ageBand', e.target.value)}
              >
                {AGE_BANDS.map((band) => (
                  <option key={band} value={band}>{copy.ageOptions[band]}</option>
                ))}
              </select>
            </div>

            <div className="oap-field">
              <label htmlFor="oap-mobility">{copy.mobilityLabel}</label>
              <select
                id="oap-mobility"
                value={state.mobilityMode}
                onChange={(e) => updateField('mobilityMode', e.target.value)}
              >
                {MOBILITY_MODES.map((m) => (
                  <option key={m} value={m}>{copy.mobilityOptions[m]}</option>
                ))}
              </select>
            </div>

            <div className="oap-field">
              <label htmlFor="oap-ref-date">{copy.refDateLabel}</label>
              <input
                id="oap-ref-date"
                type="date"
                value={state.referenceDate}
                onChange={(e) => updateField('referenceDate', e.target.value)}
              />
            </div>

            {state.problemArea === 'auth_failure' && (
              <div className="oap-field">
                <label htmlFor="oap-auth-failure">{copy.authFailureLabel}</label>
                <select
                  id="oap-auth-failure"
                  value={state.authFailureId}
                  onChange={(e) => updateField('authFailureId', e.target.value)}
                >
                  {AUTH_FAILURE_SCENARIOS.map((a) => (
                    <option key={a.id} value={a.id}>{a.label}</option>
                  ))}
                </select>
              </div>
            )}

            {(state.problemArea === 'delayed_credit' ||
              state.problemArea === 'bank_correction' ||
              state.problemArea === 'escalation') && (
              <>
                <div className="oap-field">
                  <label htmlFor="oap-pay-issue">{copy.paymentIssueLabel}</label>
                  <select
                    id="oap-pay-issue"
                    value={state.paymentIssueId}
                    onChange={(e) => updateField('paymentIssueId', e.target.value)}
                  >
                    {PAYMENT_ISSUE_SCENARIOS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </div>
                <div className="oap-field">
                  <label htmlFor="oap-months-delayed">{copy.monthsDelayedLabel}</label>
                  <input
                    id="oap-months-delayed"
                    type="number"
                    min="0"
                    max="120"
                    value={state.monthsDelayed}
                    onChange={(e) => updateField('monthsDelayed', e.target.value)}
                  />
                </div>
                <div className="oap-field">
                  <label htmlFor="oap-bank-days">{copy.bankDaysLabel}</label>
                  <input
                    id="oap-bank-days"
                    type="number"
                    min="0"
                    max="3650"
                    value={state.daysSinceBankComplaint}
                    onChange={(e) => updateField('daysSinceBankComplaint', e.target.value)}
                    placeholder="e.g., 32"
                  />
                </div>
                <div className="oap-field oap-field--checkbox">
                  <label className="oap-checkbox-label">
                    <input
                      type="checkbox"
                      checked={state.bankRejectedComplaint}
                      onChange={(e) => updateField('bankRejectedComplaint', e.target.checked)}
                    />
                    <span>{copy.bankRejectedLabel}</span>
                  </label>
                </div>
              </>
            )}
          </div>

          {!routeResult.valid && (
            <div className="oap-alert oap-alert--error" role="alert">
              <strong>Please correct your inputs:</strong>
              <ul>
                {routeResult.errors.map((err, i) => <li key={i}>{err}</li>)}
              </ul>
            </div>
          )}
        </section>

        {route && (
          <div className="oap-panel-stack">
            {route.freshnessWarnings.length > 0 && (
              <div className="oap-alert oap-alert--warning" role="note">
                <strong>Source verification warning:</strong>
                <ul>
                  {route.freshnessWarnings.map((w) => (
                    <li key={w.sourceId}>
                      <strong>{w.title}</strong> ({w.status}): {w.note}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {route.ageWarning && (
              <div className="oap-alert oap-alert--info" role="note">{route.ageWarning}</div>
            )}
            {route.delayNotice && (
              <div className="oap-alert oap-alert--warning" role="note">{route.delayNotice}</div>
            )}

            <section className="oap-card" aria-labelledby="oap-summary-heading">
              <h2 id="oap-summary-heading">Recommended Path &amp; Key Facts</h2>
              <div className="oap-summary-grid">
                <div className="oap-summary-tile">
                  <span className="oap-tile-label">Administering Scheme</span>
                  <strong>{route.scheme.label}</strong>
                  <p className="oap-body-sm">{route.scheme.description}</p>
                </div>
                <div className="oap-summary-tile">
                  <span className="oap-tile-label">State / Local Office</span>
                  <strong>{route.state.schemeLabel}</strong>
                  <p className="oap-body-sm">{route.state.primaryAuthority}</p>
                  <p className="oap-meta"><strong>Offline alternative:</strong> {route.state.offlineAlternative}</p>
                </div>
                <div className="oap-summary-tile">
                  <span className="oap-tile-label">Verification Cycle</span>
                  <p className="oap-body-sm">{route.cycleGuidance}</p>
                  <p className="oap-meta"><strong>State note:</strong> {route.state.verificationNote}</p>
                </div>
                <div className="oap-summary-tile">
                  <span className="oap-tile-label">State Rate / Helpline</span>
                  <p className="oap-body-sm">{route.state.topUpNote}</p>
                  <p className="oap-meta">{route.state.helpline}</p>
                </div>
              </div>

              <h3>Immediate Next Steps</h3>
              <ol className="oap-steps">
                {route.summaryActions.map((step, i) => <li key={i}>{step}</li>)}
              </ol>

              <div className="oap-actions">
                <button type="button" className="oap-btn oap-btn--primary" onClick={() => setActiveTab('checklist')}>
                  Open Checklist &amp; Draft
                </button>
                <button type="button" className="oap-btn" onClick={() => setActiveTab('escalation')}>
                  View Escalation Ladder
                </button>
                <button type="button" className="oap-btn" onClick={() => setActiveTab('troubleshoot')}>
                  Auth &amp; Bank Fix
                </button>
              </div>
            </section>

            <section className="oap-card" aria-labelledby="oap-channels-heading">
              <h2 id="oap-channels-heading">Submission Channels &amp; Offline Alternatives ({route.channels.length})</h2>
              <p className="oap-muted">
                Ranked for <strong>{route.scheme.shortLabel}</strong> and <strong>{copy.mobilityOptions[state.mobilityMode]}</strong>.
              </p>
              <div className="oap-channel-grid">
                {route.channels.map((ch) => (
                  <article key={ch.id} className={`oap-channel-card${ch.exactMobilityFit ? ' oap-channel-card--match' : ''}`}>
                    <div className="oap-channel-card__head">
                      <h3>{ch.title}</h3>
                      <div className="oap-badge-row">
                        <span className="oap-badge oap-badge--neutral">{ch.offline ? 'Offline / Assisted' : 'Digital'}</span>
                        {ch.exactMobilityFit && (
                          <span className="oap-badge oap-badge--verified">✓ Mode match</span>
                        )}
                        {ch.source && (
                          <StatusBadge
                            status={ch.source.freshness.effectiveStatus}
                            labelOverride={ch.source.freshness.statusLabel}
                          />
                        )}
                      </div>
                    </div>
                    <p className="oap-body-sm">{ch.summary}</p>
                    <p className="oap-meta"><strong>Best for:</strong> {ch.bestFor}</p>
                    <p className="oap-meta"><strong>Fee note:</strong> {ch.feeNote}</p>
                    <p className="oap-inline-warn">{ch.caveat}</p>
                    {ch.source?.freshness?.safeUrl && (
                      <a
                        href={ch.source.freshness.safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="oap-link"
                      >
                        Official source: {ch.source.title} <span className="oap-sr-only">(opens in a new tab)</span>
                      </a>
                    )}
                  </article>
                ))}
              </div>
            </section>

            {route.portalSource && (
              <section className="oap-card" aria-labelledby="oap-state-source-heading">
                <h2 id="oap-state-source-heading">Primary Jurisdiction Source</h2>
                <SourceLinkCard source={route.portalSource} />
              </section>
            )}
          </div>
        )}
      </div>

      {/* Tab 2: Auth & Bank Troubleshooting */}
      <div
        id="oap-panel-troubleshoot"
        role="tabpanel"
        aria-labelledby="oap-tab-troubleshoot"
        hidden={activeTab !== 'troubleshoot'}
        className="oap-tabpanel"
      >
        <TroubleshootPanel
          route={route}
          sources={mergedSources}
          referenceDate={effectiveRefDate}
        />
      </div>

      {/* Tab 3: Checklist & Draft */}
      <div
        id="oap-panel-checklist"
        role="tabpanel"
        aria-labelledby="oap-tab-checklist"
        hidden={activeTab !== 'checklist'}
        className="oap-tabpanel"
      >
        {route ? (
          <ChecklistAndDraftPanel
            route={route}
            checkedDocIds={state.checkedDocIds}
            onToggleDoc={handleToggleDoc}
          />
        ) : (
          <div className="oap-alert oap-alert--error" role="alert">
            Fix invalid inputs in Tab 1 to generate a tailored checklist and draft.
          </div>
        )}
      </div>

      {/* Tab 4: Follow-Up Log */}
      <div
        id="oap-panel-followup"
        role="tabpanel"
        aria-labelledby="oap-tab-followup"
        hidden={activeTab !== 'followup'}
        className="oap-tabpanel"
      >
        <FollowUpLogPanel
          entries={state.followUpEntries}
          onAddEntry={handleAddFollowUp}
          onDeleteEntry={handleDeleteFollowUp}
          referenceDate={effectiveRefDate}
        />
      </div>

      {/* Tab 5: Escalation */}
      <div
        id="oap-panel-escalation"
        role="tabpanel"
        aria-labelledby="oap-tab-escalation"
        hidden={activeTab !== 'escalation'}
        className="oap-tabpanel"
      >
        {route ? (
          <EscalationPanel route={route} />
        ) : (
          <div className="oap-alert oap-alert--error" role="alert">
            Fix invalid inputs in Tab 1 to compute the verified escalation ladder.
          </div>
        )}
      </div>

      {/* Tab 6: Official Sources */}
      <div
        id="oap-panel-sources"
        role="tabpanel"
        aria-labelledby="oap-tab-sources"
        hidden={activeTab !== 'sources'}
        className="oap-tabpanel"
      >
        <SourcesDirectoryPanel
          sources={mergedSources}
          referenceDate={effectiveRefDate}
        />
      </div>

      {/* Tab 7: Admin Content Maintenance */}
      <div
        id="oap-panel-admin"
        role="tabpanel"
        aria-labelledby="oap-tab-admin"
        hidden={activeTab !== 'admin'}
        className="oap-tabpanel"
      >
        <AdminMaintenancePanel
          sources={mergedSources}
          auditLog={state.adminAuditLog}
          referenceDate={effectiveRefDate}
          onApplyUpdate={handleAdminUpdate}
          onResetOverrides={handleResetAdminOverrides}
        />
      </div>

      {/* Tab 8: Glossary */}
      <div
        id="oap-panel-glossary"
        role="tabpanel"
        aria-labelledby="oap-tab-glossary"
        hidden={activeTab !== 'glossary'}
        className="oap-tabpanel"
      >
        <GlossaryPanel />
      </div>
    </main>
  );
}
