/**
 * @file AntiRaggingNavigator.jsx
 * @description End-to-end Public Government College Anti-Ragging Complaint Process
 * and Support Referral Navigator (#5235).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ANTI_RAGGING_CATALOG_VERSION,
  CONFIDENTIALITY_POLICIES,
  INTENDED_USERS,
  JURISDICTION_TIER_LABELS,
  NON_GOVERNMENT_PORTAL_NOTICE,
  NO_INCIDENT_PUBLISHING_NOTICE,
  RECORD_STATUSES,
  RECORD_TYPES,
  WORKFLOW_STATES,
  canTransitionWorkflowState,
} from './schema.js';
import {
  COMPLAINT_PROCESS_STAGES,
  INITIAL_ANTI_RAGGING_RECORDS,
  OPTIONAL_EVIDENCE_CHECKLIST,
  STATE_OPTIONS,
} from './catalog.js';
import {
  CORRECTION_REASONS,
  buildEditablePreparationSummary,
  createUserReminder,
  detectAntiRaggingPii,
  evaluateSafetyAndChannelRouting,
  exportRecordsCsv,
  resolveRecordRelationships,
  searchAndFilterAntiRaggingRecords,
} from './engine.js';
import {
  EVIDENCE_REQUIREMENTS_GUIDE,
  validateAndSanitizeEvidenceFile,
} from './evidenceService.js';
import {
  clearAntiRaggingDraft,
  createEmptyDraft,
  exportDraftJson,
  importDraftJson,
  loadAntiRaggingDraft,
  saveAntiRaggingDraft,
} from './storage.js';
import SourceReviewQueue from './SourceReviewQueue.jsx';
import { safeHttpUrl, safeMailtoHref, safeTelHref } from '../../utils/safeContent.js';
import './AntiRaggingNavigator.css';

const TABS = [
  { id: 'workflow', label: '1. Safety & Process Workflow' },
  { id: 'directory', label: '2. College & Authority Directory' },
  { id: 'confidentiality', label: '3. Confidentiality & Support' },
  { id: 'checklist', label: '4. Private Checklist & Evidence' },
  { id: 'corrections', label: '5. Updates, Corrections & Moderation' },
];

const STATUS_BADGE_CLASS = {
  verified: 'arn-pill arn-pill--ok',
  current: 'arn-pill arn-pill--ok',
  amended: 'arn-pill arn-pill--info',
  stale: 'arn-pill arn-pill--warn',
  conflicting: 'arn-pill arn-pill--warn',
  incomplete: 'arn-pill arn-pill--warn',
  superseded: 'arn-pill arn-pill--warn',
  unavailable: 'arn-pill arn-pill--danger',
  retired: 'arn-pill arn-pill--danger',
};

function triggerDownload(filename, text, mime = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return;
  const blob = new Blob([text], { type: mime });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export default function AntiRaggingNavigator({
  apiClient = null,
  accountScope = 'guest-device',
  initialTab = 'workflow',
  initialViewState = 'ready',
  isOnline = true,
  referenceDate,
  t = (_key, fallback) => fallback || _key,
  authOverride = null,
} = {}) {
  const effectiveRefDate = useMemo(() => referenceDate || new Date(), [referenceDate]);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [viewState, setViewState] = useState(initialViewState);
  const [catalogRecords, setCatalogRecords] = useState(INITIAL_ANTI_RAGGING_RECORDS);
  const [liveReviewStatus, setLiveReviewStatus] = useState(isOnline ? 'checking' : 'offline');
  const [catalogError, setCatalogError] = useState('');

  // Local consent-gated draft
  const initialStored = useMemo(() => loadAntiRaggingDraft(accountScope), [accountScope]);
  const [consentGranted, setConsentGranted] = useState(initialStored.consentGranted);
  const [draft, setDraft] = useState(initialStored.draft);
  const [backupNotice, setBackupNotice] = useState('');

  // Immediate safety triage
  const [riskFlags, setRiskFlags] = useState({
    immediateDanger: false,
    medicalEmergency: false,
    unlawfulConfinement: false,
    activeThreat: false,
  });

  // Search & 6-facet filters
  const [query, setQuery] = useState('');
  const [jurisdiction, setJurisdiction] = useState('ALL');
  const [stateCode, setStateCode] = useState('ALL');
  const [locality, setLocality] = useState('ALL');
  const [authority, setAuthority] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [recordType, setRecordType] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('priority');
  const [includeObservations, setIncludeObservations] = useState(true);
  const [expandedHistoryId, setExpandedHistoryId] = useState(null);
  const [pendingHandoffRecord, setPendingHandoffRecord] = useState(null);

  // Evidence upload state
  const [evidencePrivacyAck, setEvidencePrivacyAck] = useState(false);
  const [evidenceMessage, setEvidenceMessage] = useState('');
  const [evidenceError, setEvidenceError] = useState('');

  // Personal reminder form
  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [reminderNote, setReminderNote] = useState('');
  const [reminderError, setReminderError] = useState('');

  // Editable summary
  const [editableSummary, setEditableSummary] = useState('');
  const [summaryTouched, setSummaryTouched] = useState(false);

  // Corrections form
  const [corRecordId, setCorRecordId] = useState(INITIAL_ANTI_RAGGING_RECORDS[0].id);
  const [corReason, setCorReason] = useState(CORRECTION_REASONS[0]);
  const [corNote, setCorNote] = useState('');
  const [corSuggestedUrl, setCorSuggestedUrl] = useState('');
  const [corConsent, setCorConsent] = useState(false);
  const [corBusy, setCorBusy] = useState(false);
  const [corError, setCorError] = useState('');
  const [corSuccess, setCorSuccess] = useState('');

  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef([]);

  async function refreshCatalog() {
    if (!apiClient || !isOnline) {
      setLiveReviewStatus(isOnline ? 'local_only' : 'offline');
      if (initialViewState === 'ready') setViewState('ready');
      return;
    }
    setViewState('loading');
    setCatalogError('');
    const res = await apiClient.fetchCatalog();
    if (!res.ok) {
      setLiveReviewStatus('partial_offline');
      setCatalogError(res.error || 'Could not refresh live directory overlays; verified local records remain active.');
      setViewState('partial_error');
      return;
    }
    const items = Array.isArray(res.data?.items) && res.data.items.length > 0
      ? res.data.items
      : INITIAL_ANTI_RAGGING_RECORDS;
    setCatalogRecords(items);
    setLiveReviewStatus(res.data?.liveReviewStatus || 'connected');
    setViewState(items.length === 0 ? 'empty' : 'ready');
  }

  useEffect(() => {
    if (!apiClient || !isOnline) return undefined;
    let active = true;
    apiClient.fetchCatalog().then((res) => {
      if (!active) return;
      if (!res.ok) {
        setLiveReviewStatus('partial_offline');
        setCatalogError(
          res.error || 'Could not refresh live directory overlays; verified local records remain active.'
        );
        setViewState('partial_error');
        return;
      }
      const items =
        Array.isArray(res.data?.items) && res.data.items.length > 0
          ? res.data.items
          : INITIAL_ANTI_RAGGING_RECORDS;
      setCatalogRecords(items);
      setLiveReviewStatus(res.data?.liveReviewStatus || 'connected');
      setViewState(items.length === 0 ? 'empty' : 'ready');
    });
    return () => {
      active = false;
    };
  }, [apiClient, isOnline]);

  useEffect(() => {
    if (!consentGranted) return;
    saveAntiRaggingDraft(accountScope, { consentGranted: true, draft });
  }, [accountScope, consentGranted, draft]);

  const draftPiiScan = useMemo(() => detectAntiRaggingPii(draft), [draft]);
  const storageNotice =
    backupNotice ||
    (consentGranted && draftPiiScan.hasSensitiveData
      ? `Local save paused to protect privacy (${draftPiiScan.matches.map((m) => m.label).join(', ')}). Remove personal identifiers.`
      : '');

  const searchResult = useMemo(
    () =>
      searchAndFilterAntiRaggingRecords(
        catalogRecords,
        {
          query,
          jurisdiction,
          stateCode,
          locality,
          authority,
          dateFrom,
          dateTo,
          recordType,
          status: statusFilter,
          includeUnverifiedObservations: includeObservations,
          sortBy,
        },
        effectiveRefDate
      ),
    [
      catalogRecords,
      query,
      jurisdiction,
      stateCode,
      locality,
      authority,
      dateFrom,
      dateTo,
      recordType,
      statusFilter,
      includeObservations,
      sortBy,
      effectiveRefDate,
    ]
  );

  const selectedInstitution = useMemo(
    () =>
      searchResult.items.find((item) => item.id === draft.selectedInstitutionId) ||
      catalogRecords.find((item) => item.id === draft.selectedInstitutionId) ||
      null,
    [searchResult.items, catalogRecords, draft.selectedInstitutionId]
  );

  const routing = useMemo(
    () =>
      evaluateSafetyAndChannelRouting({
        ...riskFlags,
        stateCode: draft.selectedStateCode,
        institutionRecord: selectedInstitution,
        catalog: catalogRecords,
      }),
    [riskFlags, draft.selectedStateCode, selectedInstitution, catalogRecords]
  );

  const activeWorkflowState = WORKFLOW_STATES[draft.workflowState] || WORKFLOW_STATES.not_started;

  const computedSummary = useMemo(() => {
    const roleDef = INTENDED_USERS.find((u) => u.id === draft.selectedRole);
    const confDef = CONFIDENTIALITY_POLICIES.find((c) => c.id === draft.confidentialityChoice);
    const checkedLabels = OPTIONAL_EVIDENCE_CHECKLIST.filter((c) => draft.checkedIds.includes(c.id)).map(
      (c) => c.label
    );
    return buildEditablePreparationSummary({
      roleLabel: roleDef?.label || 'Affected Student',
      stateCode: draft.selectedStateCode,
      workflowStateLabel: activeWorkflowState.label,
      confidentialityTitle: confDef?.title || 'Confidential / Identity-Protected Complaint',
      selectedRecordTitle: selectedInstitution?.title || 'National Anti-Ragging Helpline (1800-180-5522)',
      selectedRecordUrl: selectedInstitution?.sourceUrl || 'https://www.antiragging.in/',
      checkedLabels,
      userReminders: draft.userReminders,
      evidenceInventory: draft.evidenceInventory,
      privateNotes: draft.privateChecklistNotes,
    });
  }, [draft, activeWorkflowState.label, selectedInstitution]);

  const displayedSummary = summaryTouched ? editableSummary : computedSummary;
  const notesPiiScan = useMemo(() => detectAntiRaggingPii(draft.privateChecklistNotes), [draft.privateChecklistNotes]);
  const summaryPiiScan = useMemo(() => detectAntiRaggingPii(displayedSummary), [displayedSummary]);

  function transitionWorkflow(nextState) {
    if (!canTransitionWorkflowState(draft.workflowState, nextState)) {
      setAnnouncement(`Cannot move directly from ${activeWorkflowState.label} to ${nextState}.`);
      return;
    }
    setDraft((prev) => ({ ...prev, workflowState: nextState }));
    const nextDef = WORKFLOW_STATES[nextState];
    setAnnouncement(`Workflow stage updated to: ${nextDef?.label || nextState}.`);
  }

  function handleTabKeyDown(event, index) {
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
  }

  function resetAllFilters() {
    setQuery('');
    setJurisdiction('ALL');
    setStateCode('ALL');
    setLocality('ALL');
    setAuthority('ALL');
    setDateFrom('');
    setDateTo('');
    setRecordType('ALL');
    setStatusFilter('ALL');
    setSortBy('priority');
    setIncludeObservations(true);
    setAnnouncement('All directory filters reset.');
  }

  async function handleEvidenceFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setEvidenceError('');
    setEvidenceMessage('');

    const res = await validateAndSanitizeEvidenceFile(file, {
      privacyAcknowledged: evidencePrivacyAck,
      existingItems: draft.evidenceInventory,
    });
    if (!res.ok) {
      setEvidenceError(res.error.message);
      return;
    }
    setDraft((prev) => ({
      ...prev,
      evidenceInventory: [...prev.evidenceInventory, res.metadata],
    }));
    setEvidenceMessage(
      `Checked and sanitized locally: ${res.metadata.name} (${res.metadata.sizeLabel}). Metadata only saved locally; raw file stays in memory only.`
    );
  }

  function handleAddReminder(event) {
    event.preventDefault();
    setReminderError('');
    const result = createUserReminder({
      title: reminderTitle,
      dueDate: reminderDate,
      note: reminderNote,
    });
    if (!result.valid) {
      setReminderError(result.errors.join(' '));
      return;
    }
    setDraft((prev) => ({
      ...prev,
      userReminders: [...prev.userReminders, result.reminder],
    }));
    setReminderTitle('');
    setReminderDate('');
    setReminderNote('');
    setAnnouncement('Personal reminder added locally.');
  }

  async function handleCorrectionSubmit(event) {
    event.preventDefault();
    setCorError('');
    setCorSuccess('');

    if (!apiClient) {
      setCorError('Correction submission API is unavailable in offline-only mode.');
      return;
    }
    setCorBusy(true);
    const res = await apiClient.submitCorrection({
      recordId: corRecordId,
      reason: corReason,
      note: corNote,
      suggestedUrl: corSuggestedUrl.trim() || null,
      jurisdictionState: stateCode === 'ALL' ? 'IN' : stateCode,
      consent: corConsent,
    });
    setCorBusy(false);

    if (!res.ok) {
      setCorError(res.error || 'Could not submit correction report.');
      return;
    }
    setCorSuccess(
      `Submitted for human moderation (Receipt: ${res.data?.receiptCode}). Public directory records remain unchanged until verified.`
    );
    setCorNote('');
    setCorSuggestedUrl('');
    setCorConsent(false);
  }

  function handleClearDraft() {
    clearAntiRaggingDraft(accountScope);
    setConsentGranted(false);
    setDraft(createEmptyDraft());
    setSummaryTouched(false);
    setEditableSummary('');
    setBackupNotice('');
    setAnnouncement('Local anti-ragging draft cleared from this browser.');
  }

  function handleImportBackup(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || typeof file.text !== 'function') return;
    file.text().then((raw) => {
      const parsed = importDraftJson(raw);
      if (!parsed.ok) {
        setBackupNotice(parsed.error);
        return;
      }
      setBackupNotice('');
      setDraft(parsed.draft);
      setSummaryTouched(false);
      setAnnouncement('Sanitized preparation backup restored.');
    });
  }

  return (
    <main className="arn-page" aria-label="Public Government College Anti-Ragging Navigator">
      <nav className="arn-breadcrumbs" aria-label="Breadcrumb navigation">
        <Link to="/services">← All Services</Link>
        <span aria-hidden="true">/</span>
        <Link to="/learn">Learn Workspace</Link>
        <span aria-hidden="true">/</span>
        <Link to="/anti-ragging-support">Quick Route Checklist</Link>
        <span aria-hidden="true">/</span>
        <Link to="/university-grievance-ombudsperson">University Ombudsperson Tracker</Link>
      </nav>

      <header className="arn-hero">
        <p className="arn-eyebrow">
          {t('antiRaggingNavigator.eyebrow', 'Higher Education Safety · Confidential Information Navigator')}
        </p>
        <h1>
          {t(
            'antiRaggingNavigator.title',
            'Public Government College Anti-Ragging Complaint Process and Support Referral Navigator'
          )}
        </h1>
        <p className="arn-subtitle">
          {t(
            'antiRaggingNavigator.subtitle',
            'Find verified official anti-ragging reporting channels, emergency safety guidance, supported confidentiality rules, counselling/legal-aid referrals, and a local-only preparation checklist.'
          )}
        </p>
        <div className="arn-status-strip">
          <span className="arn-pill arn-pill--info">Catalog {ANTI_RAGGING_CATALOG_VERSION}</span>
          <span className={isOnline ? 'arn-pill arn-pill--ok' : 'arn-pill arn-pill--warn'}>
            {isOnline ? `Live overlay: ${liveReviewStatus}` : 'Offline mode · Verified bundled records active'}
          </span>
          <span className="arn-pill arn-pill--warn">
            {searchResult.conflictCount} conflict notice(s) · {searchResult.incompleteCount} incomplete college record(s)
          </span>
        </div>
      </header>

      {/* Prominent Immediate Safety & Emergency Banner */}
      <section className="arn-emergency-banner" aria-label="Immediate Safety and Emergency Channels">
        <h2>Immediate Danger or Medical Emergency? Act First — Do Not Wait for College Office Hours</h2>
        <p style={{ margin: 0 }}>
          Move to a safe, supervised place (security gate, trusted staff room, or off-campus location). Physical
          safety and urgent medical care take absolute priority over committee procedures.
        </p>
        <div className="arn-emergency-grid">
          <div className="arn-emergency-card">
            <strong>ERSS 112 (Police / Rescue)</strong>
            <span>24x7 National Emergency Dispatch (Not anonymous)</span>
            <div>
              <a href={safeTelHref('112')}>Call 112</a> ·{' '}
              <a href={safeHttpUrl('https://112.gov.in/')} target="_blank" rel="noopener noreferrer">
                112.gov.in
              </a>
            </div>
          </div>
          <div className="arn-emergency-card">
            <strong>108 / 102 Ambulance &amp; MLC</strong>
            <span>Urgent medical care; request Medico-Legal Case (MLC) if injured</span>
            <div>
              <a href={safeTelHref('108')}>Call 108</a> / <a href={safeTelHref('102')}>102</a>
            </div>
          </div>
          <div className="arn-emergency-card">
            <strong>1800-180-5522 (UGC 24x7)</strong>
            <span>National Anti-Ragging Helpline &amp; Portal</span>
            <div>
              <a href={safeTelHref('1800-180-5522')}>Call 1800-180-5522</a> ·{' '}
              <a href={safeHttpUrl('https://www.antiragging.in/')} target="_blank" rel="noopener noreferrer">
                antiragging.in
              </a>
            </div>
          </div>
          <div className="arn-emergency-card">
            <strong>14416 (Tele-MANAS) &amp; 15100 (NALSA)</strong>
            <span>24x7 confidential counselling &amp; free legal aid</span>
            <div>
              <a href={safeTelHref('14416')}>Call 14416</a> · <a href={safeTelHref('15100')}>Call 15100</a>
            </div>
          </div>
        </div>
      </section>

      <aside className="arn-notice" role="note">
        <strong>Independent Navigator Notice:</strong> {NON_GOVERNMENT_PORTAL_NOTICE}
      </aside>
      <aside className="arn-notice arn-notice--privacy" role="note">
        <strong>Confidentiality &amp; Zero-Narrative Rule:</strong> {NO_INCIDENT_PUBLISHING_NOTICE}
      </aside>

      {viewState === 'loading' && (
        <div className="arn-status-msg" role="status" aria-live="polite">
          Loading latest verified anti-ragging source overlays…
        </div>
      )}

      {(viewState === 'partial_error' || catalogError) && (
        <div className="arn-alert" role="alert">
          <strong>Partial / Offline Recovery:</strong> {catalogError || 'Live updates unreachable.'}{' '}
          <button type="button" className="arn-btn" onClick={refreshCatalog}>
            Retry Live Sync
          </button>
        </div>
      )}

      {/* Keyboard-Accessible Tablist */}
      <div className="arn-tablist" role="tablist" aria-label="Anti-ragging navigator sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`arn-tab-${tab.id}`}
            role="tab"
            type="button"
            className="arn-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`arn-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Safety Triage & End-to-End Workflow */}
      {activeTab === 'workflow' && (
        <section
          id="arn-panel-workflow"
          role="tabpanel"
          aria-labelledby="arn-tab-workflow"
          className="arn-panel"
        >
          <h2>1. End-to-End Workflow &amp; Safety Triage</h2>
          <div className="arn-grid-2">
            <div className="arn-field">
              <label htmlFor="arn-role-select">Who is using this navigator?</label>
              <select
                id="arn-role-select"
                className="arn-select"
                value={draft.selectedRole}
                onChange={(e) => setDraft((prev) => ({ ...prev, selectedRole: e.target.value }))}
              >
                {INTENDED_USERS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
              <small>
                {INTENDED_USERS.find((u) => u.id === draft.selectedRole)?.description}
              </small>
            </div>

            <div className="arn-field">
              <label htmlFor="arn-workflow-state-select">College / State Jurisdiction Scope</label>
              <select
                id="arn-workflow-state-select"
                className="arn-select"
                value={draft.selectedStateCode}
                onChange={(e) => {
                  const nextState = e.target.value;
                  setDraft((prev) => ({ ...prev, selectedStateCode: nextState }));
                  setStateCode(nextState);
                }}
              >
                {STATE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <small>
                Selecting a State pairs State Higher Education channels with Central UGC 24x7 fallback routes.
              </small>
            </div>
          </div>

          <fieldset style={{ marginTop: '1rem', borderRadius: '0.65rem', padding: '0.85rem' }}>
            <legend>
              <strong>Immediate Risk Check (Determines Safety-First vs Institutional Routing)</strong>
            </legend>
            <div className="arn-grid-2">
              <label className="arn-check-row">
                <input
                  type="checkbox"
                  checked={riskFlags.immediateDanger}
                  onChange={(e) =>
                    setRiskFlags((prev) => ({ ...prev, immediateDanger: e.target.checked }))
                  }
                />
                <span>Active physical assault or imminent violence</span>
              </label>
              <label className="arn-check-row">
                <input
                  type="checkbox"
                  checked={riskFlags.unlawfulConfinement}
                  onChange={(e) =>
                    setRiskFlags((prev) => ({ ...prev, unlawfulConfinement: e.target.checked }))
                  }
                />
                <span>Locked in a hostel room, forced detention, or blocked exit</span>
              </label>
              <label className="arn-check-row">
                <input
                  type="checkbox"
                  checked={riskFlags.medicalEmergency}
                  onChange={(e) =>
                    setRiskFlags((prev) => ({ ...prev, medicalEmergency: e.target.checked }))
                  }
                />
                <span>Physical injury or urgent medical/trauma need</span>
              </label>
              <label className="arn-check-row">
                <input
                  type="checkbox"
                  checked={riskFlags.activeThreat}
                  onChange={(e) =>
                    setRiskFlags((prev) => ({ ...prev, activeThreat: e.target.checked }))
                  }
                />
                <span>Ongoing extortion, weapon threat, or unsafe hostel return tonight</span>
              </label>
            </div>
          </fieldset>

          <div
            className={routing.urgentSafetyNeeded ? 'arn-alert' : 'arn-status-msg'}
            role="status"
            aria-live="polite"
          >
            <strong>{routing.headline}</strong>
            <p style={{ margin: '0.35rem 0 0 0' }}>{routing.plainLanguageAction}</p>
            {routing.institutionNeedsFallback && (
              <p style={{ margin: '0.35rem 0 0 0' }}>
                <strong>Incomplete-Record Recovery:</strong> {routing.fallbackReason}
              </p>
            )}
          </div>

          <div className="arn-record-card" style={{ marginTop: '1rem' }}>
            <div className="arn-record-header">
              <div>
                <h3 style={{ margin: 0 }}>Current Completion State: {activeWorkflowState.label}</h3>
                <p style={{ margin: '0.35rem 0' }}>{activeWorkflowState.plainLanguage}</p>
                <p style={{ margin: 0 }}>
                  <strong>Next Clear Action:</strong> {activeWorkflowState.nextAction}
                </p>
              </div>
              <span className="arn-pill arn-pill--info">Local Workflow Tracker</span>
            </div>
            <div className="arn-actions">
              {activeWorkflowState.allowedNext.map((nextId) => {
                const nextDef = WORKFLOW_STATES[nextId];
                return (
                  <button
                    key={nextId}
                    type="button"
                    className="arn-btn arn-btn--primary"
                    onClick={() => transitionWorkflow(nextId)}
                  >
                    Move to: {nextDef.label}
                  </button>
                );
              })}
              <button
                type="button"
                className="arn-btn"
                onClick={() => setActiveTab('directory')}
              >
                Open College &amp; Authority Directory
              </button>
            </div>
          </div>

          <h3>Official Anti-Ragging Complaint Process Stages</h3>
          <ol style={{ paddingLeft: '1.25rem' }}>
            {COMPLAINT_PROCESS_STAGES.map((stage) => {
              const safeUrl = safeHttpUrl(stage.sourceUrl);
              return (
                <li key={stage.id} style={{ marginBottom: '0.85rem' }}>
                  <strong>
                    Stage {stage.stage}: {stage.title}
                  </strong>{' '}
                  <span className="arn-pill">{stage.timeframe}</span>
                  <p style={{ margin: '0.3rem 0' }}>{stage.action}</p>
                  <small>
                    Responsible Actor: {stage.actor} · Basis: {stage.officialBasis} ·{' '}
                    {safeUrl && (
                      <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                        Official Source
                      </a>
                    )}
                  </small>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* TAB 2: Search, 6-Facet Filtering, Provenance & Version History */}
      {activeTab === 'directory' && (
        <section
          id="arn-panel-directory"
          role="tabpanel"
          aria-labelledby="arn-tab-directory"
          className="arn-panel"
        >
          <h2>2. Government College, Regulator &amp; Support Channel Directory</h2>
          <p>
            Search with everyday words (like <em>hostel bullying</em>, <em>hide name</em>, <em>counselling</em>) or
            official UGC terms (<em>Regulation 7</em>, <em>e-Samadhaan</em>, <em>1800-180-5522</em>).
          </p>

          <div className="arn-grid-3">
            <div className="arn-field">
              <label htmlFor="arn-search-input">Plain-language or official-term search</label>
              <input
                id="arn-search-input"
                type="search"
                className="arn-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g., hostel bullying, 24 hour FIR, Delhi, anonymous"
              />
            </div>

            <div className="arn-field">
              <label htmlFor="arn-filter-jurisdiction">Jurisdiction Tier</label>
              <select
                id="arn-filter-jurisdiction"
                className="arn-select"
                value={jurisdiction}
                onChange={(e) => setJurisdiction(e.target.value)}
              >
                <option value="ALL">All Tiers</option>
                {Object.entries(JURISDICTION_TIER_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>

            <div className="arn-field">
              <label htmlFor="arn-filter-state">State / Union Territory</label>
              <select
                id="arn-filter-state"
                className="arn-select"
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
              >
                {STATE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="arn-field">
              <label htmlFor="arn-filter-locality">Locality / Campus Area</label>
              <select
                id="arn-filter-locality"
                className="arn-select"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
              >
                <option value="ALL">All Localities</option>
                {searchResult.facets.localities.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div className="arn-field">
              <label htmlFor="arn-filter-authority">Authority Type</label>
              <select
                id="arn-filter-authority"
                className="arn-select"
                value={authority}
                onChange={(e) => setAuthority(e.target.value)}
              >
                <option value="ALL">All Authorities</option>
                {searchResult.facets.authorities.map((authType) => (
                  <option key={authType} value={authType}>
                    {authType.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div className="arn-field">
              <label htmlFor="arn-filter-type">Record Type</label>
              <select
                id="arn-filter-type"
                className="arn-select"
                value={recordType}
                onChange={(e) => setRecordType(e.target.value)}
              >
                <option value="ALL">All Record Types</option>
                {RECORD_TYPES.map((rt) => (
                  <option key={rt} value={rt}>
                    {rt.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div className="arn-field">
              <label htmlFor="arn-filter-status">Verification Status</label>
              <select
                id="arn-filter-status"
                className="arn-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                {RECORD_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="arn-field">
              <label htmlFor="arn-filter-date-from">Verified On / After Date</label>
              <input
                id="arn-filter-date-from"
                type="date"
                className="arn-input"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>

            <div className="arn-field">
              <label htmlFor="arn-filter-date-to">Verified On / Before Date</label>
              <input
                id="arn-filter-date-to"
                type="date"
                className="arn-input"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
          </div>

          <div className="arn-actions" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
              <label htmlFor="arn-sort-select" style={{ fontWeight: 600 }}>
                Sort by:{' '}
                <select
                  id="arn-sort-select"
                  className="arn-select"
                  style={{ width: 'auto', display: 'inline-block' }}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="priority">Safety &amp; Official Priority</option>
                  <option value="newest_verified">Newest Verified Date</option>
                  <option value="oldest_verified">Oldest Verified Date</option>
                  <option value="title_asc">Title (A–Z)</option>
                </select>
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <input
                  type="checkbox"
                  checked={includeObservations}
                  onChange={(e) => setIncludeObservations(e.target.checked)}
                />
                <span>Show unverified community observations separately</span>
              </label>
            </div>

            <div className="arn-actions" style={{ marginTop: 0 }}>
              <button type="button" className="arn-btn" onClick={resetAllFilters}>
                Reset Filters
              </button>
              <button
                type="button"
                className="arn-btn"
                onClick={() =>
                  triggerDownload(
                    'anti-ragging-verified-channels.csv',
                    exportRecordsCsv(searchResult.items),
                    'text/csv;charset=utf-8'
                  )
                }
              >
                Export Filtered Sources (CSV)
              </button>
            </div>
          </div>

          <p role="status" aria-live="polite" style={{ fontWeight: 700, marginTop: '0.75rem' }}>
            Showing {searchResult.filteredCount} of {searchResult.totalCount} records
          </p>

          {pendingHandoffRecord && (
            <div className="arn-handoff-box" role="region" aria-label="External Official Portal Handoff">
              <strong>Leaves Civic Help Setu → Official External Channel</strong>
              <p>
                You are opening <strong>{pendingHandoffRecord.title}</strong> ({pendingHandoffRecord.responsibleAuthority}).
                Civic Help Setu does NOT submit complaints or verify outcomes. Save your external docket
                number privately after submitting.
              </p>
              <div className="arn-actions">
                {safeHttpUrl(pendingHandoffRecord.sourceUrl) && (
                  <a
                    className="arn-btn arn-btn--primary"
                    href={safeHttpUrl(pendingHandoffRecord.sourceUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      setDraft((prev) => ({
                        ...prev,
                        selectedInstitutionId: pendingHandoffRecord.id,
                        externalHandoffs: [
                          ...prev.externalHandoffs,
                          {
                            recordId: pendingHandoffRecord.id,
                            title: pendingHandoffRecord.title,
                            openedAt: new Date().toISOString(),
                          },
                        ],
                      }));
                    }}
                  >
                    Open Official External Source
                  </a>
                )}
                <button
                  type="button"
                  className="arn-btn"
                  onClick={() => setPendingHandoffRecord(null)}
                >
                  Cancel Handoff Notice
                </button>
              </div>
            </div>
          )}

          {searchResult.items.length === 0 ? (
            <div className="arn-record-card" role="status">
              <strong>No matching anti-ragging records found.</strong>
              <p>
                Try resetting filters or falling back to the 24x7 National Anti-Ragging Helpline
                (1800-180-5522) and ERSS 112.
              </p>
              <button type="button" className="arn-btn arn-btn--primary" onClick={resetAllFilters}>
                Reset All Filters
              </button>
            </div>
          ) : (
            searchResult.items.map((rec) => {
              const effStatus = rec.effectiveStatus || rec.status;
              const safeUrl = safeHttpUrl(rec.sourceUrl || '');
              const rels = resolveRecordRelationships(rec, catalogRecords);
              const historyOpen = expandedHistoryId === rec.id;
              const isObservation = rec.contentLayer === 'unverified_observation';

              return (
                <article
                  key={rec.id}
                  className={`arn-record-card ${
                    rec.isEmergencyPriority
                      ? 'arn-record-card--emergency'
                      : isObservation
                        ? 'arn-record-card--observation'
                        : ''
                  }`}
                >
                  <div className="arn-record-header">
                    <div>
                      <h3 style={{ margin: '0 0 0.25rem 0' }}>{rec.title}</h3>
                      <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary, #475569)' }}>
                        <strong>Authority:</strong> {rec.responsibleAuthority} ·{' '}
                        <strong>Jurisdiction:</strong> {JURISDICTION_TIER_LABELS[rec.jurisdiction.tier]} (
                        {rec.jurisdiction.stateCode} — {rec.jurisdiction.locality})
                      </div>
                    </div>

                    <div className="arn-badges">
                      <span
                        className={
                          isObservation
                            ? 'arn-pill arn-pill--warn'
                            : 'arn-pill arn-pill--info'
                        }
                      >
                        {isObservation
                          ? 'Unverified Community Observation'
                          : 'Official Verified Layer'}
                      </span>
                      <span className={STATUS_BADGE_CLASS[effStatus] || 'arn-pill'}>
                        Status: {effStatus}
                      </span>
                      <span className="arn-pill">
                        Freshness: {rec.freshness?.freshnessState || 'unknown'}
                      </span>
                    </div>
                  </div>

                  <p style={{ margin: '0.6rem 0' }}>{rec.summary}</p>
                  {rec.plainLanguageNotes && (
                    <p style={{ margin: '0.35rem 0', fontSize: '0.9rem' }}>
                      <strong>Plain-language note:</strong> {rec.plainLanguageNotes}
                    </p>
                  )}

                  {rec.conflictDetails && (
                    <div className="arn-alert" role="note">
                      <strong>Jurisdictional Conflict Notice:</strong> {rec.conflictDetails}
                    </div>
                  )}

                  {rec.unavailableReason && (
                    <div className="arn-notice arn-notice--privacy" role="note">
                      <strong>Unavailable Information Notice:</strong> {rec.unavailableReason}
                    </div>
                  )}

                  {Array.isArray(rec.missingFields) && rec.missingFields.length > 0 && (
                    <p style={{ margin: '0.35rem 0', fontSize: '0.88rem', color: '#92400e' }}>
                      <strong>Missing / Unconfirmed Fields (Not Fabricated):</strong>{' '}
                      {rec.missingFields.join(', ')}
                    </p>
                  )}

                  <div style={{ fontSize: '0.88rem', marginTop: '0.5rem' }}>
                    <div>
                      <strong>Official Helpline / Contact:</strong>{' '}
                      {rec.contacts?.helpline || 'Unavailable centrally — verify on college noticeboard'}
                      {rec.contacts?.email && (
                        <>
                          {' '}
                          · Email:{' '}
                          <a href={safeMailtoHref(rec.contacts.email)}>{rec.contacts.email}</a>
                        </>
                      )}
                    </div>
                    <div>
                      <strong>Official Publication Date:</strong>{' '}
                      {rec.publicationDate || 'Not stated on source page'} ·{' '}
                      <strong>Official Last-Verified Date:</strong> {rec.lastVerifiedDate} (Source:{' '}
                      {rec.sourceTitle || rec.responsibleAuthority})
                    </div>
                    <div>
                      <strong>Primary Source URL:</strong>{' '}
                      {safeUrl ? (
                        <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                          {safeUrl}
                        </a>
                      ) : (
                        <span>None (unverified or unavailable)</span>
                      )}
                    </div>
                  </div>

                  <div style={{ marginTop: '0.5rem', fontSize: '0.86rem' }}>
                    <strong>Why this result matched:</strong>
                    <ul className="arn-match-list">
                      {(rec.matchReasons || []).map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="arn-actions">
                    <button
                      type="button"
                      className="arn-btn arn-btn--primary"
                      onClick={() => {
                        setDraft((prev) => ({ ...prev, selectedInstitutionId: rec.id }));
                        setAnnouncement(`Selected ${rec.title} for preparation checklist.`);
                      }}
                    >
                      {draft.selectedInstitutionId === rec.id
                        ? 'Selected for Checklist'
                        : 'Select for Preparation'}
                    </button>

                    {safeUrl && (
                      <button
                        type="button"
                        className="arn-btn"
                        onClick={() => setPendingHandoffRecord(rec)}
                      >
                        Prepare External Handoff
                      </button>
                    )}

                    <button
                      type="button"
                      className="arn-btn"
                      aria-expanded={historyOpen}
                      onClick={() => setExpandedHistoryId(historyOpen ? null : rec.id)}
                    >
                      {historyOpen
                        ? 'Hide Linked Records & History'
                        : `Show Linked Records & Version History (${rels.timeline.length})`}
                    </button>
                  </div>

                  {historyOpen && (
                    <div
                      style={{
                        marginTop: '0.75rem',
                        paddingTop: '0.75rem',
                        borderTop: '1px solid var(--border-main, #cbd5e1)',
                      }}
                    >
                      <strong>Chronological Version History (v{rec.version || 1})</strong>
                      <ul className="arn-version-list">
                        {rels.timeline.map((ver) => (
                          <li key={`${rec.id}-v${ver.version}`}>
                            v{ver.version} ({ver.effectiveDate}) [{ver.status}]: {ver.summary}
                          </li>
                        ))}
                      </ul>
                      {(rels.outgoing.length > 0 || rels.incoming.length > 0) && (
                        <>
                          <strong>Linked Records (Amendments, Referrals &amp; Follow-Ups)</strong>
                          <ul className="arn-version-list">
                            {rels.outgoing.map((rel, i) => (
                              <li key={`out-${i}`}>
                                <code>{rel.type}</code> → {rel.targetTitle} ({rel.targetStatus})
                                {rel.note ? ` — ${rel.note}` : ''}
                              </li>
                            ))}
                            {rels.incoming.map((rel, i) => (
                              <li key={`in-${i}`}>
                                Referenced by <code>{rel.type}</code> from {rel.sourceTitle} (
                                {rel.sourceStatus}){rel.note ? ` — ${rel.note}` : ''}
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}

      {/* TAB 3: Confidentiality Policy & Support Referrals */}
      {activeTab === 'confidentiality' && (
        <section
          id="arn-panel-confidentiality"
          role="tabpanel"
          aria-labelledby="arn-tab-confidentiality"
          className="arn-panel"
        >
          <h2>3. Confidentiality Options &amp; Support Referrals</h2>
          <p>
            Anonymous or confidential reporting is explained <strong>only where official UGC or
            statutory policy supports it</strong>. Choose carefully before submitting externally.
          </p>

          <div className="arn-grid-2">
            {CONFIDENTIALITY_POLICIES.map((pol) => {
              const safeUrl = safeHttpUrl(pol.sourceUrl);
              return (
                <article key={pol.id} className="arn-record-card">
                  <div className="arn-record-header">
                    <h3 style={{ margin: 0 }}>{pol.title}</h3>
                    <span
                      className={
                        pol.supportedByPolicy ? 'arn-pill arn-pill--ok' : 'arn-pill arn-pill--danger'
                      }
                    >
                      {pol.supportedByPolicy ? 'Policy Supported' : 'Not Anonymous'}
                    </span>
                  </div>
                  <p style={{ margin: '0.5rem 0' }}>{pol.howIdentityIsHandled}</p>
                  <p style={{ margin: '0.4rem 0', fontSize: '0.88rem' }}>
                    <strong>Limitations &amp; Trade-Offs:</strong> {pol.limitations}
                  </p>
                  <p style={{ margin: '0.4rem 0', fontSize: '0.85rem' }}>
                    <strong>Who can use:</strong> {pol.whoCanUse.join(', ')}
                  </p>
                  <small>
                    Basis: {pol.policyBasis} · Published: {pol.publicationDate} · Verified:{' '}
                    {pol.lastVerifiedDate}{' '}
                    {safeUrl && (
                      <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                        Official Source
                      </a>
                    )}
                  </small>
                  <div className="arn-actions">
                    <button
                      type="button"
                      className="arn-btn"
                      onClick={() => {
                        setDraft((prev) => ({ ...prev, confidentialityChoice: pol.id }));
                        setAnnouncement(`Selected confidentiality preference: ${pol.title}`);
                      }}
                    >
                      {draft.confidentialityChoice === pol.id
                        ? 'Selected in Preparation Draft'
                        : 'Select for Preparation Draft'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <h3 style={{ marginTop: '1.25rem' }}>Counselling, Legal Aid &amp; Campus Support Referrals</h3>
          <div className="arn-grid-3">
            <div className="arn-record-card">
              <strong>Tele-MANAS (24x7 Mental Health)</strong>
              <p>Free confidential tele-counselling in multiple languages: 14416 / 1800-891-4416.</p>
              <a href={safeHttpUrl('https://telemanas.mohfw.gov.in/')} target="_blank" rel="noopener noreferrer">
                telemanas.mohfw.gov.in
              </a>
            </div>
            <div className="arn-record-card">
              <strong>NALSA / District Legal Services (15100)</strong>
              <p>Free legal advice and assistance if a college delays action or police refuse an FIR.</p>
              <a href={safeHttpUrl('https://nalsa.gov.in/')} target="_blank" rel="noopener noreferrer">
                nalsa.gov.in
              </a>
            </div>
            <div className="arn-record-card">
              <strong>Academic &amp; Hostel Protection</strong>
              <p>
                Ask the Principal in writing for interim hostel wing relocation, campus escort, CCTV
                preservation, and attendance protection under UGC Regulations 2009 &amp; 2023.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: Private Preparation Checklist, Local Evidence & Personal Reminders */}
      {activeTab === 'checklist' && (
        <section
          id="arn-panel-checklist"
          role="tabpanel"
          aria-labelledby="arn-tab-checklist"
          className="arn-panel"
        >
          <h2>4. Private Preparation Checklist, Evidence &amp; Reminders (Device-Local Only)</h2>

          <div className="arn-notice arn-notice--privacy">
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={consentGranted}
                onChange={(e) => {
                  const next = e.target.checked;
                  setConsentGranted(next);
                  if (!next) {
                    clearAntiRaggingDraft(accountScope);
                    setAnnouncement('Local browser storage consent withdrawn and saved data purged.');
                  } else {
                    setAnnouncement('Local browser storage enabled for this device only.');
                  }
                }}
              />
              <span>
                Enable consent-gated local draft storage on this device (keyed per account; never uploaded to
                Civic Help Setu servers; uncheck anytime to purge).
              </span>
            </label>
            {storageNotice && (
              <p role="alert" style={{ color: '#991b1b', margin: '0.4rem 0 0 0' }}>
                {storageNotice}
              </p>
            )}
          </div>

          <h3>Optional Preparation Checklist</h3>
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {OPTIONAL_EVIDENCE_CHECKLIST.map((item) => (
              <li key={item.id} className="arn-check-row">
                <input
                  id={`chk-${item.id}`}
                  type="checkbox"
                  checked={draft.checkedIds.includes(item.id)}
                  onChange={() =>
                    setDraft((prev) => ({
                      ...prev,
                      checkedIds: prev.checkedIds.includes(item.id)
                        ? prev.checkedIds.filter((v) => v !== item.id)
                        : [...prev.checkedIds, item.id],
                    }))
                  }
                />
                <label htmlFor={`chk-${item.id}`}>
                  <strong>{item.label}</strong>{' '}
                  <small>({item.group}{item.required ? ' · Recommended' : ''})</small>
                </label>
              </li>
            ))}
          </ul>

          <h3 style={{ marginTop: '1.25rem' }}>Optional Local Evidence File Validator</h3>
          <ul style={{ fontSize: '0.88rem' }}>
            {EVIDENCE_REQUIREMENTS_GUIDE.map((rule, idx) => (
              <li key={idx}>{rule}</li>
            ))}
          </ul>

          <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', marginBottom: '0.6rem' }}>
            <input
              type="checkbox"
              checked={evidencePrivacyAck}
              onChange={(e) => setEvidencePrivacyAck(e.target.checked)}
            />
            <span>
              I confirm attached files stay strictly private on this device and exclude Aadhaar, PAN,
              passwords, OTPs, and unmasked third-party ID documents.
            </span>
          </label>

          <div className="arn-field">
            <label htmlFor="arn-evidence-upload">Check and strip metadata from a local evidence file</label>
            <input
              id="arn-evidence-upload"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              onChange={handleEvidenceFileChange}
            />
          </div>
          {evidenceError && (
            <div className="arn-alert" role="alert">
              {evidenceError}
            </div>
          )}
          {evidenceMessage && (
            <div className="arn-status-msg" role="status" aria-live="polite">
              {evidenceMessage}
            </div>
          )}
          {draft.evidenceInventory.length > 0 && (
            <ul className="arn-version-list">
              {draft.evidenceInventory.map((ev) => (
                <li key={ev.id}>
                  <strong>{ev.name}</strong> ({ev.mimeType}, {ev.sizeLabel}) — {ev.strippedSummary}{' '}
                  <button
                    type="button"
                    className="arn-btn"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        evidenceInventory: prev.evidenceInventory.filter((item) => item.id !== ev.id),
                      }))
                    }
                  >
                    Remove Metadata
                  </button>
                </li>
              ))}
            </ul>
          )}

          <h3 style={{ marginTop: '1.25rem' }}>Official Statutory Dates vs Personal Reminders</h3>
          <div className="arn-grid-2">
            <div className="arn-record-card">
              <strong>Official Statutory Timelines (Official Source Dates)</strong>
              <ul className="arn-version-list">
                <li>
                  <strong>24-Hour FIR Mandate:</strong> Head of Institution must file FIR within 24 hours
                  of cognizable/serious ragging receipt (Source: UGC Regulations, 2009 — Published
                  2009-07-04).
                </li>
                <li>
                  <strong>15 Working Days SGRC / 30 Days Ombudsperson:</strong> For academic/retaliation
                  grievances (Source: UGC SGRC Regulations, 2023 — Published 2023-04-11).
                </li>
              </ul>
            </div>

            <form className="arn-record-card" onSubmit={handleAddReminder}>
              <strong>Add User-Entered Personal Reminder (Local Only — Not Official)</strong>
              <div className="arn-field" style={{ marginTop: '0.5rem' }}>
                <label htmlFor="arn-rem-title">Reminder Label</label>
                <input
                  id="arn-rem-title"
                  className="arn-input"
                  value={reminderTitle}
                  onChange={(e) => setReminderTitle(e.target.value)}
                  placeholder="e.g., Check college FIR acknowledgement status"
                />
              </div>
              <div className="arn-field" style={{ marginTop: '0.5rem' }}>
                <label htmlFor="arn-rem-date">Reminder Date</label>
                <input
                  id="arn-rem-date"
                  type="date"
                  className="arn-input"
                  value={reminderDate}
                  onChange={(e) => setReminderDate(e.target.value)}
                />
              </div>
              <div className="arn-field" style={{ marginTop: '0.5rem' }}>
                <label htmlFor="arn-rem-note">Non-PII Reminder Note (Optional)</label>
                <input
                  id="arn-rem-note"
                  className="arn-input"
                  value={reminderNote}
                  onChange={(e) => setReminderNote(e.target.value)}
                  placeholder="Keep personal identifiers out"
                />
              </div>
              {reminderError && (
                <div className="arn-alert" role="alert">
                  {reminderError}
                </div>
              )}
              <div className="arn-actions">
                <button type="submit" className="arn-btn arn-btn--primary">
                  Save Personal Reminder
                </button>
              </div>
              {draft.userReminders.length > 0 && (
                <ul className="arn-version-list">
                  {draft.userReminders.map((r) => (
                    <li key={r.id}>
                      <strong>{r.dueDate}:</strong> {r.title}{' '}
                      <span className="arn-pill arn-pill--info">User-Entered Reminder</span>
                    </li>
                  ))}
                </ul>
              )}
            </form>
          </div>

          <h3 style={{ marginTop: '1.25rem' }}>Private Notes &amp; Editable Summary</h3>
          <div className="arn-field">
            <label htmlFor="arn-private-notes">
              Private Notes (Factual timestamps &amp; non-identifying block notes only — zero PII/names)
            </label>
            <textarea
              id="arn-private-notes"
              rows={4}
              maxLength={800}
              className="arn-textarea"
              value={draft.privateChecklistNotes}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, privateChecklistNotes: e.target.value }))
              }
            />
          </div>
          {notesPiiScan.hasSensitiveData && (
            <div className="arn-alert" role="alert">
              Sensitive identifiers detected in notes (
              {notesPiiScan.matches.map((m) => m.label).join(', ')}). Remove them before saving or exporting.
            </div>
          )}

          <div className="arn-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="arn-editable-summary">Editable Redacted Summary (Review before export)</label>
            <textarea
              id="arn-editable-summary"
              rows={8}
              className="arn-textarea"
              value={displayedSummary}
              onChange={(e) => {
                setSummaryTouched(true);
                setEditableSummary(e.target.value);
              }}
            />
          </div>
          {summaryPiiScan.hasSensitiveData && (
            <div className="arn-alert" role="alert">
              Summary contains flagged personal/credential patterns — review and redact before export.
            </div>
          )}

          <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '0.6rem' }}>
            <input
              type="checkbox"
              checked={draft.userReviewConfirmed}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, userReviewConfirmed: e.target.checked }))
              }
            />
            <span>I reviewed this summary and confirmed it contains no private personal identifiers.</span>
          </label>

          <div className="arn-actions">
            <button
              type="button"
              className="arn-btn arn-btn--primary"
              disabled={!draft.userReviewConfirmed || summaryPiiScan.hasSensitiveData}
              onClick={() => {
                triggerDownload('anti-ragging-preparation-summary.txt', displayedSummary);
                setAnnouncement('Redacted preparation summary downloaded.');
              }}
            >
              Download Summary (.txt)
            </button>
            <button
              type="button"
              className="arn-btn"
              onClick={() =>
                triggerDownload(
                  'anti-ragging-draft-backup.json',
                  exportDraftJson(draft),
                  'application/json;charset=utf-8'
                )
              }
            >
              Export Backup (JSON)
            </button>
            <label className="arn-btn" style={{ cursor: 'pointer' }}>
              Import Backup (JSON)
              <input
                type="file"
                accept=".json,application/json"
                className="arn-sr-only"
                onChange={handleImportBackup}
              />
            </label>
            <button type="button" className="arn-btn" onClick={() => window.print()}>
              Print Checklist
            </button>
            <button type="button" className="arn-btn arn-btn--danger" onClick={handleClearDraft}>
              Clear Local Draft
            </button>
          </div>
        </section>
      )}

      {/* TAB 5: Corrections, Discrepancy Reports & Maintainer Verification */}
      {activeTab === 'corrections' && (
        <section
          id="arn-panel-corrections"
          role="tabpanel"
          aria-labelledby="arn-tab-corrections"
          className="arn-panel"
        >
          <h2>5. Directory Corrections, Missing Contact Flags &amp; Moderation</h2>
          <p>
            Report missing college committee pages, stale dates, broken links, or conflicting state/central
            notices. Submissions are strictly zero-PII and enter human moderation — they never overwrite
            official records automatically.
          </p>

          <form className="arn-record-card" onSubmit={handleCorrectionSubmit}>
            <h3>Flag a Directory Discrepancy (Zero-PII)</h3>
            <div className="arn-grid-2">
              <div className="arn-field">
                <label htmlFor="arn-cor-record">Catalog Record</label>
                <select
                  id="arn-cor-record"
                  className="arn-select"
                  value={corRecordId}
                  onChange={(e) => setCorRecordId(e.target.value)}
                >
                  {catalogRecords.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="arn-field">
                <label htmlFor="arn-cor-reason">Discrepancy Type</label>
                <select
                  id="arn-cor-reason"
                  className="arn-select"
                  value={corReason}
                  onChange={(e) => setCorReason(e.target.value)}
                >
                  {CORRECTION_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="arn-field" style={{ marginTop: '0.65rem' }}>
              <label htmlFor="arn-cor-url">Official HTTPS Source URL (Optional)</label>
              <input
                id="arn-cor-url"
                type="url"
                className="arn-input"
                value={corSuggestedUrl}
                onChange={(e) => setCorSuggestedUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>

            <div className="arn-field" style={{ marginTop: '0.65rem' }}>
              <label htmlFor="arn-cor-note">
                Neutral Description (Do NOT include incident stories, student names, or phone numbers)
              </label>
              <textarea
                id="arn-cor-note"
                rows={3}
                className="arn-textarea"
                value={corNote}
                onChange={(e) => setCorNote(e.target.value)}
                placeholder="Describe which published circular date or portal link changed."
              />
            </div>

            <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', marginTop: '0.65rem' }}>
              <input
                type="checkbox"
                checked={corConsent}
                onChange={(e) => setCorConsent(e.target.checked)}
              />
              <span>
                I confirm this correction report contains zero personal identifiers, student/accused names,
                room numbers, or incident allegations.
              </span>
            </label>

            {corError && (
              <div className="arn-alert" role="alert">
                {corError}
              </div>
            )}
            {corSuccess && (
              <div className="arn-status-msg" role="status" aria-live="polite">
                {corSuccess}
              </div>
            )}

            <div className="arn-actions">
              <button type="submit" className="arn-btn arn-btn--primary" disabled={corBusy}>
                {corBusy ? 'Submitting…' : 'Submit Zero-PII Correction Flag'}
              </button>
            </div>
          </form>

          <SourceReviewQueue
            apiClient={apiClient}
            auth={authOverride}
            onCatalogUpdated={refreshCatalog}
          />
        </section>
      )}

      <p className="arn-sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </main>
  );
}
