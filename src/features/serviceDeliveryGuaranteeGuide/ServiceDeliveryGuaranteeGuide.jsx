/**
 * @file ServiceDeliveryGuaranteeGuide.jsx
 * @description Responsive, accessible, jurisdiction-aware workflow for the
 * Government Service Delivery Guarantee Deadline and Compensation Guide (#6949).
 *
 * Reuses repository-standard StandardPageHeader and AsyncStatePanel components.
 * Zero network calls, zero file uploads, consent-gated local storage only.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  APPLICATION_STAGES,
  GUIDE_META,
  JURISDICTION_TIERS,
  OFFICIAL_SOURCES,
  SERVICE_CATEGORIES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildDocumentChecklist,
  buildRedactedSummary,
  estimateNonBindingDeadline,
  getEscalationRoutes,
  getProcessStagesWithProvenance,
  resolveAuthorityPathway,
  validateEnquiryDraft,
} from './engine.js';
import {
  CorrectionReportPanel,
  DocumentPrepPanel,
  EscalationPanel,
  GlossaryPanel,
  ProvenanceBox,
  SourcesPanel,
  StagesAndStatusPanel,
} from './GuidePanels.jsx';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import { getTranslations, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_IDS = [
  'guide',
  'documents',
  'stages',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

function getTabLabel(tabs, tabId) {
  switch (tabId) {
    case 'guide':
      return tabs.guide;
    case 'documents':
      return tabs.documents;
    case 'stages':
      return tabs.stages;
    case 'escalation':
      return tabs.escalation;
    case 'sources':
      return tabs.sources;
    case 'correction':
      return tabs.correction;
    default:
      return tabs.glossary;
  }
}

function triggerDownload(content, filename, mimeType) {
  try {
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
    // Download fallback ignored in restricted headless environments.
  }
}

export default function ServiceDeliveryGuaranteeGuide({
  initialViewState = 'ready',
  initialTab = 'guide',
  initialOffline = false,
} = {}) {
  const [lang, setLang] = useState('en');
  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState(
    TAB_IDS.includes(initialTab) ? initialTab : 'guide',
  );
  const [isOffline, setIsOffline] = useState(() => {
    if (initialOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [stateId, setStateId] = useState('maharashtra');
  const [tierId, setTierId] = useState('state');
  const [serviceCategory, setServiceCategory] = useState('revenue_certificates');
  const [applicationStage, setApplicationStage] = useState('overdue_no_order');
  const [submissionDate, setSubmissionDate] = useState('');
  const [notifiedDays, setNotifiedDays] = useState('');
  const [checkedDocIds, setCheckedDocIds] = useState([]);
  const [serviceNote, setServiceNote] = useState('');
  const [notes, setNotes] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');

  const tabRefs = useRef(new Map());
  const t = getTranslations(lang);

  useEffect(() => {
    const stored = loadGuideState();
    if (stored?.consentGiven && stored?.data) {
      setConsentGiven(true);
      if (stored.data.stateId) setStateId(stored.data.stateId);
      if (stored.data.tierId) setTierId(stored.data.tierId);
      if (stored.data.serviceCategory) setServiceCategory(stored.data.serviceCategory);
      if (stored.data.applicationStage) setApplicationStage(stored.data.applicationStage);
      if (stored.data.submissionDate) setSubmissionDate(stored.data.submissionDate);
      if (stored.data.notifiedDays) setNotifiedDays(String(stored.data.notifiedDays));
      if (Array.isArray(stored.data.checkedDocIds)) setCheckedDocIds(stored.data.checkedDocIds);
      if (stored.data.serviceNote) setServiceNote(stored.data.serviceNote);
      if (stored.data.notes) setNotes(stored.data.notes);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!consentGiven) return;
    const result = saveGuideState(
      {
        stateId,
        tierId,
        serviceCategory,
        applicationStage,
        submissionDate,
        notifiedDays,
        checkedDocIds,
        serviceNote,
        notes,
      },
      { consentGiven: true },
    );
    if (result.saved) {
      setStorageNotice(
        result.redactedFields.length > 0
          ? `Saved locally (${result.storageMode}) after redacting: ${result.redactedFields.join(', ')}.`
          : `Saved locally (${result.storageMode}) — never sent to any server.`,
      );
    }
  }, [
    consentGiven,
    stateId,
    tierId,
    serviceCategory,
    applicationStage,
    submissionDate,
    notifiedDays,
    checkedDocIds,
    serviceNote,
    notes,
  ]);

  const pathway = useMemo(
    () =>
      resolveAuthorityPathway({
        stateId,
        tierId,
        serviceCategory,
        applicationStage,
      }),
    [stateId, tierId, serviceCategory, applicationStage],
  );

  const deadlineEstimate = useMemo(
    () =>
      estimateNonBindingDeadline({
        submissionDate,
        notifiedDays,
      }),
    [submissionDate, notifiedDays],
  );

  const checklist = useMemo(
    () => buildDocumentChecklist(applicationStage),
    [applicationStage],
  );

  const stagesWithProvenance = useMemo(
    () => getProcessStagesWithProvenance(pathway),
    [pathway],
  );

  const escalationRoutes = useMemo(
    () => getEscalationRoutes(pathway),
    [pathway],
  );

  const draftValidation = useMemo(
    () => validateEnquiryDraft({ serviceNote, notes }),
    [serviceNote, notes],
  );

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    if (nextIndex < 0) return;

    event.preventDefault();
    const nextTabId = TAB_IDS.at(nextIndex);
    setActiveTab(nextTabId);
    const btn = tabRefs.current.get(nextTabId);
    if (btn && typeof btn.focus === 'function') btn.focus();
  }

  function handleToggleDoc(docId) {
    setCheckedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId],
    );
  }

  function handleConsentToggle(checked) {
    setConsentGiven(checked);
    if (!checked) {
      clearGuideState();
      setStorageNotice('Local storage cleared and consent withdrawn.');
    }
  }

  function handleClearAllLocal() {
    clearGuideState();
    setConsentGiven(false);
    setCheckedDocIds([]);
    setServiceNote('');
    setNotes('');
    setSubmissionDate('');
    setNotifiedDays('');
    setStorageNotice('All local notes cleared and consent withdrawn.');
  }

  function handleExportTxt() {
    const { text } = buildRedactedSummary({
      pathway,
      checklist,
      checkedDocIds,
      deadlineEstimate,
      serviceNote,
      notes,
    });
    triggerDownload(
      text,
      'service-delivery-guarantee-guide-redacted.txt',
      'text/plain;charset=utf-8',
    );
  }

  function handleExportJson() {
    const { json } = buildRedactedSummary({
      pathway,
      checklist,
      checkedDocIds,
      deadlineEstimate,
      serviceNote,
      notes,
    });
    triggerDownload(
      json,
      'service-delivery-guarantee-guide-redacted.json',
      'application/json;charset=utf-8',
    );
  }

  function renderMainContent() {
    if (viewState === 'loading') {
      return (
        <LoadingState
          title="Loading service delivery guide"
          message="Preparing local jurisdiction rules and source freshness metadata..."
        />
      );
    }

    if (viewState === 'empty') {
      return (
        <EmptyState
          title="No local rules selected"
          message="Select a jurisdiction profile to view authorities, deadlines, and safe escalation steps."
          actionLabel="Load default guidance"
          onAction={() => setViewState('ready')}
        />
      );
    }

    if (viewState === 'error') {
      return (
        <ErrorState
          title="Unable to display local view"
          message="A simulated or temporary state prevented rendering the guide panel. Your notes were not sent anywhere."
          errorCode="GUIDE_STATE_ERR"
          onRetry={() => setViewState('ready')}
          retryLabel="Restore guide"
        />
      );
    }

    return (
      <>
        <div className="sdg-tablist" role="tablist" aria-label="Guide sections">
          {TAB_IDS.map((tabId, index) => (
            <button
              key={tabId}
              id={`sdg-tab-${tabId}`}
              ref={(el) => {
                if (el) tabRefs.current.set(tabId, el);
              }}
              type="button"
              role="tab"
              aria-selected={activeTab === tabId}
              aria-controls={`sdg-panel-${tabId}`}
              tabIndex={activeTab === tabId ? 0 : -1}
              className="sdg-tab"
              onClick={() => setActiveTab(tabId)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {getTabLabel(t.tabs, tabId)}
            </button>
          ))}
        </div>

        <div
          id={`sdg-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`sdg-tab-${activeTab}`}
        >
          {activeTab === 'guide' && (
            <section className="sdg-panel" aria-labelledby="sdg-guide-heading">
              <h2 id="sdg-guide-heading">Guided Decision Flow</h2>
              <p>
                Choose your jurisdiction, government tier, service type, and current application
                stage to see the responsible authority, deadline rule type, compensation
                distinction, and source freshness metadata.
              </p>

              <div className="sdg-grid sdg-grid--two">
                <div className="sdg-field">
                  <label htmlFor="sdg-state-select">State / UT or Central framework</label>
                  <select
                    id="sdg-state-select"
                    className="sdg-select"
                    value={stateId}
                    onChange={(e) => setStateId(e.target.value)}
                  >
                    {STATE_PROFILES.map((profile) => (
                      <option key={profile.id} value={profile.id}>
                        {profile.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sdg-field">
                  <label htmlFor="sdg-tier-select">Government delivery tier</label>
                  <select
                    id="sdg-tier-select"
                    className="sdg-select"
                    value={tierId}
                    onChange={(e) => setTierId(e.target.value)}
                  >
                    {JURISDICTION_TIERS.map((tier) => (
                      <option key={tier.id} value={tier.id}>
                        {tier.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sdg-field">
                  <label htmlFor="sdg-service-select">Service category</label>
                  <select
                    id="sdg-service-select"
                    className="sdg-select"
                    value={serviceCategory}
                    onChange={(e) => setServiceCategory(e.target.value)}
                  >
                    {SERVICE_CATEGORIES.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sdg-field">
                  <label htmlFor="sdg-stage-select">Current application stage</label>
                  <select
                    id="sdg-stage-select"
                    className="sdg-select"
                    value={applicationStage}
                    onChange={(e) => setApplicationStage(e.target.value)}
                  >
                    {APPLICATION_STAGES.map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stage.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="sdg-card sdg-card--selected" style={{ marginTop: '1rem' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  <span className="sdg-badge">{pathway.guaranteeStatusLabel}</span>
                  <span className="sdg-badge">{pathway.tier.shortLabel}</span>
                  <span className="sdg-badge">{pathway.stage.guidanceTag}</span>
                </div>
                <h3 style={{ margin: '0.5rem 0 0.25rem' }}>{pathway.profile.statuteName}</h3>
                <p style={{ margin: '0 0 0.4rem' }}>
                  <strong>Framework type:</strong> {pathway.tier.frameworkType}
                </p>
                <p style={{ margin: '0 0 0.4rem' }}>
                  <strong>Day-counting note:</strong> {pathway.profile.dayCountingRule}
                </p>
                <p style={{ margin: '0 0 0.4rem' }}>
                  <strong>Penalty &amp; compensation note:</strong> {pathway.compensationNotice}
                </p>
                <p style={{ margin: 0 }}>
                  <strong>Current stage guidance:</strong> {pathway.stage.summary}
                </p>
              </div>

              {pathway.uncertaintyFlags.length > 0 && (
                <div className="sdg-banner sdg-banner--warning" role="status" style={{ marginTop: '1rem' }}>
                  <strong>Data limits &amp; things to verify:</strong>
                  <ul className="sdg-list">
                    {pathway.uncertaintyFlags.map((flag) => (
                      <li key={flag}>{flag}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="sdg-card" style={{ marginTop: '1rem' }}>
                <h3 style={{ margin: '0 0 0.35rem' }}>Non-Binding Calendar-Day Estimate Helper</h3>
                <p className="sdg-muted" style={{ margin: '0 0 0.75rem' }}>
                  Optional check using plain calendar days only. Public holidays, working-day
                  calendars, and deficiency pauses are NOT calculated here.
                </p>
                <div className="sdg-grid sdg-grid--two">
                  <div className="sdg-field">
                    <label htmlFor="sdg-sub-date">Submission date (YYYY-MM-DD)</label>
                    <input
                      id="sdg-sub-date"
                      className="sdg-input"
                      type="date"
                      value={submissionDate}
                      onChange={(e) => setSubmissionDate(e.target.value)}
                    />
                  </div>
                  <div className="sdg-field">
                    <label htmlFor="sdg-notified-days">Notified day count from official slip</label>
                    <input
                      id="sdg-notified-days"
                      className="sdg-input"
                      type="number"
                      min="1"
                      max="365"
                      value={notifiedDays}
                      onChange={(e) => setNotifiedDays(e.target.value)}
                      placeholder="e.g., 15"
                    />
                  </div>
                </div>
                <div role="status" aria-live="polite" style={{ marginTop: '0.75rem' }}>
                  {deadlineEstimate.status === 'estimated' ? (
                    <p style={{ margin: 0 }}>
                      <strong>Calendar estimate:</strong> {deadlineEstimate.estimatedCalendarDate}{' '}
                      ({deadlineEstimate.phase === 'past_calendar_estimate'
                        ? `${deadlineEstimate.daysPastEstimate} calendar day(s) past estimate as of ${GUIDE_META.referenceDate}`
                        : `within estimate as of ${GUIDE_META.referenceDate}`}
                      ). <em>{deadlineEstimate.disclaimer}</em>
                    </p>
                  ) : (
                    <p className="sdg-muted" style={{ margin: 0 }}>
                      {deadlineEstimate.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="sdg-grid sdg-grid--four" style={{ marginTop: '1rem' }}>
                {JURISDICTION_TIERS.map((tier) => (
                  <div
                    key={tier.id}
                    className={`sdg-card ${tier.id === tierId ? 'sdg-card--selected' : ''}`}
                  >
                    <strong>{tier.shortLabel}</strong>
                    <p className="sdg-muted" style={{ margin: '0.3rem 0 0' }}>
                      {tier.statutoryGuarantee}
                    </p>
                  </div>
                ))}
              </div>

              <ProvenanceBox provenance={pathway.provenance} />
            </section>
          )}

          {activeTab === 'documents' && (
            <DocumentPrepPanel
              checklist={checklist}
              checkedDocIds={checkedDocIds}
              onToggleDoc={handleToggleDoc}
              serviceNote={serviceNote}
              onServiceNoteChange={setServiceNote}
              notes={notes}
              onNotesChange={setNotes}
              draftIssues={draftValidation.issues}
              pathway={pathway}
            />
          )}

          {activeTab === 'stages' && (
            <StagesAndStatusPanel stages={stagesWithProvenance} pathway={pathway} />
          )}

          {activeTab === 'escalation' && (
            <EscalationPanel routes={escalationRoutes} pathway={pathway} />
          )}

          {activeTab === 'sources' && <SourcesPanel sources={OFFICIAL_SOURCES} />}

          {activeTab === 'correction' && <CorrectionReportPanel />}

          {activeTab === 'glossary' && <GlossaryPanel />}
        </div>

        <section className="sdg-panel sdg-no-print" aria-label="Local privacy and export controls">
          <div className="sdg-consent-box">
            <input
              id="sdg-consent-checkbox"
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => handleConsentToggle(e.target.checked)}
            />
            <div>
              <label htmlFor="sdg-consent-checkbox">
                <strong>{t.consentLabel}</strong>
              </label>
              <p className="sdg-muted" style={{ margin: '0.2rem 0 0' }}>
                {t.consentHint}
              </p>
              {storageNotice && (
                <p className="sdg-muted" role="status" aria-live="polite" style={{ margin: '0.25rem 0 0' }}>
                  {storageNotice}
                </p>
              )}
            </div>
          </div>

          <div className="sdg-actions">
            <button
              type="button"
              className="sdg-btn sdg-btn--secondary"
              onClick={() => {
                if (typeof window !== 'undefined' && typeof window.print === 'function') {
                  window.print();
                }
              }}
            >
              {t.printBtn}
            </button>
            <button
              type="button"
              className="sdg-btn sdg-btn--secondary"
              onClick={handleExportTxt}
            >
              {t.exportTxtBtn}
            </button>
            <button
              type="button"
              className="sdg-btn sdg-btn--secondary"
              onClick={handleExportJson}
            >
              {t.exportJsonBtn}
            </button>
            <button
              type="button"
              className="sdg-btn sdg-btn--danger"
              onClick={handleClearAllLocal}
            >
              {t.clearDataBtn}
            </button>
          </div>
        </section>
      </>
    );
  }

  return (
    <main className="sdg-root">
      <StandardPageHeader
        eyebrow={t.eyebrow}
        title={t.title}
        subtitle={t.subtitle}
        badgeText={t.badgeText}
        badgeType="accent"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Service Delivery Guarantee Guide' },
        ]}
      />

      <div className="sdg-banner sdg-banner--scope" role="note">
        <strong>{t.scopeBoundaryLabel}:</strong> {t.scopeBoundaryNote}
      </div>

      {isOffline && (
        <div className="sdg-banner sdg-banner--offline" role="status" aria-live="polite">
          {t.offlineBanner}
        </div>
      )}

      <div className="sdg-toolbar sdg-no-print">
        <div className="sdg-toolbar-group">
          <label htmlFor="sdg-lang-select" className="sdg-label-inline">
            Language
          </label>
          <select
            id="sdg-lang-select"
            className="sdg-select"
            style={{ width: 'auto' }}
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sdg-toolbar-group">
          <label htmlFor="sdg-view-state" className="sdg-label-inline">
            Preview UI state
          </label>
          <select
            id="sdg-view-state"
            className="sdg-select"
            style={{ width: 'auto' }}
            value={viewState}
            onChange={(e) => setViewState(e.target.value)}
          >
            <option value="ready">Ready</option>
            <option value="loading">Loading</option>
            <option value="empty">Empty</option>
            <option value="error">Error</option>
          </select>
        </div>
      </div>

      {renderMainContent()}
    </main>
  );
}
