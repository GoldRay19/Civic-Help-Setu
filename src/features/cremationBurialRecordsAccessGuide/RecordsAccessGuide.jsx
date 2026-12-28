/**
 * @file RecordsAccessGuide.jsx
 * @description Accessible, responsive, jurisdiction-aware workflow for
 * Municipal Cremation Ground and Burial Service Records Access Guide (#6967).
 *
 * Reuses repository-standard StandardPageHeader and AsyncStatePanel components.
 * Zero network calls, zero file uploads, consent-gated local storage only.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  GUIDE_META,
  JURISDICTION_TIERS,
  MANAGING_BODIES,
  OFFICIAL_SOURCES,
  RECORD_TYPES,
  REGISTER_STATUS_OPTIONS,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildDocumentChecklist,
  buildRedactedSummary,
  getEscalationRoutes,
  getProcessStagesWithProvenance,
  resolveAuthorityPathway,
  summarizeDataHealth,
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
} from './GuidancePanels.jsx';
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

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function RecordsAccessGuide({
  initialTab = 'guide',
  initialState = 'ready',
  sourcesData = OFFICIAL_SOURCES,
}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_IDS.includes(initialTab) ? initialTab : 'guide',
  );
  const [viewState, setViewState] = useState(initialState);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
      : true,
  );

  const savedInitial = useMemo(() => loadGuideState(), []);
  const [consentGiven, setConsentGiven] = useState(Boolean(savedInitial?.consentGiven));
  const [stateId, setStateId] = useState(savedInitial?.data?.stateId || 'delhi');
  const [managingBody, setManagingBody] = useState(
    savedInitial?.data?.managingBody || 'municipal_corp',
  );
  const [recordType, setRecordType] = useState(
    savedInitial?.data?.recordType || 'cremation_slip',
  );
  const [registerStatus, setRegisterStatus] = useState(
    savedInitial?.data?.registerStatus || 'recent_within_1yr',
  );
  const [checkedDocIds, setCheckedDocIds] = useState(
    Array.isArray(savedInitial?.data?.checkedDocIds)
      ? savedInitial.data.checkedDocIds
      : [],
  );
  const [draft, setDraft] = useState({
    facilityLabel: savedInitial?.data?.facilityLabel || '',
    notes: savedInitial?.data?.notes || '',
  });
  const [storageMessage, setStorageMessage] = useState('');

  const tabRefs = useRef([]);
  const t = getTranslations(lang);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const inputs = useMemo(
    () => ({ stateId, managingBody, recordType, registerStatus }),
    [stateId, managingBody, recordType, registerStatus],
  );

  const pathway = useMemo(
    () => resolveAuthorityPathway(inputs, sourcesData),
    [inputs, sourcesData],
  );
  const checklist = useMemo(() => buildDocumentChecklist(inputs), [inputs]);
  const stages = useMemo(
    () => getProcessStagesWithProvenance(sourcesData),
    [sourcesData],
  );
  const escalationRoutes = useMemo(
    () => getEscalationRoutes(inputs, sourcesData),
    [inputs, sourcesData],
  );
  const dataHealth = useMemo(() => summarizeDataHealth(sourcesData), [sourcesData]);
  const draftValidation = useMemo(() => validateEnquiryDraft(draft), [draft]);

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_IDS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const nextId = TAB_IDS[nextIndex];
      setActiveTab(nextId);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleToggleDoc = (docId) => {
    setCheckedDocIds((current) =>
      current.includes(docId)
        ? current.filter((id) => id !== docId)
        : [...current, docId],
    );
  };

  const handleDraftChange = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const handleConsentChange = (checked) => {
    setConsentGiven(checked);
    if (!checked) {
      clearGuideState();
      setStorageMessage('Consent withdrawn. Local browser draft cleared.');
    }
  };

  const handleSaveDraft = () => {
    const res = saveGuideState(
      { ...inputs, ...draft, checkedDocIds },
      { consentGiven },
    );
    if (!res.saved) {
      setStorageMessage('Opt in to local storage consent before saving.');
      return;
    }
    const redactionNote =
      res.redactedFields.length > 0
        ? ` Sensitive values were automatically redacted (${res.redactedFields.join(', ')}).`
        : '';
    setStorageMessage(
      `Draft saved locally (${res.storageMode}). Not submitted to any government office.${redactionNote}`,
    );
  };

  const handleClearDraft = () => {
    clearGuideState();
    setConsentGiven(false);
    setCheckedDocIds([]);
    setDraft({ facilityLabel: '', notes: '' });
    setStorageMessage('Local notes cleared and storage consent withdrawn.');
  };

  const handleExportTxt = () => {
    const summary = buildRedactedSummary({
      inputs,
      checkedDocIds,
      draft,
      sources: sourcesData,
    });
    const lines = [
      'Municipal Cremation Ground and Burial Service Records Access Guide (#6967)',
      `Status: ${summary.officialStatus}`,
      `Disclaimer: ${summary.disclaimer}`,
      '',
      `State/UT: ${summary.jurisdiction.state}`,
      `Managing Body: ${summary.jurisdiction.managingBody}`,
      `Record Type: ${summary.jurisdiction.recordType}`,
      `Tier: ${summary.jurisdiction.tier}`,
      `Primary Authority: ${summary.jurisdiction.primaryAuthority}`,
      `Official Source URL: ${summary.jurisdiction.sourceUrl}`,
      `Rule Version: ${summary.jurisdiction.ruleVersion}`,
      `Last Verified: ${summary.jurisdiction.lastVerifiedAt} (${summary.jurisdiction.freshnessStatus})`,
      '',
      'Document Preparation Checklist:',
      ...summary.checklist.map((c) => `- [${c.checked ? 'x' : ' '}] ${c.label}`),
      '',
      `Facility Label: ${summary.facilityLabel || '(none)'}`,
      `Notes (redacted): ${summary.notes || '(none)'}`,
    ];
    downloadTextFile(
      'cremation-burial-records-prep-summary.txt',
      lines.join('\n'),
      'text/plain;charset=utf-8',
    );
  };

  const handleExportJson = () => {
    const summary = buildRedactedSummary({
      inputs,
      checkedDocIds,
      draft,
      sources: sourcesData,
    });
    downloadTextFile(
      'cremation-burial-records-prep-summary.json',
      JSON.stringify(summary, null, 2),
      'application/json;charset=utf-8',
    );
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <main className="cbrg-page" id="cbrg-main">
      <a className="cbrg-skip" href="#cbrg-tabpanel-area">
        Skip to guide content
      </a>

      <StandardPageHeader
        eyebrow={t.eyebrow}
        title={t.title}
        subtitle={t.subtitle}
        badgeText={t.badgeText}
        badgeType="warning"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Cremation & Burial Records Access Guide' },
        ]}
      >
        <div className="cbrg-toolbar">
          <label htmlFor="cbrg-lang-select" className="cbrg-toolbar__item">
            <span>Language</span>
            <select
              id="cbrg-lang-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.label}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="cbrg-state-mode" className="cbrg-toolbar__item">
            <span>View state</span>
            <select
              id="cbrg-state-mode"
              value={viewState}
              onChange={(e) => setViewState(e.target.value)}
            >
              <option value="ready">Ready</option>
              <option value="loading">Loading (preview)</option>
              <option value="empty">Empty sources (preview)</option>
              <option value="error">Error (preview)</option>
            </select>
          </label>
        </div>
      </StandardPageHeader>

      {!isOnline && (
        <div className="cbrg-alert cbrg-alert--warning" role="status" aria-live="polite">
          {t.offlineBanner}
        </div>
      )}

      <div className="cbrg-alert cbrg-alert--scope" role="note">
        <strong>{GUIDE_META.disclaimerTitle}:</strong> {GUIDE_META.disclaimerBody}{' '}
        <span>{t.notEmergencyNote}</span>
      </div>

      <div
        className="cbrg-tablist"
        role="tablist"
        aria-label="Records access guide sections"
      >
        {TAB_IDS.map((tabId, index) => {
          const isSelected = activeTab === tabId;
          return (
            <button
              key={tabId}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`cbrg-tab-${tabId}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`cbrg-panel-${tabId}`}
              tabIndex={isSelected ? 0 : -1}
              className={`cbrg-tab ${isSelected ? 'cbrg-tab--active' : ''}`}
              onClick={() => setActiveTab(tabId)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {t.tabs[tabId]}
            </button>
          );
        })}
      </div>

      <div id="cbrg-tabpanel-area" tabIndex={-1}>
        {activeTab === 'guide' && (
          <section
            id="cbrg-panel-guide"
            role="tabpanel"
            aria-labelledby="cbrg-tab-guide"
            className="cbrg-stack"
          >
            <section className="cbrg-card" aria-labelledby="cbrg-decision-heading">
              <h2 id="cbrg-decision-heading">1. Guided Decision Points</h2>
              <p className="cbrg-muted">
                Choose your general geography and record type to see the likely
                competent authority tier, separation notes, and verified source
                links.
              </p>
              <div className="cbrg-grid cbrg-grid--2">
                <div className="cbrg-field">
                  <label htmlFor="cbrg-state-select">State / Union Territory</label>
                  <select
                    id="cbrg-state-select"
                    value={stateId}
                    onChange={(e) => setStateId(e.target.value)}
                  >
                    {STATE_PROFILES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cbrg-field">
                  <label htmlFor="cbrg-body-select">Facility Managing Body</label>
                  <select
                    id="cbrg-body-select"
                    value={managingBody}
                    onChange={(e) => setManagingBody(e.target.value)}
                  >
                    {MANAGING_BODIES.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cbrg-field">
                  <label htmlFor="cbrg-record-select">Record or Enquiry Type</label>
                  <select
                    id="cbrg-record-select"
                    value={recordType}
                    onChange={(e) => setRecordType(e.target.value)}
                  >
                    {RECORD_TYPES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cbrg-field">
                  <label htmlFor="cbrg-register-status">Register Age / Status</label>
                  <select
                    id="cbrg-register-status"
                    value={registerStatus}
                    onChange={(e) => setRegisterStatus(e.target.value)}
                  >
                    {REGISTER_STATUS_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            <section className="cbrg-card" aria-labelledby="cbrg-pathway-heading">
              <div className="cbrg-card__head">
                <h2 id="cbrg-pathway-heading">2. Recommended Authority Pathway</h2>
                <span className="cbrg-badge cbrg-badge--tier">
                  {pathway.tierMeta.label}
                </span>
              </div>

              <p className="cbrg-primary-authority">{pathway.primaryAuthority}</p>
              <p className="cbrg-muted">{pathway.recordMeta.purpose}</p>

              {pathway.separationWarning && (
                <div className="cbrg-alert cbrg-alert--info" role="note">
                  <strong>Important distinction:</strong>{' '}
                  {pathway.separationWarning}
                </div>
              )}

              {pathway.uncertaintyFlags.length > 0 && (
                <div
                  className="cbrg-alert cbrg-alert--warning"
                  role="status"
                  aria-live="polite"
                >
                  <strong>Data limits & uncertainty notices:</strong>
                  <ul>
                    {pathway.uncertaintyFlags.map((flag, idx) => (
                      <li key={`${flag.code}-${idx}`}>
                        <span className={`cbrg-badge cbrg-badge--${flag.code}`}>
                          {flag.badge}
                        </span>{' '}
                        {flag.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <h3>Related / Secondary Authorities</h3>
              <ul className="cbrg-plain-list">
                {pathway.secondaryAuthorities.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>

              <ProvenanceBox provenance={pathway.provenance} />

              <div className="cbrg-actions">
                <button
                  type="button"
                  className="cbrg-btn cbrg-btn--primary"
                  onClick={() => setActiveTab('documents')}
                >
                  Continue to Document Prep
                </button>
                <button
                  type="button"
                  className="cbrg-btn"
                  onClick={() => setActiveTab('escalation')}
                >
                  View Safe Escalation Options
                </button>
              </div>
            </section>

            <section className="cbrg-card" aria-labelledby="cbrg-tiers-heading">
              <h2 id="cbrg-tiers-heading">
                3. Central, State, District & Local-Body Responsibilities
              </h2>
              <div className="cbrg-grid cbrg-grid--2">
                {JURISDICTION_TIERS.map((tier) => (
                  <article
                    key={tier.id}
                    className={`cbrg-subcard ${
                      pathway.primaryTier === tier.id ? 'cbrg-subcard--active' : ''
                    }`}
                  >
                    <div className="cbrg-subcard__head">
                      <span className="cbrg-badge cbrg-badge--tier">
                        {tier.shortLabel}
                      </span>
                      {pathway.primaryTier === tier.id && (
                        <span className="cbrg-badge cbrg-badge--verified">
                          [PRIMARY MATCH]
                        </span>
                      )}
                    </div>
                    <h3>{tier.label}</h3>
                    <p>{tier.authoritySummary}</p>
                    <p className="cbrg-muted">{tier.scopeNote}</p>
                  </article>
                ))}
              </div>
            </section>
          </section>
        )}

        {activeTab === 'documents' && (
          <section
            id="cbrg-panel-documents"
            role="tabpanel"
            aria-labelledby="cbrg-tab-documents"
          >
            <DocumentPrepPanel
              checklist={checklist}
              checkedDocIds={checkedDocIds}
              onToggleDoc={handleToggleDoc}
              draft={draft}
              onDraftChange={handleDraftChange}
              draftValidation={draftValidation}
              consentGiven={consentGiven}
              onConsentChange={handleConsentChange}
              onSaveDraft={handleSaveDraft}
              onClearDraft={handleClearDraft}
              storageMessage={storageMessage}
              onPrint={handlePrint}
              onExportTxt={handleExportTxt}
              onExportJson={handleExportJson}
              t={t}
            />
          </section>
        )}

        {activeTab === 'stages' && (
          <section
            id="cbrg-panel-stages"
            role="tabpanel"
            aria-labelledby="cbrg-tab-stages"
          >
            <StagesAndStatusPanel stages={stages} />
          </section>
        )}

        {activeTab === 'escalation' && (
          <section
            id="cbrg-panel-escalation"
            role="tabpanel"
            aria-labelledby="cbrg-tab-escalation"
          >
            <EscalationPanel
              routes={escalationRoutes}
              notEmergencyNote={t.notEmergencyNote}
            />
          </section>
        )}

        {activeTab === 'sources' && (
          <section
            id="cbrg-panel-sources"
            role="tabpanel"
            aria-labelledby="cbrg-tab-sources"
          >
            <SourcesPanel
              sources={viewState === 'empty' ? [] : sourcesData}
              dataHealth={dataHealth}
              viewState={viewState}
              onResetState={() => setViewState('ready')}
            />
          </section>
        )}

        {activeTab === 'correction' && (
          <section
            id="cbrg-panel-correction"
            role="tabpanel"
            aria-labelledby="cbrg-tab-correction"
          >
            <CorrectionReportPanel />
          </section>
        )}

        {activeTab === 'glossary' && (
          <section
            id="cbrg-panel-glossary"
            role="tabpanel"
            aria-labelledby="cbrg-tab-glossary"
          >
            <GlossaryPanel />
          </section>
        )}
      </div>

      <footer className="cbrg-footer">
        <p>{GUIDE_META.privacyNotice}</p>
        <p className="cbrg-muted">
          Schema: {GUIDE_META.schemaVersion} • Default rule review date:{' '}
          {GUIDE_META.defaultReferenceDate} • Issue {GUIDE_META.issueRef}
        </p>
      </footer>
    </main>
  );
}
