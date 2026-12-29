/**
 * @file ApprenticeshipWorkplaceSafetyNavigator.jsx
 * @description Main accessible container for Issue #7500 —
 * Apprenticeship workplace safety complaint and authority navigator.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { INITIAL_VERSION_HISTORY } from './catalog.js';
import {
  applyJurisdictionOverride,
  buildSafeExportSummary,
  evaluateWorkspace,
  updateAmbiguityStatus,
} from './engine.js';
import {
  AmbiguityQueuePanel,
  AuthoritiesPanel,
  GovernanceConfigPanel,
  PrivacyExportPanel,
  SafetyIntakePanel,
  SourcesHistoryPanel,
  WorkflowPanel,
} from './NavigatorPanels.jsx';
import { DEFAULT_REFERENCE_DATE, createDefaultCaseState } from './schema.js';
import { clearWorkspaceState, loadWorkspaceState, saveWorkspaceState } from './storage.js';
import { TRANSLATIONS } from './translations.js';
import './workspace.css';

export default function ApprenticeshipWorkplaceSafetyNavigator({
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [language, setLanguage] = useState('en');
  const [activeTab, setActiveTab] = useState('intake');
  const [previewState, setPreviewState] = useState('normal');
  const [roleId, setRoleId] = useState('apprentice_reporter');
  const [currentStageId, setCurrentStageId] = useState('intake_safety_triage');
  const [caseInput, setCaseInput] = useState(() => createDefaultCaseState());
  const [configOverrides, setConfigOverrides] = useState({});
  const [ambiguities, setAmbiguities] = useState([]);
  const [versionHistory, setVersionHistory] = useState(() => [...INITIAL_VERSION_HISTORY]);
  const [checkedItemIds, setCheckedItemIds] = useState([]);
  const [milestoneIds, setMilestoneIds] = useState([]);
  const [consent, setConsent] = useState(false);
  const [storageStatus, setStorageStatus] = useState('');
  const [networkAnnouncement, setNetworkAnnouncement] = useState('');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  const tabRefs = useRef([]);
  const t = TRANSLATIONS[language] || TRANSLATIONS.en;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => {
      setIsOnline(true);
      setNetworkAnnouncement(t.onlineNotice);
    };
    const onOffline = () => {
      setIsOnline(false);
      setNetworkAnnouncement(t.offlineNotice);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [t.offlineNotice, t.onlineNotice]);

  const evaluation = useMemo(
    () =>
      evaluateWorkspace({
        caseInput,
        roleId,
        currentStageId,
        configOverrides,
        existingAmbiguities: ambiguities,
        referenceDate,
      }),
    [caseInput, roleId, currentStageId, configOverrides, ambiguities, referenceDate]
  );

  const exportBundle = useMemo(
    () =>
      buildSafeExportSummary({
        evaluation,
        checkedItemIds,
        versionHistory,
      }),
    [evaluation, checkedItemIds, versionHistory]
  );

  const handleCaseChange = (field, value) => {
    setCaseInput((prev) => ({ ...prev, [field]: value }));
  };

  const handleLoadPracticeCase = (practiceCase) => {
    setCaseInput({ ...createDefaultCaseState(), ...practiceCase.data });
    setAmbiguities([]);
    setCurrentStageId('intake_safety_triage');
    setStorageStatus(`Loaded ${practiceCase.title}.`);
  };

  const handleResetCase = () => {
    setCaseInput(createDefaultCaseState());
    setAmbiguities([]);
    setCurrentStageId('intake_safety_triage');
    setCheckedItemIds([]);
    setMilestoneIds([]);
    setStorageStatus('Reset workspace inputs to default non-sensitive state.');
  };

  const handleToggleChecklist = (id) => {
    setCheckedItemIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleMilestone = (id) => {
    setMilestoneIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleApplyOverride = ({ jurisdictionId, patch }) => {
    const res = applyJurisdictionOverride({
      roleId,
      jurisdictionId,
      patch,
      currentOverrides: configOverrides,
      versionHistory,
    });
    if (res.ok) {
      setConfigOverrides(res.overrides);
      setVersionHistory(res.versionHistory);
    }
    return res;
  };

  const handleAmbiguityAction = ({ itemId, action, rationale }) => {
    const res = updateAmbiguityStatus({
      ambiguities: evaluation.ambiguities.items,
      itemId,
      roleId,
      action,
      rationale,
      jurisdictionId: evaluation.jurisdiction.config.id,
      versionHistory,
    });
    if (res.ok) {
      setAmbiguities(res.ambiguities);
      setVersionHistory(res.versionHistory);
    }
    return res;
  };

  const handleSaveLocal = () => {
    const res = saveWorkspaceState(
      {
        roleId,
        currentStageId,
        caseInput,
        checkedItemIds,
        milestoneIds,
        configOverrides,
        ambiguities: evaluation.ambiguities.items,
        versionHistory,
      },
      { consent }
    );
    if (!res.saved) {
      setStorageStatus('Save blocked: tick the explicit consent checkbox first.');
      return;
    }
    setStorageStatus(
      `Saved redacted state locally (${res.backend}). No data left your browser.`
    );
  };

  const handleLoadLocal = () => {
    const res = loadWorkspaceState({ consent });
    if (!res.loaded || !res.state) {
      setStorageStatus(
        res.reason === 'consent_required'
          ? 'Load blocked: tick the explicit consent checkbox first.'
          : res.reason === 'corrupted_storage_recovered'
            ? 'Stored data was corrupted and safely ignored.'
            : 'No saved local state found.'
      );
      return;
    }
    setRoleId(res.state.roleId);
    setCurrentStageId(res.state.currentStageId);
    setCaseInput(res.state.caseInput);
    setCheckedItemIds(res.state.checkedItemIds);
    setMilestoneIds(res.state.milestoneIds);
    setConfigOverrides(res.state.configOverrides);
    setAmbiguities(res.state.ambiguities);
    setVersionHistory(res.state.versionHistory);
    setStorageStatus(`Loaded saved redacted state (${res.backend}).`);
  };

  const handleClearLocal = () => {
    clearWorkspaceState();
    setConsent(false);
    setStorageStatus('Cleared all browser-stored state and withdrew consent.');
  };

  const handleTabKeyDown = (e, index) => {
    const count = t.tabs.length;
    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % count;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = count - 1;
    if (nextIndex !== null) {
      e.preventDefault();
      setActiveTab(t.tabs[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className="awsn-shell">
      <a href="#awsn-main" className="awsn-skip-link">
        {t.skipLink}
      </a>

      <div className="awsn-sr-only" aria-live="polite" aria-atomic="true">
        {networkAnnouncement}
      </div>

      <header className="awsn-header">
        <div className="awsn-header-top">
          <div>
            <span className="awsn-badge awsn-badge--info">{t.boundaryBadge}</span>
            <h1 className="awsn-title">{t.title}</h1>
            <p className="awsn-subtitle">{t.subtitle}</p>
          </div>
          <div className="awsn-controls">
            <button
              type="button"
              className="awsn-btn"
              onClick={() => setLanguage((prev) => (prev === 'en' ? 'hi' : 'en'))}
            >
              {t.langToggleLabel}
            </button>
            <label className="awsn-sr-only" htmlFor="awsn-preview-select">
              {t.previewLabel}
            </label>
            <select
              id="awsn-preview-select"
              aria-label={t.previewLabel}
              value={previewState}
              onChange={(e) => setPreviewState(e.target.value)}
              style={{
                padding: '0.42rem 0.6rem',
                borderRadius: 8,
                border: '1px solid #cbd5e1',
                background: '#ffffff',
              }}
            >
              <option value="normal">State: Normal</option>
              <option value="loading">State: Loading</option>
              <option value="empty">State: Empty</option>
              <option value="error">State: Error</option>
            </select>
          </div>
        </div>
      </header>

      <div className="awsn-banner awsn-banner--info" role="note">
        <strong>{t.boundaryBadge}</strong>
        <span>{t.boundaryDetail}</span>
      </div>

      {!isOnline && (
        <div className="awsn-banner awsn-banner--warn" role="status">
          <strong>Offline mode</strong>
          <span>{t.offlineNotice}</span>
        </div>
      )}

      {evaluation.safety.requiresEmergencyBanner && (
        <div className="awsn-banner awsn-banner--danger" role="alert">
          <strong>{t.emergencyBannerTitle}</strong>
          <span>{t.emergencyBannerBody}</span>
        </div>
      )}

      <div className="awsn-summary-strip" aria-label="Workspace governance summary">
        <div className="awsn-stat-card">
          <div className="awsn-stat-label">Jurisdiction</div>
          <div className="awsn-stat-value">
            {evaluation.jurisdiction.config.name} (v{evaluation.jurisdiction.config.configVersion})
          </div>
        </div>
        <div className="awsn-stat-card">
          <div className="awsn-stat-label">Safety Urgency</div>
          <div className="awsn-stat-value">{evaluation.safety.label}</div>
        </div>
        <div className="awsn-stat-card">
          <div className="awsn-stat-label">Blocking Ambiguities</div>
          <div className="awsn-stat-value">
            {evaluation.ambiguities.blockingOpenCount} open
          </div>
        </div>
        <div className="awsn-stat-card">
          <div className="awsn-stat-label">Routed Authorities</div>
          <div className="awsn-stat-value">{evaluation.authorities.nodes.length} channels</div>
        </div>
        <div className="awsn-stat-card">
          <div className="awsn-stat-label">Active Stage</div>
          <div className="awsn-stat-value">{evaluation.currentStage.shortTitle}</div>
        </div>
      </div>

      <nav aria-label="Navigator sections">
        <div className="awsn-tablist" role="tablist">
          {t.tabs.map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`awsn-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`awsn-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                className="awsn-tab"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <main id="awsn-main" className="awsn-panel">
        {previewState === 'loading' && (
          <div role="status" aria-busy="true">
            <h2>Loading workspace guidance…</h2>
            <p className="awsn-muted">
              Resolving jurisdiction configuration, source freshness dates, and authority relationships.
            </p>
          </div>
        )}

        {previewState === 'empty' && (
          <div role="status">
            <h2>No active case selected</h2>
            <p className="awsn-muted">
              This preview simulates an empty workspace. Load defaults to begin privacy-safe planning.
            </p>
            <button
              type="button"
              className="awsn-btn awsn-btn--primary"
              onClick={() => {
                handleResetCase();
                setPreviewState('normal');
              }}
            >
              Start with default guidance
            </button>
          </div>
        )}

        {previewState === 'error' && (
          <div className="awsn-banner awsn-banner--danger" role="alert">
            <strong>Unable to evaluate local configuration (simulated error)</strong>
            <p style={{ margin: '0.25rem 0 0.6rem' }}>
              Retry to restore deterministic local evaluation without losing your session.
            </p>
            <button
              type="button"
              className="awsn-btn awsn-btn--primary"
              onClick={() => setPreviewState('normal')}
            >
              Retry workspace
            </button>
          </div>
        )}

        {previewState === 'normal' && (
          <div
            id={`awsn-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`awsn-tab-${activeTab}`}
          >
            {activeTab === 'intake' && (
              <SafetyIntakePanel
                caseInput={caseInput}
                evaluation={evaluation}
                onCaseChange={handleCaseChange}
                onLoadPracticeCase={handleLoadPracticeCase}
                onResetCase={handleResetCase}
              />
            )}
            {activeTab === 'authorities' && <AuthoritiesPanel evaluation={evaluation} />}
            {activeTab === 'workflow' && (
              <WorkflowPanel
                evaluation={evaluation}
                currentStageId={currentStageId}
                milestoneIds={milestoneIds}
                onTransitionStage={setCurrentStageId}
                onToggleMilestone={handleToggleMilestone}
              />
            )}
            {activeTab === 'governance' && (
              <GovernanceConfigPanel
                evaluation={evaluation}
                roleId={roleId}
                onRoleChange={setRoleId}
                onApplyOverride={handleApplyOverride}
              />
            )}
            {activeTab === 'ambiguities' && (
              <AmbiguityQueuePanel
                evaluation={evaluation}
                onAmbiguityAction={handleAmbiguityAction}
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
                checkedItemIds={checkedItemIds}
                onToggleChecklist={handleToggleChecklist}
                consent={consent}
                onConsentChange={setConsent}
                storageStatus={storageStatus}
                onSaveLocal={handleSaveLocal}
                onLoadLocal={handleLoadLocal}
                onClearLocal={handleClearLocal}
                exportBundle={exportBundle}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
