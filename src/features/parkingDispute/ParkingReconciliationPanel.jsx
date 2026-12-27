import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  History,
  Layers,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  EVIDENCE_CHECKLIST_ITEMS,
  ORIGIN_LABELS,
  PARKING_TERMINOLOGY_GLOSSARY,
  RULE_TIER_LABELS,
  VERIFICATION_STATUS_LABELS,
} from '../../constants/parkingDispute';
import {
  classifyRecordHealth,
  createChronologyEntry,
  groupRecordsByRuleTier,
  resolveRuleTier,
} from '../../services/parkingDisputeEngine';

const STATUS_BADGE_MAP = {
  matched: 'parking-badge parking-badge--verified',
  mismatch: 'parking-badge parking-badge--danger',
  needs_review: 'parking-badge parking-badge--warning',
  missing_info: 'parking-badge parking-badge--warning',
  unavailable: 'parking-badge parking-badge--danger',
};

const STATUS_LABELS = {
  matched: 'Matched',
  mismatch: 'Mismatch observed',
  needs_review: 'Needs review',
  missing_info: 'Missing detail',
  unavailable: 'Source unavailable',
};

const EVENT_TYPE_OPTIONS = [
  { value: 'receipt_recorded', label: 'Receipt / payment recorded' },
  { value: 'board_photo_taken', label: 'Tariff board photo taken' },
  { value: 'operator_asked', label: 'Spoke with site operator' },
  { value: 'helpline_noted', label: 'Noted municipal / helpline contact' },
  { value: 'other_note', label: 'Other neutral observation' },
];

