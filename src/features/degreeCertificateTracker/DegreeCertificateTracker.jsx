import { useMemo, useRef, useState } from 'react';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  DOCUMENT_DISTINCTIONS,
  NATIONAL_ESCALATION_LINKS,
  NON_GUARANTEE_NOTICE,
  PAYMENT_SAFETY_NOTICE,
  POLICY_CATALOG_VERSION,
  PRIVACY_NOTICE,
  UNIVERSITY_POLICIES,
  getUniversityPolicyById,
} from './universityPolicies.js';
import {
  COMMUNICATION_CHANNELS,
  COMMUNICATION_OUTCOMES,
  DISPATCH_MODES,
  DISPATCH_STATUSES,
  SCENARIO_PATHS,
  buildEvidenceIndex,
  buildFollowUpLetterOutline,
  createCommunicationEntry,
  createInitialCaseRecord,
  evaluateApplicationRecord,
  getApplicableProofDefinitions,
  parseImportedDraft,
  serializeDraft,
} from './trackerModel.js';
import './DegreeCertificateTracker.css';

const TABS = [
  { id: 'case', label: 'Case & Path' },
  { id: 'proofs', label: 'Proofs & History' },
  { id: 'guide', label: 'Document Guide' },
  { id: 'policies', label: 'Policies & Links' },
  { id: 'letter', label: 'Letter & Evidence' },
];

const READINESS_LABELS = {
  ready_for_follow_up: { text: 'Ready for Follow-Up', cls: 'dct-badge--ok' },
  incomplete_proofs: { text: 'Missing Proofs / Details', cls: 'dct-badge--warn' },
  safety_blocked: { text: 'Safety Action Needed', cls: 'dct-badge--danger' },
};

const EVIDENCE_STATUS_LABELS = {
  available_by_applicant: 'Available',
  missing: 'Missing',
  optional: 'Optional',
  confirm_if_required_by_university: 'Confirm if required',
  recorded_in_log: 'Logged',
};

const EMPTY_COMM_FORM = {
  date: '',
  channel: 'university_portal',
  office: '',
  reference: '',
  outcome: 'no_response',
  summary: '',
};

