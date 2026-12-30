/**
 * @file EmergencyMigrantSupportNavigator.jsx
 * @description Multilingual, privacy-first Emergency Migrant-Worker Shelter,
 * Wage Support & Return-Travel Service Navigator (#8099).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import { DEFAULT_INPUT } from './schema.js';
import {
  buildConfirmedServicesCsv,
  buildPrivatePlanExport,
  resolveNavigationPlan,
} from './engine.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import {
  ConfirmedServicesPanel,
  DocumentsPanel,
  JurisdictionPanel,
  UnverifiedSubmissionsPanel,
  WagesTravelPanel,
} from './NavigatorPanels.jsx';
import './workspace.css';

const TAB_IDS = ['jurisdiction', 'confirmed', 'unverified', 'documents', 'wagesTravel'];

function triggerDownload(content, filename, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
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

export default function EmergencyMigrantSupportNavigator({
  initialViewState = 'ready',
  initialTab = 'jurisdiction',
  initialLang,
}) {
  const loaded = useMemo(() => loadNavigatorState(), []);
  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState(
    TAB_IDS.includes(initialTab) ? initialTab : 'jurisdiction',
  );
  const [consent, setConsent] = useState(false);
  const [statusNotice, setStatusNotice] = useState(loaded.warning || '');
  const [privateNotes, setPrivateNotes] = useState('');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );
  const [formState, setFormState] = useState(() => ({
    ...DEFAULT_INPUT,
    ...loaded.state,
    lang: initialLang ?? loaded.state.lang ?? 'en',
  }));

  const tabRefs = useRef([]);
  const copy = getCopy(formState.lang);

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

  const plan = useMemo(() => resolveNavigationPlan(formState), [formState]);

  function handlePatch(patch) {
    setFormState((prev) => {
      const next = { ...prev, ...patch };
      saveNavigatorState(next, { consent });
      return next;
    });
  }

  function handleToggleAlternative(altId) {
    setFormState((prev) => {
      const set = new Set(prev.checkedAlternativeIds || []);
      if (set.has(altId)) set.delete(altId);
      else set.add(altId);
      const next = { ...prev, checkedAlternativeIds: Array.from(set) };
      saveNavigatorState(next, { consent });
      return next;
    });
  }

  function handleConsentToggle(checked) {
    setConsent(checked);
    if (checked) {
      const res = saveNavigatorState(formState, { consent: true });
      setStatusNotice(
        res.backend === 'localStorage'
          ? 'Non-identity preferences saved locally in this browser (notes excluded).'
          : 'Browser storage unavailable — keeping selections in memory only.',
      );
    } else {
      clearNavigatorState();
      setStatusNotice('Local browser storage cleared. Using memory-only mode.');
    }
  }

  function handleClearAll() {
    clearNavigatorState();
    setConsent(false);
    setPrivateNotes('');
    setFormState({ ...DEFAULT_INPUT, lang: formState.lang });
    setStatusNotice('All local selections and notes cleared.');
  }

  function handleTabKeyDown(e, index) {
    let nextIndex;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TAB_IDS.length - 1;
    else return;
    e.preventDefault();
    setActiveTab(TAB_IDS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleExportTxt() {
    const { text } = buildPrivatePlanExport(plan, privateNotes);
    triggerDownload(text, 'migrant-support-private-checklist.txt', 'text/plain;charset=utf-8');
    setStatusNotice('Private redacted TXT checklist generated locally.');
  }

  function handleExportJson() {
    const { payload } = buildPrivatePlanExport(plan, privateNotes);
    triggerDownload(
      JSON.stringify(payload, null, 2),
      'migrant-support-private-checklist.json',
      'application/json;charset=utf-8',
    );
    setStatusNotice('Private redacted JSON checklist generated locally.');
  }

  function handleExportCsv() {
    const csv = buildConfirmedServicesCsv(plan.allConfirmedServices);
    triggerDownload(csv, 'confirmed-official-migrant-services.csv', 'text/csv;charset=utf-8');
    setStatusNotice('Confirmed official services CSV exported (unverified items excluded).');
  }

  return (
    <div className="emwn-shell" lang={formState.lang}>
      <a href="#emwn-main" className="emwn-skip-link">
        {copy.skipLink}
      </a>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="warning"
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
        maxWidth="920px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: copy.eyebrow },
        ]}
      />

      <div className="emwn-banner emwn-banner--disclaimer" role="note">
        <strong>{copy.disclaimerTitle}:</strong> {copy.disclaimerBody}
      </div>
      <div className="emwn-banner emwn-banner--privacy" role="note">
        {copy.privacyBanner}
      </div>
      {!isOnline && (
        <div className="emwn-banner emwn-banner--offline" role="status" aria-live="polite">
          {copy.offlineBanner}
        </div>
      )}

      <div className="emwn-toolbar">
        <div className="emwn-toolbar__group">
          <label htmlFor="emwn-lang-select" className="emwn-lang-label">
            {copy.langLabel}
          </label>
          <select
            id="emwn-lang-select"
            className="emwn-select emwn-select--compact"
            value={formState.lang}
            onChange={(e) => handlePatch({ lang: e.target.value })}
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>

          <label className="emwn-check emwn-check--compact">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => handleConsentToggle(e.target.checked)}
            />
            <span>{copy.consentLabel}</span>
          </label>
        </div>

        <div className="emwn-toolbar__group">
          <button type="button" className="emwn-btn" onClick={() => window.print()}>
            {copy.printBtn}
          </button>
          <button type="button" className="emwn-btn" onClick={handleClearAll}>
            {copy.clearBtn}
          </button>
        </div>
      </div>

      {statusNotice && (
        <p className="emwn-notice" role="status" aria-live="polite">
          {statusNotice}
        </p>
      )}

      <main id="emwn-main">
        <AsyncStateContainer
          status={viewState}
          loadingProps={{
            title: copy.states.loadingTitle,
            message: copy.states.loadingMessage,
          }}
          errorProps={{
            title: copy.states.errorTitle,
            message: copy.states.errorMessage,
            retryLabel: copy.states.retryLabel,
            onRetry: () => setViewState('ready'),
          }}
        >
          <div className="emwn-tablist" role="tablist" aria-label="Emergency navigator sections">
            {TAB_IDS.map((tabId, idx) => (
              <button
                key={tabId}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`emwn-tab-${tabId}`}
                type="button"
                role="tab"
                aria-selected={activeTab === tabId}
                aria-controls={`emwn-panel-${tabId}`}
                tabIndex={activeTab === tabId ? 0 : -1}
                className="emwn-tab"
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {copy.tabs[tabId]}
              </button>
            ))}
          </div>

          {activeTab === 'jurisdiction' && (
            <JurisdictionPanel
              plan={plan}
              copy={copy}
              onPatch={handlePatch}
              errors={plan.validation.errors}
            />
          )}
          {activeTab === 'confirmed' && (
            <ConfirmedServicesPanel
              plan={plan}
              copy={copy}
              onPatch={handlePatch}
              onExportCsv={handleExportCsv}
            />
          )}
          {activeTab === 'unverified' && (
            <UnverifiedSubmissionsPanel plan={plan} copy={copy} onPatch={handlePatch} />
          )}
          {activeTab === 'documents' && (
            <DocumentsPanel
              plan={plan}
              copy={copy}
              onToggleAlternative={handleToggleAlternative}
            />
          )}
          {activeTab === 'wagesTravel' && (
            <WagesTravelPanel
              plan={plan}
              copy={copy}
              privateNotes={privateNotes}
              onNotesChange={setPrivateNotes}
              onExportTxt={handleExportTxt}
              onExportJson={handleExportJson}
            />
          )}
        </AsyncStateContainer>
      </main>
    </div>
  );
}
