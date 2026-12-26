import { useContext, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LanguageContext } from '../../context/LanguageContext';
import {
  CASE_STATUS_OPTIONS,
  CERTIFICATE_CATEGORY_OPTIONS,
  EVIDENCE_CHECKLIST_GROUPS,
  getSourceFreshness,
  LOCAL_IMPLEMENTATION_CHECKPOINTS,
  NOTICE_ISSUER_OPTIONS,
  RECORD_REQUEST_STEPS,
  SAMPLE_SCENARIOS,
  STATUTORY_GUIDANCE,
  UPDATE_STATUS_OPTIONS,
  UPDATE_TYPE_OPTIONS,
  VENDING_ZONE_OPTIONS,
  VERIFIED_OFFICIAL_SOURCES,
  WORKSPACE_METADATA,
  searchCityTvcDirectory,
} from './catalog.js';
import {
  analyzeCaseRecords,
  buildMaskedExportPayload,
  buildMaskedSummaryText,
  clearCaseOffline,
  computeChecklistProgress,
  loadCaseOffline,
  saveCaseOffline,
  sortTimelineEntries,
  structuredCloneEmptyCase,
} from './caseEngine.js';
import { isSafeHttpUrl } from './privacy.js';
import { getSvsoStrings, SVSO_LANGUAGES } from './translations.js';
import './streetVendorSurvey.css';

