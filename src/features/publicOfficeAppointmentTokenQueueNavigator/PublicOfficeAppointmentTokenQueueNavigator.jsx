/**
 * @file PublicOfficeAppointmentTokenQueueNavigator.jsx
 * @description Accessible, responsive, jurisdiction-aware navigator for public
 * office appointments, tokens, walk-in fallbacks, priority assistance, and
 * official complaint routes (#7336).
 */

import { useMemo, useRef, useState } from 'react';
import {
  ACCESSIBILITY_NEEDS,
  DEFAULT_AS_OF_DATE,
  JURISDICTIONS,
  OFFICE_CATEGORIES,
} from './catalog.js';
import { buildNavigationPlan } from './engine.js';
import {
  ChecklistPanel,
  FollowUpPanel,
  LiveQueueGatekeeperPanel,
  OverviewPanel,
  RoutesPanel,
  SourcesAuditPanel,
} from './NavigatorPanels.jsx';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import { getStrings } from './translations.js';
import './workspace.css';

const TABS = [
  { id: 'overview', key: 'tabOverview' },
  { id: 'routes', key: 'tabRoutes' },
  { id: 'queue', key: 'tabQueue' },
  { id: 'checklist', key: 'tabChecklist' },
  { id: 'followup', key: 'tabFollowUp' },
  { id: 'sources', key: 'tabSources' },
];

