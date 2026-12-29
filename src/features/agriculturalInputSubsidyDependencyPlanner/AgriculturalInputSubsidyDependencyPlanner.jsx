/**
 * @file AgriculturalInputSubsidyDependencyPlanner.jsx
 * @description Main responsive, accessible page component for Issue #7490:
 * Agricultural Input Subsidy Application and Grievance Dependency Planner.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { OFFICIAL_SOURCES, SAMPLE_COMMUNITY_REPORTS } from './catalog.js';
import {
  DEFAULT_SCENARIO,
  createRedactedCommunityReport,
  createRedactedLogEntry,
  evaluateOfficialSourceCatalog,
  exportPlanAsCsv,
  exportPlanAsJson,
  exportPlanAsText,
  resolveDependencyPlan,
} from './engine.js';
import {
  AuthoritiesPanel,
  ChecklistAndLogPanel,
  CommunityReportsPanel,
  DependencyPlannerPanel,
  OfficialSourcesPanel,
} from './PlannerPanels.jsx';
import { REFERENCE_DATE } from './schema.js';
import {
  clearPlannerState,
  createEmptyPersistedState,
  loadPlannerState,
  savePlannerState,
} from './storage.js';
import { COPY } from './translations.js';
import './workspace.css';

const TAB_KEYS = Object.freeze(['planner', 'authorities', 'sources', 'community', 'checklist']);

function triggerDownload(filename, content, mimeType) {
  try {
    if (typeof document === 'undefined' || typeof Blob === 'undefined' || !URL?.createObjectURL) {
      return;
    }
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch {
    // Preview still renders inline if download is unavailable in environment.
  }
}

export default function AgriculturalInputSubsidyDependencyPlanner() {
  const initialLoad = useMemo(() => loadPlannerState(), []);
  const [persisted, setPersisted] = useState(initialLoad.state);
  const [activeTab, setActiveTab] = useState('planner');
  const [printCompact, setPrintCompact] = useState(false);
  const [exportPreview, setExportPreview] = useState(null);
  const [recoveryNotice, setRecoveryNotice] = useState(initialLoad.recoveredFromCorruption);
  const tabRefs = useRef([]);

  const t = COPY[persisted.language] || COPY.en;

  useEffect(() => {
    savePlannerState(persisted);
  }, [persisted]);

  const evaluatedSources = useMemo(
    () => evaluateOfficialSourceCatalog(OFFICIAL_SOURCES, REFERENCE_DATE),
    [],
  );

  const plan = useMemo(
    () =>
      resolveDependencyPlan(persisted.scenario, {
        referenceDate: REFERENCE_DATE,
        sources: OFFICIAL_SOURCES,
      }),
    [persisted.scenario],
  );

  const allCommunityReports = useMemo(
    () => [...persisted.communityNotes, ...SAMPLE_COMMUNITY_REPORTS],
    [persisted.communityNotes],
  );

  const handleScenarioChange = (patch) => {
    setPersisted((prev) => ({
      ...prev,
      scenario: {
        ...prev.scenario,
        ...patch,
      },
    }));
  };

  const handleNodeStatusChange = (nodeId, status) => {
    setPersisted((prev) => ({
      ...prev,
      scenario: {
        ...prev.scenario,
        nodeStatuses: {
          ...(prev.scenario.nodeStatuses || {}),
          [nodeId]: status,
        },
      },
    }));
  };

  const handleResetStatuses = () => {
    setPersisted((prev) => ({
      ...prev,
      scenario: {
        ...prev.scenario,
        nodeStatuses: {},
      },
    }));
  };

  const handleToggleLanguage = () => {
    setPersisted((prev) => ({
      ...prev,
      language: prev.language === 'hi' ? 'en' : 'hi',
    }));
  };

  const handleToggleCheck = (itemId) => {
    setPersisted((prev) => {
      const exists = prev.checkedItems.includes(itemId);
      return {
        ...prev,
        checkedItems: exists
          ? prev.checkedItems.filter((id) => id !== itemId)
          : [...prev.checkedItems, itemId],
      };
    });
  };

  const handleSubmitCommunityReport = (input) => {
    const result = createRedactedCommunityReport(input);
    if (result.ok && result.report) {
      setPersisted((prev) => ({
        ...prev,
        communityNotes: [result.report, ...prev.communityNotes],
      }));
    }
    return result;
  };

  const handleDeleteLocalReport = (reportId) => {
    setPersisted((prev) => ({
      ...prev,
      communityNotes: prev.communityNotes.filter((r) => r.id !== reportId),
    }));
  };

  const handleAddLog = (input) => {
    const result = createRedactedLogEntry(input);
    if (result.ok && result.entry) {
      setPersisted((prev) => ({
        ...prev,
        localLogs: [result.entry, ...prev.localLogs],
      }));
    }
    return result;
  };

  const handleDeleteLog = (logId) => {
    setPersisted((prev) => ({
      ...prev,
      localLogs: prev.localLogs.filter((l) => l.id !== logId),
    }));
  };

  const handleExport = (format) => {
    let content;
    let mimeType = 'text/plain;charset=utf-8';
    let ext = 'txt';
    if (format === 'json') {
      content = exportPlanAsJson({
        plan,
        localLogs: persisted.localLogs,
        communityReports: allCommunityReports,
      });
      mimeType = 'application/json;charset=utf-8';
      ext = 'json';
    } else if (format === 'csv') {
      content = exportPlanAsCsv({ plan, localLogs: persisted.localLogs });
      mimeType = 'text/csv;charset=utf-8';
      ext = 'csv';
    } else {
      content = exportPlanAsText({ plan, localLogs: persisted.localLogs });
    }
    setExportPreview({ format, content });
    triggerDownload(`input-subsidy-dependency-plan.${ext}`, content, mimeType);
  };

  const handleClearAll = () => {
    clearPlannerState();
    setPersisted({
      ...createEmptyPersistedState(),
      scenario: { ...DEFAULT_SCENARIO, nodeStatuses: {} },
    });
    setExportPreview(null);
    setRecoveryNotice(false);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== -1) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIndex];
      setActiveTab(nextKey);
      const nextEl = tabRefs.current[nextIndex];
      if (nextEl && typeof nextEl.focus === 'function') {
        nextEl.focus();
      }
    }
  };

  return (
    <main className={`aisdp-root${printCompact ? ' aisdp-root--compact' : ''}`}>
      <StandardPageHeader
        eyebrow={t.eyebrow}
        title={t.title}
        subtitle={t.subtitle}
        badgeText={t.badgeText}
        badgeType="accent"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Agricultural Input Subsidy Dependency Planner' },
        ]}
      >
        <div className="aisdp-toolbar">
          <button type="button" className="aisdp-btn" onClick={handleToggleLanguage}>
            {persisted.language === 'hi' ? 'English' : 'हिन्दी'}
          </button>
          <button
            type="button"
            className="aisdp-btn"
            aria-pressed={printCompact}
            onClick={() => setPrintCompact((v) => !v)}
          >
            {printCompact ? t.exitPrintCompact : t.printCompact}
          </button>
        </div>
      </StandardPageHeader>

      <div className="aisdp-notice aisdp-notice--warn">
        <strong>Independent Civic Aid:</strong> {t.disclaimer}
      </div>
      <div className="aisdp-notice">
        <strong>Privacy &amp; Local Storage:</strong> {t.localStorageNotice}
      </div>
      {recoveryNotice && (
        <div className="aisdp-notice aisdp-notice--danger" role="alert">
          Corrupted saved browser data was safely reset to defaults.
        </div>
      )}

      <div className="aisdp-tablist" role="tablist" aria-label="Planner sections">
        {TAB_KEYS.map((key, idx) => {
          const isSelected = activeTab === key;
          return (
            <button
              key={key}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`aisdp-tab-${key}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`aisdp-panel-${key}`}
              tabIndex={isSelected ? 0 : -1}
              className="aisdp-tab"
              onClick={() => setActiveTab(key)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {t.tabs[key]}
            </button>
          );
        })}
      </div>

      <div
        id={`aisdp-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`aisdp-tab-${activeTab}`}
      >
        {activeTab === 'planner' && (
          <DependencyPlannerPanel
            plan={plan}
            onScenarioChange={handleScenarioChange}
            onNodeStatusChange={handleNodeStatusChange}
            onResetStatuses={handleResetStatuses}
          />
        )}
        {activeTab === 'authorities' && <AuthoritiesPanel plan={plan} />}
        {activeTab === 'sources' && (
          <OfficialSourcesPanel
            evaluatedSources={evaluatedSources}
            selectedJurisdiction={persisted.scenario.jurisdiction}
          />
        )}
        {activeTab === 'community' && (
          <CommunityReportsPanel
            reports={allCommunityReports}
            defaultJurisdiction={persisted.scenario.jurisdiction}
            defaultTrackId={persisted.scenario.trackId}
            onSubmitReport={handleSubmitCommunityReport}
            onDeleteLocalReport={handleDeleteLocalReport}
          />
        )}
        {activeTab === 'checklist' && (
          <ChecklistAndLogPanel
            plan={plan}
            checkedItems={persisted.checkedItems}
            onToggleCheck={handleToggleCheck}
            localLogs={persisted.localLogs}
            onAddLog={handleAddLog}
            onDeleteLog={handleDeleteLog}
            onExport={handleExport}
            onClearAll={handleClearAll}
            exportPreview={exportPreview}
          />
        )}
      </div>

      <section className="aisdp-card aisdp-glossary" aria-label={t.glossaryTitle}>
        <h2 className="aisdp-card__title">{t.glossaryTitle}</h2>
        <ul className="aisdp-list">
          {t.glossary.map((item) => (
            <li key={item.term}>
              <strong>{item.term}:</strong> {item.meaning}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