function triggerDownload(filename, content, mimeType) {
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

export default function StreetVendorSurveyWorkspace() {
  const languageContext = useContext(LanguageContext);
  const initialContextLang = languageContext?.language;
  const [selectedLang, setSelectedLang] = useState(
    SVSO_LANGUAGES.some((l) => l.code === initialContextLang) ? initialContextLang : 'en',
  );
  const [activeTab, setActiveTab] = useState('record');
  const [activeScenarioId, setActiveScenarioId] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [caseData, setCaseData] = useState(() => loadCaseOffline());
  const [storageStatus, setStorageStatus] = useState('ready');
  const [statusMessage, setStatusMessage] = useState('');
  const [draftEntry, setDraftEntry] = useState({
    date: WORKSPACE_METADATA.lastUpdated,
    type: 'record_request',
    authority: '',
    reference: '',
    status: 'submitted',
    followUpDate: '',
    notes: '',
  });

  const t = getSvsoStrings(selectedLang);

  const analysis = useMemo(() => analyzeCaseRecords(caseData), [caseData]);
  const progress = useMemo(() => computeChecklistProgress(caseData), [caseData]);
  const maskedPayload = useMemo(
    () => buildMaskedExportPayload(caseData, selectedLang),
    [caseData, selectedLang],
  );
  const maskedSummaryText = useMemo(
    () => buildMaskedSummaryText(caseData, selectedLang),
    [caseData, selectedLang],
  );
  const sortedTimeline = useMemo(
    () => sortTimelineEntries(caseData.timelineEntries),
    [caseData.timelineEntries],
  );
  const cityDirectoryResults = useMemo(
    () => searchCityTvcDirectory(cityQuery),
    [cityQuery],
  );

  const persist = (next) => {
    setCaseData(next);
    const saved = saveCaseOffline(next);
    setStorageStatus(saved ? 'saved' : 'memory');
  };

  const updateField = (field, value) => {
    persist({ ...caseData, [field]: value });
  };

  const handleLanguageChange = (nextLang) => {
    setSelectedLang(nextLang);
    if (typeof languageContext?.setLanguage === 'function') {
      languageContext.setLanguage(nextLang);
    }
  };

  const handleLoadScenario = (scenario) => {
    setActiveScenarioId(scenario.id);
    const cloned = {
      ...scenario.data,
      activeChecklistGroups: [...(scenario.data.activeChecklistGroups || [])],
      checkedEvidence: { ...(scenario.data.checkedEvidence || {}) },
      evidenceNotes: { ...(scenario.data.evidenceNotes || {}) },
      timelineEntries: (scenario.data.timelineEntries || []).map((entry) => ({ ...entry })),
    };
    persist(cloned);
    setStatusMessage(`Loaded fictional sample: ${scenario.label}.`);
  };

  const handleReset = () => {
    clearCaseOffline();
    setActiveScenarioId('');
    setCaseData(structuredCloneEmptyCase());
    setStorageStatus('ready');
    setStatusMessage('Cleared workspace to a blank offline draft.');
  };

  const handleToggleChecklistGroup = (groupId) => {
    const existing = Array.isArray(caseData.activeChecklistGroups)
      ? caseData.activeChecklistGroups
      : [];
    const nextGroups = existing.includes(groupId)
      ? existing.filter((id) => id !== groupId)
      : [...existing, groupId];
    persist({ ...caseData, activeChecklistGroups: nextGroups });
  };

  const handleToggleEvidence = (itemId) => {
    persist({
      ...caseData,
      checkedEvidence: {
        ...(caseData.checkedEvidence || {}),
        [itemId]: !caseData.checkedEvidence?.[itemId],
      },
    });
  };

  const handleEvidenceNote = (itemId, value) => {
    persist({
      ...caseData,
      evidenceNotes: {
        ...(caseData.evidenceNotes || {}),
        [itemId]: value,
      },
    });
  };

  const handleAddTimelineEntry = (e) => {
    e.preventDefault();
    const newEntry = {
      id: `tl-${Date.now()}-${(caseData.timelineEntries || []).length + 1}`,
      ...draftEntry,
    };
    persist({
      ...caseData,
      timelineEntries: [...(caseData.timelineEntries || []), newEntry],
    });
    setDraftEntry({
      date: WORKSPACE_METADATA.lastUpdated,
      type: 'response',
      authority: caseData.currentCommitteeName || '',
      reference: '',
      status: 'pending_response',
      followUpDate: '',
      notes: '',
    });
    setStatusMessage('Timeline entry recorded offline.');
  };

  const handleRemoveTimelineEntry = (id) => {
    persist({
      ...caseData,
      timelineEntries: (caseData.timelineEntries || []).filter((entry) => entry.id !== id),
    });
    setStatusMessage('Timeline entry removed.');
  };

  const handleDownloadTxt = () => {
    triggerDownload(
      `street-vendor-case-summary-masked-${WORKSPACE_METADATA.issueNumber}.txt`,
      maskedSummaryText,
      'text/plain;charset=utf-8',
    );
    setStatusMessage('Downloaded masked plain-text case summary.');
  };

  const handleDownloadJson = () => {
    triggerDownload(
      `street-vendor-case-summary-masked-${WORKSPACE_METADATA.issueNumber}.json`,
      JSON.stringify(maskedPayload, null, 2),
      'application/json;charset=utf-8',
    );
    setStatusMessage('Downloaded masked JSON case summary.');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const tabItems = [
    { id: 'record', label: t.tabs.record },
    { id: 'guidance', label: t.tabs.guidance },
    { id: 'evidence', label: `${t.tabs.evidence} (${progress.completed}/${progress.total})` },
    { id: 'timeline', label: `${t.tabs.timeline} (${sortedTimeline.length})` },
    { id: 'summary', label: t.tabs.summary },
  ];

  return (
    <main className="svso-page">
      <header className="svso-header">
        <div>
          <span className="svso-kicker">{t.kicker}</span>
          <h1>{t.title}</h1>
          <p className="svso-subtitle">{t.subtitle}</p>
        </div>
        <div className="svso-header-controls">
          <label htmlFor="svso-lang-select">{t.languageLabel}</label>
          <select
            id="svso-lang-select"
            className="svso-select"
            value={selectedLang}
            onChange={(e) => handleLanguageChange(e.target.value)}
          >
            {SVSO_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.native} ({lang.code.toUpperCase()})
              </option>
            ))}
          </select>
          <Link to="/learn" className="svso-back-link">
            {t.backToLearn}
          </Link>
        </div>
      </header>

      <section className="svso-disclaimer" role="note" aria-labelledby="svso-disclaimer-heading">
        <strong id="svso-disclaimer-heading">{t.disclaimerHeading}</strong>
        <span>{t.disclaimerBody}</span>
      </section>

      <div className="svso-meta-bar">
        <span>
          {t.metadataLabel}: Schema v{WORKSPACE_METADATA.schemaVersion} · Data v
          {WORKSPACE_METADATA.dataVersion} · Updated {WORKSPACE_METADATA.lastUpdated} · Statutory
          Review {WORKSPACE_METADATA.statutoryReviewedAt}
        </span>
        <span>
          {storageStatus === 'memory' ? t.offlineMemory : t.offlineSaved}
        </span>
      </div>

      {statusMessage && (
        <p role="status" className="svso-privacy-banner svso-no-print">
          {statusMessage}
        </p>
      )}

      <section className="svso-scenarios" aria-labelledby="svso-scenarios-heading">
        <div className="svso-scenarios-head">
          <h2 id="svso-scenarios-heading">{t.scenarioHeading}</h2>
          <button type="button" className="svso-btn" onClick={handleReset}>
            {t.clearCase}
          </button>
        </div>
        <div className="svso-scenario-row">
          {SAMPLE_SCENARIOS.map((scenario) => (
            <button
              key={scenario.id}
              type="button"
              className={`svso-chip ${activeScenarioId === scenario.id ? 'svso-chip-active' : ''}`}
              aria-pressed={activeScenarioId === scenario.id}
              onClick={() => handleLoadScenario(scenario)}
            >
              {scenario.label}
            </button>
          ))}
        </div>
      </section>

      <section className="svso-flags-panel" aria-labelledby="svso-flags-heading">
        <h2 id="svso-flags-heading">
          {t.flagsHeading} ({analysis.flags.length})
        </h2>
        {analysis.flags.length === 0 ? (
          <p>{t.noFlagsText}</p>
        ) : (
          <ul className="svso-flag-list">
            {analysis.flags.map((flag) => (
              <li
                key={flag.id}
                className={`svso-flag ${
                  flag.severity === 'attention'
                    ? 'svso-flag-attention'
                    : flag.severity === 'review'
                      ? 'svso-flag-review'
                      : ''
                }`}
              >
                <strong>{flag.title}</strong>
                <p>{flag.detail}</p>
                <p>
                  <em>{flag.suggestedAction}</em>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <nav className="svso-tabs" aria-label="Workspace sections" role="tablist">
        {tabItems.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`svso-tab ${activeTab === tab.id ? 'svso-tab-active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'record' && (
        <section className="svso-card" aria-labelledby="svso-record-heading">
          <h2 id="svso-record-heading">{t.recordSectionHeading}</h2>
          <p className="svso-privacy-banner">{t.privacyNote}</p>

          <div className="svso-grid">
            <div className="svso-field svso-field-full">
              <label htmlFor="svso-case-title">Case Title</label>
              <input
                id="svso-case-title"
                value={caseData.caseTitle}
                onChange={(e) => updateField('caseTitle', e.target.value)}
                placeholder="e.g., Ward 14 survey omission follow-up"
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-applicant">Vendor / Applicant Label</label>
              <input
                id="svso-applicant"
                value={caseData.applicantLabel}
                onChange={(e) => updateField('applicantLabel', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-municipality">Municipality / Urban Local Body</label>
              <input
                id="svso-municipality"
                value={caseData.municipality}
                onChange={(e) => updateField('municipality', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-ward">Ward / Market Locality</label>
              <input
                id="svso-ward"
                value={caseData.wardOrLocality}
                onChange={(e) => updateField('wardOrLocality', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-survey-date">Survey Date</label>
              <input
                id="svso-survey-date"
                type="date"
                value={caseData.surveyDate}
                onChange={(e) => updateField('surveyDate', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-survey-ref">Survey Slip / Token Reference</label>
              <input
                id="svso-survey-ref"
                value={caseData.surveyReference}
                onChange={(e) => updateField('surveyReference', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-survey-status">Survey Entry Status</label>
              <select
                id="svso-survey-status"
                value={caseData.surveyEntryStatus}
                onChange={(e) => updateField('surveyEntryStatus', e.target.value)}
              >
                <option value="present">Present on published list</option>
                <option value="missing">Missing / Omitted from list</option>
                <option value="partial">Partial / Incorrect particulars</option>
                <option value="unknown">Not yet verified</option>
              </select>
            </div>

            <div className="svso-field">
              <label htmlFor="svso-zone">Current Vending Zone</label>
              <select
                id="svso-zone"
                value={caseData.vendingZone}
                onChange={(e) => updateField('vendingZone', e.target.value)}
              >
                {VENDING_ZONE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="svso-field">
              <label htmlFor="svso-prev-zone">Previous Vending Zone (if revised)</label>
              <select
                id="svso-prev-zone"
                value={caseData.previousVendingZone}
                onChange={(e) => updateField('previousVendingZone', e.target.value)}
              >
                <option value="">None / Not revised</option>
                {VENDING_ZONE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="svso-field">
              <label htmlFor="svso-zone-rev-date">Zone Revision Notice Date</label>
              <input
                id="svso-zone-rev-date"
                type="date"
                value={caseData.zoneRevisionDate}
                onChange={(e) => updateField('zoneRevisionDate', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-zone-rev-ref">Zone Revision Circular Ref</label>
              <input
                id="svso-zone-rev-ref"
                value={caseData.zoneRevisionNoticeRef}
                onChange={(e) => updateField('zoneRevisionNoticeRef', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-cert-category">Certificate Category</label>
              <select
                id="svso-cert-category"
                value={caseData.certificateCategory}
                onChange={(e) => updateField('certificateCategory', e.target.value)}
              >
                {CERTIFICATE_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="svso-field">
              <label htmlFor="svso-cert-no">Certificate Number</label>
              <input
                id="svso-cert-no"
                value={caseData.certificateNumber}
                onChange={(e) => updateField('certificateNumber', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-cert-issue">Certificate Issue Date</label>
              <input
                id="svso-cert-issue"
                type="date"
                value={caseData.certificateIssueDate}
                onChange={(e) => updateField('certificateIssueDate', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-cert-expiry">Certificate Expiry Date</label>
              <input
                id="svso-cert-expiry"
                type="date"
                value={caseData.certificateExpiryDate}
                onChange={(e) => updateField('certificateExpiryDate', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-dup-cert">Duplicate / Secondary Certificate Ref</label>
              <input
                id="svso-dup-cert"
                value={caseData.duplicateCertificateNumber}
                onChange={(e) => updateField('duplicateCertificateNumber', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-dup-auth">Secondary Certificate Issuing Authority</label>
              <input
                id="svso-dup-auth"
                value={caseData.duplicateIssuingAuthority}
                onChange={(e) => updateField('duplicateIssuingAuthority', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-notice-issuer">Notice Issuer Type</label>
              <select
                id="svso-notice-issuer"
                value={caseData.noticeIssuer}
                onChange={(e) => updateField('noticeIssuer', e.target.value)}
              >
                {NOTICE_ISSUER_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="svso-field">
              <label htmlFor="svso-orig-auth">Original Issuing Committee / Authority</label>
              <input
                id="svso-orig-auth"
                value={caseData.originalIssuingAuthority}
                onChange={(e) => updateField('originalIssuingAuthority', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-curr-auth">Current Active TVC / Authority</label>
              <input
                id="svso-curr-auth"
                value={caseData.currentCommitteeName}
                onChange={(e) => updateField('currentCommitteeName', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-committee-ref">Committee Change Order Ref</label>
              <input
                id="svso-committee-ref"
                value={caseData.committeeChangeOrderRef}
                onChange={(e) => updateField('committeeChangeOrderRef', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label className="svso-checkbox-label" htmlFor="svso-committee-changed">
                <input
                  id="svso-committee-changed"
                  type="checkbox"
                  checked={Boolean(caseData.committeeChanged)}
                  onChange={(e) => updateField('committeeChanged', e.target.checked)}
                />
                Committee jurisdiction changed / ward reorganized
              </label>
            </div>

            <div className="svso-field">
              <label htmlFor="svso-renewal-status">Renewal Status</label>
              <select
                id="svso-renewal-status"
                value={caseData.renewalStatus}
                onChange={(e) => updateField('renewalStatus', e.target.value)}
              >
                <option value="not_due">Not due</option>
                <option value="due_soon">Due soon</option>
                <option value="submitted_pending">Submitted (pending)</option>
                <option value="delayed">Marked delayed (as recorded)</option>
                <option value="renewed">Renewed</option>
              </select>
            </div>

            <div className="svso-field">
              <label htmlFor="svso-renewal-date">Renewal Submission Date</label>
              <input
                id="svso-renewal-date"
                type="date"
                value={caseData.renewalSubmittedDate}
                onChange={(e) => updateField('renewalSubmittedDate', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-objection-status">Objection / Case Status</label>
              <select
                id="svso-objection-status"
                value={caseData.objectionStatus}
                onChange={(e) => updateField('objectionStatus', e.target.value)}
              >
                {CASE_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="svso-field">
              <label htmlFor="svso-reloc-date">Relocation Notice Date</label>
              <input
                id="svso-reloc-date"
                type="date"
                value={caseData.relocationNoticeDate}
                onChange={(e) => updateField('relocationNoticeDate', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-reloc-ref">Relocation Notice Reference</label>
              <input
                id="svso-reloc-ref"
                value={caseData.relocationNoticeRef}
                onChange={(e) => updateField('relocationNoticeRef', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-id-ref">Identity Ref (always masked on export)</label>
              <input
                id="svso-id-ref"
                value={caseData.identityRef}
                onChange={(e) => updateField('identityRef', e.target.value)}
                placeholder="Masked automatically"
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-bank-ref">Bank Account Ref (always masked on export)</label>
              <input
                id="svso-bank-ref"
                value={caseData.bankAccountRef}
                onChange={(e) => updateField('bankAccountRef', e.target.value)}
                placeholder="Masked automatically"
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-ifsc-ref">IFSC Code (always masked on export)</label>
              <input
                id="svso-ifsc-ref"
                value={caseData.bankIfscRef}
                onChange={(e) => updateField('bankIfscRef', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-phone">Contact Phone (always masked on export)</label>
              <input
                id="svso-phone"
                value={caseData.contactPhone}
                onChange={(e) => updateField('contactPhone', e.target.value)}
              />
            </div>

            <div className="svso-field">
              <label htmlFor="svso-email">Contact Email (always masked on export)</label>
              <input
                id="svso-email"
                type="email"
                value={caseData.contactEmail}
                onChange={(e) => updateField('contactEmail', e.target.value)}
              />
            </div>

            <div className="svso-field svso-field-full">
              <label htmlFor="svso-notes">Private Case Notes (auto-redacted on export)</label>
              <textarea
                id="svso-notes"
                maxLength={2000}
                value={caseData.notes}
                onChange={(e) => updateField('notes', e.target.value)}
              />
            </div>
          </div>
        </section>
      )}

      {activeTab === 'guidance' && (
        <div>
          <div className="svso-split-grid">
            <section
              className="svso-card svso-tier-card"
              aria-labelledby="svso-statutory-heading"
            >
              <span className="svso-badge svso-badge-statutory">{t.statutoryBadge}</span>
              <h2 id="svso-statutory-heading">{t.statutoryHeading}</h2>
              <ul className="svso-list">
                {STATUTORY_GUIDANCE.map((item) => {
                  const source = VERIFIED_OFFICIAL_SOURCES.find(
                    (entry) => entry.id === item.sourceId,
                  );
                  return (
                    <li key={item.id}>
                      <strong>{item.section}</strong>: {item.summary}
                      <small>{item.scopeNote}</small>
                      {source ? (
                        <small>
                          Source:{' '}
                          <a href={source.url} target="_blank" rel="noreferrer noopener">
                            {source.title}
                          </a>
                          {' · '}Last verified: {source.lastVerifiedDate}
                        </small>
                      ) : (
                        <small>Source unavailable; confirm with the relevant authority.</small>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            <section
              className="svso-card svso-tier-card svso-tier-local"
              aria-labelledby="svso-local-heading"
            >
              <span className="svso-badge svso-badge-local">{t.localBadge}</span>
              <h2 id="svso-local-heading">{t.localHeading}</h2>
              <div className="svso-field" style={{ marginBottom: '0.9rem' }}>
                <label htmlFor="svso-local-summary">{t.localNoticeFieldLabel}</label>
                <textarea
                  id="svso-local-summary"
                  value={caseData.localNoticeSummary}
                  onChange={(e) => updateField('localNoticeSummary', e.target.value)}
                  placeholder="Record local circular number, notice board date, or fee portal link..."
                />
                <small>{t.localNoticeUnverified}</small>
              </div>
              <ul className="svso-list">
                {LOCAL_IMPLEMENTATION_CHECKPOINTS.map((item) => (
                  <li key={item.id}>
                    <strong>{item.title}</strong>
                    <small>{item.detail}</small>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="svso-card" aria-labelledby="svso-record-request-heading">
            <h2 id="svso-record-request-heading">{t.recordRequestHeading}</h2>
            <ol className="svso-list">
              {RECORD_REQUEST_STEPS.map((step) => (
                <li key={step.id}>
                  <strong>{step.title}</strong>
                  <small>{step.detail}</small>
                </li>
              ))}
            </ol>
          </section>

          <section className="svso-card" aria-labelledby="svso-tvc-directory-heading">
            <h2 id="svso-tvc-directory-heading">{t.tvcDirectoryHeading}</h2>
            <p>{t.tvcDirectoryIntro}</p>
            <div className="svso-field">
              <label htmlFor="svso-city-search">{t.citySearchLabel}</label>
              <input
                id="svso-city-search"
                type="search"
                value={cityQuery}
                onChange={(event) => setCityQuery(event.target.value)}
                maxLength={100}
                autoComplete="off"
              />
            </div>
            <p className="svso-source-meta">{t.cityDirectoryListNote}</p>
            {cityDirectoryResults.length === 0 ? (
              <p role="status" aria-live="polite">{t.cityDirectoryNoMatch}</p>
            ) : (
              <ul className="svso-source-list" aria-label={t.tvcDirectoryHeading}>
                {cityDirectoryResults.map((entry) => {
                  const freshness = getSourceFreshness(entry.lastVerifiedDate);
                  const freshnessLabel =
                    freshness === 'current'
                      ? t.cityDirectoryCurrent
                      : freshness === 'stale'
                        ? t.cityDirectoryStale
                        : t.cityDirectoryUnverified;
                  const source = VERIFIED_OFFICIAL_SOURCES.find(
                    (item) => item.id === entry.sourceId,
                  );

                  return (
                    <li id="svso-tvc-directory-entry" key={entry.id} className="svso-source-item">
                      <h3>{entry.city} · {entry.localAuthority}</h3>
                      <p>{entry.coverage}</p>
                      <p>
                        <strong>{t.cityDirectoryContactLabel}:</strong> {entry.helpdeskLabel} ·{' '}
                        {entry.phone} · {entry.email}
                      </p>
                      <p>{t.cityDirectoryNoDirectContact}</p>
                      {source && isSafeHttpUrl(source.url) && (
                        <p>
                          <a href={source.url} target="_blank" rel="noreferrer noopener">
                            {source.title}
                          </a>
                        </p>
                      )}
                      <p className="svso-source-meta">
                        {freshnessLabel} · {t.cityDirectoryContactLabel} verified: {entry.lastVerifiedDate}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {activeTab === 'evidence' && (
        <section className="svso-card" aria-labelledby="svso-evidence-heading">
          <h2 id="svso-evidence-heading">
            {t.evidenceHeading} · {progress.completed}/{progress.total} {t.evidenceCompleteLabel} (
            {progress.percent}%)
          </h2>
          <progress
            className="svso-progress"
            value={progress.completed}
            max={Math.max(progress.total, 1)}
            aria-label="Evidence checklist progress"
          />

          <div className="svso-scenario-row" style={{ marginBottom: '1rem' }}>
            {EVIDENCE_CHECKLIST_GROUPS.map((group) => {
              const isActive = (caseData.activeChecklistGroups || []).includes(group.id);
              const counts = progress.byGroup[group.id] || { completed: 0, total: 0 };
              return (
                <button
                  key={group.id}
                  type="button"
                  aria-pressed={isActive}
                  className={`svso-chip ${isActive ? 'svso-chip-active' : ''}`}
                  onClick={() => handleToggleChecklistGroup(group.id)}
                >
                  {group.title} ({counts.completed}/{counts.total})
                </button>
              );
            })}
          </div>

          {EVIDENCE_CHECKLIST_GROUPS.filter((g) =>
            (caseData.activeChecklistGroups || []).includes(g.id),
          ).map((group) => (
            <article key={group.id} className="svso-entry-card">
              <h3>{group.title}</h3>
              <p className="svso-subtitle" style={{ marginBottom: '0.6rem' }}>
                {group.description}
              </p>
              {group.items.map((item) => (
                <div key={item.id} className="svso-checklist-item">
                  <label className="svso-checkbox-label">
                    <input
                      type="checkbox"
                      checked={Boolean(caseData.checkedEvidence?.[item.id])}
                      onChange={() => handleToggleEvidence(item.id)}
                    />
                    <span>
                      <strong>{item.label}</strong>
                      <br />
                      <small>{item.hint}</small>
                    </span>
                  </label>
                  <div className="svso-checklist-note">
                    <input
                      type="text"
                      aria-label={`Note for ${item.label}`}
                      value={caseData.evidenceNotes?.[item.id] || ''}
                      onChange={(e) => handleEvidenceNote(item.id, e.target.value)}
                      placeholder="Optional note (file date, receipt ref, location)"
                    />
                  </div>
                </div>
              ))}
            </article>
          ))}
        </section>
      )}

      {activeTab === 'timeline' && (
        <section className="svso-card" aria-labelledby="svso-timeline-heading">
          <h2 id="svso-timeline-heading">{t.timelineHeading}</h2>

          <form onSubmit={handleAddTimelineEntry} className="svso-entry-card svso-no-print">
            <div className="svso-grid">
              <div className="svso-field">
                <label htmlFor="svso-tl-date">Event Date</label>
                <input
                  id="svso-tl-date"
                  type="date"
                  value={draftEntry.date}
                  onChange={(e) => setDraftEntry({ ...draftEntry, date: e.target.value })}
                />
              </div>
              <div className="svso-field">
                <label htmlFor="svso-tl-type">Entry Type</label>
                <select
                  id="svso-tl-type"
                  value={draftEntry.type}
                  onChange={(e) => setDraftEntry({ ...draftEntry, type: e.target.value })}
                >
                  {UPDATE_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="svso-field">
                <label htmlFor="svso-tl-status">Status</label>
                <select
                  id="svso-tl-status"
                  value={draftEntry.status}
                  onChange={(e) => setDraftEntry({ ...draftEntry, status: e.target.value })}
                >
                  {UPDATE_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="svso-field">
                <label htmlFor="svso-tl-authority">Committee / Authority</label>
                <input
                  id="svso-tl-authority"
                  value={draftEntry.authority}
                  onChange={(e) => setDraftEntry({ ...draftEntry, authority: e.target.value })}
                  placeholder="e.g., Ward 14 TVC Secretariat"
                />
              </div>
              <div className="svso-field">
                <label htmlFor="svso-tl-ref">Reference / Diary No.</label>
                <input
                  id="svso-tl-ref"
                  value={draftEntry.reference}
                  onChange={(e) => setDraftEntry({ ...draftEntry, reference: e.target.value })}
                />
              </div>
              <div className="svso-field">
                <label htmlFor="svso-tl-followup">Next Follow-Up Date</label>
                <input
                  id="svso-tl-followup"
                  type="date"
                  value={draftEntry.followUpDate}
                  onChange={(e) => setDraftEntry({ ...draftEntry, followUpDate: e.target.value })}
                />
              </div>
              <div className="svso-field svso-field-full">
                <label htmlFor="svso-tl-notes">Notes (auto-masked in exports)</label>
                <input
                  id="svso-tl-notes"
                  value={draftEntry.notes}
                  onChange={(e) => setDraftEntry({ ...draftEntry, notes: e.target.value })}
                  placeholder="Short factual update, meeting minutes ref, or response summary"
                />
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="svso-btn svso-btn-primary">
                {t.addEntryButton}
              </button>
            </div>
          </form>

          {sortedTimeline.length === 0 ? (
            <p>{t.emptyTimelineText}</p>
          ) : (
            sortedTimeline.map((entry) => (
              <article key={entry.id} className="svso-entry-card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong>{entry.date || 'Undated'}</strong> · {entry.type} ·{' '}
                    <span>{entry.status}</span>
                    {entry.reference && <span> · Ref: {entry.reference}</span>}
                  </div>
                  <button
                    type="button"
                    className="svso-btn svso-btn-danger svso-no-print"
                    onClick={() => handleRemoveTimelineEntry(entry.id)}
                  >
                    {t.removeEntryButton}
                  </button>
                </div>
                <p style={{ margin: '0.35rem 0 0' }}>
                  <strong>Authority:</strong> {entry.authority || 'Not specified'}
                  {entry.followUpDate ? ` · Follow-up: ${entry.followUpDate}` : ''}
                </p>
                {entry.notes && <p style={{ margin: '0.25rem 0 0' }}>{entry.notes}</p>}
              </article>
            ))
          )}
        </section>
      )}

      {activeTab === 'summary' && (
        <section className="svso-card" aria-labelledby="svso-summary-heading">
          <h2 id="svso-summary-heading">{t.summaryHeading}</h2>
          <p className="svso-privacy-banner">
            {t.redactionBadgePrefix} {maskedPayload.metadata.redactionsApplied} sensitive field(s)
            / pattern(s) masked
            {maskedPayload.metadata.redactedCategories.length > 0
              ? ` (${maskedPayload.metadata.redactedCategories.join(', ')})`
              : ''}
            .
          </p>
          <div className="svso-actions">
            <button type="button" className="svso-btn svso-btn-primary" onClick={handlePrint}>
              {t.printButton}
            </button>
            <button type="button" className="svso-btn" onClick={handleDownloadTxt}>
              {t.downloadTxtButton}
            </button>
            <button type="button" className="svso-btn" onClick={handleDownloadJson}>
              {t.downloadJsonButton}
            </button>
          </div>
          <pre className="svso-preview-pre" aria-label="Masked printable case summary preview">
            {maskedSummaryText}
          </pre>
        </section>
      )}

      <section className="svso-print-only svso-card" aria-hidden="true">
        <h2>Offline Printable Case Packet (Masked)</h2>
        <pre className="svso-preview-pre">{maskedSummaryText}</pre>
      </section>

      <footer className="svso-card" aria-labelledby="svso-sources-heading">
        <h2 id="svso-sources-heading">{t.sourcesHeading}</h2>
        <ul className="svso-source-list">
          {VERIFIED_OFFICIAL_SOURCES.map((source) => (
            <li key={source.id} className="svso-source-item">
              <span
                className={`svso-badge ${
                  source.tier === 'statutory' ? 'svso-badge-statutory' : 'svso-badge-local'
                }`}
              >
                {source.tier === 'statutory' ? 'Statutory Source' : 'Official Portal / Reference'}
              </span>
              <div>
                {isSafeHttpUrl(source.url) ? (
                  <a href={source.url} target="_blank" rel="noreferrer noopener">
                    {source.title}
                  </a>
                ) : (
                  <span>{source.title}</span>
                )}
              </div>
              <div className="svso-source-meta">
                {source.authority} · {source.jurisdiction} · Effective: {source.effectiveDate} ·
                Verified: {source.lastVerifiedDate} · {source.version}
              </div>
              <p style={{ margin: '0.3rem 0 0', fontSize: '0.86rem' }}>{source.note}</p>
            </li>
          ))}
        </ul>
      </footer>
    </main>
  );
}