export default function ParkingReconciliationPanel({
  catalogRecords = [],
  selectedRecord = null,
  reconciliation = null,
  receiptFieldChecks = {},
  onToggleReceiptField,
  checklistChecked = {},
  onToggleChecklist,
  chronologyItems = [],
  onAddChronology,
  onRemoveChronology,
  onSelectRuleTier,
  onOpenReceiptTab,
  onOpenSummaryTab,
  onAnnounce,
}) {
  const [eventDate, setEventDate] = useState('');
  const [eventType, setEventType] = useState('receipt_recorded');
  const [amountInr, setAmountInr] = useState('');
  const [lotLandmark, setLotLandmark] = useState('');
  const [receiptRef, setReceiptRef] = useState('');
  const [summary, setSummary] = useState('');
  const [timelineFeedback, setTimelineFeedback] = useState({ type: '', message: '' });

  const tierGroups = useMemo(() => groupRecordsByRuleTier(catalogRecords), [catalogRecords]);

  const recordHealth = useMemo(
    () => (selectedRecord ? classifyRecordHealth(selectedRecord) : null),
    [selectedRecord]
  );

  const checklistStats = useMemo(() => {
    const requiredItems = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.requirement === 'required');
    const optionalItems = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.requirement === 'optional');
    const reqDone = requiredItems.filter((i) => checklistChecked?.[i.id]).length;
    const optDone = optionalItems.filter((i) => checklistChecked?.[i.id]).length;
    return {
      reqDone,
      reqTotal: requiredItems.length,
      optDone,
      optTotal: optionalItems.length,
      pct: requiredItems.length > 0 ? Math.round((reqDone / requiredItems.length) * 100) : 0,
    };
  }, [checklistChecked]);

  const handleChronologySubmit = (event) => {
    event.preventDefault();
    const result = createChronologyEntry(
      { eventDate, eventType, amountInr, lotLandmark, receiptRef, summary },
      chronologyItems
    );

    if (!result.ok) {
      const msg = result.errors.join(' ');
      setTimelineFeedback({ type: result.isDuplicate ? 'warning' : 'error', message: msg });
      onAnnounce?.(msg);
      return;
    }

    onAddChronology?.(result.entry);
    const notice = result.redacted
      ? 'Timeline entry added locally. Sensitive identifiers or vehicle plates were automatically redacted.'
      : 'Timeline entry added locally as a user-entered note (not official status).';
    setTimelineFeedback({ type: 'success', message: notice });
    onAnnounce?.(notice);
    setSummary('');
    setAmountInr('');
    setReceiptRef('');
  };

  return (
    <div className="parking-reconcile-stack">
      {/* 1. Separate Rule Tiers */}
      <section className="parking-panel" aria-labelledby="rule-tiers-heading">
        <h2 id="rule-tiers-heading">
          <Layers size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
          Rules Separated by Authority Tier
        </h2>
        <p className="parking-muted" style={{ marginBottom: '0.85rem' }}>
          National, state, district, municipal, and agency-specific rules are kept separate so a general helpline or air-quality notice is never confused with a local parking fee chart.
        </p>
        <div className="parking-tier-grid">
          {tierGroups.map((group) => (
            <div key={group.tier} className="parking-tier-card">
              <div className="parking-card-meta" style={{ justifyContent: 'space-between' }}>
                <strong>{group.label}</strong>
                <span className="parking-badge">{group.count}</span>
              </div>
              <p className="parking-muted" style={{ fontSize: '0.8rem' }}>
                {group.count === 0
                  ? 'No bundled records in this tier yet.'
                  : group.records.map((r) => r.id).join(', ')}
              </p>
              {onSelectRuleTier && group.count > 0 && (
                <button
                  type="button"
                  className="parking-btn"
                  style={{ alignSelf: 'flex-start', padding: '0.4rem 0.7rem', fontSize: '0.8rem' }}
                  onClick={() => onSelectRuleTier(group.tier)}
                >
                  View {group.tier} records
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 2. Line-by-Line Schedule Reconciliation */}
      <section className="parking-panel" aria-labelledby="reconcile-matrix-heading">
        <div className="parking-section-header">
          <div>
            <h2 id="reconcile-matrix-heading">Receipt vs. Published Schedule Reconciliation</h2>
            <p className="parking-muted">
              Side-by-side comparison separating what you entered from official published references.
            </p>
          </div>
          {onOpenReceiptTab && (
            <button type="button" className="parking-btn" onClick={onOpenReceiptTab}>
              Edit receipt details
            </button>
          )}
        </div>

        {reconciliation?.rows?.length ? (
          <>
            <div className="parking-table-wrap">
              <table className="parking-table">
                <thead>
                  <tr>
                    <th scope="col">Check</th>
                    <th scope="col">Source label</th>
                    <th scope="col">Your entry (unverified)</th>
                    <th scope="col">Official reference</th>
                    <th scope="col">Status</th>
                    <th scope="col">Plain-language note</th>
                  </tr>
                </thead>
                <tbody>
                  {reconciliation.rows.map((row) => (
                    <tr key={row.id}>
                      <td><strong>{row.label}</strong></td>
                      <td>
                        <span className={`parking-origin-badge parking-origin-badge--${row.origin}`}>
                          {ORIGIN_LABELS[row.origin] || row.origin}
                        </span>
                      </td>
                      <td>{row.userValue}</td>
                      <td>{row.officialValue}</td>
                      <td>
                        <span className={STATUS_BADGE_MAP[row.status] || 'parking-badge'}>
                          {STATUS_LABELS[row.status] || row.status}
                        </span>
                      </td>
                      <td>{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Receipt completeness checkboxes */}
            <div className="parking-subbox" style={{ marginTop: '1rem' }}>
              <strong>Receipt completeness check ({reconciliation.requiredPresent}/{reconciliation.requiredTotal} required details noted)</strong>
              <p className="parking-muted" style={{ fontSize: '0.8rem', margin: '0.25rem 0 0.6rem' }}>
                Mark which details actually appear on your printed or digital receipt.
              </p>
              <div className="parking-checklist-grid">
                {reconciliation.completeness.map((field) => (
                  <label key={field.key} className="parking-checkbox-row" htmlFor={`receipt-field-${field.key}`}>
                    <input
                      id={`receipt-field-${field.key}`}
                      type="checkbox"
                      checked={Boolean(receiptFieldChecks?.[field.key] ?? field.present)}
                      onChange={(e) => onToggleReceiptField?.(field.key, e.target.checked)}
                    />
                    <span>
                      <strong>{field.label}</strong>{' '}
                      <span className={`parking-badge ${field.required ? 'parking-badge--warning' : ''}`}>
                        {field.required ? 'Required' : 'Optional'}
                      </span>
                      <br />
                      <span className="parking-muted" style={{ fontSize: '0.78rem' }}>{field.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </>
        ) : (
          <p className="parking-muted">
            Enter your receipt details on the Check Receipt step to populate the side-by-side reconciliation.
          </p>
        )}
      </section>

      {/* 3. Required vs Optional Evidence Checklist */}
      <section className="parking-panel" aria-labelledby="evidence-checklist-heading">
        <div className="parking-section-header">
          <div>
            <h2 id="evidence-checklist-heading">
              <CheckCircle2 size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
              Required vs. Optional Evidence Checklist
            </h2>
            <p className="parking-muted">
              Track what you have ready before contacting an operator or official portal. Required: {checklistStats.reqDone}/{checklistStats.reqTotal} · Optional: {checklistStats.optDone}/{checklistStats.optTotal}
            </p>
          </div>
          {onOpenSummaryTab && (
            <button type="button" className="parking-btn" onClick={onOpenSummaryTab}>
              Review & print summary
            </button>
          )}
        </div>

        <div
          className="parking-progress-track"
          role="progressbar"
          aria-valuenow={checklistStats.pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Required evidence checklist progress"
        >
          <div className="parking-progress-fill" style={{ width: `${checklistStats.pct}%` }} />
        </div>

        <div className="parking-checklist-grid" style={{ marginTop: '0.85rem' }}>
          {EVIDENCE_CHECKLIST_ITEMS.map((item) => (
            <label key={item.id} className="parking-checklist-item" htmlFor={`checklist-${item.id}`}>
              <input
                id={`checklist-${item.id}`}
                type="checkbox"
                checked={Boolean(checklistChecked?.[item.id])}
                onChange={(e) => onToggleChecklist?.(item.id, e.target.checked)}
              />
              <span>
                <span className="parking-card-meta" style={{ marginBottom: '0.2rem' }}>
                  <strong>{item.label}</strong>
                  <span className={`parking-badge ${item.requirement === 'required' ? 'parking-badge--warning' : ''}`}>
                    {item.requirement === 'required' ? 'Required' : 'Optional'}
                  </span>
                </span>
                <span className="parking-muted" style={{ fontSize: '0.82rem', display: 'block' }}>
                  {item.plainExplanation}
                </span>
              </span>
            </label>
          ))}
        </div>
      </section>

      {/* 4. Evidence Chronology (User-entered — never official status) */}
      <section className="parking-panel" aria-labelledby="chronology-heading">
        <h2 id="chronology-heading">
          <Clock size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
          Personal Evidence Chronology
        </h2>
        <div className="parking-banner" role="note">
          <ShieldAlert size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Every entry below is strictly <strong>{ORIGIN_LABELS.user_entered}</strong>. It helps you organize your own notes and is <strong>never</strong> an official complaint status, approval, or government docket. Duplicate receipts are flagged automatically, and sensitive identifiers are redacted.
          </span>
        </div>

        <form onSubmit={handleChronologySubmit} aria-label="Add evidence timeline entry">
          <div className="parking-grid">
            <div className="parking-field">
              <label htmlFor="chrono-date" className="parking-label">Event date</label>
              <input
                id="chrono-date"
                type="date"
                className="parking-input"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
              />
            </div>

            <div className="parking-field">
              <label htmlFor="chrono-type" className="parking-label">Event type</label>
              <select
                id="chrono-type"
                className="parking-select"
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
              >
                {EVENT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div className="parking-field">
              <label htmlFor="chrono-amount" className="parking-label">Amount (₹, optional)</label>
              <input
                id="chrono-amount"
                type="number"
                min="0"
                step="1"
                className="parking-input"
                value={amountInr}
                onChange={(e) => setAmountInr(e.target.value)}
                placeholder="e.g. 80"
              />
            </div>

            <div className="parking-field">
              <label htmlFor="chrono-lot" className="parking-label">Lot landmark (no home address)</label>
              <input
                id="chrono-lot"
                type="text"
                className="parking-input"
                value={lotLandmark}
                onChange={(e) => setLotLandmark(e.target.value)}
                placeholder="e.g. Outer Circle Block B"
              />
            </div>

            <div className="parking-field">
              <label htmlFor="chrono-ref" className="parking-label">Receipt / docket ref (optional)</label>
              <input
                id="chrono-ref"
                type="text"
                className="parking-input"
                value={receiptRef}
                onChange={(e) => setReceiptRef(e.target.value)}
                placeholder="e.g. SLIP-104 (no OTP/PIN)"
              />
            </div>
          </div>

          <div className="parking-field" style={{ marginTop: '0.8rem' }}>
            <label htmlFor="chrono-summary" className="parking-label">What happened? (neutral note · 5–400 chars)</label>
            <input
              id="chrono-summary"
              type="text"
              className="parking-input"
              maxLength={400}
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="e.g. Attendant charged ₹80 for 2 hours; board listed ₹20/hour."
            />
          </div>

          <div className="parking-btn-row" style={{ marginTop: '0.8rem' }}>
            <button type="submit" className="parking-btn parking-btn--primary">
              <Plus size={15} aria-hidden="true" />
              Add timeline entry
            </button>
          </div>
        </form>

        {timelineFeedback.message && (
          <div
            className={`parking-banner ${
              timelineFeedback.type === 'error'
                ? 'parking-banner--error'
                : timelineFeedback.type === 'warning'
                  ? 'parking-banner--warning'
                  : 'parking-banner--success'
            }`}
            role={timelineFeedback.type === 'error' ? 'alert' : 'status'}
            style={{ marginTop: '0.85rem' }}
          >
            <span>{timelineFeedback.message}</span>
          </div>
        )}

        {chronologyItems.length === 0 ? (
          <p className="parking-muted" style={{ marginTop: '0.9rem' }}>
            No timeline entries added yet. Add your receipt date or operator interaction above to build an ordered record.
          </p>
        ) : (
          <ol className="parking-timeline" aria-label="Evidence chronology">
            {chronologyItems
              .slice()
              .sort((a, b) => String(a.eventDate || '').localeCompare(String(b.eventDate || '')))
              .map((entry) => (
                <li key={entry.id} className="parking-timeline-item">
                  <div className="parking-card-meta">
                    <span className="parking-badge">{entry.eventDate}</span>
                    <span className="parking-origin-badge parking-origin-badge--user_entered">
                      {ORIGIN_LABELS.user_entered}
                    </span>
                    {entry.amountInr !== '' && entry.amountInr !== null && entry.amountInr !== undefined && (
                      <span className="parking-badge">₹{entry.amountInr}</span>
                    )}
                    {entry.receiptRef && <span className="parking-badge">Ref: {entry.receiptRef}</span>}
                  </div>
                  <p style={{ margin: '0.35rem 0', fontSize: '0.9rem' }}>{entry.summary}</p>
                  <div className="parking-card-meta" style={{ justifyContent: 'space-between' }}>
                    <span className="parking-muted" style={{ fontSize: '0.78rem' }}>
                      {entry.lotLandmark ? `Landmark: ${entry.lotLandmark} · ` : ''}
                      Not verified by any authority
                    </span>
                    {onRemoveChronology && (
                      <button
                        type="button"
                        className="parking-btn parking-btn--danger"
                        style={{ padding: '0.3rem 0.6rem', fontSize: '0.78rem' }}
                        onClick={() => onRemoveChronology(entry.id)}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        Remove
                      </button>
                    )}
                  </div>
                </li>
              ))}
          </ol>
        )}
      </section>

      {/* 5. Source Version & Amendment History */}
      <section className="parking-panel" aria-labelledby="amendment-history-heading">
        <h2 id="amendment-history-heading">
          <History size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
          Source Version & Amendment History
        </h2>
        {!selectedRecord ? (
          <p className="parking-muted">
            Select a reference source record to inspect its published versions, effective date, and review flags.
          </p>
        ) : (
          <>
            <div className="parking-card-meta" style={{ marginBottom: '0.6rem' }}>
              <span className="parking-badge">{selectedRecord.id}</span>
              <span className="parking-badge">{RULE_TIER_LABELS[resolveRuleTier(selectedRecord)]}</span>
              <span className="parking-badge">v{selectedRecord.recordVersion || 1}</span>
              <span className="parking-origin-badge parking-origin-badge--official_reference">
                {ORIGIN_LABELS.official_reference}
              </span>
            </div>

            <p style={{ fontWeight: 600, margin: '0 0 0.4rem' }}>{selectedRecord.title}</p>
            <p className="parking-muted" style={{ marginBottom: '0.7rem' }}>
              Publication date: {selectedRecord.source?.publicationDate || 'Not verified'} · Effective date:{' '}
              {selectedRecord.source?.effectiveDate || 'Not verified'} · Last verified:{' '}
              {selectedRecord.source?.lastVerifiedDate || 'Missing'} · Status:{' '}
              {VERIFICATION_STATUS_LABELS[selectedRecord.verificationStatus] || selectedRecord.verificationStatus}
            </p>

            {recordHealth?.healthFlags?.length > 0 && (
              <div className="parking-banner parking-banner--warning" role="status">
                <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{recordHealth.summary}</span>
              </div>
            )}

            <div className="parking-table-wrap">
              <table className="parking-table">
                <thead>
                  <tr>
                    <th scope="col">Version</th>
                    <th scope="col">Status</th>
                    <th scope="col">Effective</th>
                    <th scope="col">Last verified</th>
                    <th scope="col">Change note</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedRecord.sourceVersions || []).map((ver) => (
                    <tr key={`${selectedRecord.id}-v${ver.version}`}>
                      <td>v{ver.version}</td>
                      <td>{VERIFICATION_STATUS_LABELS[ver.status] || ver.status}</td>
                      <td>{ver.effectiveDate || 'Not verified'}</td>
                      <td>{ver.lastVerifiedDate || 'Missing'}</td>
                      <td>{ver.changeSummary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {(selectedRecord.amendmentHistory || []).length > 0 && (
              <ul className="parking-list" style={{ marginTop: '0.75rem' }}>
                {selectedRecord.amendmentHistory.map((item, idx) => (
                  <li key={`${selectedRecord.id}-amend-${idx}`}>
                    <strong>v{item.version} ({item.date || 'date not verified'})</strong> — {item.type.replace(/_/g, ' ')}: {item.summary}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      {/* 6. Plain-Language Terminology Glossary */}
      <section className="parking-panel" aria-labelledby="glossary-heading">
        <h2 id="glossary-heading">
          <BookOpen size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
          Plain-Language Guide to Official Terms
        </h2>
        <p className="parking-muted" style={{ marginBottom: '0.75rem' }}>
          Official notices often use short forms or legal wording. Open any term below for a plain-language explanation.
        </p>
        <div className="parking-glossary-grid">
          {PARKING_TERMINOLOGY_GLOSSARY.map((entry) => (
            <details key={entry.term} className="parking-glossary-item">
              <summary>{entry.term}</summary>
              <p className="parking-muted" style={{ marginTop: '0.4rem' }}>{entry.plainMeaning}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
