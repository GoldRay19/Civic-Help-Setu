/**
 * @file RtiResponseDelayTimelineCalculator.jsx
 * @description Main responsive, keyboard-accessible page for the RTI Response
 * Delay and First-Appeal Timeline Calculator (#7507). Informational guidance
 * only — never submits applications or issues legal determinations.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  CorrectionReportPanel,
  GlossaryPanel,
  GovernanceWorkbenchPanel,
  JurisdictionAndSourcesPanel,
  StatusBadge,
  TimelineCalculatorPanel,
  VersionHistoryPanel,
} from './CalculatorPanels.jsx';
import {
  GUIDE_META,
  INITIAL_GOVERNANCE_RECORDS,
  INITIAL_JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  approveReviewGate,
  calculateRtiTimeline,
  createRollbackDraft,
  flagAmbiguity,
  resolveAmbiguity,
  transitionRecordStage,
  updateJurisdictionConfig,
} from './engine.js';
import { REFERENCE_DATE, ROLES } from './schema.js';
import {
  clearCalculatorState,
  loadCalculatorState,
  saveCalculatorState,
} from './storage.js';
import { TRANSLATIONS } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['calculator', 'governance', 'versions', 'sources', 'correction', 'glossary'];

const DEFAULT_INPUTS = {
  jurisdictionId: 'central_dopt',
  clockType: 'standard_30',
  receiptDate: '2026-11-10',
  evaluationDate: REFERENCE_DATE,
  transferNoticeDate: '',
  transferReceiptDate: '',
  feeIntimationDate: '',
  feePaymentDate: '',
  pioResponseDate: '',
  firstAppealFiledDate: '',
  firstAppealReceiptDate: '',
  publicHolidayNote: false,
  urgencySubstantiated: false,
};

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function RtiResponseDelayTimelineCalculator({
  initialOffline = false,
  initialViewState = 'ready',
} = {}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('calculator');
  const [viewState, setViewState] = useState(initialViewState);
  const [compactPrint, setCompactPrint] = useState(false);
  const [isOffline, setIsOffline] = useState(() => {
    if (initialOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [inputs, setInputs] = useState(DEFAULT_INPUTS);
  const [notes, setNotes] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');

  const [jurisdictionProfiles, setJurisdictionProfiles] = useState(
    () => INITIAL_JURISDICTION_PROFILES.map((j) => ({ ...j })),
  );
  const [records, setRecords] = useState(
    () => INITIAL_GOVERNANCE_RECORDS.map((r) => ({ ...r })),
  );
  const [selectedRecordId, setSelectedRecordId] = useState(INITIAL_GOVERNANCE_RECORDS[0].id);
  const [activeRoleId, setActiveRoleId] = useState('publishing_steward');
  const [actionFeedback, setActionFeedback] = useState(null);
  const [configFeedback, setConfigFeedback] = useState(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef([]);
  const copy = TRANSLATIONS[lang] || TRANSLATIONS.en;

  useEffect(() => {
    const saved = loadCalculatorState();
    if (saved?.consentGiven && saved?.data) {
      // Restore previously opted-in redacted local inputs once on mount.
      setConsentGiven(true);
      setInputs((prev) => ({
        ...prev,
        ...saved.data,
      }));
      if (typeof saved.data.notes === 'string') {
        setNotes(saved.data.notes);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const result = useMemo(
    () => calculateRtiTimeline(inputs, jurisdictionProfiles),
    [inputs, jurisdictionProfiles],
  );

  const announce = (msg) => setLiveAnnouncement(msg);

  const handleChangeField = (field, value) => {
    setInputs((prev) => ({ ...prev, [field]: value }));
  };

  const handleApplyPreset = (preset) => {
    setInputs({ ...DEFAULT_INPUTS, ...preset.inputs });
    announce(`Loaded demo scenario: ${preset.label}`);
  };

  const handleExport = (filename, content, mimeType) => {
    triggerDownload(filename, content, mimeType);
    announce(`Prepared local export ${filename}.`);
  };

  const handleToggleConsent = (checked) => {
    if (!checked) {
      setConsentGiven(false);
      clearCalculatorState();
      setStorageNotice('Consent withdrawn and locally saved draft purged.');
      announce('Consent withdrawn and saved data purged.');
      return;
    }
    setConsentGiven(true);
    const saveRes = saveCalculatorState({ ...inputs, notes }, { consentGiven: true });
    setStorageNotice(
      saveRes.redactedFields.length > 0
        ? `Saved locally (${saveRes.storageMode}) with redaction on: ${saveRes.redactedFields.join(', ')}.`
        : `Saved locally (${saveRes.storageMode}). Zero data sent externally.`,
    );
    announce('Saved redacted inputs locally.');
  };

  const handleSaveNow = () => {
    const saveRes = saveCalculatorState({ ...inputs, notes }, { consentGiven });
    if (!saveRes.saved) {
      setStorageNotice('Enable opt-in consent first to save redacted inputs locally.');
      return;
    }
    setStorageNotice(
      saveRes.redactedFields.length > 0
        ? `Draft updated (${saveRes.storageMode}) — redacted: ${saveRes.redactedFields.join(', ')}.`
        : `Draft updated locally (${saveRes.storageMode}).`,
    );
    announce('Draft saved locally.');
  };

  const handleApproveGate = (recordId, gateName) => {
    const target = records.find((r) => r.id === recordId);
    const outcome = approveReviewGate(target, gateName, activeRoleId, 'Verified in workbench.', REFERENCE_DATE);
    if (!outcome.ok) {
      setActionFeedback({ ok: false, message: outcome.error });
      return;
    }
    setRecords((prev) => prev.map((r) => (r.id === recordId ? outcome.record : r)));
    setActionFeedback({ ok: true, message: `Approved ${gateName} as ${activeRoleId}.` });
  };

  const handleTransitionStage = (recordId, targetStage) => {
    const target = records.find((r) => r.id === recordId);
    const outcome = transitionRecordStage(target, targetStage, activeRoleId, '', REFERENCE_DATE);
    if (!outcome.ok) {
      setActionFeedback({ ok: false, message: outcome.error });
      return;
    }
    setRecords((prev) => prev.map((r) => (r.id === recordId ? outcome.record : r)));
    setActionFeedback({ ok: true, message: `Transitioned ${recordId} to ${targetStage}.` });
  };

  const handleFlagAmbiguity = (recordId, type, note) => {
    const target = records.find((r) => r.id === recordId);
    const outcome = flagAmbiguity(target, type, note, activeRoleId, REFERENCE_DATE);
    if (!outcome.ok) {
      setActionFeedback({ ok: false, message: outcome.error });
      return;
    }
    setRecords((prev) => prev.map((r) => (r.id === recordId ? outcome.record : r)));
    setActionFeedback({ ok: true, message: `Flagged ambiguity (${type}) and placed record on hold.` });
  };

  const handleResolveAmbiguity = (recordId, ambId, resNote) => {
    const target = records.find((r) => r.id === recordId);
    const outcome = resolveAmbiguity(target, ambId, resNote, activeRoleId, REFERENCE_DATE);
    if (!outcome.ok) {
      setActionFeedback({ ok: false, message: outcome.error });
      return;
    }
    setRecords((prev) => prev.map((r) => (r.id === recordId ? outcome.record : r)));
    setActionFeedback({ ok: true, message: `Resolved ambiguity ${ambId}.` });
  };

  const handleRollbackDraft = (recordId, targetVersion) => {
    const target = records.find((r) => r.id === recordId);
    const outcome = createRollbackDraft(target, targetVersion, activeRoleId, REFERENCE_DATE);
    if (!outcome.ok) {
      setActionFeedback({ ok: false, message: outcome.error });
      return;
    }
    setRecords((prev) => prev.map((r) => (r.id === recordId ? outcome.record : r)));
    setActionFeedback({
      ok: true,
      message: `Created non-destructive rollback draft ${outcome.record.ruleVersion} from ${targetVersion}.`,
    });
  };

  const handleUpdateConfig = (jurisdictionId, updates) => {
    const outcome = updateJurisdictionConfig(jurisdictionProfiles, jurisdictionId, updates, activeRoleId);
    if (!outcome.ok) {
      setConfigFeedback({
        ok: false,
        message: outcome.error || (outcome.errors || []).join(' '),
      });
      return;
    }
    setJurisdictionProfiles(outcome.profiles);
    setConfigFeedback({
      ok: true,
      message: `Updated ${outcome.updatedProfile.name} configuration locally.`,
    });
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;

    event.preventDefault();
    setActiveTab(TAB_KEYS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <main className={`rtic-root${compactPrint ? ' rtic-compact-print' : ''}`}>
      <a className="rtic-skip-link" href="#rtic-main-workspace">
        Skip to calculator workspace
      </a>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        subtitle={copy.subtitle}
        badgeText={`Schema v${GUIDE_META.schemaVersion} · Ref ${REFERENCE_DATE}`}
        badgeType="accent"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: GUIDE_META.shortTitle },
        ]}
      />

      <section className="rtic-boundary-banner" role="region" aria-label="Scope boundary notice">
        <h2>{copy.boundaryHeading}</h2>
        <p>{copy.boundaryBody}</p>
      </section>

      {isOffline && (
        <div className="rtic-offline-banner" role="status" aria-live="polite">
          {copy.offlineNotice}
        </div>
      )}

      <div className="rtic-toolbar" aria-label="Workspace controls">
        <div className="rtic-toolbar-group">
          <label htmlFor="rtic-role-switcher" style={{ fontWeight: 600, fontSize: '0.88rem' }}>
            {copy.activeRoleLabel}:
          </label>
          <select
            id="rtic-role-switcher"
            className="rtic-select"
            style={{ width: 'auto', minWidth: 210 }}
            value={activeRoleId}
            onChange={(e) => {
              setActiveRoleId(e.target.value);
              setActionFeedback(null);
              setConfigFeedback(null);
            }}
          >
            {ROLES.map((role) => (
              <option key={role.id} value={role.id}>
                {role.shortLabel} — {role.level}
              </option>
            ))}
          </select>
        </div>

        <div className="rtic-toolbar-group">
          <button
            type="button"
            className="rtic-btn"
            onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
          >
            {copy.langSwitch}
          </button>
          <button
            type="button"
            className="rtic-btn"
            onClick={() => setCompactPrint((prev) => !prev)}
          >
            {compactPrint ? copy.exitPrintCompact : copy.printCompact}
          </button>
          <StatusBadge state="verified" label="[LOCAL ONLY]" />
        </div>
      </div>

      <div
        className="rtic-tablist"
        role="tablist"
        aria-label="RTI timeline calculator sections"
      >
        {TAB_KEYS.map((key, idx) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            id={`rtic-tab-${key}`}
            className="rtic-tab"
            aria-selected={activeTab === key}
            tabIndex={activeTab === key ? 0 : -1}
            onClick={() => setActiveTab(key)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {copy.tabs[key]}
          </button>
        ))}
      </div>

      <div id="rtic-main-workspace">
        {viewState === 'loading' && (
          <LoadingState title={copy.states.loadingTitle} message={copy.states.loadingMsg} />
        )}
        {viewState === 'error' && (
          <ErrorState
            title={copy.states.errorTitle}
            message={copy.states.errorMsg}
            onRetry={() => setViewState('ready')}
            retryLabel="Restore local workspace"
          />
        )}
        {viewState === 'ready' && (
          <>
            {activeTab === 'calculator' && (
              <TimelineCalculatorPanel
                inputs={inputs}
                onChangeField={handleChangeField}
                onApplyPreset={handleApplyPreset}
                onExport={handleExport}
                jurisdictionProfiles={jurisdictionProfiles}
                result={result}
                notes={notes}
                onChangeNotes={setNotes}
              />
            )}
            {activeTab === 'governance' && (
              <GovernanceWorkbenchPanel
                records={records}
                selectedRecordId={selectedRecordId}
                onSelectRecord={(id) => {
                  setSelectedRecordId(id);
                  setActionFeedback(null);
                }}
                activeRoleId={activeRoleId}
                onApproveGate={handleApproveGate}
                onTransitionStage={handleTransitionStage}
                onFlagAmbiguity={handleFlagAmbiguity}
                onResolveAmbiguity={handleResolveAmbiguity}
                actionFeedback={actionFeedback}
              />
            )}
            {activeTab === 'versions' && (
              <VersionHistoryPanel
                records={records}
                selectedRecordId={selectedRecordId}
                onSelectRecord={(id) => {
                  setSelectedRecordId(id);
                  setActionFeedback(null);
                }}
                onRollbackDraft={handleRollbackDraft}
                onExport={handleExport}
                actionFeedback={actionFeedback}
              />
            )}
            {activeTab === 'sources' && (
              <JurisdictionAndSourcesPanel
                jurisdictionProfiles={jurisdictionProfiles}
                sources={OFFICIAL_SOURCES}
                onUpdateConfig={handleUpdateConfig}
                configFeedback={configFeedback}
              />
            )}
            {activeTab === 'correction' && <CorrectionReportPanel />}
            {activeTab === 'glossary' && <GlossaryPanel />}
          </>
        )}
      </div>

      <footer className="rtic-consent-bar" aria-label="Local privacy and storage controls">
        <label className="rtic-checkbox-row" htmlFor="rtic-consent-toggle">
          <input
            id="rtic-consent-toggle"
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => handleToggleConsent(e.target.checked)}
          />
          <span>{copy.consentLabel}</span>
        </label>
        <div className="rtic-toolbar-group">
          <button type="button" className="rtic-btn" onClick={handleSaveNow}>
            {copy.saveNow}
          </button>
          <button
            type="button"
            className="rtic-btn rtic-btn--danger"
            onClick={() => handleToggleConsent(false)}
          >
            {copy.purgeNow}
          </button>
        </div>
        {storageNotice && (
          <p style={{ width: '100%', margin: 0, fontSize: '0.88rem' }} role="status">
            {storageNotice}
          </p>
        )}
      </footer>

      <div className="rtic-sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>
    </main>
  );
}
