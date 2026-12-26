import { useMemo, useState } from 'react';
import {
  addEvent,
  createCase,
  removeEvent,
  removeNote,
  searchWorkspace,
  setCustomRules,
  steps,
  switchArea,
  toggleCheck,
  toggleFlagSource,
  withNote,
} from './case.js';
import { resolveJurisdictionConfig } from './directory.js';
import { clearWorkspaceState, loadWorkspaceState, saveWorkspaceState } from './storage.js';
import ChecklistExportPanel from './components/ChecklistExportPanel.jsx';
import EscalationCorrectionPanel from './components/EscalationCorrectionPanel.jsx';
import HistoryAndNoticesPanel from './components/HistoryAndNoticesPanel.jsx';
import JurisdictionRulesPanel from './components/JurisdictionRulesPanel.jsx';
import NotesObservationsPanel from './components/NotesObservationsPanel.jsx';
import SourceDirectoryPanel from './components/SourceDirectoryPanel.jsx';
import StageNavigator from './components/StageNavigator.jsx';
import './workspace.css';

function localToday() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

const SECTION_LINKS = [
  { href: '#spd-jurisdiction-heading', label: 'Jurisdiction rules' },
  { href: '#spd-stages-heading', label: 'Stages & dependencies' },
  { href: '#spd-sources-heading', label: 'Official sources' },
  { href: '#spd-history-heading', label: 'Status history' },
  { href: '#spd-notes-heading', label: 'Notes & observations' },
  { href: '#spd-escalation-heading', label: 'Correction & escalation' },
  { href: '#spd-checklist-heading', label: 'Checklist & export' },
];

