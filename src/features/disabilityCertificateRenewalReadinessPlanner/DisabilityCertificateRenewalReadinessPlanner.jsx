import { useEffect, useMemo, useRef, useState } from 'react';
import {
  APPOINTMENT_CHECKLIST,
  LAST_VERIFIED_SNAPSHOT,
  SAFEGUARD_DISCLAIMERS,
} from './data.js';
import { redactSensitiveContent } from './guards.js';
import {
  buildExportData,
  buildExportText,
  clearDraft,
  computeReadiness,
  createInitialDraft,
  getChannelsForJurisdiction,
  getJurisdiction,
  getPathway,
  getRecordsForPathway,
  loadDraft,
  saveDraft,
} from './plannerEngine.js';
import {
  AppointmentPanel,
  ChannelsPanel,
  PathwayPanel,
  RecordsPanel,
  SummaryPanel,
} from './PlannerPanels.jsx';
import './planner.css';

const STEPS = [
  { id: 'pathway', label: '1. Pathway & notes' },
  { id: 'records', label: '2. Required records' },
  { id: 'appointment', label: '3. Appointment prep' },
  { id: 'channels', label: '4. Official channels' },
  { id: 'summary', label: '5. Summary & safeguards' },
];

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export default function DisabilityCertificateRenewalReadinessPlanner({
  asOfDate = LAST_VERIFIED_SNAPSHOT,
  initialStorage = null,
}) {
  const [activeStep, setActiveStep] = useState(STEPS[0].id);
  const [draft, setDraft] = useState(createInitialDraft);
  const [persistEnabled, setPersistEnabled] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  );
  const tabRefs = useRef([]);

  const storageRef = useMemo(() => {
    if (initialStorage) return initialStorage;
    if (typeof window === 'undefined') return null;
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }, [initialStorage]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOffline = () => {
      setIsOffline(true);
      setAnnouncement('You appear offline. Checklist steps remain available using snapshot data.');
    };
    const handleOnline = () => {
      setIsOffline(false);
      setAnnouncement('Connection restored.');
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  function applyDraftChange(updater, nextAnnouncement) {
    setDraft((current) => {
      const next = typeof updater === 'function' ? updater(current) : updater;
      if (persistEnabled) {
        const result = saveDraft(storageRef, next);
        if (!result.saved && result.error) {
          setStorageNotice(result.error);
        } else {
          setStorageNotice('');
        }
      }
      return next;
    });
    if (nextAnnouncement) {
      setAnnouncement(nextAnnouncement);
    }
  }

  const pathway = getPathway(draft.pathwayId);
  const jurisdiction = getJurisdiction(draft.jurisdictionId);
  const records = useMemo(() => getRecordsForPathway(pathway.id), [pathway.id]);
  const channels = useMemo(
    () => getChannelsForJurisdiction(jurisdiction.id, asOfDate),
    [jurisdiction.id, asOfDate],
  );
  const jurisdictionChannel = useMemo(
    () => channels.find((ch) => ch.id === jurisdiction.stateSourceId) || null,
    [channels, jurisdiction.stateSourceId],
  );
  const flaggedChannels = useMemo(
    () => channels.filter((ch) => ch.freshness.status !== 'verified'),
    [channels],
  );
  const readiness = useMemo(
    () =>
      computeReadiness(
        records,
        APPOINTMENT_CHECKLIST,
        draft.recordStatuses,
        draft.appointmentChecked,
      ),
    [records, draft.recordStatuses, draft.appointmentChecked],
  );

  const activeIndex = STEPS.findIndex((s) => s.id === activeStep);

  function goToStep(stepId, moveFocus = false) {
    setActiveStep(stepId);
    const nextIdx = STEPS.findIndex((s) => s.id === stepId);
    if (nextIdx >= 0) {
      setAnnouncement(`Opened ${STEPS[nextIdx].label}.`);
      if (moveFocus && tabRefs.current[nextIdx]) {
        tabRefs.current[nextIdx].focus();
      }
    }
  }

  function handleTabKeyDown(event, index) {
    let targetIndex = null;
    if (event.key === 'ArrowRight') targetIndex = (index + 1) % STEPS.length;
    if (event.key === 'ArrowLeft') targetIndex = (index - 1 + STEPS.length) % STEPS.length;
    if (event.key === 'Home') targetIndex = 0;
    if (event.key === 'End') targetIndex = STEPS.length - 1;
    if (targetIndex === null) return;
    event.preventDefault();
    goToStep(STEPS[targetIndex].id, true);
  }

  function handleSelectPathway(pathwayId) {
    const nextPathway = getPathway(pathwayId);
    applyDraftChange(
      (current) => ({ ...current, pathwayId }),
      `Pathway updated to ${nextPathway.shortLabel}.`,
    );
  }

  function handleSelectJurisdiction(jurisdictionId) {
    const nextJurisdiction = getJurisdiction(jurisdictionId);
    applyDraftChange(
      (current) => ({ ...current, jurisdictionId }),
      `Jurisdiction updated to ${nextJurisdiction.label}.`,
    );
  }

  function handleSetRecordStatus(recordId, status) {
    applyDraftChange(
      (current) => {
        const nextStatuses = { ...current.recordStatuses };
        if (!status) {
          delete nextStatuses[recordId];
        } else {
          nextStatuses[recordId] = status;
        }
        return { ...current, recordStatuses: nextStatuses };
      },
      status ? `Record marked ${status}.` : 'Record status cleared.',
    );
  }

  function handleToggleAppointment(itemId) {
    const exists = draft.appointmentChecked.includes(itemId);
    applyDraftChange(
      (current) => {
        const already = current.appointmentChecked.includes(itemId);
        const next = already
          ? current.appointmentChecked.filter((id) => id !== itemId)
          : [...current.appointmentChecked, itemId];
        return { ...current, appointmentChecked: next };
      },
      exists ? 'Appointment step unchecked.' : 'Appointment step marked complete.',
    );
  }

  function handleTogglePersist(enabled) {
    if (enabled) {
      const loaded = loadDraft(storageRef);
      const isUntouched =
        JSON.stringify(draft) === JSON.stringify(createInitialDraft());
      const targetDraft = loaded.restored && isUntouched ? loaded.draft : draft;
      const saved = saveDraft(storageRef, targetDraft);
      if (!saved.saved && saved.error) {
        setStorageNotice(saved.error);
        setAnnouncement(saved.error);
        setPersistEnabled(false);
        return;
      }
      if (loaded.restored && isUntouched) {
        setDraft(loaded.draft);
        setStorageNotice('Restored your saved browser draft. Sensitive patterns are redacted automatically.');
        setAnnouncement('Saved browser draft restored and local saving enabled.');
      } else if (loaded.error) {
        setStorageNotice(`${loaded.error} Current session draft has been saved cleanly.`);
        setAnnouncement('Local browser saving enabled after resetting unreadable draft.');
      } else {
        setStorageNotice('Local browser saving enabled. Sensitive patterns are redacted before saving.');
        setAnnouncement('Local browser saving enabled.');
      }
      setPersistEnabled(true);
    } else {
      clearDraft(storageRef);
      setPersistEnabled(false);
      setStorageNotice('Session-only mode restored and local browser copy cleared.');
      setAnnouncement('Session-only mode restored.');
    }
  }

  function handleDownloadText() {
    const ok = triggerDownload(
      'disability-certificate-readiness-plan.txt',
      buildExportText(draft, asOfDate),
      'text/plain;charset=utf-8',
    );
    setAnnouncement(
      ok
        ? 'Readiness summary downloaded as text.'
        : 'Download could not start in this browser. Try Print plan instead.',
    );
  }

  function handleDownloadJson() {
    const ok = triggerDownload(
      'disability-certificate-readiness-plan.json',
      JSON.stringify(buildExportData(draft, asOfDate), null, 2),
      'application/json;charset=utf-8',
    );
    setAnnouncement(
      ok
        ? 'Structured readiness plan downloaded as JSON.'
        : 'Download could not start in this browser. Try Print plan instead.',
    );
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
      setAnnouncement('Print dialog requested.');
    } else {
      setAnnouncement('Print is unavailable in this environment.');
    }
  }

  function handleConfirmReset() {
    setDraft(createInitialDraft());
    clearDraft(storageRef);
    setConfirmingReset(false);
    setStorageNotice('');
    setAnnouncement('Planner cleared.');
  }

  return (
    <div className="dcrp-page">
      <a href="#dcrp-main" className="dcrp-skip-link">
        Skip to planner steps
      </a>

      <header className="dcrp-hero">
        <p className="dcrp-eyebrow">
          Civic Help Setu &middot; Snapshot last verified: {asOfDate}
        </p>
        <h1>Disability Certificate Renewal &amp; Document Readiness Planner</h1>
        <p className="dcrp-hero-desc">
          Plain-language, screen-reader-friendly preparation workflow for renewing or correcting a
          disability certificate / UDID card, gathering records, preparing for a Medical Board
          appointment, and opening official government channels.
        </p>

        <div className="dcrp-banner-grid">
          <div className="dcrp-callout is-warning" role="note">
            <strong>Important safeguard:</strong>{' '}
            {SAFEGUARD_DISCLAIMERS.notMedicalDetermination}
          </div>
          <div className="dcrp-callout is-info" role="note">
            <strong>Portal &amp; privacy notice:</strong>{' '}
            {SAFEGUARD_DISCLAIMERS.notOfficialPortal} Session-only mode is{' '}
            <strong>{persistEnabled ? 'OFF (saving locally)' : 'ON (no data stored)'}</strong>.
          </div>
        </div>

        {isOffline && (
          <div className="dcrp-callout is-warning" role="status">
            <strong>Offline mode:</strong> Live government links require an internet connection,
            but all preparation checklists remain usable offline using the {asOfDate} snapshot.
          </div>
        )}

        {storageNotice && (
          <div className="dcrp-callout is-info" role="status">
            {storageNotice}
          </div>
        )}
      </header>

      <section className="dcrp-progress-section" aria-label="Overall preparation progress">
        <div className="dcrp-progress-meta">
          <span>
            Checklist progress: <strong>{readiness.percent}%</strong>
          </span>
          <span>
            Required records ready: {readiness.requiredReady}/{readiness.requiredTotal} &middot;
            Appointment prep: {readiness.doneAppointment}/{readiness.totalAppointment}
          </span>
        </div>
        <div
          className="dcrp-progress-track"
          role="progressbar"
          aria-valuenow={readiness.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Overall readiness checklist percentage"
        >
          <span style={{ width: `${readiness.percent}%` }} />
        </div>
      </section>

      <nav aria-label="Planner workflow steps" className="dcrp-tablist-wrap dcrp-no-print">
        <div role="tablist" aria-label="Readiness planner sections" className="dcrp-tablist">
          {STEPS.map((step, index) => {
            const isSelected = step.id === activeStep;
            return (
              <button
                key={step.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`dcrp-tab-${step.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`dcrp-panel-${step.id}`}
                tabIndex={isSelected ? 0 : -1}
                className={`dcrp-tab ${isSelected ? 'is-active' : ''}`}
                onClick={() => goToStep(step.id, false)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {step.label}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="dcrp-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <main id="dcrp-main" tabIndex={-1} className="dcrp-main">
        {STEPS.map((step) => {
          const isSelected = step.id === activeStep;
          if (!isSelected) return null;
          return (
            <section
              key={step.id}
              id={`dcrp-panel-${step.id}`}
              role="tabpanel"
              aria-labelledby={`dcrp-tab-${step.id}`}
              tabIndex={0}
            >
              {step.id === 'pathway' && (
                <PathwayPanel
                  pathway={pathway}
                  jurisdiction={jurisdiction}
                  jurisdictionChannel={jurisdictionChannel}
                  expiryDate={draft.expiryDate}
                  asOfDate={asOfDate}
                  onSelectPathway={handleSelectPathway}
                  onSelectJurisdiction={handleSelectJurisdiction}
                  onExpiryDateChange={(value) =>
                    applyDraftChange((current) => ({ ...current, expiryDate: value }))
                  }
                />
              )}
              {step.id === 'records' && (
                <RecordsPanel
                  pathway={pathway}
                  records={records}
                  recordStatuses={draft.recordStatuses}
                  onSetRecordStatus={handleSetRecordStatus}
                />
              )}
              {step.id === 'appointment' && (
                <AppointmentPanel
                  appointmentChecked={draft.appointmentChecked}
                  onToggleAppointment={handleToggleAppointment}
                />
              )}
              {step.id === 'channels' && (
                <ChannelsPanel
                  jurisdiction={jurisdiction}
                  channels={channels}
                  asOfDate={asOfDate}
                />
              )}
              {step.id === 'summary' && (
                <SummaryPanel
                  pathway={pathway}
                  jurisdiction={jurisdiction}
                  readiness={readiness}
                  flaggedChannels={flaggedChannels}
                  notes={draft.notes}
                  persistEnabled={persistEnabled}
                  confirmingReset={confirmingReset}
                  onNotesChange={(value) =>
                    applyDraftChange((current) => ({ ...current, notes: value }))
                  }
                  onRedactNotes={() => {
                    applyDraftChange(
                      (current) => ({
                        ...current,
                        notes: redactSensitiveContent(current.notes),
                      }),
                      'Flagged text redacted from local notes.',
                    );
                  }}
                  onTogglePersist={handleTogglePersist}
                  onDownloadText={handleDownloadText}
                  onDownloadJson={handleDownloadJson}
                  onPrint={handlePrint}
                  onRequestReset={() => setConfirmingReset(true)}
                  onConfirmReset={handleConfirmReset}
                  onCancelReset={() => setConfirmingReset(false)}
                />
              )}
            </section>
          );
        })}

        <div className="dcrp-step-footer dcrp-no-print">
          <button
            type="button"
            className="dcrp-btn dcrp-btn-secondary"
            disabled={activeIndex <= 0}
            onClick={() => goToStep(STEPS[activeIndex - 1].id, true)}
          >
            Previous step
          </button>
          <span className="dcrp-muted">
            Step {activeIndex + 1} of {STEPS.length}
          </span>
          <button
            type="button"
            className="dcrp-btn dcrp-btn-primary"
            disabled={activeIndex >= STEPS.length - 1}
            onClick={() => goToStep(STEPS[activeIndex + 1].id, true)}
          >
            Next step
          </button>
        </div>
      </main>
    </div>
  );
}
