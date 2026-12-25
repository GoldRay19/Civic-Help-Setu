import { useContext, useMemo, useState } from 'react';
import { LanguageContext } from '../../context/LanguageContext.jsx';
import {
  WORKSPACE_SCHEMA_VERSION,
  WORKSPACE_CATALOG_VERSION,
  LAST_VERIFIED_DATE,
  SUPPORTED_WORKSPACE_LANGUAGES,
  LANGUAGE_LABELS,
  CERTIFICATE_CATEGORIES,
  RENEWAL_OBJECTION_STATUSES,
  CASE_FOCUS_TYPES,
  TIMELINE_EVENT_TYPES,
  SAMPLE_SCENARIOS,
} from './catalog.js';
import {
  createEmptyCaseRecord,
  resolveLanguage,
  getUiCopy,
  buildCaseAssessment,
  buildMaskedExportPayload,
  buildPlainTextCaseSummary,
} from './caseEngine.js';
import { isSafeHttpUrl } from './privacy.js';
import { loadSavedWorkspace, saveWorkspace, clearWorkspace } from './storage.js';
import './workspace.css';

function triggerDownload(filename, content, mimeType) {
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
  if (typeof window !== 'undefined' && window.setTimeout) {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function getSourceBadgeClass(layer) {
  if (layer === 'statutory_process') return 'svcw-badge svcw-badge-statutory';
  if (layer === 'local_implementation') return 'svcw-badge svcw-badge-local';
  if (layer === 'scheme_portal') return 'svcw-badge svcw-badge-scheme';
  return 'svcw-badge svcw-badge-grievance';
}

function getSourceBadgeLabel(layer, badges) {
  if (layer === 'statutory_process') return badges.statutory;
  if (layer === 'local_implementation') return badges.local;
  if (layer === 'scheme_portal') return badges.scheme;
  return badges.grievance;
}

export default function StreetVendorCaseWorkspace() {
  const languageContext = useContext(LanguageContext);
  const saved = useMemo(() => loadSavedWorkspace(), []);

  const [language, setLanguage] = useState(() =>
    resolveLanguage(saved?.language || languageContext?.language || 'en')
  );
  const [selectedScenario, setSelectedScenario] = useState('');
  const [caseRecord, setCaseRecord] = useState(() => saved?.activeCase || createEmptyCaseRecord());
  const [activeTab, setActiveTab] = useState('records');
  const [feedback, setFeedback] = useState('');

  // Inline draft state for new certificate entry
  const [certDraft, setCertDraft] = useState({
    certificateNo: '',
    category: 'stationary',
    zone: '',
    issuer: '',
    issueDate: '',
    expiryDate: '',
  });

  // Inline draft state for new local implementation notice
  const [noticeDraft, setNoticeDraft] = useState({
    title: '',
    issuer: '',
    publicationDate: '',
    summary: '',
  });

  // Inline draft state for new timeline event
  const [eventDraft, setEventDraft] = useState({
    date: '',
    type: 'hearing',
    authority: '',
    referenceNo: '',
    summary: '',
  });

  const copy = useMemo(() => getUiCopy(language), [language]);
  const assessment = useMemo(
    () => buildCaseAssessment(caseRecord, { language }),
    [caseRecord, language]
  );
  const maskedPayload = useMemo(
    () => buildMaskedExportPayload(caseRecord, { language }),
    [caseRecord, language]
  );
  const maskedText = useMemo(
    () => buildPlainTextCaseSummary(caseRecord, { language }),
    [caseRecord, language]
  );

  const updateField = (field, value) => {
    setCaseRecord((prev) => ({ ...prev, [field]: value }));
    if (feedback) setFeedback('');
  };

  const handleScenarioChange = (scenarioId) => {
    setSelectedScenario(scenarioId);
    if (!scenarioId) {
      setCaseRecord(createEmptyCaseRecord());
      return;
    }
    const found = SAMPLE_SCENARIOS.find((s) => s.id === scenarioId);
    if (found) {
      setCaseRecord(structuredClone(found.record));
    }
    setFeedback('');
  };

  const handleSave = () => {
    saveWorkspace(caseRecord, language);
    setFeedback(copy.savedNotice);
  };

  const handleReset = () => {
    clearWorkspace();
    setSelectedScenario('');
    setCaseRecord(createEmptyCaseRecord());
    setFeedback('');
  };

  const handleAddCertificate = () => {
    if (!certDraft.certificateNo.trim() && !certDraft.zone.trim()) return;
    setCaseRecord((prev) => ({
      ...prev,
      certificateRecords: [
        ...prev.certificateRecords,
        {
          ...certDraft,
          id: `cert-${Date.now()}-${prev.certificateRecords.length + 1}`,
        },
      ],
    }));
    setCertDraft({
      certificateNo: '',
      category: 'stationary',
      zone: '',
      issuer: '',
      issueDate: '',
      expiryDate: '',
    });
  };

  const handleRemoveCertificate = (id) => {
    setCaseRecord((prev) => ({
      ...prev,
      certificateRecords: prev.certificateRecords.filter((c) => c.id !== id),
    }));
  };

  const handleAddLocalNotice = () => {
    if (!noticeDraft.title.trim() && !noticeDraft.summary.trim()) return;
    setCaseRecord((prev) => ({
      ...prev,
      localNotices: [
        ...prev.localNotices,
        {
          ...noticeDraft,
          id: `ln-${Date.now()}-${prev.localNotices.length + 1}`,
        },
      ],
    }));
    setNoticeDraft({ title: '', issuer: '', publicationDate: '', summary: '' });
  };

  const handleToggleChecklist = (itemId) => {
    setCaseRecord((prev) => {
      const exists = prev.checkedEvidenceIds.includes(itemId);
      return {
        ...prev,
        checkedEvidenceIds: exists
          ? prev.checkedEvidenceIds.filter((id) => id !== itemId)
          : [...prev.checkedEvidenceIds, itemId],
      };
    });
  };

  const handleAddTimelineEvent = () => {
    if (!eventDraft.summary.trim() && !eventDraft.date.trim()) return;
    setCaseRecord((prev) => ({
      ...prev,
      timelineEvents: [
        ...prev.timelineEvents,
        {
          ...eventDraft,
          id: `ev-${Date.now()}-${prev.timelineEvents.length + 1}`,
        },
      ],
    }));
    setEventDraft({ date: '', type: 'hearing', authority: '', referenceNo: '', summary: '' });
  };

  const handleRemoveTimelineEvent = (id) => {
    setCaseRecord((prev) => ({
      ...prev,
      timelineEvents: prev.timelineEvents.filter((ev) => ev.id !== id),
    }));
  };

  const handleDownloadJson = () => {
    triggerDownload(
      'street-vendor-case-masked.json',
      JSON.stringify(maskedPayload, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const handleDownloadText = () => {
    triggerDownload(
      'street-vendor-case-masked.txt',
      maskedText,
      'text/plain;charset=utf-8'
    );
  };

  const handleCopyMasked = async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(maskedText);
        setFeedback(copy.actions.copied);
      } catch {
        setFeedback('Clipboard unavailable — please use Download TXT or Download JSON.');
      }
    } else {
      setFeedback('Clipboard unavailable — please use Download TXT or Download JSON.');
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const tabs = [
    { id: 'records', label: copy.tabs.records },
    { id: 'guidance', label: copy.tabs.guidance },
    {
      id: 'checklist',
      label: `${copy.tabs.checklist} (${assessment.checklist.completedCount}/${assessment.checklist.totalCount})`,
    },
    {
      id: 'timeline',
      label: `${copy.tabs.timeline} (${assessment.timelineSummary.totalEvents})`,
    },
    { id: 'export', label: copy.tabs.export },
  ];

  return (
    <main className="svcw-shell" lang={language}>
      <div className="svcw-no-print">
        <header className="svcw-header">
          <span className="svcw-eyebrow">{copy.eyebrow}</span>
          <h1 className="svcw-title">{copy.title}</h1>
          <p className="svcw-subtitle">{copy.subtitle}</p>
          <div className="svcw-meta-strip">
            <span>Schema v{WORKSPACE_SCHEMA_VERSION}</span>
            <span>Catalog v{WORKSPACE_CATALOG_VERSION}</span>
            <span>Sources verified: {LAST_VERIFIED_DATE}</span>
          </div>
        </header>

        <section className="svcw-disclaimer" role="note" aria-label={copy.disclaimerTitle}>
          <strong>{copy.disclaimerTitle}</strong>
          <p>{copy.disclaimerBody}</p>
        </section>

        <section className="svcw-toolbar" aria-label="Workspace controls">
          <div className="svcw-toolbar-field">
            <label htmlFor="svcw-language">{copy.languageLabel}</label>
            <select
              id="svcw-language"
              className="svcw-select"
              value={language}
              onChange={(e) => setLanguage(resolveLanguage(e.target.value))}
            >
              {SUPPORTED_WORKSPACE_LANGUAGES.map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_LABELS[code]}
                </option>
              ))}
            </select>
          </div>

          <div className="svcw-toolbar-field">
            <label htmlFor="svcw-scenario">{copy.scenarioLabel}</label>
            <select
              id="svcw-scenario"
              className="svcw-select"
              value={selectedScenario}
              onChange={(e) => handleScenarioChange(e.target.value)}
            >
              <option value="">{copy.scenarioBlank}</option>
              {SAMPLE_SCENARIOS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="svcw-toolbar-actions">
            <button type="button" className="svcw-btn svcw-btn-primary" onClick={handleSave}>
              {copy.saveBtn}
            </button>
            <button type="button" className="svcw-btn" onClick={handlePrint}>
              {copy.actions.printSummary}
            </button>
            <button type="button" className="svcw-btn svcw-btn-danger" onClick={handleReset}>
              {copy.resetBtn}
            </button>
          </div>
          {feedback && (
            <p className="svcw-note-msg" role="status">
              {feedback}
            </p>
          )}
        </section>

        <div className="svcw-status-banner" role="status">
          <div>
            <strong>{copy.badges.neutralStatus}:</strong> {assessment.reviewStatusLabel}
          </div>
          <div>
            <strong>Flags:</strong> {assessment.flags.length} ·{' '}
            <strong>Checklist:</strong> {assessment.checklist.completedCount}/{assessment.checklist.totalCount} ·{' '}
            <strong>Masked fields:</strong> {maskedPayload.maskedFields.length}
          </div>
        </div>

        <nav className="svcw-tabs" role="tablist" aria-label="Case workspace sections">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className="svcw-tab"
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {activeTab === 'records' && (
          <>
            <section className="svcw-card" aria-labelledby="svcw-flags-heading">
              <h2 id="svcw-flags-heading">{copy.sections.flags}</h2>
              {assessment.flags.length === 0 ? (
                <p>{copy.noFlags}</p>
              ) : (
                <ul className="svcw-flag-list">
                  {assessment.flags.map((flag) => (
                    <li
                      key={`${flag.code}-${flag.detail}`}
                      className="svcw-flag-item"
                      data-severity={flag.severity}
                    >
                      <strong>{flag.code.replace(/_/g, ' ')}</strong>
                      <span>{flag.message}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="svcw-card" aria-labelledby="svcw-record-form-heading">
              <h2 id="svcw-record-form-heading">{copy.sections.surveyAndNotice}</h2>
              <div className="svcw-grid">
                <div className="svcw-field">
                  <label htmlFor="svcw-case-id">{copy.labels.caseId}</label>
                  <input
                    id="svcw-case-id"
                    className="svcw-input"
                    value={caseRecord.caseId}
                    onChange={(e) => updateField('caseId', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-vendor-label">{copy.labels.vendorLabel}</label>
                  <input
                    id="svcw-vendor-label"
                    className="svcw-input"
                    value={caseRecord.vendorLabel}
                    onChange={(e) => updateField('vendorLabel', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-municipality">{copy.labels.municipality}</label>
                  <input
                    id="svcw-municipality"
                    className="svcw-input"
                    value={caseRecord.municipality}
                    onChange={(e) => updateField('municipality', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-notice-type">{copy.labels.noticeType}</label>
                  <select
                    id="svcw-notice-type"
                    className="svcw-select"
                    value={caseRecord.noticeType}
                    onChange={(e) => updateField('noticeType', e.target.value)}
                  >
                    {CASE_FOCUS_TYPES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-status">{copy.labels.status}</label>
                  <select
                    id="svcw-status"
                    className="svcw-select"
                    value={caseRecord.status}
                    onChange={(e) => updateField('status', e.target.value)}
                  >
                    {RENEWAL_OBJECTION_STATUSES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-category">{copy.labels.certificateCategory}</label>
                  <select
                    id="svcw-category"
                    className="svcw-select"
                    value={caseRecord.certificateCategory}
                    onChange={(e) => updateField('certificateCategory', e.target.value)}
                  >
                    {CERTIFICATE_CATEGORIES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="svcw-field">
                  <label className="svcw-checkbox-row" htmlFor="svcw-survey-recorded">
                    <input
                      id="svcw-survey-recorded"
                      type="checkbox"
                      checked={Boolean(caseRecord.surveyRecorded)}
                      onChange={(e) => updateField('surveyRecorded', e.target.checked)}
                    />
                    {copy.labels.surveyRecorded}
                  </label>
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-survey-date">{copy.labels.surveyDate}</label>
                  <input
                    id="svcw-survey-date"
                    type="date"
                    className="svcw-input"
                    value={caseRecord.surveyDate}
                    onChange={(e) => updateField('surveyDate', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-survey-id">{copy.labels.surveyId}</label>
                  <input
                    id="svcw-survey-id"
                    className="svcw-input"
                    value={caseRecord.surveyId}
                    onChange={(e) => updateField('surveyId', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-survey-zone">{copy.labels.surveyZone}</label>
                  <input
                    id="svcw-survey-zone"
                    className="svcw-input"
                    value={caseRecord.surveyZone}
                    onChange={(e) => updateField('surveyZone', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-current-zone">{copy.labels.currentZone}</label>
                  <input
                    id="svcw-current-zone"
                    className="svcw-input"
                    value={caseRecord.currentZone}
                    onChange={(e) => updateField('currentZone', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-survey-committee">{copy.labels.surveyCommittee}</label>
                  <input
                    id="svcw-survey-committee"
                    className="svcw-input"
                    value={caseRecord.surveyCommittee}
                    onChange={(e) => updateField('surveyCommittee', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-current-committee">{copy.labels.currentCommittee}</label>
                  <input
                    id="svcw-current-committee"
                    className="svcw-input"
                    value={caseRecord.currentCommittee}
                    onChange={(e) => updateField('currentCommittee', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-notice-issuer">{copy.labels.noticeIssuer}</label>
                  <input
                    id="svcw-notice-issuer"
                    className="svcw-input"
                    value={caseRecord.noticeIssuer}
                    onChange={(e) => updateField('noticeIssuer', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-notice-date">{copy.labels.noticeDate}</label>
                  <input
                    id="svcw-notice-date"
                    type="date"
                    className="svcw-input"
                    value={caseRecord.noticeDate}
                    onChange={(e) => updateField('noticeDate', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-renewal-date">{copy.labels.renewalSubmittedDate}</label>
                  <input
                    id="svcw-renewal-date"
                    type="date"
                    className="svcw-input"
                    value={caseRecord.renewalSubmittedDate}
                    onChange={(e) => updateField('renewalSubmittedDate', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-renewal-target">{copy.labels.renewalTargetDays}</label>
                  <input
                    id="svcw-renewal-target"
                    type="number"
                    min={1}
                    max={365}
                    className="svcw-input"
                    value={caseRecord.renewalTargetDays}
                    onChange={(e) => updateField('renewalTargetDays', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-identity-ref">{copy.labels.identityRef}</label>
                  <input
                    id="svcw-identity-ref"
                    className="svcw-input"
                    value={caseRecord.identityRef}
                    onChange={(e) => updateField('identityRef', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-bank-ref">{copy.labels.bankAccountRef}</label>
                  <input
                    id="svcw-bank-ref"
                    className="svcw-input"
                    value={caseRecord.bankAccountRef}
                    onChange={(e) => updateField('bankAccountRef', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-ifsc-ref">{copy.labels.ifscRef}</label>
                  <input
                    id="svcw-ifsc-ref"
                    className="svcw-input"
                    value={caseRecord.ifscRef}
                    onChange={(e) => updateField('ifscRef', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-upi-ref">{copy.labels.upiRef}</label>
                  <input
                    id="svcw-upi-ref"
                    className="svcw-input"
                    value={caseRecord.upiRef}
                    onChange={(e) => updateField('upiRef', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-phone-ref">{copy.labels.phoneRef}</label>
                  <input
                    id="svcw-phone-ref"
                    className="svcw-input"
                    value={caseRecord.phoneRef}
                    onChange={(e) => updateField('phoneRef', e.target.value)}
                  />
                </div>

                <div className="svcw-field">
                  <label htmlFor="svcw-email-ref">{copy.labels.emailRef}</label>
                  <input
                    id="svcw-email-ref"
                    type="email"
                    className="svcw-input"
                    value={caseRecord.emailRef}
                    onChange={(e) => updateField('emailRef', e.target.value)}
                  />
                </div>

                <div className="svcw-field svcw-field-wide">
                  <label htmlFor="svcw-notes">{copy.labels.caseNotes}</label>
                  <textarea
                    id="svcw-notes"
                    className="svcw-textarea"
                    value={caseRecord.caseNotes}
                    onChange={(e) => updateField('caseNotes', e.target.value)}
                  />
                </div>
              </div>
            </section>

            <section className="svcw-card" aria-labelledby="svcw-certs-heading">
              <h2 id="svcw-certs-heading">{copy.sections.certificates}</h2>
              {caseRecord.certificateRecords.length > 0 && (
                <ul className="svcw-item-list" style={{ marginBottom: '0.9rem' }}>
                  {caseRecord.certificateRecords.map((cert) => (
                    <li key={cert.id} className="svcw-subcard">
                      <strong>{cert.certificateNo || '(unnumbered)'}</strong> · {cert.category}
                      <div>
                        Zone: {cert.zone || '—'} · Issuer: {cert.issuer || '—'} · Dates:{' '}
                        {cert.issueDate || '—'} to {cert.expiryDate || '—'}
                      </div>
                      <button
                        type="button"
                        className="svcw-btn svcw-btn-danger"
                        style={{ marginTop: '0.45rem' }}
                        onClick={() => handleRemoveCertificate(cert.id)}
                      >
                        {copy.actions.remove}
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="svcw-grid">
                <div className="svcw-field">
                  <label htmlFor="svcw-cert-no">Certificate number</label>
                  <input
                    id="svcw-cert-no"
                    className="svcw-input"
                    value={certDraft.certificateNo}
                    onChange={(e) => setCertDraft((d) => ({ ...d, certificateNo: e.target.value }))}
                  />
                </div>
                <div className="svcw-field">
                  <label htmlFor="svcw-cert-cat">Category</label>
                  <select
                    id="svcw-cert-cat"
                    className="svcw-select"
                    value={certDraft.category}
                    onChange={(e) => setCertDraft((d) => ({ ...d, category: e.target.value }))}
                  >
                    {CERTIFICATE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="svcw-field">
                  <label htmlFor="svcw-cert-zone">Zone printed on certificate</label>
                  <input
                    id="svcw-cert-zone"
                    className="svcw-input"
                    value={certDraft.zone}
                    onChange={(e) => setCertDraft((d) => ({ ...d, zone: e.target.value }))}
                  />
                </div>
                <div className="svcw-field">
                  <label htmlFor="svcw-cert-issuer">Issuing office</label>
                  <input
                    id="svcw-cert-issuer"
                    className="svcw-input"
                    value={certDraft.issuer}
                    onChange={(e) => setCertDraft((d) => ({ ...d, issuer: e.target.value }))}
                  />
                </div>
                <div className="svcw-field">
                  <label htmlFor="svcw-cert-issue">Issue date</label>
                  <input
                    id="svcw-cert-issue"
                    type="date"
                    className="svcw-input"
                    value={certDraft.issueDate}
                    onChange={(e) => setCertDraft((d) => ({ ...d, issueDate: e.target.value }))}
                  />
                </div>
                <div className="svcw-field">
                  <label htmlFor="svcw-cert-expiry">Expiry date</label>
                  <input
                    id="svcw-cert-expiry"
                    type="date"
                    className="svcw-input"
                    value={certDraft.expiryDate}
                    onChange={(e) => setCertDraft((d) => ({ ...d, expiryDate: e.target.value }))}
                  />
                </div>
              </div>
              <button
                type="button"
                className="svcw-btn svcw-btn-primary"
                style={{ marginTop: '0.75rem' }}
                onClick={handleAddCertificate}
              >
                {copy.actions.addCertificate}
              </button>
            </section>
          </>
        )}

        {activeTab === 'guidance' && (
          <>
            <section className="svcw-card">
              <div className="svcw-split">
                <div>
                  <h2>{copy.sections.statutory}</h2>
                  <ul className="svcw-item-list">
                    {assessment.statutoryGuidance.map((item) => (
                      <li key={item.id} className="svcw-subcard">
                        <span className="svcw-badge svcw-badge-statutory">
                          {copy.badges.statutory}
                        </span>
                        <h3>{item.sectionRef} — {item.title}</h3>
                        <p>{item.summary}</p>
                        <small>
                          {item.authorityScope} · Verified {item.verificationDate} (v{item.catalogVersion})
                        </small>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h2>{copy.sections.localNotices}</h2>
                  <ul className="svcw-item-list">
                    {assessment.localImplementationNotices.map((notice) => (
                      <li key={notice.id} className="svcw-subcard">
                        <span className="svcw-badge svcw-badge-local">
                          {copy.badges.local}
                        </span>
                        <h3>{notice.title}</h3>
                        <p>{notice.summary}</p>
                        <small>
                          Issuer: {notice.authorityScope} · Published:{' '}
                          {notice.publicationDate || notice.publicationDateNote || 'confirm locally'}
                        </small>
                      </li>
                    ))}
                  </ul>

                  <div className="svcw-subcard" style={{ marginTop: '0.9rem' }}>
                    <h3>{copy.actions.addLocalNotice}</h3>
                    <div className="svcw-grid">
                      <div className="svcw-field">
                        <label htmlFor="svcw-ln-title">Notice title</label>
                        <input
                          id="svcw-ln-title"
                          className="svcw-input"
                          value={noticeDraft.title}
                          onChange={(e) => setNoticeDraft((d) => ({ ...d, title: e.target.value }))}
                        />
                      </div>
                      <div className="svcw-field">
                        <label htmlFor="svcw-ln-issuer">Issuer</label>
                        <input
                          id="svcw-ln-issuer"
                          className="svcw-input"
                          value={noticeDraft.issuer}
                          onChange={(e) => setNoticeDraft((d) => ({ ...d, issuer: e.target.value }))}
                        />
                      </div>
                      <div className="svcw-field">
                        <label htmlFor="svcw-ln-date">Publication date</label>
                        <input
                          id="svcw-ln-date"
                          type="date"
                          className="svcw-input"
                          value={noticeDraft.publicationDate}
                          onChange={(e) =>
                            setNoticeDraft((d) => ({ ...d, publicationDate: e.target.value }))
                          }
                        />
                      </div>
                      <div className="svcw-field svcw-field-wide">
                        <label htmlFor="svcw-ln-summary">Summary</label>
                        <textarea
                          id="svcw-ln-summary"
                          className="svcw-textarea"
                          value={noticeDraft.summary}
                          onChange={(e) =>
                            setNoticeDraft((d) => ({ ...d, summary: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      className="svcw-btn svcw-btn-primary"
                      style={{ marginTop: '0.65rem' }}
                      onClick={handleAddLocalNotice}
                    >
                      {copy.actions.addLocalNotice}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section className="svcw-card" aria-labelledby="svcw-copy-guide-heading">
              <h2 id="svcw-copy-guide-heading">{copy.sections.copyGuide}</h2>
              <ol>
                {assessment.surveyRecordCopySteps.map((step) => (
                  <li key={step.step} style={{ marginBottom: '0.6rem' }}>
                    <strong>{step.title}</strong>
                    <div>{step.detail}</div>
                  </li>
                ))}
              </ol>
            </section>

            <section className="svcw-card" aria-labelledby="svcw-sources-heading">
              <h2 id="svcw-sources-heading">{copy.sections.sources}</h2>
              <ul className="svcw-item-list">
                {assessment.verifiedSources.map((src) => (
                  <li key={src.id} className="svcw-subcard">
                    <span className={getSourceBadgeClass(src.layer)}>
                      {getSourceBadgeLabel(src.layer, copy.badges)}
                    </span>
                    <h3>
                      {isSafeHttpUrl(src.url) ? (
                        <a href={src.url} target="_blank" rel="noopener noreferrer">
                          {src.title}
                        </a>
                      ) : (
                        src.title
                      )}
                    </h3>
                    <p>{src.scopeNote}</p>
                    <small>
                      {src.issuingAuthority} · Published: {src.publicationDate || 'rolling portal'} ·
                      Verified: {src.lastVerifiedDate} · Version: {src.version}
                    </small>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        {activeTab === 'checklist' && (
          <section className="svcw-card" aria-labelledby="svcw-checklist-heading">
            <h2 id="svcw-checklist-heading">
              {copy.sections.checklist} · {assessment.checklist.completedCount}/
              {assessment.checklist.totalCount}
            </h2>
            <progress
              className="svcw-progress"
              value={assessment.checklist.completedCount}
              max={Math.max(assessment.checklist.totalCount, 1)}
              aria-label={copy.sections.checklist}
            />
            {assessment.checklist.items.map((item) => (
              <label key={item.id} className="svcw-checklist-row">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => handleToggleChecklist(item.id)}
                />
                <span>
                  <strong>{item.label}</strong>{' '}
                  {item.redactBeforeSharing && (
                    <span className="svcw-badge svcw-badge-masked">{copy.badges.masked}</span>
                  )}
                  <br />
                  <small>{item.detail}</small>
                </span>
              </label>
            ))}
          </section>
        )}

        {activeTab === 'timeline' && (
          <section className="svcw-card" aria-labelledby="svcw-timeline-heading">
            <h2 id="svcw-timeline-heading">{copy.sections.timeline}</h2>
            {caseRecord.timelineEvents.length === 0 ? (
              <p>{copy.emptyTimeline}</p>
            ) : (
              <ul className="svcw-item-list" style={{ marginBottom: '1rem' }}>
                {caseRecord.timelineEvents.map((ev) => (
                  <li key={ev.id} className="svcw-subcard">
                    <strong>
                      {ev.date || 'undated'} · {ev.type.replace(/_/g, ' ')}
                    </strong>
                    <div>
                      Authority: {ev.authority || '—'} · Ref: {ev.referenceNo || '—'}
                    </div>
                    <p style={{ margin: '0.35rem 0' }}>{ev.summary}</p>
                    <button
                      type="button"
                      className="svcw-btn svcw-btn-danger"
                      onClick={() => handleRemoveTimelineEvent(ev.id)}
                    >
                      {copy.actions.remove}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="svcw-subcard">
              <h3>{copy.actions.addEvent}</h3>
              <div className="svcw-grid">
                <div className="svcw-field">
                  <label htmlFor="svcw-ev-date">Date</label>
                  <input
                    id="svcw-ev-date"
                    type="date"
                    className="svcw-input"
                    value={eventDraft.date}
                    onChange={(e) => setEventDraft((d) => ({ ...d, date: e.target.value }))}
                  />
                </div>
                <div className="svcw-field">
                  <label htmlFor="svcw-ev-type">Update type</label>
                  <select
                    id="svcw-ev-type"
                    className="svcw-select"
                    value={eventDraft.type}
                    onChange={(e) => setEventDraft((d) => ({ ...d, type: e.target.value }))}
                  >
                    {TIMELINE_EVENT_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="svcw-field">
                  <label htmlFor="svcw-ev-auth">Authority / TVC</label>
                  <input
                    id="svcw-ev-auth"
                    className="svcw-input"
                    value={eventDraft.authority}
                    onChange={(e) => setEventDraft((d) => ({ ...d, authority: e.target.value }))}
                  />
                </div>
                <div className="svcw-field">
                  <label htmlFor="svcw-ev-ref">Reference / inward number</label>
                  <input
                    id="svcw-ev-ref"
                    className="svcw-input"
                    value={eventDraft.referenceNo}
                    onChange={(e) => setEventDraft((d) => ({ ...d, referenceNo: e.target.value }))}
                  />
                </div>
                <div className="svcw-field svcw-field-wide">
                  <label htmlFor="svcw-ev-summary">Update summary</label>
                  <textarea
                    id="svcw-ev-summary"
                    className="svcw-textarea"
                    value={eventDraft.summary}
                    onChange={(e) => setEventDraft((d) => ({ ...d, summary: e.target.value }))}
                  />
                </div>
              </div>
              <button
                type="button"
                className="svcw-btn svcw-btn-primary"
                style={{ marginTop: '0.7rem' }}
                onClick={handleAddTimelineEvent}
              >
                {copy.actions.addEvent}
              </button>
            </div>
          </section>
        )}

        {activeTab === 'export' && (
          <section className="svcw-card" aria-labelledby="svcw-export-heading">
            <h2 id="svcw-export-heading">{copy.sections.exportPreview}</h2>
            <p>
              <strong>Masked fields:</strong>{' '}
              {maskedPayload.maskedFields.length > 0
                ? maskedPayload.maskedFields.join(', ')
                : 'None entered'}
            </p>
            <div className="svcw-toolbar-actions" style={{ marginBottom: '0.9rem' }}>
              <button type="button" className="svcw-btn svcw-btn-primary" onClick={handleDownloadJson}>
                {copy.actions.downloadJson}
              </button>
              <button type="button" className="svcw-btn" onClick={handleDownloadText}>
                {copy.actions.downloadText}
              </button>
              <button type="button" className="svcw-btn" onClick={handleCopyMasked}>
                {copy.actions.copyMasked}
              </button>
              <button type="button" className="svcw-btn" onClick={handlePrint}>
                {copy.actions.printSummary}
              </button>
            </div>
            <pre className="svcw-pre" aria-label="Masked case summary preview">
              {maskedText}
            </pre>
          </section>
        )}
      </div>

      {/* Offline printable summary sheet — rendered safely via React text nodes, shown in @media print */}
      <section className="svcw-print-only" aria-hidden="true">
        <h1>{copy.printHeading}</h1>
        <p>{copy.printMetaNote}</p>
        <pre>{maskedText}</pre>
      </section>
    </main>
  );
}
