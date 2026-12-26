import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Info,
  Printer,
  Route as RouteIcon,
  ShieldAlert,
  Trash2,
  Building2,
} from 'lucide-react';
import {
  ACKNOWLEDGEMENT_STATUSES,
  BATCH_ERAS,
  CATALOG_REVIEWED_ON,
  DISCREPANCY_TYPES,
  OFFICIAL_PORTALS,
  PORTAL_STATUS_OPTIONS,
  PRIVACY_NOTICE,
  PROVIDER_CHANGE_REASONS,
  SAMPLE_SCENARIOS,
  VERIFICATION_BOUNDARY,
} from './catalog.js';
import {
  buildDocumentChecklist,
  exportAsJson,
  exportAsMarkdown,
  exportAsPlainText,
  getSourceDateLabel,
  getSourceReviewLabel,
  getCustodyGuidance,
  getStatusLabel,
  getTodayIso,
  resolveOfficialRouting,
  sanitizeRecord,
  sanitizeTimelineEvent,
  scanEventForSensitiveData,
  scanRecordForSensitiveData,
  sortTimelineEvents,
  summarizeChecklist,
  validateContractPeriod,
} from './navigatorEngine.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import './apprenticeshipCertificateNavigator.css';

const TABS = [
  { id: 'details', label: 'Record details', icon: FileText },
  { id: 'custody', label: 'Who holds records', icon: Building2 },
  { id: 'checklist', label: 'Checklist', icon: ClipboardCheck },
  { id: 'routing', label: 'Official routing', icon: RouteIcon },
  { id: 'chronology', label: 'Chronology & export', icon: Clock },
];

const EMPTY_EVENT_FORM = () => ({
  date: getTodayIso(),
  status: 'submitted',
  channel: '',
  reference: '',
  summary: '',
  responseSummary: '',
});

function triggerDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function ApprenticeshipCertificateNavigator({
  initialTab = 'details',
  initialScenarioId = null,
} = {}) {
  const initialState = useMemo(() => {
    const scenario = initialScenarioId
      ? SAMPLE_SCENARIOS.find((s) => s.id === initialScenarioId)
      : null;
    if (scenario) {
      return {
        consentEnabled: false,
        record: sanitizeRecord(scenario.record),
        checkedIds: scenario.checkedIds,
        timeline: sortTimelineEvents(scenario.timeline.map(sanitizeTimelineEvent), 'asc'),
      };
    }
    return loadNavigatorState();
  }, [initialScenarioId]);
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'details'
  );
  const [consentEnabled, setConsentEnabled] = useState(initialState.consentEnabled);
  const [record, setRecord] = useState(initialState.record);
  const [checkedIds, setCheckedIds] = useState(initialState.checkedIds);
  const [timeline, setTimeline] = useState(initialState.timeline);
  const [checklistFilter, setChecklistFilter] = useState('all');
  const [eventForm, setEventForm] = useState(EMPTY_EVENT_FORM);
  const [eventError, setEventError] = useState('');
  const [exportFormat, setExportFormat] = useState('txt');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (consentEnabled) {
      saveNavigatorState({ consentEnabled, record, checkedIds, timeline });
    }
  }, [consentEnabled, record, checkedIds, timeline]);

  const privacyFindings = useMemo(() => scanRecordForSensitiveData(record), [record]);
  const contractValidation = useMemo(() => validateContractPeriod(record), [record]);
  const checklist = useMemo(() => buildDocumentChecklist(record), [record]);
  const checklistSummary = useMemo(
    () => summarizeChecklist(checklist, checkedIds),
    [checklist, checkedIds]
  );
  const custodyCards = useMemo(() => getCustodyGuidance(record), [record]);
  const routing = useMemo(() => resolveOfficialRouting(record), [record]);
  const orderedTimeline = useMemo(() => sortTimelineEvents(timeline, 'asc'), [timeline]);

  const filteredChecklist = useMemo(() => {
    const checkedSet = new Set(checkedIds);
    if (checklistFilter === 'missing') return checklist.filter((i) => !checkedSet.has(i.id));
    if (checklistFilter === 'gathered') return checklist.filter((i) => checkedSet.has(i.id));
    return checklist;
  }, [checklist, checkedIds, checklistFilter]);

  const exportPreview = useMemo(() => {
    if (exportFormat === 'md') return exportAsMarkdown(record, checkedIds, timeline);
    if (exportFormat === 'json') return exportAsJson(record, checkedIds, timeline);
    return exportAsPlainText(record, checkedIds, timeline);
  }, [exportFormat, record, checkedIds, timeline]);

  const announce = (msg) => {
    setStatusMessage(msg);
  };

  const updateRecordField = (field, value) => {
    setRecord((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'discrepancyType' && value === 'provider_change') {
        next.providerChanged = true;
        if (next.providerChangeReason === 'none') {
          next.providerChangeReason = 'transferred';
        }
      }
      return next;
    });
  };

  const handleToggleConsent = (enabled) => {
    setConsentEnabled(enabled);
    if (!enabled) {
      clearNavigatorState();
      announce('Local draft storage turned off and saved browser draft cleared.');
    } else {
      const ok = saveNavigatorState({ consentEnabled: true, record, checkedIds, timeline });
      announce(
        ok
          ? 'Local draft storage enabled (sanitized data only; sensitive IDs/QR secrets redacted).'
          : 'Could not save local draft because browser storage is unavailable or blocked.'
      );
    }
  };

  const handleClearSaved = () => {
    clearNavigatorState();
    setConsentEnabled(false);
    setRecord(sanitizeRecord({}));
    setCheckedIds([]);
    setTimeline([]);
    setEventForm(EMPTY_EVENT_FORM());
    setEventError('');
    announce('Cleared workspace fields and deleted any locally saved draft.');
  };

  const handleLoadScenario = (scenario) => {
    setRecord(sanitizeRecord(scenario.record));
    setCheckedIds(scenario.checkedIds);
    setTimeline(sortTimelineEvents(scenario.timeline.map(sanitizeTimelineEvent), 'asc'));
    setEventError('');
    announce(`Loaded sample scenario: ${scenario.label}.`);
  };

  const handleToggleChecklistItem = (id) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddEvent = (e) => {
    e.preventDefault();
    setEventError('');
    const candidate = {
      ...eventForm,
      channel: eventForm.channel.trim() || routing.selectedPortal.name,
    };
    const findings = scanEventForSensitiveData(candidate);
    if (findings.length > 0) {
      setEventError(
        `Blocked potential sensitive data (${findings.map((f) => f.label).join(', ')}). Remove full IDs, credentials, or QR secrets and use masked references only.`
      );
      return;
    }
    if (!candidate.summary.trim()) {
      setEventError('Please add a brief non-sensitive action summary before adding a chronology entry.');
      return;
    }
    const cleanEvent = sanitizeTimelineEvent({
      ...candidate,
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    });
    setTimeline((prev) => sortTimelineEvents([...prev, cleanEvent], 'asc'));
    setEventForm(EMPTY_EVENT_FORM());
    announce(`Added chronology entry for ${cleanEvent.date} (${getStatusLabel(cleanEvent.status)}).`);
  };

  const handleLogDowntimeEvent = () => {
    const cleanEvent = sanitizeTimelineEvent({
      id: `ev-downtime-${Date.now()}`,
      date: getTodayIso(),
      status: 'portal_downtime_blocked',
      channel: routing.selectedPortal.name,
      reference: 'OUTAGE-LOG',
      summary: `${routing.selectedPortal.name} reported unavailable/maintenance during verification or correction attempt. Preserved timestamped outage screenshot offline (no passwords or tokens).`,
      responseSummary: 'Fallback: monitoring portal restoration and preparing RDSDE / SAA / BOAT / CPGRAMS escalation if needed.',
    });
    setTimeline((prev) => sortTimelineEvents([...prev, cleanEvent], 'asc'));
    setActiveTab('chronology');
    announce('Logged portal downtime event in your correction request chronology.');
  };

  const handleDeleteEvent = (id) => {
    setTimeline((prev) => prev.filter((item) => item.id !== id));
    announce('Removed entry from chronology.');
  };

  const handleDownload = (format) => {
    const dateStamp = getTodayIso();
    if (format === 'md') {
      triggerDownload(
        exportAsMarkdown(record, checkedIds, timeline),
        `apprenticeship-correction-chronology-${dateStamp}.md`,
        'text/markdown;charset=utf-8'
      );
      announce('Downloaded sanitized Markdown chronology and missing-evidence checklist.');
    } else if (format === 'json') {
      triggerDownload(
        exportAsJson(record, checkedIds, timeline),
        `apprenticeship-correction-chronology-${dateStamp}.json`,
        'application/json;charset=utf-8'
      );
      announce('Downloaded sanitized JSON chronology and missing-evidence checklist.');
    } else {
      triggerDownload(
        exportAsPlainText(record, checkedIds, timeline),
        `apprenticeship-correction-chronology-${dateStamp}.txt`,
        'text/plain;charset=utf-8'
      );
      announce('Downloaded sanitized plain-text chronology and missing-evidence checklist.');
    }
  };

  const handleCopyPreview = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(exportPreview);
        announce('Copied sanitized export preview to clipboard.');
      } else {
        announce('Clipboard API unavailable in this browser — use Download instead.');
      }
    } catch {
      announce('Could not copy automatically — use Download instead.');
    }
  };

  const selectedEra = BATCH_ERAS.find((e) => e.id === record.batchEra) || BATCH_ERAS[0];

  return (
    <main className="acn-workspace" aria-labelledby="acn-page-title">
      <header className="acn-hero">
        <span className="acn-eyebrow">Apprenticeship Support · Reference Navigator</span>
        <h1 id="acn-page-title">
          Government Apprenticeship Certificate Verification and Record Correction Navigator
        </h1>
        <p>
          Understand who holds your apprenticeship training records, verify what to check for
          name, trade, duration, duplicate-profile, provider-change, or assessment discrepancies,
          prepare a missing-evidence checklist, route to official channels, and export a safe
          acknowledgement chronology.
        </p>
        <div className="acn-meta-strip">
          <span>
            <strong>Selected portal:</strong> {routing.selectedPortal.name}
          </span>
          <span>
            <strong>Owner:</strong> {routing.selectedPortal.owner}
          </span>
          <span>
            <strong>Source publication date:</strong> {getSourceDateLabel(routing.selectedPortal)}
          </span>
          <span>
            <strong>Source review:</strong> {getSourceReviewLabel(routing.selectedPortal)}
          </span>
          <span>
            <strong>Catalog reviewed:</strong> {CATALOG_REVIEWED_ON}
          </span>
        </div>
      </header>

      <div className="acn-banner acn-banner--warning" role="note" aria-label="Verification scope boundary">
        <AlertTriangle size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>Important boundary:</strong> {VERIFICATION_BOUNDARY.shortDisclaimer} This tool
          guides preparation only and does not connect live to government portals or verify QR
          signatures.
        </div>
      </div>

      <div className="acn-banner" role="note" aria-label="Privacy safeguard">
        <ShieldAlert size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>Privacy guard:</strong> {PRIVACY_NOTICE}
        </div>
      </div>

      {privacyFindings.length > 0 && (
        <div className="acn-banner acn-banner--error" role="alert">
          <ShieldAlert size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Potential sensitive data detected in form fields:</strong>{' '}
            {privacyFindings.map((f) => `${f.field} (${f.label})`).join(', ')}. Please replace with
            masked values. These values are automatically redacted before local saving or export.
          </div>
        </div>
      )}

      <section className="acn-toolbar" aria-label="Sample scenarios and local save preference">
        <div className="acn-scenarios">
          <span className="acn-scenarios-label">Try scenario:</span>
          {SAMPLE_SCENARIOS.map((scenario) => (
            <button
              key={scenario.id}
              type="button"
              className="acn-btn acn-btn--chip"
              onClick={() => handleLoadScenario(scenario)}
            >
              {scenario.label}
            </button>
          ))}
        </div>

        <div className="acn-consent-bar">
          <label className="acn-checkbox-inline">
            <input
              type="checkbox"
              checked={consentEnabled}
              onChange={(e) => handleToggleConsent(e.target.checked)}
            />
            <span>Save sanitized draft on this device</span>
          </label>
          <button type="button" className="acn-btn acn-btn--chip" onClick={handleClearSaved}>
            Clear draft
          </button>
        </div>
      </section>

      {statusMessage && (
        <div className="acn-banner acn-banner--success" role="status" aria-live="polite">
          <CheckCircle2 size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="acn-tablist" role="tablist" aria-label="Navigator sections">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`acn-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`acn-panel-${tab.id}`}
              className="acn-tab"
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Record details */}
      {activeTab === 'details' && (
        <section
          id="acn-panel-details"
          role="tabpanel"
          aria-labelledby="acn-tab-details"
          className="acn-panel"
        >
          <h2>1. Training & discrepancy details</h2>
          <p className="acn-panel-intro">
            Capture non-sensitive metadata about your apprenticeship contract, batch era, provider,
            and assessment reference so the custody guide, checklist, and routing adapt to your case.
          </p>

          <div className="acn-grid">
            <div className="acn-field">
              <label htmlFor="acn-portal">Official portal</label>
              <select
                id="acn-portal"
                value={record.portalId}
                onChange={(e) => updateRecordField('portalId', e.target.value)}
              >
                {OFFICIAL_PORTALS.map((portal) => (
                  <option key={portal.id} value={portal.id}>
                    {portal.name}
                  </option>
                ))}
              </select>
              <span className="acn-field-hint">
                Owner: {routing.selectedPortal.owner}
              </span>
            </div>

            <div className="acn-field">
              <label htmlFor="acn-discrepancy">Discrepancy type</label>
              <select
                id="acn-discrepancy"
                value={record.discrepancyType}
                onChange={(e) => updateRecordField('discrepancyType', e.target.value)}
              >
                {DISCREPANCY_TYPES.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="acn-field">
              <label htmlFor="acn-batch-era">Batch era</label>
              <select
                id="acn-batch-era"
                value={record.batchEra}
                onChange={(e) => updateRecordField('batchEra', e.target.value)}
              >
                {BATCH_ERAS.map((era) => (
                  <option key={era.id} value={era.id}>
                    {era.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="acn-field">
              <label htmlFor="acn-portal-status">Portal availability status</label>
              <select
                id="acn-portal-status"
                value={record.portalStatus}
                onChange={(e) => updateRecordField('portalStatus', e.target.value)}
              >
                {PORTAL_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="acn-field">
              <label htmlFor="acn-provider">Training provider / establishment</label>
              <input
                id="acn-provider"
                type="text"
                maxLength={180}
                value={record.trainingProvider}
                onChange={(e) => updateRecordField('trainingProvider', e.target.value)}
                placeholder="e.g. Metro Technical Works (current/successor)"
              />
            </div>

            <div className="acn-field">
              <label htmlFor="acn-trade">Trade / discipline</label>
              <input
                id="acn-trade"
                type="text"
                maxLength={140}
                value={record.trade}
                onChange={(e) => updateRecordField('trade', e.target.value)}
                placeholder="e.g. Electrician (Designated)"
              />
            </div>

            <div className="acn-field">
              <label htmlFor="acn-batch">Batch / cohort</label>
              <input
                id="acn-batch"
                type="text"
                maxLength={80}
                value={record.batch}
                onChange={(e) => updateRecordField('batch', e.target.value)}
                placeholder="e.g. 2023–2024 or Legacy 2016–2018"
              />
            </div>

            <div className="acn-field">
              <label htmlFor="acn-assessment-ref">Assessment reference (masked only)</label>
              <input
                id="acn-assessment-ref"
                type="text"
                maxLength={80}
                value={record.assessmentRef}
                onChange={(e) => updateRecordField('assessmentRef', e.target.value)}
                placeholder="e.g. ASSMT-****-42 (no QR secrets)"
              />
            </div>

            <div className="acn-field">
              <label htmlFor="acn-contract-start">Contract start date</label>
              <input
                id="acn-contract-start"
                type="date"
                value={record.contractStart}
                onChange={(e) => updateRecordField('contractStart', e.target.value)}
              />
            </div>

            <div className="acn-field">
              <label htmlFor="acn-contract-end">Contract end date</label>
              <input
                id="acn-contract-end"
                type="date"
                value={record.contractEnd}
                onChange={(e) => updateRecordField('contractEnd', e.target.value)}
              />
              {contractValidation.durationMonths !== null && (
                <span className="acn-field-hint">
                  Approx. duration: {contractValidation.durationMonths} months
                </span>
              )}
            </div>

            <div className="acn-field acn-field--full">
              <label htmlFor="acn-summary">Discrepancy summary (non-sensitive)</label>
              <textarea
                id="acn-summary"
                maxLength={800}
                value={record.discrepancySummary}
                onChange={(e) => updateRecordField('discrepancySummary', e.target.value)}
                placeholder="Describe what appears on the contract/marksheet vs what appears on the portal or certificate."
              />
            </div>

            <div className="acn-field acn-field--full">
              <label htmlFor="acn-notes">Private preparation notes</label>
              <textarea
                id="acn-notes"
                maxLength={1000}
                value={record.notes}
                onChange={(e) => updateRecordField('notes', e.target.value)}
                placeholder="Record follow-up reminders or non-sensitive questions for the employer/institute."
              />
            </div>
          </div>

          <fieldset className="acn-fieldset">
            <legend>Historical provider / establishment change</legend>
            <label className="acn-checkbox-inline">
              <input
                type="checkbox"
                checked={record.providerChanged}
                onChange={(e) => updateRecordField('providerChanged', e.target.checked)}
              />
              <span>Training provider or establishment changed, merged, renamed, or closed</span>
            </label>

            {record.providerChanged && (
              <div className="acn-grid" style={{ marginTop: '0.85rem' }}>
                <div className="acn-field">
                  <label htmlFor="acn-provider-reason">Change reason</label>
                  <select
                    id="acn-provider-reason"
                    value={record.providerChangeReason}
                    onChange={(e) => updateRecordField('providerChangeReason', e.target.value)}
                  >
                    {PROVIDER_CHANGE_REASONS.map((reason) => (
                      <option key={reason.id} value={reason.id}>
                        {reason.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="acn-field">
                  <label htmlFor="acn-prev-provider">Original / previous provider</label>
                  <input
                    id="acn-prev-provider"
                    type="text"
                    maxLength={180}
                    value={record.previousProvider}
                    onChange={(e) => updateRecordField('previousProvider', e.target.value)}
                    placeholder="Name of original establishment / BTP"
                  />
                </div>

                <div className="acn-field">
                  <label htmlFor="acn-handover-date">Handover / transfer date</label>
                  <input
                    id="acn-handover-date"
                    type="date"
                    value={record.providerHandoverDate}
                    onChange={(e) => updateRecordField('providerHandoverDate', e.target.value)}
                  />
                </div>
              </div>
            )}
          </fieldset>

          {contractValidation.warnings.length > 0 && (
            <div className="acn-banner acn-banner--warning" style={{ marginTop: '1rem' }} role="status">
              <Info size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <ul className="acn-list" style={{ margin: 0 }}>
                {contractValidation.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="acn-card" style={{ marginTop: '1rem' }}>
            <div className="acn-card-header">
              <h3>Batch era note: {selectedEra.shortLabel}</h3>
              <span className="acn-badge acn-badge--accent">
                {selectedEra.extraSourceRequired ? 'Archive verification likely' : 'Digital workflow'}
              </span>
            </div>
            <p style={{ margin: '0.25rem 0', fontSize: '0.9rem' }}>{selectedEra.custodyNote}</p>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              {selectedEra.archiveGuidance}
            </p>
          </div>
        </section>
      )}

      {/* TAB 2: Who holds records */}
      {activeTab === 'custody' && (
        <section
          id="acn-panel-custody"
          role="tabpanel"
          aria-labelledby="acn-tab-custody"
          className="acn-panel"
        >
          <h2>2. Which entity holds which apprenticeship record</h2>
          <p className="acn-panel-intro">
            Ranked for your selected discrepancy, batch era ({selectedEra.shortLabel}), and provider
            history. Start with the primary custodian before escalating elsewhere.
          </p>

          <div className="acn-grid">
            {custodyCards.map((custodian) => (
              <article
                key={custodian.id}
                className={`acn-card ${custodian.isPrimary ? 'acn-card--primary' : ''}`}
              >
                <div className="acn-card-header">
                  <h3>{custodian.title}</h3>
                  <span className={`acn-badge ${custodian.isPrimary ? 'acn-badge--accent' : ''}`}>
                    {custodian.isPrimary ? 'Start here' : custodian.badge}
                  </span>
                </div>
                <p style={{ margin: '0 0 0.5rem', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                  {custodian.summary}
                </p>
                <ul className="acn-list">
                  {custodian.records.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                {custodian.contextualNotes.length > 0 && (
                  <div className="acn-note-divider">
                    {custodian.contextualNotes.map((note) => (
                      <p key={note} style={{ margin: '0.2rem 0', fontSize: '0.85rem', fontWeight: 600 }}>
                        • {note}
                      </p>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>

          <div className="acn-boundary-grid">
            <article className="acn-card">
              <h3>What certificate verification covers</h3>
              <ul className="acn-list">
                {VERIFICATION_BOUNDARY.verificationMeans.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </article>
            <article className="acn-card acn-card--warning">
              <h3>What verification does NOT guarantee</h3>
              <ul className="acn-list">
                {VERIFICATION_BOUNDARY.doesNotGuarantee.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </article>
          </div>
        </section>
      )}

      {/* TAB 3: Document Checklist */}
      {activeTab === 'checklist' && (
        <section
          id="acn-panel-checklist"
          role="tabpanel"
          aria-labelledby="acn-tab-checklist"
          className="acn-panel"
        >
          <h2>3. Supporting document & evidence checklist</h2>
          <p className="acn-panel-intro">
            Adapts automatically to your discrepancy type, batch era, provider change, and portal
            availability. Unchecked items appear under <strong>Missing evidence</strong> in exports.
          </p>

          <div className="acn-progress-wrap">
            <div className="acn-progress-label">
              <span>
                Evidence readiness: {checklistSummary.gathered.length} of {checklistSummary.total}{' '}
                gathered ({checklistSummary.requiredMissing.length} required missing)
              </span>
              <span>{checklistSummary.percent}%</span>
            </div>
            <div
              className="acn-progress-track"
              role="progressbar"
              aria-label="Evidence checklist completion"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={checklistSummary.percent}
            >
              <div
                className="acn-progress-fill"
                style={{ width: `${checklistSummary.percent}%` }}
              />
            </div>
          </div>

          <div className="acn-filter-row" role="group" aria-label="Filter checklist">
            {[
              { id: 'all', label: `All (${checklistSummary.total})` },
              { id: 'missing', label: `Missing (${checklistSummary.missing.length})` },
              { id: 'gathered', label: `Gathered (${checklistSummary.gathered.length})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`acn-btn acn-btn--chip ${checklistFilter === f.id ? 'acn-btn--primary' : ''}`}
                aria-pressed={checklistFilter === f.id}
                onClick={() => setChecklistFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredChecklist.length === 0 ? (
            <p className="acn-empty">No checklist items match this filter.</p>
          ) : (
            <ul className="acn-checklist">
              {filteredChecklist.map((item) => {
                const checked = checkedIds.includes(item.id);
                const checkboxId = `acn-check-${item.id}`;
                return (
                  <li
                    key={item.id}
                    className={`acn-check-item ${checked ? 'acn-check-item--done' : ''}`}
                  >
                    <input
                      id={checkboxId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleChecklistItem(item.id)}
                    />
                    <div className="acn-check-body">
                      <label htmlFor={checkboxId}>{item.label}</label>
                      <div className="acn-check-meta">
                        <span
                          className={`acn-badge ${
                            item.priority === 'required' ? 'acn-badge--warn' : ''
                          }`}
                        >
                          {item.priority}
                        </span>
                        <span className="acn-badge">Custodian: {item.custodian}</span>
                        {checked && <span className="acn-badge acn-badge--ok">Gathered</span>}
                      </div>
                      <p className="acn-check-guidance">{item.guidance}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* TAB 4: Official routing & portal downtime */}
      {activeTab === 'routing' && (
        <section
          id="acn-panel-routing"
          role="tabpanel"
          aria-labelledby="acn-tab-routing"
          className="acn-panel"
        >
          <h2>4. Official correction & grievance channels</h2>
          <p className="acn-panel-intro">{routing.keyRule}</p>

          {routing.downtimeAlert.active && (
            <div
              className={`acn-banner ${
                routing.downtimeAlert.severity === 'warning' ? 'acn-banner--warning' : ''
              }`}
              role="alert"
            >
              <AlertTriangle size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>{routing.downtimeAlert.title}:</strong> {routing.downtimeAlert.guidance}
                <div style={{ marginTop: '0.6rem' }}>
                  <button
                    type="button"
                    className="acn-btn acn-btn--primary acn-btn--chip"
                    onClick={handleLogDowntimeEvent}
                  >
                    Log portal downtime in chronology
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="acn-channel-list">
            {routing.channels.map((channel) => (
              <article
                key={channel.id}
                className={`acn-card ${
                  channel.step === 1
                    ? 'acn-card--primary'
                    : channel.role.includes('Downtime')
                      ? 'acn-card--warning'
                      : ''
                }`}
              >
                <div className="acn-card-header">
                  <h3>
                    Step {channel.step}: {channel.name}
                  </h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                    <span className="acn-badge acn-badge--accent">{channel.role}</span>
                    {channel.isSelectedOutageAffected && (
                      <span className="acn-badge acn-badge--warn">Reported down</span>
                    )}
                  </div>
                </div>
                <p style={{ margin: '0.2rem 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  {channel.scope}
                </p>
                <div className="acn-channel-meta">
                  <div>
                    <strong>Portal ownership:</strong> {channel.owner}
                  </div>
                  <div>
                    <strong>Channel type:</strong> {channel.ownershipType}
                  </div>
                  <div>
                    <strong>Source publication date:</strong> {getSourceDateLabel(channel)}
                  </div>
                  <div>
                    <strong>Last verified:</strong> {channel.lastReviewed || 'Not verified'}
                  </div>
                  <div>
                    <strong>Source review:</strong> {getSourceReviewLabel(channel)}
                  </div>
                </div>
                <p style={{ margin: '0.3rem 0', fontSize: '0.86rem' }}>
                  <strong>Workflow note:</strong> {channel.helpdeskNote}
                </p>
                <p style={{ margin: '0.3rem 0 0.65rem', fontSize: '0.86rem' }}>
                  <strong>Offline / downtime fallback:</strong> {channel.offlineEscalation}
                </p>
                <a className="acn-link" href={channel.url} target="_blank" rel="noopener noreferrer">
                  Open official site ({channel.shortName}) <ExternalLink size={14} aria-hidden="true" />
                </a>
                {channel.sourceUrl && channel.sourceUrl !== channel.url && (
                  <a
                    className="acn-link"
                    href={channel.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ marginLeft: '0.75rem' }}
                  >
                    View source details <ExternalLink size={14} aria-hidden="true" />
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* TAB 5: Chronology & Export */}
      {activeTab === 'chronology' && (
        <section
          id="acn-panel-chronology"
          role="tabpanel"
          aria-labelledby="acn-tab-chronology"
          className="acn-panel"
        >
          <h2>5. Acknowledgement chronology & export</h2>
          <p className="acn-panel-intro">
            Track each submission, acknowledgement, custodian follow-up, response, or portal
            outage. Export a sanitized correction request chronology and missing-evidence checklist.
          </p>

          <form onSubmit={handleAddEvent} className="acn-card" aria-label="Add chronology event">
            <h3 style={{ marginBottom: '0.75rem' }}>Log an acknowledgement or response event</h3>
            {eventError && (
              <div className="acn-banner acn-banner--error" role="alert">
                <ShieldAlert size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{eventError}</span>
              </div>
            )}
            <div className="acn-grid">
              <div className="acn-field">
                <label htmlFor="acn-ev-date">Event date</label>
                <input
                  id="acn-ev-date"
                  type="date"
                  value={eventForm.date}
                  onChange={(e) => setEventForm((prev) => ({ ...prev, date: e.target.value }))}
                />
              </div>

              <div className="acn-field">
                <label htmlFor="acn-ev-status">Status</label>
                <select
                  id="acn-ev-status"
                  value={eventForm.status}
                  onChange={(e) => setEventForm((prev) => ({ ...prev, status: e.target.value }))}
                >
                  {ACKNOWLEDGEMENT_STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="acn-field">
                <label htmlFor="acn-ev-channel">Channel / custodian</label>
                <input
                  id="acn-ev-channel"
                  type="text"
                  maxLength={140}
                  value={eventForm.channel}
                  onChange={(e) => setEventForm((prev) => ({ ...prev, channel: e.target.value }))}
                  placeholder={routing.selectedPortal.name}
                />
              </div>

              <div className="acn-field">
                <label htmlFor="acn-ev-ref">Ticket / ack reference (masked)</label>
                <input
                  id="acn-ev-ref"
                  type="text"
                  maxLength={80}
                  value={eventForm.reference}
                  onChange={(e) => setEventForm((prev) => ({ ...prev, reference: e.target.value }))}
                  placeholder="e.g. TKT-****-123"
                />
              </div>

              <div className="acn-field acn-field--full">
                <label htmlFor="acn-ev-summary">Action taken</label>
                <textarea
                  id="acn-ev-summary"
                  maxLength={600}
                  value={eventForm.summary}
                  onChange={(e) => setEventForm((prev) => ({ ...prev, summary: e.target.value }))}
                  placeholder="What was submitted, requested, or observed (e.g. portal outage screenshot saved)."
                />
              </div>

              <div className="acn-field acn-field--full">
                <label htmlFor="acn-ev-response">Response / next step</label>
                <input
                  id="acn-ev-response"
                  type="text"
                  maxLength={600}
                  value={eventForm.responseSummary}
                  onChange={(e) =>
                    setEventForm((prev) => ({ ...prev, responseSummary: e.target.value }))
                  }
                  placeholder="e.g. Awaiting employer endorsement or RDSDE reply"
                />
              </div>
            </div>
            <div style={{ marginTop: '0.85rem' }}>
              <button type="submit" className="acn-btn acn-btn--primary">
                Add event to chronology
              </button>
            </div>
          </form>

          {orderedTimeline.length === 0 ? (
            <p className="acn-empty" style={{ marginTop: '1rem' }}>
              No acknowledgement or response events recorded yet.
            </p>
          ) : (
            <ol className="acn-timeline" aria-label="Correction request chronology">
              {orderedTimeline.map((ev) => (
                <li key={ev.id} className="acn-timeline-item">
                  <div className="acn-card-header">
                    <div>
                      <strong>{ev.date}</strong> · <span className="acn-badge acn-badge--accent">{getStatusLabel(ev.status)}</span>
                    </div>
                    <button
                      type="button"
                      className="acn-btn acn-btn--chip acn-btn--danger"
                      onClick={() => handleDeleteEvent(ev.id)}
                      aria-label={`Remove chronology entry from ${ev.date}`}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                  <p style={{ margin: '0.25rem 0', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    <strong>Channel:</strong> {ev.channel} · <strong>Ref:</strong>{' '}
                    {ev.reference || 'Not recorded'}
                  </p>
                  <p style={{ margin: '0.25rem 0', fontSize: '0.9rem' }}>{ev.summary}</p>
                  {ev.responseSummary && (
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                      <strong>Response:</strong> {ev.responseSummary}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}

          <div className="acn-note-divider">
            <h3 style={{ margin: '0 0 0.5rem' }}>Export chronology & missing-evidence checklist</h3>
            <p style={{ margin: '0 0 0.75rem', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              Exports automatically include source dates, portal ownership, the
              verification-vs-recognition-vs-employment disclaimer, missing vs gathered evidence,
              and redacted chronology events.
            </p>

            <div className="acn-export-actions">
              <button
                type="button"
                className={`acn-btn ${exportFormat === 'txt' ? 'acn-btn--primary' : ''}`}
                onClick={() => setExportFormat('txt')}
              >
                Preview TXT
              </button>
              <button
                type="button"
                className={`acn-btn ${exportFormat === 'md' ? 'acn-btn--primary' : ''}`}
                onClick={() => setExportFormat('md')}
              >
                Preview Markdown
              </button>
              <button
                type="button"
                className={`acn-btn ${exportFormat === 'json' ? 'acn-btn--primary' : ''}`}
                onClick={() => setExportFormat('json')}
              >
                Preview JSON
              </button>
              <button type="button" className="acn-btn" onClick={() => handleDownload('txt')}>
                <Download size={14} aria-hidden="true" />
                Download TXT
              </button>
              <button type="button" className="acn-btn" onClick={() => handleDownload('md')}>
                <Download size={14} aria-hidden="true" />
                Download MD
              </button>
              <button type="button" className="acn-btn" onClick={() => handleDownload('json')}>
                <Download size={14} aria-hidden="true" />
                Download JSON
              </button>
              <button type="button" className="acn-btn" onClick={handleCopyPreview}>
                <Copy size={14} aria-hidden="true" />
                Copy preview
              </button>
              <button
                type="button"
                className="acn-btn"
                onClick={() => window.print()}
              >
                <Printer size={14} aria-hidden="true" />
                Print
              </button>
            </div>

            <pre className="acn-preview" aria-label="Sanitized export preview">
              {exportPreview}
            </pre>
          </div>
        </section>
      )}
    </main>
  );
}
