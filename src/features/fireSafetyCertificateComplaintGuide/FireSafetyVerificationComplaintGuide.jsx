/**
 * Fire Safety Certificate Verification and Building Inspection Complaint Guide (#6960)
 *
 * Conflict-free /learn route workspace:
 *   /learn/fire-safety-certificate-verification-complaint-guide
 *
 * Information and navigation aid only — NOT a government service, legal determination,
 * emergency dispatch system, or guarantee of outcome.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import { EMERGENCY_NUMBERS } from './catalog.js';
import {
  buildDocumentChecklist,
  buildEscalationLadder,
  buildRedactedSummaryExport,
  resolveAuthorityPathway,
  resolveProcessStages,
  validateObservationNotes,
} from './engine.js';
import {
  AuthorityPanel,
  CorrectionReportPanel,
  DocumentPrepPanel,
  EscalationPanel,
  GlossaryPanel,
  SourcesPanel,
  StagesStatusPanel,
} from './GuidePanels.jsx';
import { loadLocalDraft, purgeLocalDraft, saveLocalDraft } from './storage.js';
import { getTranslations } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'documents',
  'stages',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

const DEFAULT_SELECTIONS = {
  jurisdictionId: 'delhi_nct',
  goalId: 'verify_certificate',
  roleId: 'resident_occupant',
  buildingCategoryId: 'residential_high_rise',
  recordStateId: 'unknown',
};

function triggerTextDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function FireSafetyVerificationComplaintGuide() {
  const initialDraft = useMemo(() => loadLocalDraft(), []);
  const [locale, setLocale] = useState('en');
  const [activeTab, setActiveTab] = useState('route');
  const [viewState, setViewState] = useState('ready');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );
  const [consented, setConsented] = useState(() => initialDraft.consented === true);
  const [selections, setSelections] = useState(() => ({
    ...DEFAULT_SELECTIONS,
    ...(initialDraft.data?.selections || {}),
  }));
  const [checkedIds, setCheckedIds] = useState(() =>
    Array.isArray(initialDraft.data?.checkedIds) ? initialDraft.data.checkedIds : [],
  );
  const [notes, setNotes] = useState(() =>
    typeof initialDraft.data?.notes === 'string' ? initialDraft.data.notes : '',
  );
  const [announcement, setAnnouncement] = useState('');

  const tabRefs = useRef([]);
  const t = getTranslations(locale);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setAnnouncement('Connection restored. External official government links are available.');
    };
    const handleOffline = () => {
      setIsOnline(false);
      setAnnouncement('You are offline. Local reference guidance remains available.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const persistIfConsented = (nextSelections, nextCheckedIds, nextNotes, nextConsent = consented) => {
    if (!nextConsent) return;
    saveLocalDraft(
      {
        selections: nextSelections,
        checkedIds: nextCheckedIds,
        notes: nextNotes,
      },
      { consented: true },
    );
  };

  const handleSelectionChange = (patch) => {
    const next = { ...selections, ...patch };
    setSelections(next);
    persistIfConsented(next, checkedIds, notes);
  };

  const handleToggleChecklistItem = (itemId) => {
    const next = checkedIds.includes(itemId)
      ? checkedIds.filter((id) => id !== itemId)
      : [...checkedIds, itemId];
    setCheckedIds(next);
    persistIfConsented(selections, next, notes);
  };

  const handleNotesChange = (value) => {
    setNotes(value);
    persistIfConsented(selections, checkedIds, value);
  };

  const handleConsentToggle = (event) => {
    const nextConsent = event.target.checked;
    setConsented(nextConsent);
    if (nextConsent) {
      saveLocalDraft({ selections, checkedIds, notes }, { consented: true });
      setAnnouncement('Opt-in local draft saving enabled. Sensitive fields are automatically redacted.');
    } else {
      purgeLocalDraft();
      setAnnouncement('Local draft storage consent withdrawn and saved data purged.');
    }
  };

  const handlePurgeDraft = () => {
    purgeLocalDraft();
    setConsented(false);
    setCheckedIds([]);
    setNotes('');
    setSelections(DEFAULT_SELECTIONS);
    setAnnouncement('All local draft data purged and consent withdrawn.');
  };

  const handleExport = (format) => {
    const content = buildRedactedSummaryExport(
      { ...selections, checkedIds, notes },
      format,
    );
    triggerTextDownload(
      `fire-safety-guide-summary.${format}`,
      content,
      format === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8',
    );
    setAnnouncement(`Downloaded redacted summary (.${format}).`);
  };

  const handleTabKeyDown = (event, idx) => {
    let targetIdx = null;
    if (event.key === 'ArrowRight') targetIdx = (idx + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') targetIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') targetIdx = 0;
    else if (event.key === 'End') targetIdx = TAB_KEYS.length - 1;
    if (targetIdx === null) return;
    event.preventDefault();
    const nextKey = TAB_KEYS[targetIdx];
    setActiveTab(nextKey);
    tabRefs.current[targetIdx]?.focus();
  };

  const pathway = useMemo(() => resolveAuthorityPathway(selections), [selections]);
  const checklist = useMemo(
    () =>
      buildDocumentChecklist({
        goalId: selections.goalId,
        jurisdictionId: selections.jurisdictionId,
      }),
    [selections.goalId, selections.jurisdictionId],
  );
  const stages = useMemo(
    () => resolveProcessStages(selections.jurisdictionId),
    [selections.jurisdictionId],
  );
  const escalationLadder = useMemo(
    () => buildEscalationLadder(selections.jurisdictionId),
    [selections.jurisdictionId],
  );
  const observationCheck = useMemo(() => validateObservationNotes(notes), [notes]);

  return (
    <div className="fsc-page">
      <a href="#fsc-workspace" className="fsc-skip">{t.skipLink}</a>

      <StandardPageHeader
        align="left"
        eyebrow={t.eyebrow}
        badgeText={t.scopeBadge}
        badgeType="warning"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Fire Safety Verification & Complaint Guide' },
        ]}
        title={t.title}
        subtitle={t.subtitle}
      >
        <div className="fsc-toolbar">
          <label className="fsc-toolbar__item">
            <span>{t.languageLabel}</span>
            <select value={locale} onChange={(e) => setLocale(e.target.value)}>
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </label>
          <label className="fsc-toolbar__item">
            <span>{t.previewStateLabel}</span>
            <select value={viewState} onChange={(e) => setViewState(e.target.value)}>
              <option value="ready">Ready</option>
              <option value="loading">Loading</option>
              <option value="empty">Empty</option>
              <option value="error">Error</option>
            </select>
          </label>
        </div>
      </StandardPageHeader>

      <div className="fsc-emergency" role="alert">
        <strong>{t.emergencyTitle}</strong>
        <p>{t.emergencyBody}</p>
        <ul className="fsc-emergency__nums">
          {EMERGENCY_NUMBERS.map((num) => (
            <li key={num.code}><strong>{num.code}</strong> — {num.label}</li>
          ))}
        </ul>
      </div>

      <div className="fsc-scope-banner" role="note">
        <strong>[SCOPE BOUNDARY]</strong> {t.scopeNotice}
      </div>

      {!isOnline && (
        <div className="fsc-offline-banner" role="status" aria-live="polite">
          <strong>[OFFLINE]</strong> {t.offlineBanner}
        </div>
      )}

      <div className="fsc-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <main id="fsc-workspace">
        {viewState === 'loading' && (
          <LoadingState
            title="Loading fire safety guide"
            message="Preparing jurisdiction rules, process stages, and official source provenance..."
          />
        )}

        {viewState === 'empty' && (
          <EmptyState
            title="No jurisdiction data loaded"
            message="This empty-state preview simulates an uncatalogued or cleared workspace. Return to the guided view to browse central, state, district, and local-body routes."
            actionLabel="Restore guided view"
            onAction={() => setViewState('ready')}
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to load reference dataset"
            errorCode="REF_PREVIEW"
            message="Simulated load error preview. In offline or degraded conditions, contact your District Fire Office directly or retry."
            onRetry={() => setViewState('ready')}
            retryLabel="Return to guide"
          />
        )}

        {viewState === 'ready' && (
          <>
            <div role="tablist" aria-label="Fire safety guide sections" className="fsc-tablist">
              {TAB_KEYS.map((key, idx) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => { tabRefs.current[idx] = el; }}
                    id={`fsc-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`fsc-panel-${key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`fsc-tab${selected ? ' fsc-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {t.tabs[key]}
                  </button>
                );
              })}
            </div>

            <div
              id={`fsc-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`fsc-tab-${activeTab}`}
              className="fsc-tabpanel"
            >
              {activeTab === 'route' && (
                <AuthorityPanel
                  selections={selections}
                  onChange={handleSelectionChange}
                  pathway={pathway}
                />
              )}
              {activeTab === 'documents' && (
                <DocumentPrepPanel
                  checklist={checklist}
                  checkedIds={checkedIds}
                  onToggleItem={handleToggleChecklistItem}
                  notes={notes}
                  onNotesChange={handleNotesChange}
                  observationCheck={observationCheck}
                  provenance={pathway.provenance}
                />
              )}
              {activeTab === 'stages' && (
                <StagesStatusPanel
                  stages={stages}
                  matchedStatus={pathway.matchedStatus}
                  provenance={pathway.provenance}
                />
              )}
              {activeTab === 'escalation' && (
                <EscalationPanel
                  ladder={escalationLadder}
                  provenance={pathway.provenance}
                />
              )}
              {activeTab === 'sources' && <SourcesPanel />}
              {activeTab === 'correction' && (
                <CorrectionReportPanel onAnnounce={setAnnouncement} />
              )}
              {activeTab === 'glossary' && <GlossaryPanel />}
            </div>

            <section className="fsc-card fsc-privacy-bar" aria-labelledby="fsc-privacy-heading">
              <h2 id="fsc-privacy-heading">{t.consentTitle}</h2>
              <p className="fsc-muted">{t.consentBody}</p>
              <label className="fsc-checklist__label">
                <input
                  type="checkbox"
                  checked={consented}
                  onChange={handleConsentToggle}
                />
                <span>{t.consentCheckbox}</span>
              </label>
              <div className="fsc-action-row">
                <button
                  type="button"
                  className="fsc-btn"
                  onClick={() => handleExport('txt')}
                >
                  {t.exportTxtButton}
                </button>
                <button
                  type="button"
                  className="fsc-btn"
                  onClick={() => handleExport('json')}
                >
                  {t.exportJsonButton}
                </button>
                <button
                  type="button"
                  className="fsc-btn fsc-btn--danger"
                  onClick={handlePurgeDraft}
                >
                  {t.clearDraftButton}
                </button>
              </div>
              <p className="fsc-muted"><small>{t.noTransmissionNote}</small></p>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
