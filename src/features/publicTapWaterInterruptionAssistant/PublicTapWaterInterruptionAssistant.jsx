/**
 * @file PublicTapWaterInterruptionAssistant.jsx
 * @description Accessible, mobile-responsive civic guide helping residents
 * document intermittent or interrupted piped-water supply, detect mismatched
 * jurisdictions, review evidence prompts and escalation steps, and inspect
 * dated HTTPS .gov.in/.nic.in sources without inventing missing details (#7864).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { GUIDE_META } from './catalog.js';
import {
  buildComplaintSummary,
  buildCsvExport,
  evaluateComplaintDraft,
  prepareLogEntry,
  resolveRoutingAndEscalation,
} from './engine.js';
import { safeSlug, stripForbiddenKeys } from './privacy.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { clearSavedState, loadSavedState, saveState } from './storage.js';
import {
  EvidenceAndLogPanel,
  RoutingAndEscalationPanel,
  ServiceAreaPanel,
  SummaryAndSourcesPanel,
} from './AssistantPanels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'service-area', label: '1. Service Area' },
  { id: 'evidence', label: '2. Evidence & Log' },
  { id: 'routing', label: '3. Routing & Escalation' },
  { id: 'summary', label: '4. Export & Sources' },
]);

const INITIAL_SELECTION = Object.freeze({
  stateCode: 'DL',
  areaType: 'urban_metro',
  authorityId: 'djb-delhi',
  corridorHint: '',
  boundaryOverrideConfirmed: false,
});

const INITIAL_DRAFT = Object.freeze({
  interruptionType: 'intermittent_supply',
  impactBand: 'building_or_lane',
  noticeStatus: 'not_checked_yet',
  startDate: DEFAULT_REFERENCE_DATE,
  endDate: '',
  expectedSlot: '',
  notes: '',
  priorComplaintRef: '',
  evidenceChecks: {},
});

const INITIAL_NEW_LOG = Object.freeze({
  date: DEFAULT_REFERENCE_DATE,
  startTime: '',
  endTime: '',
  observation: '',
});

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export default function PublicTapWaterInterruptionAssistant({
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialViewState = 'ready',
  initialSelection = null,
}) {
  const [activeTab, setActiveTab] = useState(0);
  const [viewState, setViewState] = useState(initialViewState);
  const [optInStorage, setOptInStorage] = useState(false);
  const [selection, setSelection] = useState(() => ({
    ...INITIAL_SELECTION,
    ...(initialSelection || {}),
  }));
  const [draft, setDraft] = useState(() => ({ ...INITIAL_DRAFT }));
  const [logEntries, setLogEntries] = useState([]);
  const [newLogEntry, setNewLogEntry] = useState(() => ({ ...INITIAL_NEW_LOG }));
  const [logEntryError, setLogEntryError] = useState('');
  const [copyFeedback, setCopyFeedback] = useState('');
  const tabRefs = useRef([]);

  useEffect(() => {
    if (!optInStorage) return;
    saveState({ selection, draft, logEntries });
  }, [optInStorage, selection, draft, logEntries]);

  const routing = useMemo(
    () => resolveRoutingAndEscalation(selection, referenceDate),
    [selection, referenceDate]
  );

  const evaluation = useMemo(
    () =>
      evaluateComplaintDraft({
        ...draft,
        corridorHint: selection.corridorHint,
      }),
    [draft, selection.corridorHint]
  );

  const summaryText = useMemo(
    () =>
      buildComplaintSummary({
        selection,
        draft,
        logEntries,
        referenceDate,
      }),
    [selection, draft, logEntries, referenceDate]
  );

  function focusTab(index) {
    setActiveTab(index);
    const el = tabRefs.current[index];
    if (el && typeof el.focus === 'function') {
      el.focus();
    }
  }

  function handleTabKeyDown(event, index) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusTab((index + 1) % TABS.length);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusTab((index - 1 + TABS.length) % TABS.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusTab(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusTab(TABS.length - 1);
    }
  }

  function handleChangeSelection(patch) {
    setSelection((prev) => ({ ...prev, ...patch }));
  }

  function handleApplySuggestedAuthority(authority) {
    setSelection((prev) => ({
      ...prev,
      authorityId: authority.id,
      stateCode:
        authority.stateCode && authority.stateCode !== 'ALL'
          ? authority.stateCode
          : prev.stateCode,
      areaType: authority.areaTypes.includes(prev.areaType)
        ? prev.areaType
        : authority.areaTypes[0],
      boundaryOverrideConfirmed: false,
    }));
  }

  function handleChangeDraft(patch) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  function handleToggleEvidence(promptId) {
    setDraft((prev) => ({
      ...prev,
      evidenceChecks: {
        ...prev.evidenceChecks,
        [promptId]: !prev.evidenceChecks[promptId],
      },
    }));
  }

  function handleAddLogEntry() {
    const { entry, validation } = prepareLogEntry({
      ...newLogEntry,
      interruptionType: draft.interruptionType,
    });
    if (!validation.valid) {
      setLogEntryError(validation.errors.join(' '));
      return;
    }
    setLogEntryError('');
    setLogEntries((prev) => [...prev, entry]);
    setNewLogEntry((prev) => ({
      ...prev,
      startTime: '',
      endTime: '',
      observation: '',
    }));
  }

  function handleRemoveLogEntry(entryId) {
    setLogEntries((prev) => prev.filter((item) => item.id !== entryId));
  }

  async function handleCopySummary() {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
        setCopyFeedback('Redacted complaint summary copied to clipboard.');
      } else {
        setCopyFeedback('Clipboard unavailable — select and copy from the box below.');
      }
    } catch {
      setCopyFeedback('Could not copy automatically — select text from the box below.');
    }
  }

  function handleDownloadTxt() {
    const name = `${safeSlug(routing.authority.id)}-water-complaint-draft-${referenceDate}.txt`;
    triggerDownload(name, summaryText, 'text/plain;charset=utf-8');
    setCopyFeedback(`Downloaded ${name}.`);
  }

  function handleDownloadCsv() {
    const name = `${safeSlug(routing.authority.id)}-water-interruption-log-${referenceDate}.csv`;
    const csv = buildCsvExport({ selection, logEntries, referenceDate });
    triggerDownload(name, csv, 'text/csv;charset=utf-8');
    setCopyFeedback(`Downloaded ${name}.`);
  }

  function handleDownloadJson() {
    const name = `${safeSlug(routing.authority.id)}-water-complaint-draft-${referenceDate}.json`;
    const payload = stripForbiddenKeys({
      schemaVersion: '1.0.0',
      draftOnly: true,
      referenceDate,
      authority: {
        id: routing.authority.id,
        name: routing.authority.name,
        jurisdictionLabel: routing.authority.jurisdictionLabel,
      },
      mismatch: routing.mismatch,
      scrubbedDraft: evaluation.scrubbed,
      evidenceProgress: {
        completedRequired: evaluation.evidenceProgress.completedRequired,
        totalRequired: evaluation.evidenceProgress.totalRequired,
        readyForOfficialFiling: evaluation.evidenceProgress.readyForOfficialFiling,
      },
      logEntries,
      sources: routing.evaluatedSources.map((s) => ({
        id: s.id,
        title: s.title,
        url: s.freshness.isClickable ? s.freshness.safeUrl : null,
        lastVerifiedDate: s.lastVerifiedDate,
        status: s.freshness.status,
      })),
    });
    triggerDownload(name, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    setCopyFeedback(`Downloaded ${name}.`);
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  function handleToggleOptInStorage(enabled) {
    setOptInStorage(enabled);
    if (enabled) {
      const saved = loadSavedState();
      if (saved) {
        setSelection((prev) => ({ ...prev, ...saved.selection }));
        setDraft((prev) => ({ ...prev, ...saved.draft }));
        setLogEntries(saved.logEntries || []);
        setCopyFeedback('Loaded previously saved redacted draft from this device.');
      } else {
        saveState({ selection, draft, logEntries });
        setCopyFeedback('Opt-in local saving enabled for this device.');
      }
    } else {
      clearSavedState();
      setCopyFeedback('Local saving turned off and saved draft removed.');
    }
  }

  function handleResetAll() {
    clearSavedState();
    setOptInStorage(false);
    setSelection({ ...INITIAL_SELECTION });
    setDraft({ ...INITIAL_DRAFT });
    setLogEntries([]);
    setNewLogEntry({ ...INITIAL_NEW_LOG });
    setLogEntryError('');
    setCopyFeedback('Draft cleared and local saved data deleted.');
  }

  if (viewState === 'loading') {
    return (
      <main className="twca-page">
        <h1>{GUIDE_META.title}</h1>
        <div className="twca-state-box" role="status" aria-live="polite">
          Loading public tap water interruption assistant…
        </div>
      </main>
    );
  }

  if (viewState === 'empty') {
    return (
      <main className="twca-page">
        <h1>{GUIDE_META.title}</h1>
        <div className="twca-state-box" role="status">
          <p>No authority directory data loaded right now.</p>
          <button
            type="button"
            className="twca-btn twca-btn-primary"
            onClick={() => setViewState('ready')}
          >
            Reload guide
          </button>
        </div>
      </main>
    );
  }

  if (viewState === 'error') {
    return (
      <main className="twca-page">
        <h1>{GUIDE_META.title}</h1>
        <div className="twca-alert twca-alert-error" role="alert">
          <strong>Unable to load official water supply source feed.</strong>
          <p>
            This assistant will not invent contacts or helplines while source data is unavailable.
            You can check the national government directory directly at{' '}
            <a href="https://igod.gov.in" target="_blank" rel="noopener noreferrer" className="twca-link">
              https://igod.gov.in
            </a>{' '}
            or retry loading the guide.
          </p>
          <button
            type="button"
            className="twca-btn twca-btn-secondary twca-mt-sm"
            onClick={() => setViewState('ready')}
          >
            Retry loading
          </button>
        </div>
      </main>
    );
  }

  const activeTabDef = TABS[activeTab];

  return (
    <main className="twca-page">
      <a href="#twca-workspace-content" className="twca-skip-link">
        Skip to complaint assistant workspace
      </a>

      <nav className="twca-breadcrumb" aria-label="Breadcrumb">
        <Link to="/learn" className="twca-link">
          ← All civic guides
        </Link>
        <span>•</span>
        <span>Last verified reference date: {referenceDate}</span>
      </nav>

      <header className="twca-header">
        <div className="twca-eyebrow-row">
          <span className="twca-eyebrow">{GUIDE_META.eyebrow}</span>
          <span className="twca-badge twca-badge-info">{GUIDE_META.badgeText}</span>
        </div>
        <h1>{GUIDE_META.title}</h1>
        <p className="twca-subtitle">
          Document intermittent or interrupted piped-water supply in plain language, verify your
          local body jurisdiction before filing, review evidence prompts, and follow dated official
          escalation steps.
        </p>
      </header>

      <section className="twca-banner" aria-label="Important scope and privacy disclaimer">
        <strong>{GUIDE_META.disclaimerHeadline}</strong>
        <ul>
          {GUIDE_META.disclaimerPoints.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </section>

      <div
        role="tablist"
        aria-label="Complaint assistant workflow steps"
        className="twca-tablist"
      >
        {TABS.map((tab, index) => {
          const selected = activeTab === index;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              id={`twca-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`twca-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className={`twca-tab ${selected ? 'twca-tab-active' : ''}`}
              onClick={() => setActiveTab(index)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        id={`twca-panel-${activeTabDef.id}`}
        role="tabpanel"
        aria-labelledby={`twca-tab-${activeTabDef.id}`}
        className="twca-tabpanel"
      >
        <div id="twca-workspace-content">
          {activeTab === 0 ? (
            <ServiceAreaPanel
              selection={selection}
              routing={routing}
              onChangeSelection={handleChangeSelection}
              onApplySuggestedAuthority={handleApplySuggestedAuthority}
              onNext={() => focusTab(1)}
            />
          ) : null}

          {activeTab === 1 ? (
            <EvidenceAndLogPanel
              draft={draft}
              evaluation={evaluation}
              logEntries={logEntries}
              newLogEntry={newLogEntry}
              logEntryError={logEntryError}
              onChangeDraft={handleChangeDraft}
              onToggleEvidence={handleToggleEvidence}
              onChangeNewLog={(patch) =>
                setNewLogEntry((prev) => ({ ...prev, ...patch }))
              }
              onAddLogEntry={handleAddLogEntry}
              onRemoveLogEntry={handleRemoveLogEntry}
              onBack={() => focusTab(0)}
              onNext={() => focusTab(2)}
            />
          ) : null}

          {activeTab === 2 ? (
            <RoutingAndEscalationPanel
              routing={routing}
              referenceDate={referenceDate}
              onBack={() => focusTab(1)}
              onNext={() => focusTab(3)}
            />
          ) : null}

          {activeTab === 3 ? (
            <SummaryAndSourcesPanel
              routing={routing}
              evaluation={evaluation}
              summaryText={summaryText}
              optInStorage={optInStorage}
              referenceDate={referenceDate}
              copyFeedback={copyFeedback}
              onCopySummary={handleCopySummary}
              onDownloadTxt={handleDownloadTxt}
              onDownloadCsv={handleDownloadCsv}
              onDownloadJson={handleDownloadJson}
              onPrint={handlePrint}
              onToggleOptInStorage={handleToggleOptInStorage}
              onResetAll={handleResetAll}
              onBack={() => focusTab(2)}
            />
          ) : null}
        </div>
      </div>
    </main>
  );
}
