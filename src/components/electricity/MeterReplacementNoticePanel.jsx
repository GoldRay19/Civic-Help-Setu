import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileWarning,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_REFERENCE_DATE,
  ENTRY_ORIGINS,
  ENTRY_ORIGIN_LABELS,
  JURISDICTION_LEVELS,
  METER_TEST_TYPES,
  REPLACEMENT_AUTHORITATIVE_SOURCES,
  REPLACEMENT_DISCLAIMER,
  REPLACEMENT_EVIDENCE_CHECKLIST,
  REPLACEMENT_GLOSSARY,
  REPLACEMENT_NOTICE_TYPES,
  TEST_REQUEST_STATUSES,
  analyzeReplacementAndConsumptionContinuity,
  buildReplacementDisputePrintSummary,
  calculateDisputeReadinessProgress,
  filterReplacementSourcesByJurisdiction,
  validateMeterReplacementNotice,
  validateMeterTestRequest,
} from '../../services/meterReplacementNoticeService';

const MRN_JURISDICTIONS = Object.freeze([
  'All',
  'All India',
  'Delhi',
  'Maharashtra',
  'Uttar Pradesh',
  'Karnataka',
]);

function renderVerificationBadge(status) {
  switch (status) {
    case 'verified':
      return <span className="ume-badge ume-badge-binding">Verified Source</span>;
    case 'stale':
      return <span className="ume-badge ume-badge-stale">Stale — Re-check</span>;
    case 'conflicting':
      return <span className="ume-badge ume-badge-unverified">Conflicting Guidance</span>;
    case 'superseded':
      return <span className="ume-badge ume-badge-stale">Superseded / Archived</span>;
    case 'unavailable':
      return <span className="ume-badge ume-badge-unverified">Unavailable</span>;
    case 'incomplete':
      return <span className="ume-badge ume-badge-unverified">Incomplete</span>;
    default:
      return <span className="ume-badge ume-badge-unverified">Awaiting Verification</span>;
  }
}

function renderOriginBadge(entryOrigin, plainLanguage) {
  const meta = ENTRY_ORIGIN_LABELS[entryOrigin] || ENTRY_ORIGIN_LABELS.user_entered;
  const cls =
    entryOrigin === ENTRY_ORIGINS.OFFICIALLY_CONFIRMED_REF
      ? 'ume-badge ume-badge-note'
      : 'ume-badge ume-badge-unverified';
  return (
    <span className={cls} title={meta.disclaimer}>
      {plainLanguage ? meta.plainLabel : meta.label}
    </span>
  );
}

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(href);
}

