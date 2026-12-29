import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  NON_SUBMISSION_DISCLAIMER,
  PRIVACY_NOTICE,
  SNAPSHOT_DATE,
  SOURCE_CATALOG,
  SYNTHETIC_SAMPLE_CASES,
} from './catalog.js';
import {
  buildSegregatedExportPayload,
  computeRenewalWindow,
  evaluateMilestoneProgress,
  formatChecklistCsv,
  formatSummaryText,
  recommendServiceTrack,
  resolveAccessibilityChecklist,
  resolveAuthorityAndEscalation,
  resolveDocumentChecklist,
  summarizeCatalogFreshness,
} from './engine.js';
import {
  AppointmentPrepPanel,
  DocumentsPanel,
  EscalationPanel,
  GuidedNavigatorPanel,
  SourcesPanel,
  StatusMilestonesPanel,
} from './NavigatorPanels.jsx';
import { createEmptyDraft, normalizeDraftState } from './schemas.js';
import { clearDraftStorage, loadDraftState, saveDraftState } from './storage.js';
import './navigator.css';

const TABS = [
  { id: 'navigator', label: 'Guided Navigator' },
  { id: 'documents', label: 'Documents & Variants' },
  { id: 'appointment', label: 'Appointment Prep' },
  { id: 'milestones', label: 'Status Milestones' },
  { id: 'escalation', label: 'Escalation Routes' },
  { id: 'sources', label: 'Official Sources' },
];