export default function PublicOfficeAppointmentTokenQueueNavigator({
  initialViewState = 'ready',
  asOfDate = DEFAULT_AS_OF_DATE,
}) {
  const [lang, setLang] = useState('en');
  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState('overview');
  const [jurisdictionId, setJurisdictionId] = useState('national_central');
  const [officeCategoryId, setOfficeCategoryId] = useState('district_sewa_kendra');
  const [accessibilityNeedId, setAccessibilityNeedId] = useState('none_specified');
  const [hasInternetAccess, setHasInternetAccess] = useState(true);
  const [checkedDocIds, setCheckedDocIds] = useState([]);
  const [visitNotes, setVisitNotes] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const tabRefs = useRef([]);
  const strings = getStrings(lang);

  const plan = useMemo(
    () =>
      buildNavigationPlan({
        jurisdictionId,
        officeCategoryId,
        accessibilityNeedId,
        hasInternetAccess,
        asOfDate,
      }),
    [jurisdictionId, officeCategoryId, accessibilityNeedId, hasInternetAccess, asOfDate]
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleToggleDoc = (docId) => {
    setCheckedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleSaveLocal = () => {
    const result = saveNavigatorState(
      {
        jurisdictionId,
        officeCategoryId,
        accessibilityNeedId,
        hasInternetAccess,
        checkedDocIds,
        visitNotes,
      },
      { consentGiven }
    );

    if (!result.saved) {
      setStatusMessage('Please tick the local-save consent box before saving a draft.');
      return;
    }

    const redactNote =
      result.redactedFields.length > 0
        ? ` Sensitive content was automatically redacted in: ${result.redactedFields.join(', ')}.`
        : '';
    setStatusMessage(`Draft saved locally (${result.storageMode}).${redactNote}`);
  };

  const handleRestoreLocal = () => {
    const saved = loadNavigatorState();
    if (!saved) {
      setStatusMessage('No saved local draft found in this browser.');
      return;
    }
    setJurisdictionId(saved.jurisdictionId || 'national_central');
    setOfficeCategoryId(saved.officeCategoryId || 'district_sewa_kendra');
    setAccessibilityNeedId(saved.accessibilityNeedId || 'none_specified');
    setHasInternetAccess(typeof saved.hasInternetAccess === 'boolean' ? saved.hasInternetAccess : true);
    setCheckedDocIds(Array.isArray(saved.checkedDocIds) ? saved.checkedDocIds : []);
    setVisitNotes(typeof saved.visitNotes === 'string' ? saved.visitNotes : '');
    setConsentGiven(true);
    setStatusMessage('Saved local draft restored.');
  };

  const handleClearLocal = () => {
    clearNavigatorState();
    setConsentGiven(false);
    setStatusMessage('All local navigator data has been cleared.');
  };

  const handleReset = () => {
    setJurisdictionId('national_central');
    setOfficeCategoryId('district_sewa_kendra');
    setAccessibilityNeedId('none_specified');
    setHasInternetAccess(true);
    setCheckedDocIds([]);
    setVisitNotes('');
    setActiveTab('overview');
    setViewState('ready');
    setStatusMessage('Navigator selections reset to defaults.');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    } else {
      setStatusMessage('Print dialog is not available in this environment.');
    }
  };

  const handleCopySummary = async (text) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setStatusMessage('Plain-text checklist copied to clipboard.');
        return;
      }
      setStatusMessage('Clipboard unavailable — open the preview below to copy manually.');
    } catch {
      setStatusMessage('Clipboard blocked — open the preview below to copy manually.');
    }
  };

  return (
    <div className="poq-shell">
      <a className="poq-skip-link" href="#poq-main-content">
        {strings.skipLink}
      </a>

      <div className="poq-container">
        <header className="poq-header">
          <div>
            <h1>{strings.title}</h1>
            <p className="poq-subtitle">{strings.subtitle}</p>
          </div>
          <div className="poq-header-controls">
            <label htmlFor="poq-lang-select" className="poq-inline-label">
              {strings.languageLabel}
            </label>
            <select
              id="poq-lang-select"
              className="poq-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>
        </header>

        <div className="poq-banner poq-banner--disclaimer" role="note">
          <strong>Independent Informational Platform</strong>
          {strings.disclaimer}
        </div>

        <div className="poq-banner poq-banner--warning" role="note">
          <strong>{strings.liveBannerTitle}</strong>
          {strings.liveBannerBody}
        </div>

        <main id="poq-main-content" tabIndex={-1}>
          {viewState === 'loading' && (
            <div className="poq-panel" role="status" aria-busy="true">
              <p>{strings.loadingText}</p>
            </div>
          )}

          {viewState === 'empty' && (
            <div className="poq-panel" role="status">
              <p>{strings.emptyText}</p>
              <button type="button" className="poq-btn" onClick={handleReset}>
                {strings.retryBtn}
              </button>
            </div>
          )}

          {(viewState === 'error' || !plan.valid) && (
            <div className="poq-panel" role="alert">
              <p>{strings.errorText}</p>
              <button type="button" className="poq-btn" onClick={handleReset}>
                {strings.retryBtn}
              </button>
            </div>
          )}

          {viewState === 'ready' && plan.valid && (
            <>
              <section className="poq-filters" aria-label="Jurisdiction and visit filters">
                <div className="poq-field">
                  <label htmlFor="poq-jurisdiction">{strings.jurisdictionLabel}</label>
                  <select
                    id="poq-jurisdiction"
                    className="poq-select"
                    value={jurisdictionId}
                    onChange={(e) => setJurisdictionId(e.target.value)}
                  >
                    {JURISDICTIONS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {lang === 'hi' ? item.nameHi : item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="poq-field">
                  <label htmlFor="poq-office">{strings.officeLabel}</label>
                  <select
                    id="poq-office"
                    className="poq-select"
                    value={officeCategoryId}
                    onChange={(e) => setOfficeCategoryId(e.target.value)}
                  >
                    {OFFICE_CATEGORIES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {lang === 'hi' ? item.labelHi : item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="poq-field">
                  <label htmlFor="poq-need">{strings.needLabel}</label>
                  <select
                    id="poq-need"
                    className="poq-select"
                    value={accessibilityNeedId}
                    onChange={(e) => setAccessibilityNeedId(e.target.value)}
                  >
                    {ACCESSIBILITY_NEEDS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {lang === 'hi' ? item.labelHi : item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="poq-field">
                  <label className="poq-checkbox-row" htmlFor="poq-digital-access">
                    <input
                      id="poq-digital-access"
                      type="checkbox"
                      checked={hasInternetAccess}
                      onChange={(e) => setHasInternetAccess(e.target.checked)}
                    />
                    <span>{strings.digitalAccessLabel}</span>
                  </label>
                </div>
              </section>

              <div
                className="poq-tablist"
                role="tablist"
                aria-label="Public office navigator sections"
              >
                {TABS.map((tab, index) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      id={`poq-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`poq-panel-${tab.id}`}
                      tabIndex={isActive ? 0 : -1}
                      className={`poq-tab ${isActive ? 'poq-tab--active' : ''}`}
                      onClick={() => setActiveTab(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                    >
                      {strings[tab.key]}
                    </button>
                  );
                })}
              </div>

              {activeTab === 'overview' && <OverviewPanel plan={plan} />}
              {activeTab === 'routes' && <RoutesPanel plan={plan} />}
              {activeTab === 'queue' && <LiveQueueGatekeeperPanel />}
              {activeTab === 'checklist' && (
                <ChecklistPanel
                  plan={plan}
                  checkedDocIds={checkedDocIds}
                  onToggleDoc={handleToggleDoc}
                  visitNotes={visitNotes}
                  onChangeNotes={setVisitNotes}
                  onPrint={handlePrint}
                  onCopySummary={handleCopySummary}
                  strings={strings}
                />
              )}
              {activeTab === 'followup' && (
                <FollowUpPanel plan={plan} onStatusMessage={setStatusMessage} />
              )}
              {activeTab === 'sources' && <SourcesAuditPanel plan={plan} strings={strings} />}

              <section className="poq-panel poq-no-print" aria-label="Local draft storage controls">
                <h2>Opt-In Local Draft Storage (Privacy First)</h2>
                <label className="poq-checkbox-row" htmlFor="poq-save-consent">
                  <input
                    id="poq-save-consent"
                    type="checkbox"
                    checked={consentGiven}
                    onChange={(e) => setConsentGiven(e.target.checked)}
                  />
                  <span>{strings.saveConsentLabel}</span>
                </label>

                <div className="poq-btn-row">
                  <button type="button" className="poq-btn" onClick={handleSaveLocal}>
                    {strings.saveBtn}
                  </button>
                  <button
                    type="button"
                    className="poq-btn poq-btn--secondary"
                    onClick={handleRestoreLocal}
                  >
                    {strings.restoreBtn}
                  </button>
                  <button
                    type="button"
                    className="poq-btn poq-btn--danger"
                    onClick={handleClearLocal}
                  >
                    {strings.clearBtn}
                  </button>
                  <button
                    type="button"
                    className="poq-btn poq-btn--secondary"
                    onClick={handleReset}
                  >
                    {strings.resetBtn}
                  </button>
                </div>

                {statusMessage && (
                  <p className="poq-banner poq-banner--disclaimer" role="status" aria-live="polite" style={{ marginTop: '0.8rem', marginBottom: 0 }}>
                    {statusMessage}
                  </p>
                )}
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