export default function MeterReplacementNoticePanel({
  intake,
  readings = [],
  inspections = [],
  replacementNotices = [],
  setReplacementNotices,
  testRequests = [],
  setTestRequests,
  checkedEvidenceIds = [],
  setCheckedEvidenceIds,
  plainLanguage = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
  draftRestored = false,
  onAnnounce,
  sources = REPLACEMENT_AUTHORITATIVE_SOURCES,
}) {
  // Replacement Notice form state
  const [noticeType, setNoticeType] = useState('scheduled_smart_meter');
  const [issuingAuthority, setIssuingAuthority] = useState('');
  const [noticeJurisdiction, setNoticeJurisdiction] = useState(
    intake?.jurisdiction && intake.jurisdiction !== 'All India' ? intake.jurisdiction : 'Delhi'
  );
  const [noticeDate, setNoticeDate] = useState(referenceDate);
  const [replacementDate, setReplacementDate] = useState('');
  const [noticeRefMasked, setNoticeRefMasked] = useState('');
  const [oldMeterSerialMasked, setOldMeterSerialMasked] = useState('');
  const [newMeterSerialMasked, setNewMeterSerialMasked] = useState('');
  const [oldFinalReading, setOldFinalReading] = useState('');
  const [newOpeningReading, setNewOpeningReading] = useState('');
  const [multiplyingFactor, setMultiplyingFactor] = useState('1');
  const [sealingMemoReceived, setSealingMemoReceived] = useState(false);
  const [sealingMemoRefMasked, setSealingMemoRefMasked] = useState('');
  const [advanceNoticeReceived, setAdvanceNoticeReceived] = useState(true);
  const [noticeOrigin, setNoticeOrigin] = useState(ENTRY_ORIGINS.USER_ENTERED);
  const [noticeNotes, setNoticeNotes] = useState('');
  const [noticeError, setNoticeError] = useState('');

  // Test Request form state
  const [testType, setTestType] = useState('check_meter_onsite');
  const [requestDate, setRequestDate] = useState(referenceDate);
  const [testStatus, setTestStatus] = useState('preparing');
  const [authorityOrLabName, setAuthorityOrLabName] = useState('');
  const [receiptRefMasked, setReceiptRefMasked] = useState('');
  const [witnessedRequested, setWitnessedRequested] = useState(true);
  const [reportedErrorPct, setReportedErrorPct] = useState('');
  const [testOrigin, setTestOrigin] = useState(ENTRY_ORIGINS.USER_ENTERED);
  const [testNotes, setTestNotes] = useState('');
  const [testError, setTestError] = useState('');

  // Source filter state
  const [srcJurisdiction, setSrcJurisdiction] = useState('All');
  const [srcLevel, setSrcLevel] = useState('All');
  const [showSuperseded, setShowSuperseded] = useState(false);

  const announce = (msg) => {
    if (typeof onAnnounce === 'function') onAnnounce(msg);
  };

  const analysis = useMemo(
    () =>
      analyzeReplacementAndConsumptionContinuity({
        notices: replacementNotices,
        readings,
        testRequests,
        inspections,
      }),
    [replacementNotices, readings, testRequests, inspections]
  );

  const progress = useMemo(
    () =>
      calculateDisputeReadinessProgress({
        checkedEvidenceIds,
        notices: replacementNotices,
        readings,
        testRequests,
      }),
    [checkedEvidenceIds, replacementNotices, readings, testRequests]
  );

  const { filtered: filteredSources, groupedByLevel } = useMemo(
    () =>
      filterReplacementSourcesByJurisdiction(sources, {
        jurisdiction: srcJurisdiction,
        authorityLevel: srcLevel,
        includeSuperseded: showSuperseded,
        asOfDate: referenceDate,
      }),
    [sources, srcJurisdiction, srcLevel, showSuperseded, referenceDate]
  );

  const printSummary = useMemo(
    () =>
      buildReplacementDisputePrintSummary({
        intake,
        notices: replacementNotices,
        testRequests,
        analysis,
        checkedEvidenceIds,
        sources: filteredSources,
        asOfDate: referenceDate,
      }),
    [intake, replacementNotices, testRequests, analysis, checkedEvidenceIds, filteredSources, referenceDate]
  );

  const handleAddNotice = (e) => {
    e.preventDefault();
    setNoticeError('');
    const res = validateMeterReplacementNotice(
      {
        noticeType,
        issuingAuthority,
        jurisdiction: noticeJurisdiction,
        noticeDate,
        replacementDate,
        noticeRefMasked,
        oldMeterSerialMasked,
        newMeterSerialMasked,
        oldFinalReading,
        newOpeningReading,
        multiplyingFactor,
        sealingMemoReceived,
        sealingMemoRefMasked,
        advanceNoticeReceived,
        entryOrigin: noticeOrigin,
        notes: noticeNotes,
      },
      replacementNotices
    );
    if (!res.ok) {
      setNoticeError(res.errors[0]);
      announce(res.errors[0]);
      return;
    }
    setReplacementNotices((prev) => [...prev, res.normalized]);
    setIssuingAuthority('');
    setNoticeRefMasked('');
    setOldMeterSerialMasked('');
    setNewMeterSerialMasked('');
    setOldFinalReading('');
    setNewOpeningReading('');
    setSealingMemoRefMasked('');
    setNoticeNotes('');
    announce(`Logged meter replacement notice ${res.normalized.noticeRefMasked} as ${ENTRY_ORIGIN_LABELS[res.normalized.entryOrigin].label}.`);
  };

  const handleAddTestRequest = (e) => {
    e.preventDefault();
    setTestError('');
    const res = validateMeterTestRequest(
      {
        testType,
        requestDate,
        status: testStatus,
        authorityOrLabName,
        receiptRefMasked,
        witnessedRequested,
        reportedErrorPct,
        entryOrigin: testOrigin,
        notes: testNotes,
      },
      testRequests
    );
    if (!res.ok) {
      setTestError(res.errors[0]);
      announce(res.errors[0]);
      return;
    }
    setTestRequests((prev) => [...prev, res.normalized]);
    setAuthorityOrLabName('');
    setReceiptRefMasked('');
    setReportedErrorPct('');
    setTestNotes('');
    announce(`Logged meter test request ${res.normalized.receiptRefMasked}.`);
  };

  const toggleEvidenceItem = (id) => {
    setCheckedEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="ume-mrn-container" data-testid="mrn-panel">
      {/* Independent Civic-Info Notice */}
      <div className="ume-banner ume-banner-info" role="note">
        <div>
          <strong>Electricity Meter Replacement &amp; Consumption Dispute Aid:</strong>{' '}
          {REPLACEMENT_DISCLAIMER}
        </div>
      </div>

      {draftRestored && (
        <div className="ume-banner ume-banner-info" data-testid="mrn-draft-restored" role="status">
          <span>
            <CheckCircle2 size={15} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
            <strong>Saved Local Draft Restored:</strong> Your previously saved masked replacement records and checklist ticks were loaded for this account. Review dates before acting.
          </span>
        </div>
      )}

      {/* Guided Citizen Journey Progress */}
      <section className="ume-card" aria-labelledby="mrn-journey-heading" style={{ marginBottom: '1rem' }}>
        <div className="ume-mrn-progress-header">
          <div>
            <h2 id="mrn-journey-heading">Guided Electricity Replacement &amp; Dispute Journey</h2>
            <p className="ume-mrn-muted">
              Complete the required evidence steps below. Required items are separated from optional items so you know what to gather first.
            </p>
          </div>
          <span className="ume-badge ume-badge-binding" data-testid="mrn-progress-label">
            {progress.requiredDone}/{progress.requiredTotal} Required ({progress.percent}%)
          </span>
        </div>

        <div
          className="ume-mrn-progressbar"
          role="progressbar"
          aria-label="Required meter replacement evidence progress"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="ume-mrn-progressbar-fill" style={{ width: `${progress.percent}%` }} />
        </div>

        <ol className="ume-mrn-steps">
          {progress.steps.map((step) => (
            <li
              key={step.id}
              className={`ume-mrn-step ${step.complete ? 'ume-mrn-step-done' : ''}`}
            >
              <strong>{plainLanguage ? step.plainLabel : step.label}</strong>
              <p>{step.guidance}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Forms Grid: Notice & Test Request */}
      <div className="ume-grid">
        {/* Replacement Notice Form */}
        <section className="ume-card" aria-labelledby="mrn-notice-form-heading">
          <h2 id="mrn-notice-form-heading">1. Log Meter Replacement Notice</h2>
          <p className="ume-mrn-muted">
            Use masked references only (never enter full consumer numbers, Aadhaar, PAN, mobile numbers, emails, OTPs, or passwords).
          </p>
          <form onSubmit={handleAddNotice} noValidate>
            <div className="ume-form-grid">
              <div className="ume-field">
                <label htmlFor="mrn-notice-type">Replacement Reason</label>
                <select
                  id="mrn-notice-type"
                  value={noticeType}
                  onChange={(e) => setNoticeType(e.target.value)}
                >
                  {REPLACEMENT_NOTICE_TYPES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {plainLanguage ? item.plainLabel : item.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-issuing-auth">Issuing Electricity Company / Office *</label>
                <input
                  id="mrn-issuing-auth"
                  type="text"
                  value={issuingAuthority}
                  onChange={(e) => setIssuingAuthority(e.target.value)}
                  placeholder="e.g., Local DISCOM Sub-Division"
                  required
                />
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-notice-jurisdiction">State / Jurisdiction *</label>
                <select
                  id="mrn-notice-jurisdiction"
                  value={noticeJurisdiction}
                  onChange={(e) => setNoticeJurisdiction(e.target.value)}
                >
                  {MRN_JURISDICTIONS.filter((j) => j !== 'All' && j !== 'All India').map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-notice-origin">Record Source Label</label>
                <select
                  id="mrn-notice-origin"
                  value={noticeOrigin}
                  onChange={(e) => setNoticeOrigin(e.target.value)}
                >
                  <option value={ENTRY_ORIGINS.USER_ENTERED}>
                    User-entered note (not official status)
                  </option>
                  <option value={ENTRY_ORIGINS.OFFICIALLY_CONFIRMED_REF}>
                    Copied from official notice/slip
                  </option>
                </select>
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-notice-date">Notice Date *</label>
                <input
                  id="mrn-notice-date"
                  type="date"
                  value={noticeDate}
                  onChange={(e) => setNoticeDate(e.target.value)}
                  required
                />
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-replacement-date">Scheduled / Actual Swap Date</label>
                <input
                  id="mrn-replacement-date"
                  type="date"
                  value={replacementDate}
                  onChange={(e) => setReplacementDate(e.target.value)}
                />
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-notice-ref">Masked Notice Reference</label>
                <input
                  id="mrn-notice-ref"
                  type="text"
                  value={noticeRefMasked}
                  onChange={(e) => setNoticeRefMasked(e.target.value)}
                  placeholder="e.g., NTC-XXXX-104"
                />
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-mf">Multiplying Factor (MF)</label>
                <input
                  id="mrn-mf"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={multiplyingFactor}
                  onChange={(e) => setMultiplyingFactor(e.target.value)}
                />
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-old-serial">Old Meter Serial (Masked)</label>
                <input
                  id="mrn-old-serial"
                  type="text"
                  value={oldMeterSerialMasked}
                  onChange={(e) => setOldMeterSerialMasked(e.target.value)}
                  placeholder="e.g., OLD-XXXX-41"
                />
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-old-final">Old Meter Final Reading (kWh)</label>
                <input
                  id="mrn-old-final"
                  type="number"
                  min="0"
                  step="0.01"
                  value={oldFinalReading}
                  onChange={(e) => setOldFinalReading(e.target.value)}
                  placeholder="e.g., 4512"
                />
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-new-serial">New Meter Serial (Masked)</label>
                <input
                  id="mrn-new-serial"
                  type="text"
                  value={newMeterSerialMasked}
                  onChange={(e) => setNewMeterSerialMasked(e.target.value)}
                  placeholder="e.g., NEW-XXXX-89"
                />
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-new-opening">New Meter Opening Reading (kWh)</label>
                <input
                  id="mrn-new-opening"
                  type="number"
                  min="0"
                  step="0.01"
                  value={newOpeningReading}
                  onChange={(e) => setNewOpeningReading(e.target.value)}
                  placeholder="e.g., 0"
                />
              </div>
            </div>

            <div className="ume-mrn-checkbox-row">
              <label>
                <input
                  type="checkbox"
                  checked={advanceNoticeReceived}
                  onChange={(e) => setAdvanceNoticeReceived(e.target.checked)}
                />{' '}
                Advance notice received before meter swap
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={sealingMemoReceived}
                  onChange={(e) => setSealingMemoReceived(e.target.checked)}
                />{' '}
                Sealing / meter-change memo received
              </label>
            </div>

            {sealingMemoReceived && (
              <div className="ume-field" style={{ marginTop: '0.5rem' }}>
                <label htmlFor="mrn-sealing-ref">Masked Sealing Memo Reference</label>
                <input
                  id="mrn-sealing-ref"
                  type="text"
                  value={sealingMemoRefMasked}
                  onChange={(e) => setSealingMemoRefMasked(e.target.value)}
                  placeholder="e.g., MEMO-XXXX-22"
                />
              </div>
            )}

            <div className="ume-field" style={{ marginTop: '0.6rem' }}>
              <label htmlFor="mrn-notice-notes">Private Notes (No Sensitive IDs)</label>
              <textarea
                id="mrn-notice-notes"
                rows={2}
                value={noticeNotes}
                onChange={(e) => setNoticeNotes(e.target.value)}
                placeholder="Describe visible seal condition or what happened during replacement."
              />
            </div>

            {noticeError && (
              <p className="ume-mrn-error" role="alert" data-testid="mrn-notice-error">
                {noticeError}
              </p>
            )}

            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="ume-btn ume-btn-primary">
                Add Replacement Notice
              </button>
            </div>
          </form>

          {replacementNotices.length > 0 && (
            <ul className="ume-list" style={{ marginTop: '0.9rem' }} data-testid="mrn-notice-list">
              {replacementNotices.map((n) => (
                <li key={n.id} className="ume-item-card">
                  <div className="ume-mrn-item-top">
                    <strong>
                      {n.noticeDate} — {n.issuingAuthority} ({n.noticeRefMasked})
                    </strong>
                    <button
                      type="button"
                      className="ume-btn ume-btn-danger"
                      aria-label={`Remove replacement notice ${n.noticeRefMasked}`}
                      onClick={() =>
                        setReplacementNotices((prev) => prev.filter((item) => item.id !== n.id))
                      }
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                  <div className="ume-mrn-badges">
                    {renderOriginBadge(n.entryOrigin, plainLanguage)}
                    <span className="ume-badge ume-badge-note">{n.jurisdiction}</span>
                    {!n.sealingMemoReceived && (
                      <span className="ume-badge ume-badge-stale">Sealing memo missing</span>
                    )}
                  </div>
                  <p className="ume-mrn-small">
                    Old: {n.oldMeterSerialMasked || 'n/a'} (Final: {n.oldFinalReading ?? 'n/a'}) → New:{' '}
                    {n.newMeterSerialMasked || 'n/a'} (Opening: {n.newOpeningReading ?? 'n/a'}) · MF:{' '}
                    {n.multiplyingFactor}
                  </p>
                  {n.notes && <p className="ume-mrn-small">{n.notes}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Meter Test Request Form */}
        <section className="ume-card" aria-labelledby="mrn-test-form-heading">
          <h2 id="mrn-test-form-heading">2. Track Meter Accuracy Test Request</h2>
          <p className="ume-mrn-muted">
            Logging a test request here does NOT book a test with your electricity company. Keep your official portal docket or counter receipt separately.
          </p>
          <form onSubmit={handleAddTestRequest} noValidate>
            <div className="ume-form-grid">
              <div className="ume-field">
                <label htmlFor="mrn-test-type">Test Type</label>
                <select
                  id="mrn-test-type"
                  value={testType}
                  onChange={(e) => setTestType(e.target.value)}
                >
                  {METER_TEST_TYPES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {plainLanguage ? item.plainLabel : item.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-test-date">Request Date *</label>
                <input
                  id="mrn-test-date"
                  type="date"
                  value={requestDate}
                  onChange={(e) => setRequestDate(e.target.value)}
                  required
                />
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-test-lab">Utility Desk or Testing Lab *</label>
                <input
                  id="mrn-test-lab"
                  type="text"
                  value={authorityOrLabName}
                  onChange={(e) => setAuthorityOrLabName(e.target.value)}
                  placeholder="e.g., DISCOM Meter Testing Lab"
                  required
                />
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-test-status">User-Tracked Stage</label>
                <select
                  id="mrn-test-status"
                  value={testStatus}
                  onChange={(e) => setTestStatus(e.target.value)}
                >
                  {TEST_REQUEST_STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {plainLanguage ? s.plainLabel : s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-test-ref">Masked Receipt / Docket Ref</label>
                <input
                  id="mrn-test-ref"
                  type="text"
                  value={receiptRefMasked}
                  onChange={(e) => setReceiptRefMasked(e.target.value)}
                  placeholder="e.g., RCPT-XXXX-311"
                />
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-test-error-pct">Reported Error % (optional)</label>
                <input
                  id="mrn-test-error-pct"
                  type="number"
                  step="0.1"
                  value={reportedErrorPct}
                  onChange={(e) => setReportedErrorPct(e.target.value)}
                  placeholder="e.g., 4.5"
                />
              </div>
              <div className="ume-field">
                <label htmlFor="mrn-test-origin">Record Source Label</label>
                <select
                  id="mrn-test-origin"
                  value={testOrigin}
                  onChange={(e) => setTestOrigin(e.target.value)}
                >
                  <option value={ENTRY_ORIGINS.USER_ENTERED}>
                    User-entered note (not official status)
                  </option>
                  <option value={ENTRY_ORIGINS.OFFICIALLY_CONFIRMED_REF}>
                    Copied from official receipt/report
                  </option>
                </select>
              </div>
            </div>

            <div className="ume-mrn-checkbox-row">
              <label>
                <input
                  type="checkbox"
                  checked={witnessedRequested}
                  onChange={(e) => setWitnessedRequested(e.target.checked)}
                />{' '}
                Requested to witness meter testing in person
              </label>
            </div>

            <div className="ume-field" style={{ marginTop: '0.6rem' }}>
              <label htmlFor="mrn-test-notes">Notes (No Account Numbers or OTPs)</label>
              <textarea
                id="mrn-test-notes"
                rows={2}
                value={testNotes}
                onChange={(e) => setTestNotes(e.target.value)}
                placeholder="Note test conditions or what the receipt states."
              />
            </div>

            {testError && (
              <p className="ume-mrn-error" role="alert" data-testid="mrn-test-error">
                {testError}
              </p>
            )}

            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="ume-btn ume-btn-primary">
                Add Test Request Record
              </button>
            </div>
          </form>

          {testRequests.length > 0 && (
            <ul className="ume-list" style={{ marginTop: '0.9rem' }} data-testid="mrn-test-list">
              {testRequests.map((tr) => (
                <li key={tr.id} className="ume-item-card">
                  <div className="ume-mrn-item-top">
                    <strong>
                      {tr.requestDate} — {tr.authorityOrLabName} ({tr.receiptRefMasked})
                    </strong>
                    <button
                      type="button"
                      className="ume-btn ume-btn-danger"
                      aria-label={`Remove test request ${tr.receiptRefMasked}`}
                      onClick={() =>
                        setTestRequests((prev) => prev.filter((item) => item.id !== tr.id))
                      }
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                  <div className="ume-mrn-badges">
                    {renderOriginBadge(tr.entryOrigin, plainLanguage)}
                    <span className="ume-badge ume-badge-note">{tr.status}</span>
                  </div>
                  <p className="ume-mrn-small">
                    Type: {tr.testType} · Witnessed: {tr.witnessedRequested ? 'Yes' : 'No'}
                    {tr.reportedErrorPct !== null && tr.reportedErrorPct !== undefined
                      ? ` · User-noted error: ${tr.reportedErrorPct}%`
                      : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Required vs Optional Checklist */}
      <section className="ume-card" aria-labelledby="mrn-checklist-heading" style={{ marginBottom: '1rem' }}>
        <h2 id="mrn-checklist-heading">3. Required vs. Optional Evidence Checklist</h2>
        <p className="ume-mrn-muted">
          Optional items ({progress.optionalDone}/{progress.optionalTotal} checked) strengthen escalation packets when relevant.
        </p>
        <ul className="ume-list">
          {REPLACEMENT_EVIDENCE_CHECKLIST.map((item) => (
            <li key={item.id} className="ume-item-card">
              <label className="ume-mrn-check-item">
                <input
                  type="checkbox"
                  checked={checkedEvidenceIds.includes(item.id)}
                  onChange={() => toggleEvidenceItem(item.id)}
                />
                <span>
                  <span className={`ume-badge ${item.required ? 'ume-badge-binding' : 'ume-badge-note'}`}>
                    {item.required ? 'Required' : 'Optional'}
                  </span>{' '}
                  <strong>{plainLanguage ? item.plainLabel : item.label}</strong>
                  <span className="ume-mrn-check-why">{item.whyItHelps}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      {/* Pre vs Post Consumption & Unified Chronology */}
      <div className="ume-grid">
        <section className="ume-card" aria-labelledby="mrn-analysis-heading">
          <h2 id="mrn-analysis-heading">4. Pre- vs. Post-Replacement Consumption Check</h2>
          <p className="ume-mrn-muted">
            Uses your readings from Tab 1 and replacement date above. Arithmetic only—does not determine fault or guarantee a revised bill.
          </p>
          <div className="ume-mrn-metrics">
            <div className="ume-item-card">
              <span className="ume-mrn-metric-label">Pivot Date</span>
              <strong>{analysis.pivotDate || 'Not set'}</strong>
            </div>
            <div className="ume-item-card">
              <span className="ume-mrn-metric-label">Pre-Swap Avg</span>
              <strong>{analysis.preAverageUnits ?? '—'} units</strong>
            </div>
            <div className="ume-item-card">
              <span className="ume-mrn-metric-label">Post-Swap Avg</span>
              <strong>{analysis.postAverageUnits ?? '—'} units</strong>
            </div>
            <div className="ume-item-card">
              <span className="ume-mrn-metric-label">Post / Pre Ratio</span>
              <strong>{analysis.consumptionRatio ? `${analysis.consumptionRatio}x` : '—'}</strong>
            </div>
          </div>

          {analysis.findings.length > 0 ? (
            <ul className="ume-list" style={{ marginTop: '0.75rem' }}>
              {analysis.findings.map((f) => (
                <li key={`${f.code}-${f.message}`} className="ume-item-card">
                  <AlertTriangle size={14} aria-hidden="true" style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
                  <strong>{f.severity.toUpperCase()}:</strong> {f.message}
                </li>
              ))}
            </ul>
          ) : (
            <p className="ume-mrn-muted" style={{ marginTop: '0.75rem' }}>
              Log a replacement notice and at least one bill reading before and after the swap date to compare consumption averages.
            </p>
          )}
        </section>

        <section className="ume-card" aria-labelledby="mrn-chrono-heading">
          <h2 id="mrn-chrono-heading">5. Unified Evidence Chronology</h2>
          <p className="ume-mrn-muted">
            Every row shows whether it is a user-entered note or transcribed from an official notice/slip. User-entered items are never official case status.
          </p>
          {analysis.chronology.length === 0 ? (
            <p className="ume-mrn-muted" data-testid="mrn-empty-chronology">
              No chronology entries yet. Add a replacement notice, reading, inspection, or test request to build your timeline.
            </p>
          ) : (
            <ol className="ume-list">
              {analysis.chronology.map((entry) => (
                <li key={`${entry.kind}-${entry.id}`} className="ume-item-card">
                  <div className="ume-mrn-badges">
                    <span className="ume-badge ume-badge-note">{entry.date} · {entry.kindLabel}</span>
                    {renderOriginBadge(entry.entryOrigin, plainLanguage)}
                  </div>
                  <strong>{entry.title}</strong>
                  <p className="ume-mrn-small">{entry.detail}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {/* Authority-Separated Source Provenance & Amendment History */}
      <section className="ume-card" aria-labelledby="mrn-sources-heading" style={{ marginBottom: '1rem' }}>
        <h2 id="mrn-sources-heading">6. Rules by Jurisdiction Level &amp; Source Amendment History</h2>
        <p className="ume-mrn-muted">
          National, State, District, Municipal, and Agency rules are kept separate. Superseded, conflicting, incomplete, unavailable, and stale entries are flagged explicitly.
        </p>

        <div className="ume-form-grid" style={{ marginBottom: '0.8rem' }}>
          <div className="ume-field">
            <label htmlFor="mrn-src-jurisdiction">Filter Jurisdiction</label>
            <select
              id="mrn-src-jurisdiction"
              value={srcJurisdiction}
              onChange={(e) => setSrcJurisdiction(e.target.value)}
            >
              {MRN_JURISDICTIONS.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>
          </div>
          <div className="ume-field">
            <label htmlFor="mrn-src-level">Filter Authority Tier</label>
            <select
              id="mrn-src-level"
              value={srcLevel}
              onChange={(e) => setSrcLevel(e.target.value)}
            >
              <option value="All">All tiers (kept separated)</option>
              {JURISDICTION_LEVELS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="ume-mrn-checkbox-row" style={{ marginBottom: '0.85rem' }}>
          <label>
            <input
              type="checkbox"
              checked={showSuperseded}
              onChange={(e) => setShowSuperseded(e.target.checked)}
            />{' '}
            Show superseded / archived source records (audit view)
          </label>
        </div>

        {groupedByLevel.length === 0 ? (
          <p className="ume-mrn-muted" data-testid="mrn-sources-empty">
            No source records match the selected jurisdiction and tier filters.
          </p>
        ) : (
          groupedByLevel.map((group) => (
            <div key={group.id} className="ume-mrn-tier-group" data-testid={`mrn-tier-${group.id}`}>
              <h3>{group.label}</h3>
              <ul className="ume-list">
                {group.sources.map((src) => (
                  <li key={src.id} className="ume-item-card">
                    <div className="ume-mrn-badges">
                      {renderVerificationBadge(src.statusMeta.effectiveStatus)}
                      <span className="ume-badge ume-badge-note">{src.jurisdiction}</span>
                      <span className="ume-badge ume-badge-note">
                        {src.guidanceKind === 'verified_source' ? 'Verified Rule Reference' : 'General Guidance'}
                      </span>
                    </div>
                    <strong>{src.sourceName}</strong>
                    <p className="ume-mrn-small">
                      Issuing authority: {src.issuingAuthority} · Published: {src.publicationDate || 'n/a'} · Effective: {src.effectiveDate || 'n/a'} · Last verified: {src.lastVerifiedAt || 'unavailable'}
                    </p>
                    <p className="ume-mrn-small">{src.summary}</p>
                    {(src.conflictNote || src.statusMeta.missingFields.length > 0 || src.supersededById) && (
                      <p className="ume-mrn-caution">
                        <FileWarning size={14} aria-hidden="true" style={{ marginRight: '0.3rem', verticalAlign: 'text-bottom' }} />
                        {src.supersededById ? `Superseded by ${src.supersededById}. ` : ''}
                        {src.conflictNote ? `${src.conflictNote} ` : ''}
                        {src.statusMeta.missingFields.length > 0
                          ? `Missing fields: ${src.statusMeta.missingFields.join(', ')}.`
                          : ''}
                      </p>
                    )}
                    <div className="ume-mrn-source-links">
                      <a href={src.url} target="_blank" rel="noopener noreferrer" className="ume-btn">
                        <ExternalLink size={14} aria-hidden="true" />
                        Official Portal
                      </a>
                    </div>
                    {Array.isArray(src.versionHistory) && src.versionHistory.length > 0 && (
                      <details className="ume-mrn-details">
                        <summary>Version &amp; Amendment History ({src.versionHistory.length})</summary>
                        <ul>
                          {src.versionHistory.map((v) => (
                            <li key={`${src.id}-${v.version}-${v.date}`}>
                              <strong>{v.version}</strong> ({v.date}, {v.status}): {v.summary}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>

      {/* Printable Summary & Export */}
      <section className="ume-card" aria-labelledby="mrn-print-heading" style={{ marginBottom: '1rem' }}>
        <div className="ume-mrn-progress-header">
          <h2 id="mrn-print-heading">7. Printable &amp; Redacted Dispute Summary</h2>
          <div className="ume-toolbar-group ume-no-print">
            <button
              type="button"
              className="ume-btn"
              onClick={() => {
                triggerDownload(
                  'electricity-meter-replacement-summary.md',
                  printSummary,
                  'text/markdown;charset=utf-8'
                );
                announce('Downloaded redacted meter replacement summary.');
              }}
            >
              <Download size={15} aria-hidden="true" />
              Download Redacted Summary (.md)
            </button>
            <button
              type="button"
              className="ume-btn ume-btn-primary"
              onClick={() => typeof window !== 'undefined' && window.print && window.print()}
            >
              <Printer size={15} aria-hidden="true" />
              Print Summary
            </button>
          </div>
        </div>
        <pre className="ume-mrn-summary-pre" data-testid="mrn-print-summary">
          {printSummary}
        </pre>
      </section>

      {/* Plain-Language Glossary */}
      <section className="ume-card" aria-labelledby="mrn-glossary-heading">
        <h2 id="mrn-glossary-heading">
          <BookOpen size={17} aria-hidden="true" style={{ marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
          Plain-Language Meter Replacement Glossary
        </h2>
        <div className="ume-grid">
          {REPLACEMENT_GLOSSARY.map((item) => (
            <article key={item.term} className="ume-item-card">
              <strong>{item.term}</strong>
              <p className="ume-mrn-small">{item.plainMeaning}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