function triggerDownload(content, filename, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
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
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function StateDisabilityCertificatePortabilityNavigator({
  asOfDate = SNAPSHOT_DATE,
}) {
  const [sessionOnly, setSessionOnly] = useState(true);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [activeTab, setActiveTab] = useState('navigator');
  const [selectedSampleId, setSelectedSampleId] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [redactionAlerts, setRedactionAlerts] = useState([]);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? !navigator.onLine
      : false,
  );
  const [storageNotice, setStorageNotice] = useState('');
  const [draft, setDraft] = useState(() => createEmptyDraft());
  const tabRefs = useRef([]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      setAnnouncement('Connection restored. Remember to verify live portals directly.');
    };
    const handleOffline = () => {
      setIsOffline(true);
      setAnnouncement('You appear to be offline. Cached snapshot guidance remains readable locally.');
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      }
    };
  }, []);

  const persistDraft = (nextDraft, useSessionOnly = sessionOnly) => {
    const result = saveDraftState(nextDraft, { sessionOnly: useSessionOnly });
    setDraft(result.sanitizedDraft);
    if (result.redactions.length > 0) {
      setRedactionAlerts(result.redactions);
      setAnnouncement(
        `Privacy guard redacted ${result.redactions.length} sensitive item(s) before saving.`,
      );
    }
    if (!result.saved && !useSessionOnly) {
      setStorageNotice('Browser storage was unavailable; draft kept safely in memory only.');
    }
  };

  const handleUpdateDraft = (patch) => {
    persistDraft({ ...draft, ...patch });
  };

  const handleSelectTrack = (trackId) => {
    persistDraft({ ...draft, selectedTrackId: trackId });
    setAnnouncement(`Switched preparation track to ${trackId.replace(/_/g, ' ')}.`);
  };

  const handleToggleDoc = (docId) => {
    const set = new Set(draft.checkedDocs);
    if (set.has(docId)) set.delete(docId);
    else set.add(docId);
    persistDraft({ ...draft, checkedDocs: Array.from(set) });
  };

  const handleToggleNeed = (needId) => {
    if (needId === 'general') return;
    const set = new Set(draft.accessibilityNeeds);
    if (set.has(needId)) set.delete(needId);
    else set.add(needId);
    set.add('general');
    persistDraft({ ...draft, accessibilityNeeds: Array.from(set) });
  };

  const handleToggleAccessibilityItem = (itemId) => {
    const set = new Set(draft.checkedAccessibility);
    if (set.has(itemId)) set.delete(itemId);
    else set.add(itemId);
    persistDraft({ ...draft, checkedAccessibility: Array.from(set) });
  };

  const handleToggleMilestone = (milestoneId) => {
    const nextChecks = { ...draft.milestoneChecks };
    if (nextChecks[milestoneId]) delete nextChecks[milestoneId];
    else nextChecks[milestoneId] = true;
    persistDraft({ ...draft, milestoneChecks: nextChecks });
  };

  const handleAddDiaryEntry = (entry) => {
    persistDraft({ ...draft, diaryEntries: [entry, ...draft.diaryEntries] });
    setAnnouncement(`Added local status diary entry for ${entry.date}.`);
  };

  const handleRemoveDiaryEntry = (entryId) => {
    persistDraft({
      ...draft,
      diaryEntries: draft.diaryEntries.filter((item) => item.id !== entryId),
    });
    setAnnouncement('Removed status diary entry.');
  };

  const handleLoadSample = (sampleId) => {
    setSelectedSampleId(sampleId);
    const sample = SYNTHETIC_SAMPLE_CASES.find((item) => item.id === sampleId);
    if (!sample) return;
    setRedactionAlerts([]);
    persistDraft(normalizeDraftState(sample.draft));
    setAnnouncement(`Loaded synthetic sample scenario: ${sample.label}.`);
  };

  const handleToggleSessionOnly = () => {
    const nextMode = !sessionOnly;
    setSessionOnly(nextMode);
    if (nextMode) {
      clearDraftStorage();
      saveDraftState(draft, { sessionOnly: true });
      setStorageNotice('Session-only mode active. Any browser localStorage copy has been cleared.');
      setAnnouncement('Switched to session-only mode.');
    } else {
      const loaded = loadDraftState({ sessionOnly: false });
      const merged =
        loaded.recoveredFromCorruption ? draft : loaded.draft.caseAlias || draft.caseAlias ? draft : loaded.draft;
      saveDraftState(merged, { sessionOnly: false });
      setDraft(merged);
      setStorageNotice(
        loaded.recoveredFromCorruption
          ? 'Recovered from unreadable saved data and started fresh in local browser storage.'
          : 'Local browser storage enabled for non-sensitive drafts only.',
      );
      setAnnouncement('Enabled local browser storage for non-sensitive drafts.');
    }
  };

  const handleReset = () => {
    setSelectedSampleId('');
    setRedactionAlerts([]);
    setStorageNotice('Cleared all local preparation notes and selections.');
    setDraft(clearDraftStorage());
    setAnnouncement('Cleared all local data.');
  };

  const handleTabKeyDown = (event, idx) => {
    let targetIdx = null;
    if (event.key === 'ArrowRight') targetIdx = (idx + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') targetIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') targetIdx = 0;
    else if (event.key === 'End') targetIdx = TABS.length - 1;

    if (targetIdx !== null) {
      event.preventDefault();
      const targetTab = TABS[targetIdx];
      setActiveTab(targetTab.id);
      setAnnouncement(`Opened ${targetTab.label} tab.`);
      tabRefs.current[targetIdx]?.focus();
    }
  };

  const freshnessSummary = useMemo(
    () => summarizeCatalogFreshness(SOURCE_CATALOG, asOfDate),
    [asOfDate],
  );
  const recommendation = useMemo(
    () => recommendServiceTrack(draft, asOfDate),
    [draft, asOfDate],
  );
  const renewalWindow = useMemo(
    () =>
      computeRenewalWindow({
        certificateType: draft.certificateType,
        expiryDate: draft.expiryDate,
        asOfDate,
      }),
    [draft.certificateType, draft.expiryDate, asOfDate],
  );
  const docChecklist = useMemo(() => resolveDocumentChecklist(draft), [draft]);
  const accessChecklist = useMemo(() => resolveAccessibilityChecklist(draft), [draft]);
  const authorityInfo = useMemo(
    () => resolveAuthorityAndEscalation(draft, { asOfDate }),
    [draft, asOfDate],
  );
  const milestoneInfo = useMemo(
    () => evaluateMilestoneProgress(draft.milestoneChecks),
    [draft.milestoneChecks],
  );

  const exportPayload = () => buildSegregatedExportPayload({ draft, asOfDate });

  const handleExportJson = () => {
    const payload = exportPayload();
    triggerDownload(
      JSON.stringify(payload, null, 2),
      'disability-certificate-portability-packet.json',
      'application/json',
    );
    setAnnouncement('Prepared segregated JSON packet download.');
  };

  const handleExportText = () => {
    const text = formatSummaryText(exportPayload());
    triggerDownload(
      text,
      'disability-certificate-portability-summary.txt',
      'text/plain;charset=utf-8',
    );
    setAnnouncement('Prepared plain-text summary download.');
  };

  const handleExportCsv = () => {
    const csv = formatChecklistCsv(exportPayload());
    triggerDownload(
      csv,
      'disability-certificate-portability-checklist.csv',
      'text/csv;charset=utf-8',
    );
    setAnnouncement('Prepared formula-safe CSV checklist download.');
  };

  return (
    <div className={`dc-root ${lowBandwidth ? 'dc-root--low-bw' : ''}`}>
      <a href="#dc-nav-main" className="dc-skip-link">
        Skip to disability certificate navigator content
      </a>

      <header className="dc-header">
        <Link to="/learn" className="dc-back">
          ← Back to Learn tools
        </Link>
        <p className="dc-kicker">Civic Help Setu • Official-Source Preparation Guide (#6436)</p>
        <h1>State Disability Certificate Renewal, Reassessment &amp; Inter-State Portability Navigator</h1>
        <p className="dc-lead">
          Plain-language guided workflow for temporary renewals, reassessment triggers, UDID record updates, inter-state relocation, document variants, accessible appointment prep, and official escalation paths.
        </p>

        <div className="dc-alert dc-alert--info" role="note">
          <strong>Important boundary:</strong> {NON_SUBMISSION_DISCLAIMER}
        </div>
        <div className="dc-alert dc-alert--privacy" role="note">
          <strong>Privacy-first design:</strong> {PRIVACY_NOTICE}
        </div>

        <div className="dc-toolbar" role="region" aria-label="Workspace controls">
          <div className="dc-sample-picker">
            <label htmlFor="dc-sample-select">Synthetic sample scenario</label>
            <select
              id="dc-sample-select"
              value={selectedSampleId}
              onChange={(e) => handleLoadSample(e.target.value)}
            >
              <option value="">Choose an invented example…</option>
              {SYNTHETIC_SAMPLE_CASES.map((sample) => (
                <option key={sample.id} value={sample.id}>
                  {sample.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className={`dc-btn ${sessionOnly ? 'dc-btn--pressed' : ''}`}
            aria-pressed={sessionOnly}
            onClick={handleToggleSessionOnly}
          >
            {sessionOnly ? 'Session-Only: ON' : 'Session-Only: OFF'}
          </button>

          <button
            type="button"
            className={`dc-btn ${lowBandwidth ? 'dc-btn--pressed' : ''}`}
            aria-pressed={lowBandwidth}
            onClick={() => {
              setLowBandwidth((prev) => !prev);
              setAnnouncement(
                lowBandwidth ? 'Standard view restored.' : 'Low-bandwidth simplified view enabled.',
              );
            }}
          >
            {lowBandwidth ? 'Simplified View: ON' : 'Simplified View: OFF'}
          </button>

          <button
            type="button"
            className="dc-btn"
            onClick={() => {
              if (typeof window !== 'undefined' && window.print) window.print();
            }}
          >
            Print Packet
          </button>

          <button type="button" className="dc-btn" onClick={handleReset}>
            Clear Data
          </button>
        </div>

        <div className="dc-freshness-strip" aria-label="Official source freshness summary">
          <span>
            <strong>Snapshot:</strong> {freshnessSummary.asOfDate}
          </span>
          <span className="dc-badge dc-badge--ok">✓ {freshnessSummary.current} Current</span>
          {freshnessSummary.stale > 0 && (
            <span className="dc-badge dc-badge--warn">⚠ {freshnessSummary.stale} Stale</span>
          )}
          {freshnessSummary.conflicting > 0 && (
            <span className="dc-badge dc-badge--warn">
              ⚠ {freshnessSummary.conflicting} Conflicting
            </span>
          )}
          {freshnessSummary.unavailable > 0 && (
            <span className="dc-badge dc-badge--danger">
              ✕ {freshnessSummary.unavailable} Unavailable
            </span>
          )}
          {freshnessSummary.unverified > 0 && (
            <span className="dc-badge dc-badge--neutral">
              ℹ {freshnessSummary.unverified} Unverified
            </span>
          )}
        </div>
      </header>

      <div className="dc-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      {isOffline && (
        <div className="dc-alert dc-alert--warn" role="alert">
          <strong>Offline mode:</strong> Live official portal links cannot be verified right now. This saved guide stays usable offline, and changes remain strictly local.
        </div>
      )}

      {storageNotice && (
        <div className="dc-alert dc-alert--info" role="status">
          {storageNotice}
        </div>
      )}

      {redactionAlerts.length > 0 && (
        <div className="dc-alert dc-alert--danger" role="alert">
          <strong>Sensitive information redacted before saving:</strong>{' '}
          {redactionAlerts.map((item) => `${item.field} (${item.labels.join(', ')})`).join('; ')}.
          Do not enter personal identifiers or medical records into this helper.
          <button
            type="button"
            className="dc-btn dc-btn--inline"
            onClick={() => setRedactionAlerts([])}
          >
            Dismiss
          </button>
        </div>
      )}

      <nav aria-label="Disability certificate navigator sections">
        <div className="dc-tablist" role="tablist">
          {TABS.map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`dc-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`dc-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                className={`dc-tab ${selected ? 'dc-tab--active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <main id="dc-nav-main">
        {activeTab === 'navigator' && (
          <div id="dc-panel-navigator" role="tabpanel" aria-labelledby="dc-tab-navigator" tabIndex={0}>
            <GuidedNavigatorPanel
              draft={draft}
              onUpdateDraft={handleUpdateDraft}
              recommendation={recommendation}
              renewalWindow={renewalWindow}
              authorityInfo={authorityInfo}
              onSelectTrack={handleSelectTrack}
            />
          </div>
        )}

        {activeTab === 'documents' && (
          <div id="dc-panel-documents" role="tabpanel" aria-labelledby="dc-tab-documents" tabIndex={0}>
            <DocumentsPanel
              draft={draft}
              docChecklist={docChecklist}
              onToggleDoc={handleToggleDoc}
              onUpdateDraft={handleUpdateDraft}
            />
          </div>
        )}

        {activeTab === 'appointment' && (
          <div id="dc-panel-appointment" role="tabpanel" aria-labelledby="dc-tab-appointment" tabIndex={0}>
            <AppointmentPrepPanel
              draft={draft}
              accessChecklist={accessChecklist}
              authorityInfo={authorityInfo}
              onToggleNeed={handleToggleNeed}
              onToggleAccessibilityItem={handleToggleAccessibilityItem}
            />
          </div>
        )}

        {activeTab === 'milestones' && (
          <div id="dc-panel-milestones" role="tabpanel" aria-labelledby="dc-tab-milestones" tabIndex={0}>
            <StatusMilestonesPanel
              draft={draft}
              milestoneInfo={milestoneInfo}
              onToggleMilestone={handleToggleMilestone}
              onAddDiaryEntry={handleAddDiaryEntry}
              onRemoveDiaryEntry={handleRemoveDiaryEntry}
            />
          </div>
        )}

        {activeTab === 'escalation' && (
          <div id="dc-panel-escalation" role="tabpanel" aria-labelledby="dc-tab-escalation" tabIndex={0}>
            <EscalationPanel authorityInfo={authorityInfo} draft={draft} />
          </div>
        )}

        {activeTab === 'sources' && (
          <div id="dc-panel-sources" role="tabpanel" aria-labelledby="dc-tab-sources" tabIndex={0}>
            <SourcesPanel
              asOfDate={asOfDate}
              freshnessSummary={freshnessSummary}
              onExportJson={handleExportJson}
              onExportText={handleExportText}
              onExportCsv={handleExportCsv}
            />
          </div>
        )}
      </main>
    </div>
  );
}
