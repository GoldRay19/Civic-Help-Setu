import { useCallback, useEffect, useRef, useState } from 'react';
import { FEATURE_META, SAFE_POLICY_FLAGS, STATE_OPTIONS } from './catalog.js';
import { clearWorkspaceState, loadWorkspaceState, saveWorkspaceState } from './storage.js';
import {
  ContactsAndSourcesPanel,
  LabDirectoryPanel,
  ResultInterpreterPanel,
  SamplingPlannerPanel,
  SampleTrackerPanel,
} from './WorkspacePanels.jsx';
import './workspace.css';

const TABS = [
  { id: 'sampling', label: '1. Sample Collection' },
  { id: 'directory', label: '2. Lab Directory' },
  { id: 'tracker', label: '3. Sample Tracker' },
  { id: 'results', label: '4. Result Interpreter' },
  { id: 'sources', label: '5. Contacts & Sources' },
];

export default function AgriculturalSoilTestingGuide() {
  const [loaded] = useState(() => loadWorkspaceState());
  const [activeTab, setActiveTab] = useState('sampling');
  const [selectedState, setSelectedState] = useState(loaded.state.selectedState || 'ALL');
  const [completedStepIds, setCompletedStepIds] = useState(loaded.state.completedStepIds || []);
  const [samples, setSamples] = useState(loaded.state.samples || []);
  const [savedReadings, setSavedReadings] = useState(loaded.state.savedReadings || []);
  const [labMeta, setLabMeta] = useState(
    loaded.state.labMeta || { labLabel: '', reportDate: '', isSyntheticSample: false }
  );
  const [storageMode, setStorageMode] = useState(loaded.storageMode);
  const [statusMessage, setStatusMessage] = useState(
    loaded.recoveredFromCorrupt
      ? 'Recovered cleanly after finding invalid saved browser data.'
      : ''
  );

  const [activeSamplingPlan, setActiveSamplingPlan] = useState(null);
  const [activeReportSummary, setActiveReportSummary] = useState(null);
  const tabRefs = useRef([]);

  const persist = useCallback(
    (overrides = {}) => {
      const next = {
        selectedState: overrides.selectedState ?? selectedState,
        completedStepIds: overrides.completedStepIds ?? completedStepIds,
        samples: overrides.samples ?? samples,
        savedReadings: overrides.savedReadings ?? savedReadings,
        labMeta: overrides.labMeta ?? labMeta,
      };
      const res = saveWorkspaceState(next);
      setStorageMode(res.storageMode);
    },
    [selectedState, completedStepIds, samples, savedReadings, labMeta]
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = `${FEATURE_META.title} | CivicBridge`;
    }
  }, []);

  const handleStateChange = (nextState) => {
    setSelectedState(nextState);
    persist({ selectedState: nextState });
    const label = STATE_OPTIONS.find((s) => s.code === nextState)?.label || nextState;
    setStatusMessage(`Jurisdiction filter set to ${label}.`);
  };

  const handleToggleStep = (stepId) => {
    const next = completedStepIds.includes(stepId)
      ? completedStepIds.filter((id) => id !== stepId)
      : [...completedStepIds, stepId];
    setCompletedStepIds(next);
    persist({ completedStepIds: next });
  };

  const handleSaveSamples = (nextSamples) => {
    setSamples(nextSamples);
    persist({ samples: nextSamples });
  };

  const handleSaveReport = (nextReadings, nextMeta) => {
    setSavedReadings(nextReadings);
    setLabMeta(nextMeta);
    persist({ savedReadings: nextReadings, labMeta: nextMeta });
  };

  const handleClearLocal = () => {
    const reset = clearWorkspaceState();
    setSelectedState(reset.selectedState);
    setCompletedStepIds(reset.completedStepIds);
    setSamples(reset.samples);
    setSavedReadings(reset.savedReadings);
    setLabMeta(reset.labMeta);
    setStatusMessage('Cleared all local soil-testing drafts and tracker records.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      const node = tabRefs.current[nextIndex];
      if (node && typeof node.focus === 'function') node.focus();
    }
  };

  return (
    <div className="astg-page">
      <a href="#astg-main-content" className="astg-skip-link">
        Skip to soil testing guide content
      </a>

      <header className="astg-hero">
        <span className="astg-eyebrow">
          Issue #{FEATURE_META.issueNumber} · Soil Health &amp; Extension Guidance · Reference Date{' '}
          {FEATURE_META.defaultReferenceDate}
        </span>
        <h1>{FEATURE_META.title}</h1>
        <p className="astg-hero-lead">
          Prepare a representative ~500 g composite soil sample, find authorized state and national
          laboratory routes, track submissions privately in your browser, decode 12-parameter Soil
          Health Card readings safely without generic fertilizer prescriptions, and verify dated
          official government sources.
        </p>

        <div className="astg-hero-meta astg-no-print">
          <div className="astg-state-picker">
            <label htmlFor="astg-global-state">
              <strong>Jurisdiction focus:</strong>
            </label>
            <select
              id="astg-global-state"
              className="astg-select"
              value={selectedState}
              onChange={(e) => handleStateChange(e.target.value)}
            >
              {STATE_OPTIONS.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <span className="astg-badge">
            Storage: {storageMode === 'memory' ? 'In-memory fallback' : 'Local browser only'}
          </span>
          <button
            type="button"
            className="astg-btn"
            onClick={() => typeof window !== 'undefined' && window.print()}
          >
            Print / Save PDF
          </button>
          <button type="button" className="astg-btn" onClick={handleClearLocal}>
            Clear local data
          </button>
        </div>

        <div className="astg-banner astg-banner-warning" role="note" aria-label="Safety and scope boundaries">
          <strong>Important boundaries before you start:</strong>
          <ul className="astg-policy-list">
            {SAFE_POLICY_FLAGS.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
        </div>

        {statusMessage && (
          <div className="astg-banner astg-banner-success" role="status" aria-live="polite">
            {statusMessage}
          </div>
        )}
      </header>

      <nav aria-label="Soil testing workflow sections">
        <div role="tablist" aria-label="Guide sections" className="astg-tablist">
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`astg-tab-${tab.id}`}
                role="tab"
                type="button"
                className="astg-tab"
                aria-selected={selected}
                aria-controls={`astg-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <main id="astg-main-content">
        <div
          id={`astg-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`astg-tab-${activeTab}`}
        >
          {activeTab === 'sampling' && (
            <SamplingPlannerPanel
              completedStepIds={completedStepIds}
              onToggleStep={handleToggleStep}
              selectedState={selectedState}
              onPlanChange={setActiveSamplingPlan}
            />
          )}

          {activeTab === 'directory' && (
            <LabDirectoryPanel
              selectedState={selectedState}
              onSelectState={handleStateChange}
            />
          )}

          {activeTab === 'tracker' && (
            <SampleTrackerPanel
              samples={samples}
              onSaveSamples={handleSaveSamples}
              selectedState={selectedState}
              activeSamplingPlan={activeSamplingPlan}
              activeReportSummary={activeReportSummary}
            />
          )}

          {activeTab === 'results' && (
            <ResultInterpreterPanel
              savedReadings={savedReadings}
              labMeta={labMeta}
              onSaveReport={handleSaveReport}
              onSummaryChange={setActiveReportSummary}
            />
          )}

          {activeTab === 'sources' && (
            <ContactsAndSourcesPanel selectedState={selectedState} />
          )}
        </div>
      </main>

      <footer className="astg-footer">
        <strong>Citizen Preparation Guide — Not a Government Service.</strong> Sources last reviewed
        on <strong>{FEATURE_META.defaultReferenceDate}</strong> (with individual stale/unavailable
        notices surfaced in Tab 5). Always consult official portals (
        <a
          className="astg-link"
          href="https://soilhealth.dac.gov.in/"
          target="_blank"
          rel="noopener noreferrer"
        >
          soilhealth.dac.gov.in
        </a>
        ,{' '}
        <a
          className="astg-link"
          href="https://kvk.icar.gov.in/"
          target="_blank"
          rel="noopener noreferrer"
        >
          kvk.icar.gov.in
        </a>
        ) and your local Agriculture Officer or Kisan Call Centre ({FEATURE_META.nationalHelpline})
        before making field decisions.
      </footer>
    </div>
  );
}
