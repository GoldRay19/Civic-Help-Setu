/**
 * @file DomesticViolenceOscServiceNavigator.jsx
 * @description Confidential, jurisdiction-aware, accessible Domestic Violence
 * Protection and One-Stop Centre Service Navigator (#7291).
 * Independent informational platform — never implies government affiliation,
 * guarantees outcomes, claims live status, or collects sensitive narratives.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AdminMaintenancePanel } from './AdminMaintenancePanel.jsx';
import { EMERGENCY_HELPLINES, GUIDE_META, STATE_PROFILES } from './catalog.js';
import { routeSupportPathways } from './engine.js';
import { getSafeQuickExitUrl, safeHelplineHref } from './privacy.js';
import {
  AREA_TYPES,
  CALLER_CONTEXTS,
  EVIDENCE_RISK_OPTIONS,
  SUPPORT_NEEDS,
  URGENCY_LEVELS,
  WORKFLOW_TABS,
} from './schema.js';
import {
  AvailabilityAndLegalAidPanel,
  DocumentChecklistPanel,
  PathwayStepsPanel,
  SafetyAndGlossaryPanel,
  SourcesDirectoryPanel,
  StatusBadge,
} from './ServicePanels.jsx';
import { getDefaultState, loadState, purgeState, saveState } from './storage.js';
import { getCopy } from './translations.js';
import './workspace.css';

export default function DomesticViolenceOscServiceNavigator({
  initialViewState = 'ready',
  initialTab = 'route',
  onQuickExit = null,
}) {
  const initialLoaded = useMemo(() => loadState(), []);
  const [state, setState] = useState(initialLoaded);
  const [activeTab, setActiveTab] = useState(
    WORKFLOW_TABS.includes(initialTab) ? initialTab : 'route',
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [formErrors, setFormErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const tabRefs = useRef([]);

  const copy = useMemo(() => getCopy(state.language), [state.language]);

  // Persist ONLY when user explicitly opted into local storage.
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Swap browser tab title while Discreet Mode is active and restore cleanly.
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const previousTitle = document.title;
    if (state.discreetMode) {
      document.title = copy.discreetTitle;
    }
    return () => {
      document.title = previousTitle;
    };
  }, [state.discreetMode, copy.discreetTitle]);

  const routed = useMemo(
    () => routeSupportPathways(state.intake, GUIDE_META.referenceDate),
    [state.intake],
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % WORKFLOW_TABS.length;
    if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + WORKFLOW_TABS.length) % WORKFLOW_TABS.length;
    }
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = WORKFLOW_TABS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(WORKFLOW_TABS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleFieldChange = (field, value) => {
    setFormErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setStatusMessage('');
    setState((prev) => ({
      ...prev,
      intake: { ...prev.intake, [field]: value },
    }));
  };

  const handleToggleNeed = (needId) => {
    setFormErrors((prev) => {
      if (!prev.supportNeeds) return prev;
      const next = { ...prev };
      delete next.supportNeeds;
      return next;
    });
    setStatusMessage('');
    setState((prev) => {
      const current = new Set(prev.intake.supportNeeds);
      if (current.has(needId)) current.delete(needId);
      else current.add(needId);
      return {
        ...prev,
        intake: { ...prev.intake, supportNeeds: Array.from(current) },
      };
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const check = routeSupportPathways(state.intake, GUIDE_META.referenceDate);
    if (!check.ok) {
      setFormErrors(check.errors);
      setStatusMessage('');
      return;
    }
    setFormErrors({});
    setStatusMessage(copy.successBanner);
  };

  const handleToggleChecklist = (itemId) => {
    setState((prev) => ({
      ...prev,
      checkedChecklist: {
        ...prev.checkedChecklist,
        [itemId]: !prev.checkedChecklist[itemId],
      },
    }));
  };

  const handleClearChecklist = () => {
    setState((prev) => ({ ...prev, checkedChecklist: {} }));
    setStatusMessage('Checklist checkboxes cleared.');
  };

  const handleClearSession = () => {
    const fresh = purgeState();
    setState(fresh);
    setFormErrors({});
    setStatusMessage('Session cleared and any local saved data purged.');
  };

  const handleQuickExit = () => {
    purgeState();
    const target = getSafeQuickExitUrl();
    if (typeof onQuickExit === 'function') {
      onQuickExit(target);
      return;
    }
    if (typeof window !== 'undefined' && window.location?.replace) {
      window.location.replace(target);
    }
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setViewState('ready');
    setStatusMessage('');
  };

  const handleResetDefaults = () => {
    setState((prev) => ({
      ...getDefaultState(),
      language: prev.language,
      discreetMode: prev.discreetMode,
    }));
    setFormErrors({});
    setStatusMessage('Reset to default non-identifying selections.');
  };

  if (viewState === 'loading') {
    return (
      <main className="dvosc-shell">
        <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
      </main>
    );
  }

  if (viewState === 'error') {
    return (
      <main className="dvosc-shell">
        <ErrorState
          title={copy.errorTitle}
          message={copy.errorMessage}
          onRetry={handleRetry}
          retryCount={retryCount}
          maxRetries={3}
          fallbackContent={
            <p className="dvosc-note">
              Emergency help remains available directly:{' '}
              <a className="dvosc-link" href={safeHelplineHref('112')}>Call 112</a>{' '}
              or{' '}
              <a className="dvosc-link" href={safeHelplineHref('181')}>Call 181</a>.
            </p>
          }
        />
      </main>
    );
  }

  return (
    <main className={`dvosc-shell${state.discreetMode ? ' dvosc-shell--discreet' : ''}`}>
      <a className="dvosc-skip-link" href="#dvosc-main-content">
        Skip to main navigator content
      </a>

      <div className="dvosc-safety-bar" role="region" aria-label="Safety and discreet navigation controls">
        <div className="dvosc-safety-bar__info">
          {!state.discreetMode ? (
            <span>
              Immediate danger?{' '}
              <a href={safeHelplineHref('112')} className="dvosc-safety-link">Call 112</a>{' '}
              or{' '}
              <a href={safeHelplineHref('181')} className="dvosc-safety-link">Call 181</a>{' '}
              (24x7 Toll-Free)
            </span>
          ) : (
            <span>Reference Reading View &middot; Quick controls active</span>
          )}
        </div>
        <div className="dvosc-safety-bar__actions">
          <button
            type="button"
            className="dvosc-btn dvosc-btn--small"
            onClick={() =>
              setState((prev) => ({ ...prev, language: prev.language === 'en' ? 'hi' : 'en' }))
            }
          >
            {copy.langToggle}
          </button>
          <button
            type="button"
            className="dvosc-btn dvosc-btn--small"
            aria-pressed={state.discreetMode}
            onClick={() => setState((prev) => ({ ...prev, discreetMode: !prev.discreetMode }))}
          >
            {state.discreetMode ? copy.discreetOn : copy.discreetOff}
          </button>
          <button
            type="button"
            className="dvosc-btn dvosc-btn--small"
            onClick={handleClearSession}
          >
            {copy.clearSession}
          </button>
          <button
            type="button"
            className="dvosc-btn dvosc-btn--small dvosc-btn--quick-exit"
            onClick={handleQuickExit}
          >
            {copy.quickExit}
          </button>
        </div>
      </div>

      <StandardPageHeader
        align="left"
        eyebrow={state.discreetMode ? 'Community Reference' : copy.eyebrow}
        badgeText={state.discreetMode ? copy.discreetBadge : copy.badge}
        badgeType={state.discreetMode ? 'neutral' : 'warning'}
        title={state.discreetMode ? copy.discreetTitle : copy.title}
        subtitle={state.discreetMode ? copy.discreetSubtitle : copy.subtitle}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: state.discreetMode ? 'Reference Guide' : 'DV & OSC Navigator' },
        ]}
      />

      {!state.discreetMode && (
        <aside className="dvosc-disclaimer" aria-label="Platform safeguards and privacy notice">
          <strong>{copy.disclaimerTitle}:</strong> {GUIDE_META.disclaimer}
        </aside>
      )}

      <div className="dvosc-consent-row">
        <label className="dvosc-checkbox-label">
          <input
            type="checkbox"
            checked={state.persistConsent}
            onChange={(e) =>
              setState((prev) => ({ ...prev, persistConsent: e.target.checked }))
            }
          />
          <span>
            {state.persistConsent ? copy.persistOptInLabel : copy.sessionOnlyLabel}
          </span>
        </label>
      </div>

      <div className="dvosc-tabs" role="tablist" aria-label="Navigator sections">
        {WORKFLOW_TABS.map((tabKey, index) => {
          const isSelected = activeTab === tabKey;
          return (
            <button
              key={tabKey}
              ref={(el) => { tabRefs.current[index] = el; }}
              id={`dvosc-tab-${tabKey}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`dvosc-tabpanel-${tabKey}`}
              tabIndex={isSelected ? 0 : -1}
              className={`dvosc-tab${isSelected ? ' dvosc-tab--active' : ''}`}
              onClick={() => setActiveTab(tabKey)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {copy.tabs[tabKey]}
            </button>
          );
        })}
      </div>

      <div
        id={`dvosc-tabpanel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`dvosc-tab-${activeTab}`}
        tabIndex={0}
      >
        <div id="dvosc-main-content">
          {activeTab === 'route' && (
            <section aria-labelledby="dvosc-form-heading" className="dvosc-panel">
              <h2 id="dvosc-form-heading">{copy.formHeading}</h2>
              <p className="dvosc-note">{copy.formSub}</p>

              <form onSubmit={handleSubmit} noValidate className="dvosc-form">
                <div className="dvosc-form-grid">
                  <label className="dvosc-field">
                    <span>{copy.stateLabel}</span>
                    <select
                      value={state.intake.stateId}
                      onChange={(e) => handleFieldChange('stateId', e.target.value)}
                      aria-invalid={Boolean(formErrors.stateId)}
                    >
                      {STATE_PROFILES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {state.language === 'hi' ? s.nameHi : s.nameEn}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="dvosc-field">
                    <span>{copy.urgencyLabel}</span>
                    <select
                      value={state.intake.urgency}
                      onChange={(e) => handleFieldChange('urgency', e.target.value)}
                      aria-invalid={Boolean(formErrors.urgency)}
                    >
                      {URGENCY_LEVELS.map((u) => (
                        <option key={u.id} value={u.id}>
                          {state.language === 'hi' ? u.labelHi : u.labelEn}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="dvosc-field">
                    <span>{copy.contextLabel}</span>
                    <select
                      value={state.intake.callerContext}
                      onChange={(e) => handleFieldChange('callerContext', e.target.value)}
                      aria-invalid={Boolean(formErrors.callerContext)}
                    >
                      {CALLER_CONTEXTS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {state.language === 'hi' ? c.labelHi : c.labelEn}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="dvosc-field">
                    <span>{copy.areaLabel}</span>
                    <select
                      value={state.intake.areaType}
                      onChange={(e) => handleFieldChange('areaType', e.target.value)}
                    >
                      {AREA_TYPES.map((a) => (
                        <option key={a.id} value={a.id}>
                          {state.language === 'hi' ? a.labelHi : a.labelEn}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="dvosc-field">
                    <span>{copy.evidenceRiskLabel}</span>
                    <select
                      value={state.intake.evidenceRisk}
                      onChange={(e) => handleFieldChange('evidenceRisk', e.target.value)}
                    >
                      {EVIDENCE_RISK_OPTIONS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {state.language === 'hi' ? r.labelHi : r.labelEn}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <fieldset className="dvosc-fieldset">
                  <legend>{copy.needsLabel}</legend>
                  <div className="dvosc-checkbox-grid">
                    {SUPPORT_NEEDS.map((need) => (
                      <label key={need.id} className="dvosc-checkbox-label">
                        <input
                          type="checkbox"
                          checked={state.intake.supportNeeds.includes(need.id)}
                          onChange={() => handleToggleNeed(need.id)}
                        />
                        <span>{state.language === 'hi' ? need.labelHi : need.labelEn}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                {Object.keys(formErrors).length > 0 && (
                  <div className="dvosc-callout dvosc-callout--error" role="alert" aria-live="assertive">
                    <strong>{copy.validationHeading}</strong>
                    <ul className="dvosc-list">
                      {Object.values(formErrors).map((msg, idx) => (
                        <li key={`fe-${idx}`}>{msg}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {statusMessage && (
                  <div className="dvosc-callout dvosc-callout--success" role="status" aria-live="polite">
                    {statusMessage}
                  </div>
                )}

                <div className="dvosc-actions">
                  <button type="submit" className="dvosc-btn dvosc-btn--primary">
                    {copy.updateBtn}
                  </button>
                  <button type="button" className="dvosc-btn" onClick={handleResetDefaults}>
                    {copy.resetBtn}
                  </button>
                </div>
              </form>

              {routed.ok && (
                <div className="dvosc-subblock">
                  <div className="dvosc-source-card__top">
                    <h3>
                      {state.language === 'hi' ? routed.profile.nameHi : routed.profile.nameEn}
                    </h3>
                    <StatusBadge status={routed.profile.dataStatus} />
                  </div>
                  <p className="dvosc-body">
                    <strong>Nodal Department:</strong> {routed.profile.nodalDepartment}
                  </p>
                  <p className="dvosc-body">
                    <strong>Availability Limit:</strong> {routed.profile.availabilityLimit}
                  </p>

                  {routed.warnings.length > 0 && (
                    <div className="dvosc-warnings" aria-label="Important safety and source alerts">
                      {routed.warnings.map((w) => (
                        <p key={w.code} className={`dvosc-warning dvosc-warning--${w.severity}`}>
                          {state.language === 'hi' ? w.textHi : w.textEn}
                        </p>
                      ))}
                    </div>
                  )}

                  <div className="dvosc-helpline-grid">
                    {EMERGENCY_HELPLINES.slice(0, 4).map((h) => (
                      <div key={h.id} className="dvosc-helpline-card">
                        <span className="dvosc-helpline-num">{h.number}</span>
                        <strong>{state.language === 'hi' ? h.nameHi : h.nameEn}</strong>
                        <span className="dvosc-meta">{h.availability}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {activeTab === 'pathways' && (
            <PathwayStepsPanel routed={routed} language={state.language} />
          )}

          {activeTab === 'checklist' && (
            <DocumentChecklistPanel
              intake={state.intake}
              checkedChecklist={state.checkedChecklist}
              onToggleItem={handleToggleChecklist}
              onClearChecklist={handleClearChecklist}
              language={state.language}
            />
          )}

          {activeTab === 'availability' && (
            <AvailabilityAndLegalAidPanel routed={routed} language={state.language} />
          )}

          {activeTab === 'sources' && (
            <SourcesDirectoryPanel language={state.language} />
          )}

          {activeTab === 'safety' && (
            <SafetyAndGlossaryPanel language={state.language} />
          )}

          {activeTab === 'admin' && <AdminMaintenancePanel />}
        </div>
      </div>

      <footer className="dvosc-footer">
        <p>
          Rule Version: <strong>{GUIDE_META.ruleVersion}</strong> &middot; Last Reviewed:{' '}
          <strong>{GUIDE_META.lastReviewedDate}</strong> &middot; Independent informational guide
          (not affiliated with any government agency).
        </p>
      </footer>
    </main>
  );
}