export default function Workspace({
  initialToday,
  initialArea = 'delhi',
  isLoading = false,
  standalone = false,
}) {
  const [today] = useState(() => initialToday || localToday());
  const [boot] = useState(() => loadWorkspaceState(initialToday || localToday()));
  const [caseData, setCaseData] = useState(() => boot.caseData || createCase(initialArea));
  const [activeStep, setActiveStep] = useState(() => boot.activeStep || 'application');
  const [storageStatus, setStorageStatus] = useState(() => boot.storageStatus);
  const [storageAlert, setStorageAlert] = useState(() => boot.errorMessage);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [workspaceStatus, setWorkspaceStatus] = useState('');

  function persistUpdate(nextCase, nextStep = activeStep) {
    if (storageStatus === 'malformed') return;
    const saved = saveWorkspaceState({ caseData: nextCase, activeStep: nextStep });
    if (!saved.ok && storageStatus === 'ok') {
      setStorageAlert(saved.error);
    } else if (saved.ok && storageAlert) {
      setStorageAlert('');
    }
  }

  function updateCase(updater) {
    const next = typeof updater === 'function' ? updater(caseData) : updater;
    setCaseData(next);
    persistUpdate(next, activeStep);
  }

  function selectStep(stepKey) {
    setActiveStep(stepKey);
    persistUpdate(caseData, stepKey);
  }

  const rules = useMemo(
    () => resolveJurisdictionConfig(caseData.area, caseData.customRules, today),
    [caseData.area, caseData.customRules, today]
  );

  const searchResult = useMemo(
    () => searchWorkspace(searchQuery, caseData, today, rules),
    [searchQuery, caseData, today, rules]
  );

  const indexedNotes = useMemo(
    () => caseData.notes.map((note, index) => ({ ...note, index })),
    [caseData.notes]
  );

  const visibleNotes = searchQuery.trim() ? searchResult.matchedNotes : indexedNotes;
  const visibleHistory = searchResult.matchedHistory;

  const Container = standalone ? 'main' : 'section';

  if (isLoading) {
    return (
      <Container className="spd-workspace" aria-label="Social pension delay resolution workspace">
        <div className="spd-card spd-loading" role="status" aria-busy="true">
          <p>Loading multi-department social pension application dependency workspace…</p>
        </div>
      </Container>
    );
  }

  function handleResetWorkspace() {
    clearWorkspaceState();
    setCaseData(createCase(initialArea));
    setActiveStep('application');
    setSearchQuery('');
    setConfirmReset(false);
    setStorageStatus('ok');
    setStorageAlert('');
    setWorkspaceStatus('Local workspace reset to a fresh session.');
  }

  return (
    <Container className="spd-workspace" aria-label="Social pension delay resolution workspace">
      {standalone && (
        <header className="spd-standalone-hero">
          <span className="spd-kicker">Civic Help Setu · Resident preparation workspace</span>
          <h1>Multi-Department Social Pension Application Dependency and Delay Resolution Workspace</h1>
          <p>
            Organize official references, trace multi-office dependencies, track acknowledgements and clarification notices, and prepare a privacy-safe follow-up enquiry.
          </p>
        </header>
      )}

      <div className="spd-guardrails" role="note">
        <p>
          <strong>Preparation &amp; privacy notice:</strong> This workspace does not file applications, fetch live government databases, or determine eligibility. Final decisions remain with the competent public authority. Do not enter Aadhaar numbers, OTPs, PINs, passwords, bank credentials, or full identity numbers.
        </p>
      </div>

      {storageAlert && (
        <div className="spd-alert spd-alert--error" role="alert">
          <span>{storageAlert}</span>
          {storageStatus === 'malformed' && (
            <button
              type="button"
              className="spd-btn-secondary"
              onClick={() => {
                clearWorkspaceState();
                setStorageStatus('ok');
                setStorageAlert('');
                setWorkspaceStatus('Cleared unreadable saved browser data.');
              }}
            >
              Clear unreadable saved data
            </button>
          )}
        </div>
      )}

      <div className="spd-nav-bar">
        <div className="spd-search-wrap">
          <label htmlFor="spd-search">Search stages, actors, documents, sources, or notes</label>
          <div className="spd-search-row">
            <input
              id="spd-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. Verification, Panchayat, deficiency memo, Age evidence"
            />
            {searchQuery.trim() && (
              <button
                type="button"
                className="spd-btn-secondary"
                onClick={() => setSearchQuery('')}
              >
                Clear search
              </button>
            )}
          </div>
          <p className="spd-muted" role="status" aria-live="polite">
            {searchQuery.trim()
              ? `Found ${searchResult.totalMatches} matching item(s) across stages, actors, documents, sources, history, and notes.`
              : `Viewing ${rules.label} · Focused on ${steps[activeStep].title}.`}
          </p>
        </div>

        <nav className="spd-jump-nav" aria-label="Workspace sections">
          {SECTION_LINKS.map((item) => (
            <a key={item.href} href={item.href} className="spd-jump-link">
              {item.label}
            </a>
          ))}
        </nav>
      </div>

      {searchQuery.trim() && searchResult.totalMatches === 0 && (
        <div className="spd-card spd-empty" role="status">
          <p>
            No stages, actors, document categories, official sources, history items, or notes match <strong>{searchQuery}</strong>.
          </p>
          <button type="button" className="spd-btn-secondary" onClick={() => setSearchQuery('')}>
            Show all workspace items
          </button>
        </div>
      )}

      <div className="spd-layout">
        <JurisdictionRulesPanel
          area={caseData.area}
          rules={rules}
          today={today}
          onChangeArea={(nextArea) => {
            updateCase((curr) => switchArea(curr, nextArea));
            setWorkspaceStatus(`Switched jurisdiction profile to ${nextArea}.`);
          }}
          onSaveCustomRules={(config) => {
            updateCase((curr) => setCustomRules(curr, config, today));
          }}
          onResetCustomRules={() => {
            updateCase((curr) => setCustomRules(curr, null, today));
          }}
        />

        <StageNavigator
          stages={searchResult.matchedStages}
          activeStep={activeStep}
          onSelectStep={selectStep}
          matchedActors={searchResult.matchedActors}
          matchedDocuments={searchResult.matchedDocuments}
          documentCategories={rules.documentCategories}
          searchQuery={searchQuery}
          onClearSearch={() => setSearchQuery('')}
        />

        <SourceDirectoryPanel
          sources={searchResult.matchedSources}
          flaggedIds={caseData.flagged}
          sourceReports={caseData.sourceReports}
          staleAfterDays={rules.staleAfterDays}
          searchQuery={searchQuery}
          onToggleFlag={(sourceId, reason) => {
            updateCase((curr) => toggleFlagSource(curr, sourceId, reason, today));
          }}
        />

        <HistoryAndNoticesPanel
          caseData={caseData}
          activeStep={activeStep}
          today={today}
          historyRows={visibleHistory}
          onSelectStep={selectStep}
          onAddEvent={(fields) => {
            updateCase((curr) => addEvent(curr, fields, today));
          }}
          onRemoveEvent={(eventId) => {
            updateCase((curr) => removeEvent(curr, eventId));
          }}
        />

        <NotesObservationsPanel
          notes={visibleNotes}
          onAddNote={(note) => {
            updateCase((curr) => withNote(curr, note, today));
          }}
          onRemoveNote={(index) => {
            updateCase((curr) => removeNote(curr, index));
            setWorkspaceStatus('Removed saved note.');
          }}
        />

        <EscalationCorrectionPanel
          rules={rules}
          sourceReports={caseData.sourceReports}
          onClearFlag={(sourceId) => {
            updateCase((curr) => toggleFlagSource(curr, sourceId, '', today));
          }}
        />

        <ChecklistExportPanel
          caseData={caseData}
          activeStep={activeStep}
          today={today}
          rules={rules}
          onToggleCheck={(label) => {
            updateCase((curr) => toggleCheck(curr, label));
          }}
        />
      </div>

      <footer className="spd-footer-controls">
        <p className="spd-muted" role="status" aria-live="polite">
          {workspaceStatus ||
            'Changes stay locally in this browser session. Clear local workspace data before leaving a shared device.'}
        </p>
        {!confirmReset ? (
          <button
            type="button"
            className="spd-btn-secondary"
            onClick={() => setConfirmReset(true)}
          >
            Reset local workspace
          </button>
        ) : (
          <div className="spd-inline-actions" role="group" aria-label="Confirm workspace reset">
            <button type="button" onClick={handleResetWorkspace}>
              Confirm reset
            </button>
            <button
              type="button"
              className="spd-btn-secondary"
              onClick={() => setConfirmReset(false)}
            >
              Cancel
            </button>
          </div>
        )}
      </footer>
    </Container>
  );
}
