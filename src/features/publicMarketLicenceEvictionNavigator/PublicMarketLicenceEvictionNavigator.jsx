/**
 * @file PublicMarketLicenceEvictionNavigator.jsx
 * @description Responsive, accessible, jurisdiction-aware civic-service workflow
 * for Public Market Licence Renewal and Eviction Grievance Navigator (#7333).
 * Independent informational platform — never submits, pays, or guarantees outcomes.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  GUIDE_META,
  ISSUE_TYPES,
  JURISDICTION_PROFILES,
  MARKET_TYPES,
  NOTICE_TYPES,
} from './catalog.js';
import {
  assessFeeDispute,
  buildDocumentChecklist,
  buildEscalationLadder,
  buildExportJson,
  buildExportText,
  calculateNoticeTimeline,
  resolveMarketPathway,
  validateDraftPrivacy,
} from './engine.js';
import {
  CorrectionReportPanel,
  DocumentChecklistPanel,
  EscalationPanel,
  FeeAndAllotmentPanel,
  GlossaryPanel,
  NoticeAndTimelinePanel,
  ProvenanceBox,
  SourcesPanel,
} from './NavigatorPanels.jsx';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import { getCopy, SUPPORTED_LANGUAGES } from './translations.js';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'docs',
  'notice',
  'fees',
  'escalation',
  'sources',
  'correction',
  'glossary',
];

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function PublicMarketLicenceEvictionNavigator({
  initialViewState = 'ready',
  asOfDate = GUIDE_META.catalogUpdatedAt,
} = {}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('route');
  const [viewState, setViewState] = useState(initialViewState);
  const [jurisdictionId, setJurisdictionId] = useState('national_framework');
  const [marketTypeId, setMarketTypeId] = useState('municipal_retail');
  const [issueTypeId, setIssueTypeId] = useState('licence_renewal');
  const [noticeTypeId, setNoticeTypeId] = useState('none');
  const [noticeDate, setNoticeDate] = useState('');
  const [responseDeadlineDate, setResponseDeadlineDate] = useState('');
  const [previousFee, setPreviousFee] = useState('');
  const [demandedFee, setDemandedFee] = useState('');
  const [hasCircularCitation, setHasCircularCitation] = useState('unknown');
  const [notes, setNotes] = useState('');
  const [checkedDocIds, setCheckedDocIds] = useState([]);
  const [consentGiven, setConsentGiven] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const tabRefs = useRef([]);
  const copy = getCopy(lang);

  useEffect(() => {
    const saved = loadNavigatorState();
    if (!saved) return;
    if (saved.jurisdictionId) setJurisdictionId(saved.jurisdictionId);
    if (saved.marketTypeId) setMarketTypeId(saved.marketTypeId);
    if (saved.issueTypeId) setIssueTypeId(saved.issueTypeId);
    if (saved.noticeTypeId) setNoticeTypeId(saved.noticeTypeId);
    if (typeof saved.noticeDate === 'string') setNoticeDate(saved.noticeDate);
    if (typeof saved.responseDeadlineDate === 'string') {
      setResponseDeadlineDate(saved.responseDeadlineDate);
    }
    if (typeof saved.previousFee === 'string') setPreviousFee(saved.previousFee);
    if (typeof saved.demandedFee === 'string') setDemandedFee(saved.demandedFee);
    if (typeof saved.hasCircularCitation === 'string') {
      setHasCircularCitation(saved.hasCircularCitation);
    }
    if (typeof saved.notes === 'string') setNotes(saved.notes);
    if (Array.isArray(saved.checkedDocIds)) setCheckedDocIds(saved.checkedDocIds);
    setConsentGiven(true);
  }, []);

  const pathway = useMemo(
    () =>
      resolveMarketPathway({
        jurisdictionId,
        marketTypeId,
        issueTypeId,
        noticeTypeId,
        asOfDate,
      }),
    [jurisdictionId, marketTypeId, issueTypeId, noticeTypeId, asOfDate]
  );

  const checklist = useMemo(
    () => buildDocumentChecklist({ marketTypeId, issueTypeId, checkedDocIds }),
    [marketTypeId, issueTypeId, checkedDocIds]
  );

  const timeline = useMemo(
    () =>
      calculateNoticeTimeline({
        noticeDate,
        responseDeadlineDate,
        noticeTypeId,
        asOfDate,
      }),
    [noticeDate, responseDeadlineDate, noticeTypeId, asOfDate]
  );

  const feeAssessment = useMemo(
    () =>
      assessFeeDispute({
        previousFee,
        demandedFee,
        hasCircularCitation,
        jurisdictionId,
      }),
    [previousFee, demandedFee, hasCircularCitation, jurisdictionId]
  );

  const ladder = useMemo(
    () => buildEscalationLadder({ marketTypeId, jurisdictionId }),
    [marketTypeId, jurisdictionId]
  );

  const privacyCheck = useMemo(() => validateDraftPrivacy({ notes }), [notes]);

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    } else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;

    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleToggleDoc = (docId) => {
    setCheckedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleSaveDraft = () => {
    setErrorMessage('');
    setStatusMessage('');
    const result = saveNavigatorState(
      {
        jurisdictionId,
        marketTypeId,
        issueTypeId,
        noticeTypeId,
        noticeDate,
        responseDeadlineDate,
        previousFee,
        demandedFee,
        hasCircularCitation,
        notes,
        checkedDocIds,
      },
      { consentGiven }
    );
    if (!result.saved) {
      setErrorMessage('Please tick the local-storage consent box before saving a draft.');
      return;
    }
    const redactedNote =
      result.redactedFields.length > 0
        ? ` Sensitive content was automatically redacted from: ${result.redactedFields.join(', ')}.`
        : '';
    setStatusMessage(
      `Draft saved locally (${result.storageMode} only — nothing sent online).${redactedNote}`
    );
  };

  const handleClearDraft = () => {
    clearNavigatorState();
    setCheckedDocIds([]);
    setNoticeDate('');
    setResponseDeadlineDate('');
    setPreviousFee('');
    setDemandedFee('');
    setHasCircularCitation('unknown');
    setNotes('');
    setConsentGiven(false);
    setErrorMessage('');
    setStatusMessage('Saved local draft cleared from this browser.');
  };

  const handleExportTxt = () => {
    const text = buildExportText({
      pathway,
      checklist,
      noticeTimeline: timeline,
      feeAssessment,
      notes,
    });
    downloadTextFile('market-licence-grievance-summary.txt', text, 'text/plain;charset=utf-8');
    setStatusMessage('Downloaded privacy-redacted text summary.');
  };

  const handleExportJson = () => {
    const payload = buildExportJson({
      pathway,
      checklist,
      noticeTimeline: timeline,
      feeAssessment,
      notes,
    });
    downloadTextFile(
      'market-licence-grievance-summary.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    setStatusMessage('Downloaded privacy-redacted JSON summary.');
  };

  return (
    <div className="pmn-shell">
      <a className="pmn-skip-link" href="#pmn-main-content">
        {copy.skipLink}
      </a>
      <div className="pmn-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.disclaimerLabel}
          badgeType="warning"
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Public Market Licence & Eviction Navigator' },
          ]}
        >
          <div className="pmn-header-controls">
            <label className="pmn-inline-label" htmlFor="pmn-lang-select">
              {copy.languageLabel}
            </label>
            <select
              id="pmn-lang-select"
              className="pmn-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </StandardPageHeader>

        <div className="pmn-disclaimer" role="note">
          <strong>{copy.disclaimerLabel}:</strong> {GUIDE_META.disclaimer}{' '}
          <strong>{copy.statusNotLive}</strong>
        </div>

        <main id="pmn-main-content">
          {viewState === 'loading' && (
            <LoadingState
              title={copy.states.loadingTitle}
              message={copy.states.loadingMessage}
            />
          )}

          {viewState === 'empty' && (
            <EmptyState
              title={copy.states.emptyTitle}
              message={copy.states.emptyMessage}
              actionLabel="Restore Navigator"
              onAction={() => setViewState('ready')}
            />
          )}

          {viewState === 'error' && (
            <ErrorState
              title={copy.states.errorTitle}
              message={copy.states.errorMessage}
              onRetry={() => setViewState('ready')}
              retryLabel="Try Again"
            />
          )}

          {viewState === 'ready' && (
            <>
              <section className="pmn-panel" aria-labelledby="pmn-context-heading">
                <h2 id="pmn-context-heading" className="pmn-panel__title">
                  1. Select Your Jurisdiction, Market Type &amp; Issue
                </h2>
                <div className="pmn-grid" style={{ marginTop: '0.75rem' }}>
                  <div className="pmn-field">
                    <label htmlFor="pmn-jurisdiction">{copy.controls.jurisdiction}</label>
                    <select
                      id="pmn-jurisdiction"
                      className="pmn-select"
                      value={jurisdictionId}
                      onChange={(e) => setJurisdictionId(e.target.value)}
                    >
                      {JURISDICTION_PROFILES.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.label} [{j.coverageStatus.toUpperCase()}]
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pmn-field">
                    <label htmlFor="pmn-market-type">{copy.controls.marketType}</label>
                    <select
                      id="pmn-market-type"
                      className="pmn-select"
                      value={marketTypeId}
                      onChange={(e) => setMarketTypeId(e.target.value)}
                    >
                      {MARKET_TYPES.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pmn-field">
                    <label htmlFor="pmn-issue-type">{copy.controls.issueType}</label>
                    <select
                      id="pmn-issue-type"
                      className="pmn-select"
                      value={issueTypeId}
                      onChange={(e) => setIssueTypeId(e.target.value)}
                    >
                      {ISSUE_TYPES.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pmn-field">
                    <label htmlFor="pmn-notice-type">{copy.controls.noticeType}</label>
                    <select
                      id="pmn-notice-type"
                      className="pmn-select"
                      value={noticeTypeId}
                      onChange={(e) => setNoticeTypeId(e.target.value)}
                    >
                      {NOTICE_TYPES.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </section>

              <div className="pmn-tablist" role="tablist" aria-label="Navigator sections">
                {TAB_KEYS.map((key, index) => {
                  const selected = activeTab === key;
                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      id={`pmn-tab-${key}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`pmn-tabpanel-${key}`}
                      tabIndex={selected ? 0 : -1}
                      className={`pmn-tab${selected ? ' pmn-tab--active' : ''}`}
                      onClick={() => setActiveTab(key)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                    >
                      {copy.tabs[key]}
                    </button>
                  );
                })}
              </div>

              <div
                id={`pmn-tabpanel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`pmn-tab-${activeTab}`}
              >
                {activeTab === 'route' && (
                  <section className="pmn-panel" aria-labelledby="pmn-route-heading">
                    <div className="pmn-panel__header">
                      <h2 id="pmn-route-heading" className="pmn-panel__title">
                        Jurisdiction-Aware Routing &amp; Follow-Up Plan
                      </h2>
                      <span
                        className={`pmn-badge pmn-badge--${pathway.jurisdiction.coverageStatus}`}
                      >
                        [{pathway.jurisdiction.coverageStatus.toUpperCase()}]
                      </span>
                    </div>

                    <p>
                      <strong>Likely Authority:</strong> {pathway.primaryAuthority}
                    </p>
                    <p>
                      <strong>Jurisdiction Summary:</strong> {pathway.jurisdiction.summary}
                    </p>
                    <p>
                      <strong>Market-Specific Rule:</strong> {pathway.marketType.ruleNote}
                    </p>
                    <p>
                      <strong>Renewal Window Note:</strong> {pathway.marketType.renewalWindowNote}
                    </p>
                    <p>
                      <strong>Eviction / Notice Safeguard:</strong>{' '}
                      {pathway.marketType.evictionProtectionNote}
                    </p>

                    {pathway.warnings.length > 0 && (
                      <div className="pmn-alert pmn-alert--warning" role="alert">
                        <strong>Data Gaps &amp; Important Warnings</strong>
                        <ul>
                          {pathway.warnings.map((w) => (
                            <li key={w}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <h3>Clear Follow-Up Steps</h3>
                    <ol>
                      {pathway.nextSteps.map((step) => (
                        <li key={step} style={{ marginBottom: '0.45rem' }}>
                          {step}
                        </li>
                      ))}
                    </ol>

                    <div className="pmn-field" style={{ marginTop: '1rem' }}>
                      <label htmlFor="pmn-notes">
                        Optional private preparation notes (redacted before save/export)
                      </label>
                      <textarea
                        id="pmn-notes"
                        rows={3}
                        className="pmn-textarea"
                        placeholder="Record general questions to ask the Market Officer. Do NOT enter Aadhaar, PAN, phone, stall ID, or names."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                      {!privacyCheck.clean && (
                        <div className="pmn-alert pmn-alert--warning" role="alert">
                          Sensitive information detected (
                          {privacyCheck.flaggedFields.map((f) => f.categories.join(', ')).join('; ')}
                          ). Remove personal identifiers; they will be automatically redacted on save
                          or export.
                        </div>
                      )}
                    </div>

                    <div className="pmn-consent-box">
                      <label className="pmn-check-label" htmlFor="pmn-consent-save">
                        <input
                          id="pmn-consent-save"
                          type="checkbox"
                          className="pmn-checkbox"
                          checked={consentGiven}
                          onChange={(e) => setConsentGiven(e.target.checked)}
                        />
                        <span>{copy.controls.consentSave}</span>
                      </label>
                      <div className="pmn-actions">
                        <button type="button" className="pmn-btn" onClick={handleSaveDraft}>
                          {copy.controls.saveDraft}
                        </button>
                        <button
                          type="button"
                          className="pmn-btn pmn-btn--secondary"
                          onClick={handleExportTxt}
                        >
                          {copy.controls.exportText}
                        </button>
                        <button
                          type="button"
                          className="pmn-btn pmn-btn--secondary"
                          onClick={handleExportJson}
                        >
                          {copy.controls.exportJson}
                        </button>
                        <button
                          type="button"
                          className="pmn-btn pmn-btn--danger"
                          onClick={handleClearDraft}
                        >
                          {copy.controls.clearDraft}
                        </button>
                      </div>
                    </div>

                    <ProvenanceBox sources={pathway.sources} />
                  </section>
                )}

                {activeTab === 'docs' && (
                  <DocumentChecklistPanel
                    checklist={checklist}
                    onToggleDoc={handleToggleDoc}
                    pathway={pathway}
                  />
                )}

                {activeTab === 'notice' && (
                  <NoticeAndTimelinePanel
                    noticeType={pathway.noticeType}
                    noticeDate={noticeDate}
                    responseDeadlineDate={responseDeadlineDate}
                    onNoticeDateChange={setNoticeDate}
                    onDeadlineChange={setResponseDeadlineDate}
                    timeline={timeline}
                    pathway={pathway}
                  />
                )}

                {activeTab === 'fees' && (
                  <FeeAndAllotmentPanel
                    previousFee={previousFee}
                    demandedFee={demandedFee}
                    hasCircularCitation={hasCircularCitation}
                    onPreviousFeeChange={setPreviousFee}
                    onDemandedFeeChange={setDemandedFee}
                    onCircularChange={setHasCircularCitation}
                    feeAssessment={feeAssessment}
                    pathway={pathway}
                  />
                )}

                {activeTab === 'escalation' && (
                  <EscalationPanel ladder={ladder} pathway={pathway} />
                )}

                {activeTab === 'sources' && (
                  <SourcesPanel
                    emptyTitle={copy.states.emptyTitle}
                    emptyMessage={copy.states.emptyMessage}
                    asOfDate={asOfDate}
                  />
                )}

                {activeTab === 'correction' && <CorrectionReportPanel />}

                {activeTab === 'glossary' && <GlossaryPanel />}
              </div>

              {errorMessage && (
                <div className="pmn-alert pmn-alert--error" role="alert">
                  {errorMessage}
                </div>
              )}

              {statusMessage && (
                <div className="pmn-alert pmn-alert--success" role="status" aria-live="polite">
                  {statusMessage}
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