export default function DegreeCertificateTracker({ initialPolicyId = 'sppu', initialTab = 'case' }) {
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'case'
  );
  const [record, setRecord] = useState(() => createInitialCaseRecord(initialPolicyId));
  const [commForm, setCommForm] = useState(EMPTY_COMM_FORM);
  const [statusMessage, setStatusMessage] = useState('');
  const [commError, setCommError] = useState('');
  const tabRefs = useRef([]);
  const fileInputRef = useRef(null);

  const policy = useMemo(() => getUniversityPolicyById(record.policyId), [record.policyId]);
  const evaluation = useMemo(
    () => evaluateApplicationRecord(record, policy),
    [record, policy]
  );
  const applicableProofs = useMemo(() => getApplicableProofDefinitions(record), [record]);
  const evidenceIndex = useMemo(
    () => buildEvidenceIndex(record, evaluation),
    [record, evaluation]
  );
  const letterOutline = useMemo(
    () => buildFollowUpLetterOutline(record, policy, evaluation),
    [record, policy, evaluation]
  );

  const readinessMeta = READINESS_LABELS[evaluation.readinessStatus] || READINESS_LABELS.incomplete_proofs;

  const updateField = (field, value) => {
    setRecord((prev) => ({ ...prev, [field]: value }));
  };

  const handlePolicyChange = (newPolicyId) => {
    const nextPolicy = getUniversityPolicyById(newPolicyId);
    setRecord((prev) => ({
      ...prev,
      policyId: nextPolicy.id,
      policyVersion: nextPolicy.policyVersion,
      // Reset policy-dependent proof ticks when switching universities so rules never silently carry over.
      proofsAvailable: {
        ...prev.proofsAvailable,
        college_forwarding_letter: false,
        loss_report_or_affidavit_if_required: false,
      },
    }));
    setStatusMessage(
      `Switched to ${nextPolicy.shortName} policy v${nextPolicy.policyVersion} (effective ${nextPolicy.effectiveDate}). Re-check university-specific proof rules.`
    );
  };

  const toggleProof = (proofId) => {
    setRecord((prev) => ({
      ...prev,
      proofsAvailable: {
        ...prev.proofsAvailable,
        [proofId]: !prev.proofsAvailable?.[proofId],
      },
    }));
  };

  const handleAddCommunication = (event) => {
    event.preventDefault();
    setCommError('');
    if (!commForm.date && !commForm.summary.trim() && !commForm.office.trim()) {
      setCommError('Enter at least a date, office contacted, or brief summary.');
      return;
    }
    const entry = createCommunicationEntry(commForm);
    if (entry.credentialFlags.length > 0) {
      setCommError(
        `Entry blocked: remove sensitive credential/identifier (${entry.credentialFlags.map((f) => f.label).join(', ')}).`
      );
      return;
    }
    if (entry.paymentFlags.length > 0) {
      setCommError(
        `Entry flagged as unofficial payment instruction (${entry.paymentFlags.map((f) => f.label).join(', ')}). Do not accept or record unofficial payment instructions.`
      );
      return;
    }
    setRecord((prev) => ({
      ...prev,
      communicationHistory: [...prev.communicationHistory, entry],
    }));
    setCommForm(EMPTY_COMM_FORM);
    setStatusMessage('Communication log entry added.');
  };

  const handleRemoveCommunication = (id) => {
    setRecord((prev) => ({
      ...prev,
      communicationHistory: prev.communicationHistory.filter((item) => item.id !== id),
    }));
    setStatusMessage('Communication log entry removed.');
  };

  const handleCopyLetter = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(letterOutline);
        setStatusMessage('Follow-up letter outline copied to clipboard.');
      } else {
        setStatusMessage('Clipboard unavailable in this browser. Select and copy the letter text manually.');
      }
    } catch {
      setStatusMessage('Unable to copy automatically. Select and copy the letter text manually.');
    }
  };

  const triggerDownload = (content, filename, mimeType) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadLetter = () => {
    triggerDownload(
      letterOutline,
      `degree-follow-up-${policy.id}-${record.scenarioPath}.txt`,
      'text/plain;charset=utf-8'
    );
    setStatusMessage('Follow-up letter outline downloaded.');
  };

  const handleExportDraft = () => {
    if (evaluation.readinessStatus === 'safety_blocked') {
      setStatusMessage('Remove flagged credentials or unofficial payment instructions before exporting.');
      return;
    }
    triggerDownload(
      serializeDraft(record),
      `degree-tracker-draft-${policy.id}-v${policy.policyVersion}.json`,
      'application/json;charset=utf-8'
    );
    setStatusMessage('Sanitized JSON draft exported. No browser storage writes were made.');
  };

  const handleImportDraft = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseImportedDraft(text);
      if (!result.ok) {
        setStatusMessage(result.error);
        return;
      }
      setRecord(result.record);
      setStatusMessage(result.notice);
    } catch {
      setStatusMessage('Could not read the selected draft file.');
    } finally {
      event.target.value = '';
    }
  };

  const handleReset = () => {
    setRecord(createInitialCaseRecord(policy.id));
    setCommForm(EMPTY_COMM_FORM);
    setCommError('');
    setStatusMessage('Session form cleared. No data is retained in browser storage.');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const activePathMeta =
    SCENARIO_PATHS.find((p) => p.id === evaluation.activePath) || SCENARIO_PATHS[0];

  return (
    <div className="dct-shell">
      <header className="dct-header">
        <div className="dct-header-top">
          <div>
            <p className="dct-eyebrow">Higher Education · Issue #5483</p>
            <h1 className="dct-title">
              Public University Degree Certificate Dispatch &amp; Duplicate Issuance Escalation Tracker
            </h1>
            <p className="dct-subtitle">
              Track degree issuance, convocation delays, returned mail, duplicate requests, name
              corrections, and lost-document procedures with separate versioned university policies.
            </p>
          </div>
          <div className="dct-header-actions dct-no-print">
            <button type="button" className="dct-btn" onClick={handlePrint}>
              Print / Save PDF
            </button>
            <button type="button" className="dct-btn dct-btn--secondary" onClick={handleReset}>
              Clear Session
            </button>
          </div>
        </div>

        <div className="dct-badge-row" aria-label="Case status summary">
          <span className="dct-badge">
            Policy: {policy.shortName} v{policy.policyVersion}
          </span>
          <span className="dct-badge">
            Catalog v{POLICY_CATALOG_VERSION}
          </span>
          <span className="dct-badge">
            Path: {activePathMeta.shortLabel}
          </span>
          <span className={`dct-badge ${readinessMeta.cls}`}>
            {readinessMeta.text} ({evaluation.completenessPercent}%)
          </span>
        </div>

        <div className="dct-banner-stack">
          <div className="dct-banner dct-banner--warn" role="note">
            <strong>No guaranteed timelines:</strong> {NON_GUARANTEE_NOTICE}
          </div>
          <div className="dct-banner" role="note">
            <strong>Official payment channels only:</strong> {PAYMENT_SAFETY_NOTICE}
          </div>
          <div className="dct-banner" role="note">
            <strong>Privacy &amp; no credentials:</strong> {PRIVACY_NOTICE}
          </div>
        </div>

        {evaluation.safetyWarnings.length > 0 && (
          <div className="dct-banner-stack" role="alert" aria-live="assertive">
            {evaluation.safetyWarnings.map((warning) => (
              <div key={warning.code} className="dct-banner dct-banner--danger">
                <strong>Blocked for safety:</strong> {warning.message}
              </div>
            ))}
          </div>
        )}

        <p className="dct-status-msg" role="status" aria-live="polite">
          {statusMessage || 'Session runs locally in memory only — no credentials or drafts are sent to any server.'}
        </p>
      </header>

      <div className="dct-tablist" role="tablist" aria-label="Tracker sections">
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`dct-tab-${tab.id}`}
            type="button"
            role="tab"
            className="dct-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`dct-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: CASE & PATH */}
      <section
        id="dct-panel-case"
        role="tabpanel"
        aria-labelledby="dct-tab-case"
        hidden={activeTab !== 'case'}
        className="dct-screen-panel"
      >
        <div className="dct-card">
          <h2>1. Select University Policy (Versioned Separately)</h2>
          <p className="dct-muted">
            Policies are kept separate per university. Switching universities resets university-specific
            proof confirmations so rules never silently carry over.
          </p>
          <div className="dct-grid">
            <div className="dct-field">
              <label htmlFor="dct-policy">Public University / Policy Record</label>
              <select
                id="dct-policy"
                className="dct-select"
                value={record.policyId}
                onChange={(e) => handlePolicyChange(e.target.value)}
              >
                {UNIVERSITY_POLICIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} — v{item.policyVersion} ({item.state})
                  </option>
                ))}
              </select>
              <span className="dct-hint">
                Effective: {policy.effectiveDate} · Last reviewed: {policy.lastReviewedDate}
              </span>
            </div>

            {policy.id === 'generic_public_university' && (
              <div className="dct-field">
                <label htmlFor="dct-custom-university">Named University (Optional Reference)</label>
                <input
                  id="dct-custom-university"
                  type="text"
                  className="dct-input"
                  value={record.customUniversityName}
                  onChange={(e) => updateField('customUniversityName', e.target.value)}
                  placeholder="e.g., University of Calcutta"
                />
              </div>
            )}
          </div>
        </div>

        <div className="dct-card">
          <h2>2. Choose Separate Request Path</h2>
          <p className="dct-muted">
            Name correction and lost-document replacement are strictly separate paths with different
            proof checklists and follow-up language.
          </p>
          <div className="dct-path-grid" role="group" aria-label="Degree request scenario path">
            {SCENARIO_PATHS.map((path) => {
              const selected = record.scenarioPath === path.id;
              return (
                <button
                  key={path.id}
                  type="button"
                  aria-pressed={selected}
                  className={`dct-path-card${selected ? ' dct-path-card--active' : ''}`}
                  onClick={() => updateField('scenarioPath', path.id)}
                >
                  <span className="dct-path-card-title">{path.label}</span>
                  <span className="dct-path-card-desc">{path.description}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="dct-card">
          <h2>3. Academic, Application &amp; Dispatch Details</h2>
          <div className="dct-grid">
            <div className="dct-field">
              <label htmlFor="dct-exam-year">Examination Year</label>
              <input
                id="dct-exam-year"
                type="text"
                className="dct-input"
                value={record.examYear}
                onChange={(e) => updateField('examYear', e.target.value)}
                placeholder="e.g., 2024"
              />
            </div>

            <div className="dct-field">
              <label htmlFor="dct-programme">Programme / Degree</label>
              <input
                id="dct-programme"
                type="text"
                className="dct-input"
                value={record.programme}
                onChange={(e) => updateField('programme', e.target.value)}
                placeholder="e.g., B.E. Computer Engineering"
              />
            </div>

            <div className="dct-field">
              <label htmlFor="dct-result-date">Result Publication Date</label>
              <input
                id="dct-result-date"
                type="date"
                className="dct-input"
                value={record.resultPublicationDate}
                onChange={(e) => updateField('resultPublicationDate', e.target.value)}
              />
            </div>

            <div className="dct-field">
              <label htmlFor="dct-app-ref">Application Reference Number</label>
              <input
                id="dct-app-ref"
                type="text"
                className="dct-input"
                value={record.applicationRef}
                onChange={(e) => updateField('applicationRef', e.target.value)}
                placeholder="e.g., CONV-2026-00412"
              />
            </div>

            <div className="dct-field">
              <label htmlFor="dct-app-date">Application Date</label>
              <input
                id="dct-app-date"
                type="date"
                className="dct-input"
                value={record.applicationDate}
                onChange={(e) => updateField('applicationDate', e.target.value)}
              />
            </div>

            <div className="dct-field">
              <label htmlFor="dct-fee-ref">Official Fee Receipt / Challan Ref</label>
              <input
                id="dct-fee-ref"
                type="text"
                className="dct-input"
                value={record.feeReceiptRef}
                onChange={(e) => updateField('feeReceiptRef', e.target.value)}
                placeholder="Official receipt ref only — no card/bank/UPI PIN"
              />
            </div>

            <div className="dct-field">
              <label htmlFor="dct-dispatch-mode">Dispatch / Collection Mode</label>
              <select
                id="dct-dispatch-mode"
                className="dct-select"
                value={record.dispatchMode}
                onChange={(e) => updateField('dispatchMode', e.target.value)}
              >
                {DISPATCH_MODES.map((mode) => (
                  <option key={mode.id} value={mode.id}>
                    {mode.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dct-field">
              <label htmlFor="dct-dispatch-status">Current Dispatch Status</label>
              <select
                id="dct-dispatch-status"
                className="dct-select"
                value={record.dispatchStatus}
                onChange={(e) => updateField('dispatchStatus', e.target.value)}
              >
                {DISPATCH_STATUSES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>

            {(record.scenarioPath === 'convocation_delay' ||
              record.dispatchStatus === 'awaiting_convocation') && (
              <div className="dct-field dct-field--full">
                <label htmlFor="dct-convocation-cycle">Convocation Cycle / Official Notice Ref</label>
                <input
                  id="dct-convocation-cycle"
                  type="text"
                  className="dct-input"
                  value={record.convocationCycle}
                  onChange={(e) => updateField('convocationCycle', e.target.value)}
                  placeholder="e.g., 124th Convocation Notice dated 2026-04-10"
                />
              </div>
            )}

            {(record.scenarioPath === 'returned_mail' ||
              record.dispatchStatus === 'returned_to_sender') && (
              <>
                <div className="dct-field">
                  <label htmlFor="dct-tracking-ref">Postal Tracking Reference</label>
                  <input
                    id="dct-tracking-ref"
                    type="text"
                    className="dct-input"
                    value={record.trackingRef}
                    onChange={(e) => updateField('trackingRef', e.target.value)}
                    placeholder="e.g., EM123456789IN"
                  />
                </div>
                <div className="dct-field">
                  <label htmlFor="dct-returned-reason">Returned Mail Reason (From Tracking)</label>
                  <input
                    id="dct-returned-reason"
                    type="text"
                    className="dct-input"
                    value={record.returnedReason}
                    onChange={(e) => updateField('returnedReason', e.target.value)}
                    placeholder="e.g., Addressee shifted / unclaimed"
                  />
                </div>
              </>
            )}

            {record.scenarioPath === 'name_correction' && (
              <>
                <div className="dct-field">
                  <label htmlFor="dct-printed-name">Name Spelling Currently Printed (Mismatch)</label>
                  <input
                    id="dct-printed-name"
                    type="text"
                    className="dct-input"
                    value={record.printedNameNote}
                    onChange={(e) => updateField('printedNameNote', e.target.value)}
                    placeholder="Note the erroneous spelling / initial mismatch"
                  />
                </div>
                <div className="dct-field">
                  <label htmlFor="dct-expected-name">Expected Spelling (Per Qualifying Record)</label>
                  <input
                    id="dct-expected-name"
                    type="text"
                    className="dct-input"
                    value={record.expectedNameNote}
                    onChange={(e) => updateField('expectedNameNote', e.target.value)}
                    placeholder="Note verified spelling from qualifying marksheet"
                  />
                </div>
              </>
            )}

            {record.scenarioPath === 'lost_document' && (
              <div className="dct-field">
                <label htmlFor="dct-loss-date">Reported Loss / Damage Date (Optional)</label>
                <input
                  id="dct-loss-date"
                  type="date"
                  className="dct-input"
                  value={record.lossDate}
                  onChange={(e) => updateField('lossDate', e.target.value)}
                />
              </div>
            )}

            <div className="dct-field dct-field--full">
              <div className="dct-checkbox-row">
                <input
                  id="dct-affiliated-toggle"
                  type="checkbox"
                  checked={record.isAffiliatedCollege}
                  onChange={(e) => updateField('isAffiliatedCollege', e.target.checked)}
                />
                <label htmlFor="dct-affiliated-toggle">
                  <strong>Affiliated / constituent college graduate</strong> — include college
                  forwarding/endorsement routing and checklist items.
                </label>
              </div>
            </div>

            {record.isAffiliatedCollege && (
              <>
                <div className="dct-field">
                  <label htmlFor="dct-college-name">Affiliated College Name</label>
                  <input
                    id="dct-college-name"
                    type="text"
                    className="dct-input"
                    value={record.affiliatedCollegeName}
                    onChange={(e) => updateField('affiliatedCollegeName', e.target.value)}
                    placeholder="e.g., Government College of Engineering"
                  />
                </div>
                <div className="dct-field">
                  <label htmlFor="dct-college-ref">College Forwarding / Dispatch Ref</label>
                  <input
                    id="dct-college-ref"
                    type="text"
                    className="dct-input"
                    value={record.collegeEndorsementRef}
                    onChange={(e) => updateField('collegeEndorsementRef', e.target.value)}
                    placeholder="e.g., GCE/EXAM/2026/88"
                  />
                </div>
              </>
            )}

            <div className="dct-field dct-field--full">
              <label htmlFor="dct-notes">Private Session Notes (No Credentials / No Unofficial Payment Info)</label>
              <textarea
                id="dct-notes"
                className="dct-textarea"
                value={record.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                placeholder="Keep factual reminders only. Do not enter passwords, OTPs, Aadhaar, PAN, or personal UPI instructions."
              />
            </div>
          </div>
        </div>

        <div className="dct-card">
          <h2>Recommended Next Steps ({activePathMeta.shortLabel})</h2>
          {evaluation.affiliatedCollegeRouting.active && (
            <div className="dct-banner" role="note" style={{ marginBottom: '0.75rem' }}>
              <strong>Affiliated college routing:</strong> {evaluation.affiliatedCollegeRouting.guidance}
            </div>
          )}
          <ul className="dct-list">
            {evaluation.recommendedNextActions.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* TAB 2: PROOFS & HISTORY */}
      <section
        id="dct-panel-proofs"
        role="tabpanel"
        aria-labelledby="dct-tab-proofs"
        hidden={activeTab !== 'proofs'}
        className="dct-screen-panel"
      >
        <div className="dct-card">
          <h2>Missing Application &amp; Fee Proof Check</h2>
          <p className="dct-muted">
            Mark which official proofs you hold privately. No files or credentials are uploaded or
            collected here.
          </p>
          <div className="dct-progress-wrap">
            <p aria-live="polite" style={{ margin: '0 0 0.3rem', fontWeight: 600 }}>
              Proof readiness: {evaluation.completenessPercent}% ({evaluation.missingProofs.length}{' '}
              required proof item(s) missing)
            </p>
            <div
              className="dct-progress-bar"
              role="progressbar"
              aria-valuenow={evaluation.completenessPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Required proof readiness"
            >
              <div
                className="dct-progress-fill"
                style={{ width: `${evaluation.completenessPercent}%` }}
              />
            </div>
          </div>

          {evaluation.missingMetadata.length > 0 && (
            <div className="dct-banner dct-banner--warn" role="note" style={{ marginBottom: '0.8rem' }}>
              <strong>Missing case references:</strong> {evaluation.missingMetadata.join(', ')}.
            </div>
          )}

          <ul className="dct-proof-list">
            {applicableProofs.map((def) => {
              const checked = Boolean(record.proofsAvailable?.[def.id]);
              return (
                <li key={def.id} className="dct-checkbox-row">
                  <input
                    id={`dct-proof-${def.id}`}
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleProof(def.id)}
                  />
                  <div>
                    <label htmlFor={`dct-proof-${def.id}`}>
                      <strong>{def.label}</strong> ({def.category})
                      {def.conditional ? ' — confirm if required by university' : ''}
                    </label>
                    <p className="dct-proof-meta">{def.note}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="dct-card">
          <h2>Communication History Log</h2>
          <p className="dct-muted">
            Record dated follow-ups with the examination branch, registrar, or affiliated college.
            Credentials and unofficial payment requests are automatically blocked.
          </p>

          <form onSubmit={handleAddCommunication}>
            <div className="dct-grid dct-grid--three">
              <div className="dct-field">
                <label htmlFor="dct-comm-date">Date</label>
                <input
                  id="dct-comm-date"
                  type="date"
                  className="dct-input"
                  value={commForm.date}
                  onChange={(e) => setCommForm((prev) => ({ ...prev, date: e.target.value }))}
                />
              </div>

              <div className="dct-field">
                <label htmlFor="dct-comm-channel">Channel</label>
                <select
                  id="dct-comm-channel"
                  className="dct-select"
                  value={commForm.channel}
                  onChange={(e) => setCommForm((prev) => ({ ...prev, channel: e.target.value }))}
                >
                  {COMMUNICATION_CHANNELS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dct-field">
                <label htmlFor="dct-comm-outcome">Outcome</label>
                <select
                  id="dct-comm-outcome"
                  className="dct-select"
                  value={commForm.outcome}
                  onChange={(e) => setCommForm((prev) => ({ ...prev, outcome: e.target.value }))}
                >
                  {COMMUNICATION_OUTCOMES.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dct-field">
                <label htmlFor="dct-comm-office">Office / Branch Contacted</label>
                <input
                  id="dct-comm-office"
                  type="text"
                  className="dct-input"
                  value={commForm.office}
                  onChange={(e) => setCommForm((prev) => ({ ...prev, office: e.target.value }))}
                  placeholder="e.g., Convocation Section"
                />
              </div>

              <div className="dct-field">
                <label htmlFor="dct-comm-ref">Ticket / Diary / Letter Ref</label>
                <input
                  id="dct-comm-ref"
                  type="text"
                  className="dct-input"
                  value={commForm.reference}
                  onChange={(e) => setCommForm((prev) => ({ ...prev, reference: e.target.value }))}
                  placeholder="e.g., GRV-2026-991"
                />
              </div>

              <div className="dct-field dct-field--full">
                <label htmlFor="dct-comm-summary">Brief Factual Summary</label>
                <input
                  id="dct-comm-summary"
                  type="text"
                  className="dct-input"
                  value={commForm.summary}
                  onChange={(e) => setCommForm((prev) => ({ ...prev, summary: e.target.value }))}
                  placeholder="What was asked and what official reply was received?"
                />
              </div>
            </div>

            {commError && (
              <div className="dct-banner dct-banner--danger" role="alert" style={{ marginTop: '0.75rem' }}>
                {commError}
              </div>
            )}

            <div className="dct-btn-row">
              <button type="submit" className="dct-btn">
                Add Communication Entry
              </button>
            </div>
          </form>

          <h3>Logged Entries ({record.communicationHistory.length})</h3>
          {record.communicationHistory.length === 0 ? (
            <p className="dct-muted">No communication entries recorded yet.</p>
          ) : (
            <div className="dct-table-wrap">
              <table className="dct-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Office &amp; Channel</th>
                    <th>Reference</th>
                    <th>Outcome</th>
                    <th>Summary</th>
                    <th className="dct-no-print">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {record.communicationHistory.map((entry) => {
                    const chLabel =
                      COMMUNICATION_CHANNELS.find((c) => c.id === entry.channel)?.label ||
                      entry.channel;
                    const outLabel =
                      COMMUNICATION_OUTCOMES.find((o) => o.id === entry.outcome)?.label ||
                      entry.outcome;
                    return (
                      <tr key={entry.id}>
                        <td>{entry.date || '—'}</td>
                        <td>
                          <strong>{entry.office || 'University Office'}</strong>
                          <br />
                          <span className="dct-hint">{chLabel}</span>
                        </td>
                        <td>{entry.reference || '—'}</td>
                        <td>{outLabel}</td>
                        <td>{entry.summary || '—'}</td>
                        <td className="dct-no-print">
                          <button
                            type="button"
                            className="dct-btn dct-btn--danger"
                            onClick={() => handleRemoveCommunication(entry.id)}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* TAB 3: DOCUMENT GUIDE */}
      <section
        id="dct-panel-guide"
        role="tabpanel"
        aria-labelledby="dct-tab-guide"
        hidden={activeTab !== 'guide'}
        className="dct-screen-panel"
      >
        <div className="dct-card">
          <h2>Distinctions: Provisional, Degree Certificate, Transcript &amp; Duplicate Issuance</h2>
          <p className="dct-muted">
            Choosing the wrong document service can delay processing or require refiling. Verify
            exact nomenclature on your university’s latest notification.
          </p>
          <div className="dct-table-wrap">
            <table className="dct-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Purpose</th>
                  <th>Issued By</th>
                  <th>Prerequisite</th>
                  <th>Common Confusion</th>
                </tr>
              </thead>
              <tbody>
                {DOCUMENT_DISTINCTIONS.map((doc) => (
                  <tr key={doc.id}>
                    <td>
                      <strong>{doc.name}</strong>
                    </td>
                    <td>{doc.purpose}</td>
                    <td>{doc.issuedBy}</td>
                    <td>{doc.prerequisite}</td>
                    <td>{doc.commonConfusion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="dct-card">
          <h2>Name Correction vs Lost Document (Always Separate Paths)</h2>
          <div className="dct-grid">
            <div className="dct-banner">
              <strong>Name Mismatch / Correction Path:</strong> Used when your name is misspelled or
              inconsistent with qualifying records. Request underlying examination-record correction
              first, then revised award issuance. Do <em>not</em> file a lost-document duplicate
              request for a spelling error.
            </div>
            <div className="dct-banner dct-banner--warn">
              <strong>Lost / Damaged Document Path:</strong> Used only when an already-conferred
              original degree certificate is lost, stolen, or destroyed. Confirm whether your
              university mandates an FIR/loss report, affidavit, or public notice before paying
              external preparation costs.
            </div>
          </div>
        </div>
      </section>

      {/* TAB 4: POLICIES & LINKS */}
      <section
        id="dct-panel-policies"
        role="tabpanel"
        aria-labelledby="dct-tab-policies"
        hidden={activeTab !== 'policies'}
        className="dct-screen-panel"
      >
        <div className="dct-card">
          <h2>
            {policy.name} — Policy Version v{policy.policyVersion}
          </h2>
          <p className="dct-muted">
            Type: {policy.type} · State/Scope: {policy.state} · Effective: {policy.effectiveDate} ·
            Last reviewed: {policy.lastReviewedDate}
          </p>

          <h3>Affiliated College Routing</h3>
          <p>{policy.routingNote}</p>

          <h3>Convocation &amp; Dispatch Note (Non-Guaranteed)</h3>
          <p>{policy.convocationPolicy}</p>

          <h3>Official Payment Channels Only</h3>
          <p>{policy.officialPaymentChannels}</p>
          <ul className="dct-list">
            {policy.unofficialPaymentWarnings.map((warn, i) => (
              <li key={i}>{warn}</li>
            ))}
          </ul>

          <h3>Version History</h3>
          <ul className="dct-list">
            {policy.policyHistory.map((hist) => (
              <li key={hist.version}>
                <strong>v{hist.version}</strong> ({hist.date}): {hist.note}
              </li>
            ))}
          </ul>
        </div>

        <div className="dct-card">
          <h2>Official Escalation &amp; Grievance Channels</h2>
          <p className="dct-muted">
            Confirm all notices and fee schedules directly on these official domains before acting.
          </p>
          <ol className="dct-list">
            {evaluation.escalationChannels.map((channel) => (
              <li key={`${channel.step}-${channel.office}`}>
                <a
                  href={channel.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dct-link"
                >
                  {channel.office}
                </a>{' '}
                — {channel.note}
              </li>
            ))}
          </ol>

          <h3>National Reference Portals</h3>
          <ul className="dct-list">
            {NATIONAL_ESCALATION_LINKS.map((item) => {
              const href = safeHttpUrl(item.url);
              if (!href) return null;
              return (
                <li key={href}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dct-link"
                  >
                    {item.label}
                  </a>{' '}
                  — {item.scope}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* TAB 5: LETTER & EVIDENCE */}
      <section
        id="dct-panel-letter"
        role="tabpanel"
        aria-labelledby="dct-tab-letter"
        hidden={activeTab !== 'letter'}
        className="dct-screen-panel"
      >
        <div className="dct-card">
          <h2>Concise Follow-Up Letter Outline</h2>
          <p className="dct-muted">
            Fill your personal name and enrolment details offline on your final letter. Never paste
            passwords, OTPs, or unofficial payment details.
          </p>
          <div className="dct-btn-row dct-no-print">
            <button type="button" className="dct-btn" onClick={handleCopyLetter}>
              Copy Letter Outline
            </button>
            <button
              type="button"
              className="dct-btn dct-btn--secondary"
              onClick={handleDownloadLetter}
            >
              Download .txt Outline
            </button>
            <button type="button" className="dct-btn dct-btn--secondary" onClick={handlePrint}>
              Print / Save PDF
            </button>
          </div>
          <pre className="dct-letter-pre" aria-label="Generated follow-up letter outline">
            {letterOutline}
          </pre>
        </div>

        <div className="dct-card">
          <h2>Numbered Evidence Index</h2>
          <div className="dct-table-wrap">
            <table className="dct-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Evidence Item</th>
                  <th>Category</th>
                  <th>Reference / Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {evidenceIndex.map((item) => (
                  <tr key={item.code}>
                    <td>
                      <strong>{item.code}</strong>
                    </td>
                    <td>{item.title}</td>
                    <td>{item.category}</td>
                    <td>{item.reference}</td>
                    <td>{EVIDENCE_STATUS_LABELS[item.status] || item.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="dct-btn-row dct-no-print">
            <button
              type="button"
              className="dct-btn dct-btn--secondary"
              onClick={handleExportDraft}
            >
              Export Sanitized JSON Draft
            </button>
            <button
              type="button"
              className="dct-btn dct-btn--secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              Import JSON Draft
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="dct-sr-only"
              aria-label="Import saved JSON draft"
              onChange={handleImportDraft}
            />
          </div>
        </div>
      </section>

      {/* PRINT-ONLY CONSOLIDATED PACKET */}
      <section className="dct-print-only" aria-label="Printable follow-up packet">
        <div className="dct-card">
          <h2>Case Summary (Printable Packet)</h2>
          <p>
            <strong>University Policy:</strong> {policy.name} (v{policy.policyVersion}, effective{' '}
            {policy.effectiveDate})
          </p>
          <p>
            <strong>Path:</strong> {activePathMeta.label} | <strong>Exam Year:</strong>{' '}
            {record.examYear || '—'} | <strong>Programme:</strong> {record.programme || '—'}
          </p>
          <p>
            <strong>Result Publication:</strong> {record.resultPublicationDate || '—'} |{' '}
            <strong>Application Ref:</strong> {record.applicationRef || '—'} |{' '}
            <strong>Fee Receipt Ref:</strong> {record.feeReceiptRef || '—'}
          </p>
          {record.isAffiliatedCollege && (
            <p>
              <strong>Affiliated College:</strong> {record.affiliatedCollegeName || '—'} |{' '}
              <strong>Forwarding Ref:</strong> {record.collegeEndorsementRef || '—'}
            </p>
          )}
        </div>

        <div className="dct-card">
          <h2>Follow-Up Letter Outline</h2>
          <pre className="dct-letter-pre">{letterOutline}</pre>
        </div>

        <div className="dct-card">
          <h2>Numbered Evidence Index</h2>
          <table className="dct-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Evidence Item</th>
                <th>Category</th>
                <th>Reference</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {evidenceIndex.map((item) => (
                <tr key={`print-${item.code}`}>
                  <td>{item.code}</td>
                  <td>{item.title}</td>
                  <td>{item.category}</td>
                  <td>{item.reference}</td>
                  <td>{EVIDENCE_STATUS_LABELS[item.status] || item.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
