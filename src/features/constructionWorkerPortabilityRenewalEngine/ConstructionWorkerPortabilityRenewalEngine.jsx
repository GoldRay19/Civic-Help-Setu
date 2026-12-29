/**
 * @file ConstructionWorkerPortabilityRenewalEngine.jsx
 * @description Main accessible, responsive workspace for Construction Worker Welfare
 * Benefit Portability & Renewal Engine (#7501).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_AS_OF_DATE,
  INITIAL_VERSION_HISTORY,
  ROLE_AUTHORITY_MATRIX,
} from './catalog.js';
import {
  applyJurisdictionConfigOverride,
  applyStageTransition,
  buildSanitizedExportSummary,
  evaluatePortabilityRenewalCase,
  resolveAmbiguity,
  resolveEffectiveJurisdictionConfig,
} from './engine.js';
import {
  AmbiguityQueuePanel,
  AssessmentPanel,
  CaseSetupPanel,
  GovernancePanel,
  PrivacyExportPanel,
  SourcesHistoryPanel,
  WorkflowPanel,
} from './EnginePanels.jsx';
import { createDefaultCaseInput } from './schema.js';
import { clearEngineState, loadEngineState, saveEngineState } from './storage.js';
import { getStrings } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['setup', 'assessment', 'workflow', 'governance', 'ambiguity', 'sources', 'privacy'];

export default function ConstructionWorkerPortabilityRenewalEngine({
  initialTab = 'setup',
  asOfDate = DEFAULT_AS_OF_DATE,
} = {}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(TAB_KEYS.includes(initialTab) ? initialTab : 'setup');
  const [viewMode, setViewMode] = useState('normal');
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  );
  const [consentGiven, setConsentGiven] = useState(false);

  const [caseInput, setCaseInput] = useState(() => createDefaultCaseInput());
  const [storedAmbiguities, setStoredAmbiguities] = useState([]);
  const [versionHistory, setVersionHistory] = useState(() => [...INITIAL_VERSION_HISTORY]);
  const [overridesByJurisdiction, setOverridesByJurisdiction] = useState({});

  const [liveMessage, setLiveMessage] = useState('');
  const [transitionMessage, setTransitionMessage] = useState(null);
  const [configMessage, setConfigMessage] = useState(null);
  const [ambiguityMessage, setAmbiguityMessage] = useState(null);
  const [storageMessage, setStorageMessage] = useState(null);

  const tabRefs = useRef([]);
  const strings = getStrings(lang);

  useEffect(() => {
    const loaded = loadEngineState();
    if (loaded.recoveredFromCorruption) {
      setStorageMessage({
        ok: false,
        text: 'Recovered safely from corrupted local browser state. Starting with default values.',
      });
    } else if (loaded.state) {
      setConsentGiven(true);
      if (loaded.state.caseInput) setCaseInput((prev) => ({ ...prev, ...loaded.state.caseInput }));
      if (Array.isArray(loaded.state.ambiguities)) setStoredAmbiguities(loaded.state.ambiguities);
      if (Array.isArray(loaded.state.versionHistory) && loaded.state.versionHistory.length > 0) {
        setVersionHistory(loaded.state.versionHistory);
      }
      if (loaded.state.overridesByJurisdiction) {
        setOverridesByJurisdiction(loaded.state.overridesByJurisdiction);
      }
    }
  }, []);

  useEffect(() => {
    const handleOffline = () => {
      setIsOffline(true);
      setLiveMessage(strings.offlineBadge);
    };
    const handleOnline = () => {
      setIsOffline(false);
      setLiveMessage(strings.onlineBadge);
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [strings.offlineBadge, strings.onlineBadge]);

  const evaluation = useMemo(
    () =>
      evaluatePortabilityRenewalCase(caseInput, {
        asOfDate,
        overridesByJurisdiction,
        existingAmbiguities: storedAmbiguities,
      }),
    [caseInput, asOfDate, overridesByJurisdiction, storedAmbiguities],
  );

  const exportSummary = useMemo(
    () => buildSanitizedExportSummary(evaluation, { versionHistory }),
    [evaluation, versionHistory],
  );

  const handleFieldChange = (field, value) => {
    setCaseInput((prev) => ({ ...prev, [field]: value }));
  };

  const handleToggleBenefit = (benefitId) => {
    setCaseInput((prev) => {
      const exists = prev.requestedBenefitIds.includes(benefitId);
      const next = exists
        ? prev.requestedBenefitIds.filter((id) => id !== benefitId)
        : [...prev.requestedBenefitIds, benefitId];
      return { ...prev, requestedBenefitIds: next };
    });
  };

  const handleToggleEvidence = (label) => {
    setCaseInput((prev) => {
      const exists = prev.checkedEvidenceLabels.includes(label);
      const next = exists
        ? prev.checkedEvidenceLabels.filter((l) => l !== label)
        : [...prev.checkedEvidenceLabels, label];
      return { ...prev, checkedEvidenceLabels: next };
    });
  };

  const handleLoadDemo = (demo) => {
    setCaseInput({ ...demo.input });
    setStoredAmbiguities([]);
    setTransitionMessage(null);
    setAmbiguityMessage(null);
    setLiveMessage(`Loaded ${demo.label}`);
  };

  const handleTransitionStage = (targetStage, rationale) => {
    const res = applyStageTransition({
      caseInput,
      targetStage,
      actorRole: caseInput.actorRole,
      rationale,
      ambiguities: evaluation.ambiguities,
      asOfDate,
    });
    if (!res.ok) {
      setTransitionMessage({ ok: false, text: res.error });
      setLiveMessage(res.error);
      return;
    }
    setCaseInput(res.nextCaseInput);
    setVersionHistory((prev) => [res.versionEntry, ...prev]);
    const msg = `Moved workflow stage to ${targetStage}.`;
    setTransitionMessage({ ok: true, text: msg });
    setLiveMessage(msg);
  };

  const handleApplyOverride = (jurisdictionId, patch, rationale) => {
    const current = resolveEffectiveJurisdictionConfig(jurisdictionId, overridesByJurisdiction);
    const res = applyJurisdictionConfigOverride({
      baseConfig: current.config,
      overridePatch: patch,
      actorRole: caseInput.actorRole,
      rationale,
      asOfDate,
    });
    if (!res.ok) {
      setConfigMessage({ ok: false, text: res.error });
      setLiveMessage(res.error);
      return;
    }
    setOverridesByJurisdiction((prev) => ({ ...prev, [jurisdictionId]: res.config }));
    setVersionHistory((prev) => [res.versionEntry, ...prev]);
    const msg = `Applied validated override for ${res.config.boardShortName} (${res.config.configVersion}).`;
    setConfigMessage({ ok: true, text: msg });
    setLiveMessage(msg);
  };

  const handleResolveAmbiguity = (ambiguityId, nextStatus, rationale, uncertaintyOverride) => {
    const res = resolveAmbiguity({
      ambiguities: evaluation.ambiguities,
      ambiguityId,
      actorRole: caseInput.actorRole,
      nextStatus,
      resolutionRationale: rationale,
      uncertaintyOverride,
      asOfDate,
    });
    if (!res.ok) {
      setAmbiguityMessage({ ok: false, text: res.error });
      setLiveMessage(res.error);
      return;
    }
    setStoredAmbiguities(res.ambiguities);
    setVersionHistory((prev) => [res.versionEntry, ...prev]);
    const msg = `Recorded reviewer note (${nextStatus}) for ${ambiguityId}.`;
    setAmbiguityMessage({ ok: true, text: msg });
    setLiveMessage(msg);
  };

  const handleSaveDraft = () => {
    if (!consentGiven) {
      setStorageMessage({ ok: false, text: strings.consentRequired });
      setLiveMessage(strings.consentRequired);
      return;
    }
    const result = saveEngineState(
      {
        caseInput,
        ambiguities: evaluation.ambiguities,
        versionHistory,
        overridesByJurisdiction,
      },
      { consentGiven },
    );
    if (result.saved) {
      const redactNote =
        result.redactedFields.length > 0
          ? ` (auto-redacted: ${result.redactedFields.join(', ')})`
          : '';
      const msg = `${strings.savedNotice} via ${result.storageMode}${redactNote}.`;
      setStorageMessage({ ok: true, text: msg });
      setLiveMessage(msg);
    }
  };

  const handleClearDraft = () => {
    clearEngineState();
    setConsentGiven(false);
    setCaseInput(createDefaultCaseInput());
    setStoredAmbiguities([]);
    setOverridesByJurisdiction({});
    setVersionHistory([...INITIAL_VERSION_HISTORY]);
    setStorageMessage({ ok: true, text: strings.clearedNotice });
    setLiveMessage(strings.clearedNotice);
  };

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

  return (
    <div className="cwbp-shell">
      <a href="#cwbp-main-workspace" className="cwbp-skip-link">
        {strings.skipLink}
      </a>

      <div className="cwbp-sr-only" role="status" aria-live="polite">
        {liveMessage}
      </div>

      <header className="cwbp-header">
        <div className="cwbp-header-top">
          <div>
            <span className="cwbp-kicker">Civic Help Setu · BOCW Governance Engine · #7501</span>
            <h1>{strings.title}</h1>
            <p className="cwbp-subtitle">{strings.subtitle}</p>
          </div>
        </div>
      </header>

      <div className="cwbp-banner cwbp-banner-warn" role="region" aria-label="Informational guidance notice">
        <strong>{strings.disclaimerHeading}</strong>
        {strings.disclaimerBody}
      </div>

      <div className="cwbp-controls-bar">
        <div className="cwbp-control-group">
          <label htmlFor="cwbp-lang-select">{strings.languageLabel}</label>
          <select
            id="cwbp-lang-select"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>

        <div className="cwbp-control-group">
          <label htmlFor="cwbp-role-select">{strings.roleLabel}</label>
          <select
            id="cwbp-role-select"
            value={caseInput.actorRole}
            onChange={(e) => handleFieldChange('actorRole', e.target.value)}
          >
            {ROLE_AUTHORITY_MATRIX.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div className="cwbp-control-group">
          <label>{strings.previewLabel}</label>
          <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
            {['normal', 'loading', 'empty', 'error'].map((mode) => (
              <button
                key={mode}
                type="button"
                className={`cwbp-btn ${viewMode === mode ? '' : 'cwbp-btn-secondary'}`}
                onClick={() => setViewMode(mode)}
              >
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="cwbp-status-pills">
          <span className={`cwbp-badge ${isOffline ? 'cwbp-badge-warn' : 'cwbp-badge-ok'}`}>
            {isOffline ? strings.offlineBadge : strings.onlineBadge}
          </span>
          <span className="cwbp-badge cwbp-badge-info">As of {asOfDate}</span>
        </div>
      </div>

      <main id="cwbp-main-workspace">
        {viewMode === 'loading' && (
          <div className="cwbp-panel" role="status" aria-busy="true">
            <h2>{strings.loadingTitle}</h2>
            <p className="cwbp-muted">Preparing state board rules and source freshness metadata.</p>
          </div>
        )}

        {viewMode === 'empty' && (
          <div className="cwbp-panel" role="status">
            <h2>{strings.emptyTitle}</h2>
            <p className="cwbp-muted">Try resetting filters or returning to the normal workspace view.</p>
            <button type="button" className="cwbp-btn" onClick={() => setViewMode('normal')}>
              {strings.retryButton}
            </button>
          </div>
        )}

        {viewMode === 'error' && (
          <div className="cwbp-panel cwbp-banner-err" role="alert">
            <h2>{strings.errorTitle}</h2>
            <p>Simulated error state for recovery verification. No case data was transmitted or lost.</p>
            <button type="button" className="cwbp-btn" onClick={() => setViewMode('normal')}>
              {strings.retryButton}
            </button>
          </div>
        )}

        {viewMode === 'normal' && (
          <>
            <div role="tablist" aria-label="Portability and renewal engine sections" className="cwbp-tablist">
              {TAB_KEYS.map((key, idx) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`cwbp-tab-${key}`}
                  aria-selected={activeTab === key}
                  aria-controls={`cwbp-tabpanel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  className="cwbp-tab"
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {strings.tabs[key]}
                  {key === 'ambiguity' && evaluation.openAmbiguityCount > 0 && (
                    <span className="cwbp-badge cwbp-badge-err">{evaluation.openAmbiguityCount}</span>
                  )}
                </button>
              ))}
            </div>

            <div
              role="tabpanel"
              id={`cwbp-tabpanel-${activeTab}`}
              aria-labelledby={`cwbp-tab-${activeTab}`}
            >
              {activeTab === 'setup' && (
                <CaseSetupPanel
                  caseInput={caseInput}
                  evaluation={evaluation}
                  onFieldChange={handleFieldChange}
                  onToggleBenefit={handleToggleBenefit}
                  onLoadDemo={handleLoadDemo}
                />
              )}
              {activeTab === 'assessment' && (
                <AssessmentPanel
                  evaluation={evaluation}
                  checkedEvidenceLabels={caseInput.checkedEvidenceLabels}
                  onToggleEvidence={handleToggleEvidence}
                />
              )}
              {activeTab === 'workflow' && (
                <WorkflowPanel
                  evaluation={evaluation}
                  onTransitionStage={handleTransitionStage}
                  transitionMessage={transitionMessage}
                />
              )}
              {activeTab === 'governance' && (
                <GovernancePanel
                  evaluation={evaluation}
                  onApplyOverride={handleApplyOverride}
                  configMessage={configMessage}
                />
              )}
              {activeTab === 'ambiguity' && (
                <AmbiguityQueuePanel
                  evaluation={evaluation}
                  onResolveAmbiguity={handleResolveAmbiguity}
                  ambiguityMessage={ambiguityMessage}
                />
              )}
              {activeTab === 'sources' && (
                <SourcesHistoryPanel
                  evaluation={evaluation}
                  versionHistory={versionHistory}
                />
              )}
              {activeTab === 'privacy' && (
                <PrivacyExportPanel
                  evaluation={evaluation}
                  exportSummary={exportSummary}
                  consentGiven={consentGiven}
                  onConsentChange={setConsentGiven}
                  onSaveDraft={handleSaveDraft}
                  onClearDraft={handleClearDraft}
                  storageMessage={storageMessage}
                />
              )}
            </div>
          </>
        )}
      </main>

      <footer className="cwbp-footer">
        <strong>Governance note:</strong> Informational guidance and checklist engine only. Official
        applications, statutory verifications, and welfare benefit sanctions happen exclusively on
        official government portals or at District Labour Offices.
      </footer>
    </div>
  );
}
