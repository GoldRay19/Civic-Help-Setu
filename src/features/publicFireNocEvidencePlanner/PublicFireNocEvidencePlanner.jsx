/**
 * Public Fire NOC Application, Renewal and Building Compliance Evidence Planner (#6456)
 *
 * Auto-discovered route:
 *   /learn/public-fire-noc-evidence-planner
 *
 * Reuses StandardPageHeader and AsyncStatePanel. Operates strictly offline
 * with zero government API calls, zero file uploads, PII-redacted local/session
 * persistence, and clear separation between general guidance and technical
 * certification by licensed professionals or competent authorities.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Flame,
  Lock,
  Printer,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { EMERGENCY_TRIGGERS } from './catalog.js';
import {
  addRectificationItem,
  buildBriefText,
  buildExportCsv,
  buildExportJsonBundle,
  buildFireNocPlan,
  createReferenceNote,
  evaluateEmergencyTriage,
} from './engine.js';
import {
  BoundaryAndNotesPanel,
  EmergencyBanner,
  EvidenceChecklistPanel,
  PlanAndAuthorityPanel,
  RectificationPlannerPanel,
  SourcesDirectoryPanel,
} from './PlannerPanels.jsx';
import {
  DEFAULT_DISCLAIMER,
  DEFAULT_REFERENCE_DATE,
  SCHEMA_VERSION,
} from './schema.js';
import {
  loadPlannerState,
  purgePlannerState,
  savePlannerState,
} from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'plan', label: 'Plan & Authority' },
  { id: 'checklist', label: 'Evidence Checklist' },
  { id: 'rectification', label: 'Rectification Planner' },
  { id: 'boundary', label: 'Guidance Boundary & Notes' },
  { id: 'sources', label: 'Official Sources & Glossary' },
];

const DEFAULT_INPUTS = {
  stateId: 'delhi_nct',
  districtScopeId: 'municipal_ulb',
  workflowId: 'provisional_noc',
  occupancyId: 'residential',
  heightBandId: '15m_to_18_3m',
  lastNocExpiryDate: '',
};

function triggerDownload(filename, content, mimeType) {
  if (
    typeof document === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    !URL.createObjectURL
  ) {
    return;
  }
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

export default function PublicFireNocEvidencePlanner({
  initialLoading = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [activeTab, setActiveTab] = useState('plan');
  const [isLoading] = useState(initialLoading);
  const [storageError, setStorageError] = useState(null);
  const [sessionOnly, setSessionOnly] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [selectedTriggerIds, setSelectedTriggerIds] = useState([]);

  const [inputs, setInputs] = useState(DEFAULT_INPUTS);
  const [evidenceStatus, setEvidenceStatus] = useState({});
  const [rectificationItems, setRectificationItems] = useState([]);
  const [localNotes, setLocalNotes] = useState([]);
  const [hydrated, setHydrated] = useState(false);

  const tabRefs = useRef({});

  useEffect(() => {
    const loaded = loadPlannerState();
    if (loaded.error) {
      setStorageError(loaded.error);
    } else if (loaded.state) {
      setInputs({ ...DEFAULT_INPUTS, ...loaded.state.inputs });
      setEvidenceStatus(loaded.state.evidenceStatus || {});
      setRectificationItems(loaded.state.rectificationItems || []);
      setLocalNotes(loaded.state.localNotes || []);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || storageError) return;
    const result = savePlannerState(
      {
        schemaVersion: SCHEMA_VERSION,
        inputs,
        evidenceStatus,
        rectificationItems,
        localNotes,
      },
      { sessionOnly }
    );
    if (!result.ok && result.error) {
      setStatusMessage(result.error);
    }
  }, [
    hydrated,
    storageError,
    sessionOnly,
    inputs,
    evidenceStatus,
    rectificationItems,
    localNotes,
  ]);

  const triage = useMemo(
    () => evaluateEmergencyTriage(selectedTriggerIds),
    [selectedTriggerIds]
  );

  const plan = useMemo(
    () => buildFireNocPlan(inputs, { referenceDate }),
    [inputs, referenceDate]
  );

  const handleToggleTrigger = (id) => {
    setSelectedTriggerIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleChangeInput = (field, value) => {
    setInputs((prev) => ({ ...prev, [field]: value }));
  };

  const handleChangeEvidenceStatus = (itemId, nextStatus) => {
    setEvidenceStatus((prev) => ({ ...prev, [itemId]: nextStatus }));
  };

  const handleApplySample = (scenario) => {
    setInputs({ ...DEFAULT_INPUTS, ...scenario.inputs });
    if (Array.isArray(scenario.sampleRectifications) && scenario.sampleRectifications.length > 0) {
      setRectificationItems(scenario.sampleRectifications);
    }
    setStatusMessage(`Loaded synthetic sample scenario: ${scenario.title}`);
  };

  const handleAddRectification = (rawInput) => {
    const res = addRectificationItem(rectificationItems, rawInput);
    if (!res.ok) return res;
    setRectificationItems(res.nextItems);
    setStatusMessage('Added local rectification draft (auto-redacted).');
    return res;
  };

  const handleUpdateRectificationStatus = (id, nextStatus) => {
    setRectificationItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: nextStatus } : item))
    );
    setStatusMessage('Updated rectification item progress.');
  };

  const handleDeleteRectification = (id) => {
    setRectificationItems((prev) => prev.filter((item) => item.id !== id));
    setStatusMessage('Removed rectification item.');
  };

  const handleAddNote = (rawInput) => {
    const res = createReferenceNote(rawInput, localNotes, referenceDate);
    if (!res.ok) return res;
    setLocalNotes(res.nextNotes);
    setStatusMessage('Saved privacy-redacted local reference note.');
    return res;
  };

  const handleDeleteNote = (id) => {
    setLocalNotes((prev) => prev.filter((note) => note.id !== id));
    setStatusMessage('Removed local reference note.');
  };

  const handleTogglePrivacyMode = () => {
    const next = !sessionOnly;
    setSessionOnly(next);
    if (next) {
      purgePlannerState();
      setStatusMessage('Session-only privacy mode enabled. Browser localStorage copy removed.');
    } else {
      setStatusMessage('Auto-redacted local browser saving re-enabled.');
    }
  };

  const handleResetWorkspace = () => {
    purgePlannerState();
    setStorageError(null);
    setInputs(DEFAULT_INPUTS);
    setEvidenceStatus({});
    setRectificationItems([]);
    setLocalNotes([]);
    setSelectedTriggerIds([]);
    setStatusMessage('Cleared all local planner data.');
  };

  const handleTabKeyDown = (e, index) => {
    let targetIndex = null;
    if (e.key === 'ArrowRight') targetIndex = (index + 1) % TABS.length;
    if (e.key === 'ArrowLeft') targetIndex = (index - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') targetIndex = 0;
    if (e.key === 'End') targetIndex = TABS.length - 1;
    if (targetIndex === null) return;
    e.preventDefault();
    const nextId = TABS[targetIndex].id;
    setActiveTab(nextId);
    tabRefs.current[nextId]?.focus();
  };

  const handleExportBrief = () => {
    const text = buildBriefText(plan, evidenceStatus, rectificationItems, localNotes);
    triggerDownload('fire-noc-evidence-plan.txt', text, 'text/plain;charset=utf-8');
    setStatusMessage('Exported plain-text checklist brief.');
  };

  const handleExportJson = () => {
    const json = buildExportJsonBundle(plan, evidenceStatus, rectificationItems, localNotes);
    triggerDownload('fire-noc-evidence-plan.json', json, 'application/json;charset=utf-8');
    setStatusMessage('Exported redacted JSON bundle.');
  };

  const handleExportCsv = () => {
    const csv = buildExportCsv(plan, evidenceStatus, rectificationItems);
    triggerDownload('fire-noc-evidence-checklist.csv', csv, 'text/csv;charset=utf-8');
    setStatusMessage('Exported formula-safe CSV checklist.');
  };

  if (isLoading) {
    return (
      <main className="pfn-page">
        <LoadingState
          title="Loading Fire NOC Evidence Planner"
          message="Preparing offline state rules, official portal links, and evidence checklists..."
        />
      </main>
    );
  }

  return (
    <main className="pfn-page">
      <StandardPageHeader
        eyebrow="Fire Safety & Building Compliance"
        eyebrowIcon={<Flame size={16} aria-hidden="true" />}
        badgeText="Offline Guidance · No Live Submission"
        badgeType="warning"
        title="Public Fire NOC Application, Renewal & Evidence Planner"
        subtitle="Identify the competent Fire Authority, official forms, evidence checklists, and rectification steps across Indian states and building uses — while keeping general guidance strictly separate from technical certification."
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Fire NOC Evidence Planner' },
        ]}
        align="left"
      />

      {storageError && (
        <ErrorState
          title="Local workspace recovery required"
          message={storageError}
          errorCode="STORAGE_CORRUPT"
          onRetry={handleResetWorkspace}
          retryLabel="Reset Local Workspace"
        />
      )}

      <div className="pfn-disclaimer" role="note" aria-label="Guidance vs certification disclaimer">
        <ShieldCheck size={20} aria-hidden="true" />
        <div>
          <strong>Guidance Only — Not Technical Certification:</strong> {DEFAULT_DISCLAIMER}
        </div>
      </div>

      <EmergencyBanner
        triggers={EMERGENCY_TRIGGERS}
        selectedTriggerIds={selectedTriggerIds}
        onToggleTrigger={handleToggleTrigger}
        triage={triage}
      />

      <div className="pfn-toolbar" aria-label="Planner privacy and export controls">
        <div className="pfn-toolbar__left">
          <span className="pfn-offline-pill">
            <WifiOff size={14} aria-hidden="true" /> Offline · Zero Government API Calls
          </span>
          <label className="pfn-privacy-toggle">
            <input
              type="checkbox"
              checked={sessionOnly}
              onChange={handleTogglePrivacyMode}
            />
            <Lock size={14} aria-hidden="true" />
            <span>Session-only privacy mode</span>
          </label>
        </div>

        <div className="pfn-toolbar__actions">
          <button
            type="button"
            className="pfn-btn pfn-btn--secondary"
            onClick={handleExportBrief}
          >
            <Download size={14} aria-hidden="true" /> Export Brief (.txt)
          </button>
          <button
            type="button"
            className="pfn-btn pfn-btn--secondary"
            onClick={handleExportJson}
          >
            Export JSON
          </button>
          <button
            type="button"
            className="pfn-btn pfn-btn--secondary"
            onClick={handleExportCsv}
          >
            Export CSV
          </button>
          <button
            type="button"
            className="pfn-btn pfn-btn--secondary"
            onClick={() => typeof window !== 'undefined' && window.print && window.print()}
          >
            <Printer size={14} aria-hidden="true" /> Print
          </button>
          <button
            type="button"
            className="pfn-btn pfn-btn--danger"
            onClick={handleResetWorkspace}
          >
            <Trash2 size={14} aria-hidden="true" /> Clear Local Data
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="pfn-status-toast" role="status" aria-live="polite">
          {statusMessage}
        </div>
      )}

      <div className="pfn-tablist" role="tablist" aria-label="Fire NOC planner sections">
        {TABS.map((tab, idx) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              id={`pfn-tab-${tab.id}`}
              aria-controls={`pfn-panel-${tab.id}`}
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              className={`pfn-tab ${isSelected ? 'pfn-tab--active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <section
        id={`pfn-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`pfn-tab-${activeTab}`}
        className="pfn-tabpanel"
      >
        {activeTab === 'plan' && (
          <PlanAndAuthorityPanel
            inputs={inputs}
            onChangeInput={handleChangeInput}
            plan={plan}
            onApplySample={handleApplySample}
          />
        )}
        {activeTab === 'checklist' && (
          <EvidenceChecklistPanel
            plan={plan}
            evidenceStatus={evidenceStatus}
            onChangeEvidenceStatus={handleChangeEvidenceStatus}
          />
        )}
        {activeTab === 'rectification' && (
          <RectificationPlannerPanel
            items={rectificationItems}
            onAddItem={handleAddRectification}
            onUpdateStatus={handleUpdateRectificationStatus}
            onDeleteItem={handleDeleteRectification}
          />
        )}
        {activeTab === 'boundary' && (
          <BoundaryAndNotesPanel
            roleBoundaries={plan.roleBoundaries}
            localNotes={localNotes}
            onAddNote={handleAddNote}
            onDeleteNote={handleDeleteNote}
          />
        )}
        {activeTab === 'sources' && (
          <SourcesDirectoryPanel referenceDate={referenceDate} />
        )}
      </section>
    </main>
  );
}
