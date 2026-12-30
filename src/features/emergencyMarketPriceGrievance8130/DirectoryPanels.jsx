/**
 * @file DirectoryPanels.jsx
 * @description Accessible, responsive UI panels for Issue #8130:
 *  - Official Market Closure & Alert Notices
 *  - Authorized Essential-Goods Distribution Networks (no stock promises)
 *  - Verified Price Benchmarks vs. Unverified Local Reported Price Notes
 *  - Consumer Helplines & Legal Metrology Authorities
 *  - Grievance Channel Router & Redacted Neutral Draft Builder
 *  - Source Provenance, Public CSV Export & Outdated-Link Correction Draft
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITY_LEVEL_LABELS,
  AVAILABILITY_OBSERVATION_STATUSES,
  CORRECTION_ISSUE_TYPES,
  ESSENTIAL_ITEM_GROUPS,
  FRESHNESS_THRESHOLDS_DAYS,
  GRIEVANCE_ISSUE_TYPES,
  RECORD_CATEGORY_LABELS,
  VERIFICATION_STATUS_LABELS,
} from './schema.js';
import { safeHelplineHref, safeOfficialUrl } from './privacy.js';
import {
  buildCorrectionDraft,
  buildGrievanceDraft,
  buildPublicDirectoryCsv,
  buildReportedObservationRecord,
  formatTimestampIst,
  resolveGrievanceRoute,
} from './engine.js';
import { EVIDENCE_CHECKLIST_ITEMS, OFFICIAL_DIRECTORY_RECORDS } from './sources.js';

function StatusBadges({ record }) {
  const verClass = `empg-badge empg-badge--${record.verificationStatus || 'verified'}`;
  const fresh = record.freshness;
  const freshClass = fresh ? `empg-badge empg-badge--fresh-${fresh.status}` : 'empg-badge';

  return (
    <div className="empg-badge-row">
      <span className="empg-badge empg-badge--official">Official source</span>
      <span className={verClass}>
        {VERIFICATION_STATUS_LABELS[record.verificationStatus] || record.verificationStatus}
      </span>
      {fresh && <span className={freshClass}>{fresh.label}</span>}
    </div>
  );
}

function OfficialRecordCard({ record, onFlagSource }) {
  const safeHref = record.sourceUrl ? safeOfficialUrl(record.sourceUrl) : '';

  return (
    <article className="empg-card empg-card--official" aria-label={record.title}>
      <StatusBadges record={record} />
      <h3 className="empg-card__title">{record.title}</h3>
      <p className="empg-card__meta">
        <strong>Issuing authority:</strong> {record.issuingAuthority} (
        {AUTHORITY_LEVEL_LABELS[record.authorityLevel] || record.authorityLevel}) ·{' '}
        <strong>Jurisdiction:</strong> {record.jurisdiction === 'ALL' ? 'All India' : record.jurisdiction}
      </p>
      <p className="empg-card__meta">
        <strong>Category:</strong> {RECORD_CATEGORY_LABELS[record.category] || record.category} ·{' '}
        <strong>Last verified:</strong> {formatTimestampIst(record.lastCheckedAt)} ·{' '}
        <strong>Publication date:</strong>{' '}
        {record.publishedAt ? formatTimestampIst(record.publishedAt) : 'Not pinned to single circular'}
      </p>
      <p className="empg-card__body">{record.summary}</p>

      {record.helplines?.length > 0 && (
        <ul className="empg-helpline-list" aria-label="Official helpline numbers">
          {record.helplines.map((line) => {
            const telHref = safeHelplineHref(line.number);
            return (
              <li key={`${record.id}-${line.number}`}>
                <strong>{line.label}:</strong>{' '}
                {telHref ? <a href={telHref}>{line.number}</a> : <span>{line.number}</span>}
              </li>
            );
          })}
        </ul>
      )}

      {record.stockDisclaimer && (
        <p className="empg-caution-line" role="note">
          <strong>Availability note:</strong> {record.stockDisclaimer}
        </p>
      )}

      {record.conflictOrGapNote && (
        <p className="empg-gap-note" role="note">
          <strong>Coverage / transition note:</strong> {record.conflictOrGapNote}
        </p>
      )}

      <div className="empg-card__footer">
        {safeHref ? (
          <a
            className="empg-link-btn"
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open official source: {record.sourceLabel} (new tab)
          </a>
        ) : (
          <span className="empg-unavailable-url">
            Direct HTTPS URL unavailable — confirm locally with the competent authority.
          </span>
        )}
        {onFlagSource && (
          <button
            type="button"
            className="empg-secondary-btn"
            onClick={() => onFlagSource(record.id)}
          >
            Flag outdated link
          </button>
        )}
      </div>
    </article>
  );
}

export function ClosureNoticesPanel({ records, onResetFilters, onFlagSource }) {
  return (
    <section aria-labelledby="empg-closures-heading" className="empg-section">
      <h2 id="empg-closures-heading">Official market closure notices &amp; emergency alerts</h2>
      <p className="empg-section-lead">
        Every notice channel below is attributed to an official government authority with a check
        timestamp. Hyperlocal market shutdowns, curfew hours, and haat suspensions are not centrally
        indexed — always verify signed district or municipal orders before travelling.
      </p>
      {records.length === 0 ? (
        <EmptyState
          title="No matching official alert channels"
          message="Try clearing your search text or switching back to All India."
          actionLabel="Reset filters"
          onAction={onResetFilters}
        />
      ) : (
        <div className="empg-card-grid">
          {records.map((record) => (
            <OfficialRecordCard key={record.id} record={record} onFlagSource={onFlagSource} />
          ))}
        </div>
      )}
    </section>
  );
}

export function DistributionPointsPanel({ records, onResetFilters, onFlagSource }) {
  return (
    <section aria-labelledby="empg-distribution-heading" className="empg-section">
      <h2 id="empg-distribution-heading">Authorized essential-goods distribution networks</h2>
      <div className="empg-notice-box empg-notice-box--info" role="note">
        <strong>No stock-availability guarantee:</strong> These links cover authorized Fair Price
        Shop (PDS/ONORC), cooperative (NCCF, NAFED, Kendriya Bhandar), and mandi (e-NAM) networks.
        They do <strong>not</strong> promise live stock, queue length, or open/closed status at any
        outlet.
      </div>
      {records.length === 0 ? (
        <EmptyState
          title="No matching distribution networks"
          message="Adjust your state or search filter to view authorized national and state portals."
          actionLabel="Reset filters"
          onAction={onResetFilters}
        />
      ) : (
        <div className="empg-card-grid">
          {records.map((record) => (
            <OfficialRecordCard key={record.id} record={record} onFlagSource={onFlagSource} />
          ))}
        </div>
      )}
    </section>
  );
}

export function PricesComparisonPanel({
  benchmarkRecords,
  stateCode,
  referenceDate,
  reportedNotes,
  onAddReportedNote,
  onRemoveReportedNote,
  onClearReportedNotes,
  onFlagSource,
}) {
  const [itemGroup, setItemGroup] = useState('foodgrains');
  const [itemName, setItemName] = useState('');
  const [unitLabel, setUnitLabel] = useState('1 kg');
  const [observedPriceInr, setObservedPriceInr] = useState('');
  const [printedMrpInr, setPrintedMrpInr] = useState('');
  const [observedAt, setObservedAt] = useState(referenceDate);
  const [generalArea, setGeneralArea] = useState('');
  const [availabilityStatus, setAvailabilityStatus] = useState('unconfirmed');
  const [notes, setNotes] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [lastWarning, setLastWarning] = useState(null);

  function handleSubmit(event) {
    event.preventDefault();
    const result = buildReportedObservationRecord(
      {
        stateCode,
        itemGroup,
        itemName,
        unitLabel,
        observedPriceInr,
        printedMrpInr,
        observedAt,
        generalArea,
        availabilityStatus,
        notes,
      },
      reportedNotes.length
    );
    if (!result.ok) {
      setFormErrors(result.errors);
      setLastWarning(null);
      return;
    }
    setFormErrors([]);
    setLastWarning(result.accusationCheck?.hasAccusationRisk ? result.accusationCheck : null);
    onAddReportedNote(result.record);
    setItemName('');
    setObservedPriceInr('');
    setPrintedMrpInr('');
    setGeneralArea('');
    setNotes('');
  }

  return (
    <section aria-labelledby="empg-prices-heading" className="empg-section">
      <h2 id="empg-prices-heading">Verified official price benchmarks vs. reported prices</h2>
      <p className="empg-section-lead">
        Official monitoring averages and statutory frameworks are strictly separated from
        resident-reported price observations. Resident notes stay in this browser tab only and are{' '}
        <strong>never published</strong> as verified notices or accusations.
      </p>

      <div className="empg-split-layout">
        <div className="empg-column empg-column--official" aria-labelledby="empg-official-bench-title">
          <div className="empg-column__header">
            <span className="empg-badge empg-badge--official">Verified official sources</span>
            <h3 id="empg-official-bench-title">Official price monitoring &amp; statutory benchmarks</h3>
          </div>
          <div className="empg-card-stack">
            {benchmarkRecords.map((record) => (
              <OfficialRecordCard key={record.id} record={record} onFlagSource={onFlagSource} />
            ))}
          </div>
        </div>

        <div className="empg-column empg-column--reported" aria-labelledby="empg-reported-local-title">
          <div className="empg-column__header">
            <span className="empg-badge empg-badge--unverified">
              Unverified · Local private draft · Not published
            </span>
            <h3 id="empg-reported-local-title">Resident-reported price &amp; access scratchpad</h3>
            <p className="empg-small-note">
              Kept in tab memory only (never saved to localStorage, never mixed into the official
              directory, and never sent to any server). Do not enter names, phone numbers, shop-owner
              identities, or unverified accusations.
            </p>
          </div>

          <form className="empg-form" onSubmit={handleSubmit} noValidate>
            <div className="empg-form-grid">
              <label className="empg-field">
                <span>Commodity group</span>
                <select value={itemGroup} onChange={(e) => setItemGroup(e.target.value)}>
                  {ESSENTIAL_ITEM_GROUPS.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="empg-field">
                <span>Item name</span>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="e.g. Toor dal, onion, milk"
                  maxLength={80}
                />
              </label>

              <label className="empg-field">
                <span>Unit</span>
                <input
                  type="text"
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  placeholder="1 kg / 1 litre"
                  maxLength={40}
                />
              </label>

              <label className="empg-field">
                <span>Observed date (YYYY-MM-DD)</span>
                <input
                  type="date"
                  value={observedAt}
                  onChange={(e) => setObservedAt(e.target.value)}
                />
              </label>

              <label className="empg-field">
                <span>Reported price (INR, optional)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={observedPriceInr}
                  onChange={(e) => setObservedPriceInr(e.target.value)}
                  placeholder="e.g. 60"
                />
              </label>

              <label className="empg-field">
                <span>Printed MRP (INR, if packaged)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={printedMrpInr}
                  onChange={(e) => setPrintedMrpInr(e.target.value)}
                  placeholder="e.g. 52"
                />
              </label>
            </div>

            <label className="empg-field">
              <span>General market area / ward (no private addresses)</span>
              <input
                type="text"
                value={generalArea}
                onChange={(e) => setGeneralArea(e.target.value)}
                placeholder="e.g. Main Sabzi Mandi, Ward 4"
                maxLength={120}
              />
            </label>

            <label className="empg-field">
              <span>Observed availability (not guaranteed now)</span>
              <select
                value={availabilityStatus}
                onChange={(e) => setAvailabilityStatus(e.target.value)}
              >
                {AVAILABILITY_OBSERVATION_STATUSES.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="empg-field">
              <span>Neutral factual note (auto-redacts personal IDs)</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="State objective facts only (e.g. asked price vs printed MRP)."
                maxLength={400}
              />
            </label>

            {formErrors.length > 0 && (
              <div className="empg-alert empg-alert--error" role="alert">
                <ul>
                  {formErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {lastWarning && (
              <div className="empg-alert empg-alert--warn" role="alert">
                <strong>Accusatory wording flagged ({lastWarning.flaggedTerms.join(', ')}):</strong>{' '}
                {lastWarning.guidance}
              </div>
            )}

            <div className="empg-btn-row">
              <button type="submit" className="empg-primary-btn">
                Save unverified local note
              </button>
              {reportedNotes.length > 0 && (
                <button type="button" className="empg-secondary-btn" onClick={onClearReportedNotes}>
                  Clear local notes
                </button>
              )}
            </div>
          </form>

          <div className="empg-reported-list" aria-live="polite">
            {reportedNotes.length === 0 ? (
              <p className="empg-small-note">
                No local price notes recorded in this tab yet. Official benchmarks on the left remain
                unaffected.
              </p>
            ) : (
              reportedNotes.map((note) => (
                <article
                  key={note.id}
                  className="empg-card empg-card--reported"
                  aria-label={`Unverified local note for ${note.itemName}`}
                >
                  <div className="empg-badge-row">
                    <span className="empg-badge empg-badge--unverified">
                      {note.verificationLabel}
                    </span>
                    {note.hasAccusationRisk && (
                      <span className="empg-badge empg-badge--warn">
                        Rewrite neutrally before official filing
                      </span>
                    )}
                  </div>
                  <h4 className="empg-card__title">
                    {note.itemName} ({note.unitLabel})
                  </h4>
                  <p className="empg-card__meta">
                    <strong>Observed:</strong> {note.observedAtDisplay} ·{' '}
                    <strong>Area:</strong> {note.generalArea}
                  </p>
                  {note.observedPriceInr !== null && (
                    <p className="empg-card__body">
                      <strong>Reported price:</strong> ₹{note.observedPriceInr.toFixed(2)}
                      {note.printedMrpInr !== null && ` | Printed MRP entered: ₹${note.printedMrpInr.toFixed(2)}`}
                    </p>
                  )}
                  {note.priceDeltaNote && <p className="empg-card__meta">{note.priceDeltaNote}</p>}
                  <p className="empg-card__meta">{note.availabilityLabel}</p>
                  {note.notes && <p className="empg-card__body">{note.notes}</p>}
                  <button
                    type="button"
                    className="empg-secondary-btn"
                    onClick={() => onRemoveReportedNote(note.id)}
                  >
                    Remove note
                  </button>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HelplinesAndMetrologyPanel({ records, onResetFilters, onFlagSource }) {
  return (
    <section aria-labelledby="empg-helplines-heading" className="empg-section">
      <h2 id="empg-helplines-heading">Consumer helplines &amp; Legal Metrology authorities</h2>
      <p className="empg-section-lead">
        Official channels for MRP overcharging, short-weight/unverified scales, Consumer Commission
        claims (e-Jagriti), and administrative escalations (CPGRAMS). Separate regulator applies for
        scheduled medicines (NPPA Pharma Jan Samadhan).
      </p>
      {records.length === 0 ? (
        <EmptyState
          title="No matching helpline or Legal Metrology entries"
          message="Clear your search text or switch state selection to inspect national portals."
          actionLabel="Reset filters"
          onAction={onResetFilters}
        />
      ) : (
        <div className="empg-card-grid">
          {records.map((record) => (
            <OfficialRecordCard key={record.id} record={record} onFlagSource={onFlagSource} />
          ))}
        </div>
      )}
    </section>
  );
}

export function GrievanceRouterPanel({
  stateCode,
  referenceDate,
  checkedChecklistIds,
  onToggleChecklist,
  onResetChecklist,
}) {
  const [issueType, setIssueType] = useState('mrp_overcharge');
  const [incidentDate, setIncidentDate] = useState(referenceDate);
  const [generalLocality, setGeneralLocality] = useState('');
  const [factualSummary, setFactualSummary] = useState('');
  const [receiptAvailable, setReceiptAvailable] = useState(true);
  const [photoEvidenceAvailable, setPhotoEvidenceAvailable] = useState(false);
  const [draftResult, setDraftResult] = useState(null);
  const [copyStatus, setCopyStatus] = useState('');

  const route = resolveGrievanceRoute(issueType, stateCode, OFFICIAL_DIRECTORY_RECORDS);

  function handleBuildDraft(event) {
    event.preventDefault();
    const res = buildGrievanceDraft({
      issueType,
      stateCode,
      incidentDate,
      generalLocality,
      factualSummary,
      receiptAvailable,
      photoEvidenceAvailable,
    });
    setDraftResult(res);
    setCopyStatus('');
  }

  async function handleCopyDraft() {
    if (!draftResult?.draftText || typeof navigator === 'undefined' || !navigator.clipboard) {
      setCopyStatus('Copy manually from the preview box below.');
      return;
    }
    try {
      await navigator.clipboard.writeText(draftResult.draftText);
      setCopyStatus('Redacted draft copied to clipboard.');
    } catch {
      setCopyStatus('Clipboard blocked — select and copy text from the preview box.');
    }
  }

  return (
    <section aria-labelledby="empg-grievance-heading" className="empg-section">
      <h2 id="empg-grievance-heading">Price &amp; availability grievance router</h2>
      <p className="empg-section-lead">
        Select the issue type to find the responsible official authority and prepare a private,
        neutral, PII-redacted complaint draft. Civic Help Setu never submits complaints
        automatically or publishes accusations.
      </p>

      <div className="empg-router-box">
        <label className="empg-field">
          <span>What issue are you checking or preparing to report?</span>
          <select value={issueType} onChange={(e) => setIssueType(e.target.value)}>
            {GRIEVANCE_ISSUE_TYPES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <div className="empg-route-summary">
          <h3>{route.headline}</h3>
          <p>{route.primarySummary}</p>
          <p className="empg-caution-line">
            <strong>Caution:</strong> {route.caution}
          </p>
          <ol className="empg-channel-list">
            {route.channels.map((ch) => {
              const safeHref = ch.sourceUrl ? safeOfficialUrl(ch.sourceUrl) : '';
              return (
                <li key={ch.id}>
                  <strong>{ch.title}</strong> — {ch.issuingAuthority}.{' '}
                  {safeHref ? (
                    <a href={safeHref} target="_blank" rel="noopener noreferrer">
                      {ch.sourceLabel} (new tab)
                    </a>
                  ) : (
                    <span>Confirm locally (no central HTTPS URL)</span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <div className="empg-split-layout">
        <div className="empg-column">
          <h3>Private preparation checklist</h3>
          <p className="empg-small-note">
            Checklist ticks are stored in browser localStorage only if you enable the opt-in toggle
            at the bottom of this page.
          </p>
          <ul className="empg-checklist">
            {EVIDENCE_CHECKLIST_ITEMS.map((item) => (
              <li key={item.id}>
                <label className="empg-check-label">
                  <input
                    type="checkbox"
                    checked={checkedChecklistIds.includes(item.id)}
                    onChange={() => onToggleChecklist(item.id)}
                  />
                  <span>{item.label}</span>
                </label>
              </li>
            ))}
          </ul>
          {checkedChecklistIds.length > 0 && (
            <button type="button" className="empg-secondary-btn" onClick={onResetChecklist}>
              Clear checklist ticks
            </button>
          )}
        </div>

        <div className="empg-column">
          <h3>Neutral grievance draft builder (local only)</h3>
          <form className="empg-form" onSubmit={handleBuildDraft} noValidate>
            <label className="empg-field">
              <span>Incident date (YYYY-MM-DD)</span>
              <input
                type="date"
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
              />
            </label>
            <label className="empg-field">
              <span>General market area / ward / town</span>
              <input
                type="text"
                value={generalLocality}
                onChange={(e) => setGeneralLocality(e.target.value)}
                placeholder="e.g. Ward 12 Vegetable Market"
                maxLength={140}
              />
            </label>
            <label className="empg-field">
              <span>Factual discrepancy observed</span>
              <textarea
                rows={4}
                value={factualSummary}
                onChange={(e) => setFactualSummary(e.target.value)}
                placeholder="Describe item, unit, price asked, printed MRP or benchmark, and receipt status. Personal IDs and phone numbers are redacted automatically."
                maxLength={1000}
              />
            </label>
            <div className="empg-check-row">
              <label className="empg-check-label">
                <input
                  type="checkbox"
                  checked={receiptAvailable}
                  onChange={(e) => setReceiptAvailable(e.target.checked)}
                />
                <span>Receipt / bill kept privately</span>
              </label>
              <label className="empg-check-label">
                <input
                  type="checkbox"
                  checked={photoEvidenceAvailable}
                  onChange={(e) => setPhotoEvidenceAvailable(e.target.checked)}
                />
                <span>Label / scale photo kept privately</span>
              </label>
            </div>
            <button type="submit" className="empg-primary-btn">
              Generate redacted local draft
            </button>
          </form>

          {draftResult && !draftResult.ok && (
            <div className="empg-alert empg-alert--error" role="alert">
              <ul>
                {draftResult.errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {draftResult?.ok && (
            <div className="empg-draft-output">
              {draftResult.accusationCheck?.hasAccusationRisk && (
                <div className="empg-alert empg-alert--warn" role="alert">
                  <strong>
                    Review before filing — unverified accusation terms detected (
                    {draftResult.accusationCheck.flaggedTerms.join(', ')}):
                  </strong>{' '}
                  {draftResult.accusationCheck.guidance}
                </div>
              )}
              <pre className="empg-pre">{draftResult.draftText}</pre>
              <div className="empg-btn-row">
                <button type="button" className="empg-secondary-btn" onClick={handleCopyDraft}>
                  Copy redacted draft
                </button>
                <button
                  type="button"
                  className="empg-secondary-btn"
                  onClick={() => {
                    setDraftResult(null);
                    setCopyStatus('');
                  }}
                >
                  Clear draft
                </button>
              </div>
              {copyStatus && <p role="status" className="empg-small-note">{copyStatus}</p>}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function SourcesAndCorrectionsPanel({
  records,
  referenceDate,
  selectedSourceId,
  onSelectSourceId,
}) {
  const [issueType, setIssueType] = useState('broken_url');
  const [observedDate, setObservedDate] = useState(referenceDate);
  const [suggestedOfficialUrl, setSuggestedOfficialUrl] = useState('');
  const [detail, setDetail] = useState('');
  const [correctionResult, setCorrectionResult] = useState(null);
  const [exportStatus, setExportStatus] = useState('');

  const activeSourceId = selectedSourceId || OFFICIAL_DIRECTORY_RECORDS[0].id;

  function handleExportCsv() {
    const { csv, rowCount } = buildPublicDirectoryCsv(OFFICIAL_DIRECTORY_RECORDS);
    if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
      setExportStatus(`Prepared ${rowCount} official records (download unavailable in this environment).`);
      return;
    }
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const href = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = href;
      link.download = 'official-market-price-directory-8130.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(href);
      setExportStatus(
        `Exported ${rowCount} verified official catalog records (resident-reported notes excluded).`
      );
    } catch {
      setExportStatus('File download blocked by browser settings.');
    }
  }

  function handleCorrectionSubmit(event) {
    event.preventDefault();
    const res = buildCorrectionDraft({
      sourceId: activeSourceId,
      issueType,
      observedDate,
      suggestedOfficialUrl,
      detail,
    });
    setCorrectionResult(res);
  }

  return (
    <section aria-labelledby="empg-sources-heading" className="empg-section">
      <h2 id="empg-sources-heading">Sources, freshness policy &amp; corrections</h2>
      <p className="empg-section-lead">
        All {OFFICIAL_DIRECTORY_RECORDS.length} public directory records enforce HTTPS host
        allowlisting and explicit review dates. Resident-reported notes are never exported into the
        public catalog CSV.
      </p>

      <div className="empg-btn-row">
        <button type="button" className="empg-primary-btn" onClick={handleExportCsv}>
          Export verified official directory (CSV)
        </button>
        {exportStatus && <span role="status" className="empg-small-note">{exportStatus}</span>}
      </div>

      <div className="empg-table-wrap">
        <table className="empg-table">
          <thead>
            <tr>
              <th>Entry</th>
              <th>Authority</th>
              <th>Category</th>
              <th>Last verified</th>
              <th>Cadence (aging / stale)</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {records.map((record) => {
              const thresholds = FRESHNESS_THRESHOLDS_DAYS[record.category] || {
                aging: 45,
                stale: 90,
              };
              const safeHref = record.sourceUrl ? safeOfficialUrl(record.sourceUrl) : '';
              return (
                <tr key={record.id}>
                  <td>
                    {safeHref ? (
                      <a href={safeHref} target="_blank" rel="noopener noreferrer">
                        {record.title}
                      </a>
                    ) : (
                      <span>{record.title}</span>
                    )}
                  </td>
                  <td>{record.issuingAuthority}</td>
                  <td>{RECORD_CATEGORY_LABELS[record.category] || record.category}</td>
                  <td>{formatTimestampIst(record.lastCheckedAt)}</td>
                  <td>
                    {thresholds.aging}d / {thresholds.stale}d
                  </td>
                  <td>{record.freshness?.label || VERIFICATION_STATUS_LABELS[record.verificationStatus]}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="empg-router-box">
        <h3>Report an outdated or broken official link (local draft)</h3>
        <form className="empg-form" onSubmit={handleCorrectionSubmit} noValidate>
          <div className="empg-form-grid">
            <label className="empg-field">
              <span>Directory entry</span>
              <select
                value={activeSourceId}
                onChange={(e) => onSelectSourceId(e.target.value)}
              >
                {OFFICIAL_DIRECTORY_RECORDS.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="empg-field">
              <span>Correction type</span>
              <select value={issueType} onChange={(e) => setIssueType(e.target.value)}>
                {CORRECTION_ISSUE_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="empg-field">
              <span>Observed date</span>
              <input
                type="date"
                value={observedDate}
                onChange={(e) => setObservedDate(e.target.value)}
              />
            </label>
            <label className="empg-field">
              <span>Suggested official HTTPS URL (optional)</span>
              <input
                type="url"
                value={suggestedOfficialUrl}
                onChange={(e) => setSuggestedOfficialUrl(e.target.value)}
                placeholder="https://consumeraffairs.gov.in/..."
              />
            </label>
          </div>
          <label className="empg-field">
            <span>What changed (no personal data)</span>
            <textarea
              rows={3}
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder="Explain which link moved or changed."
              maxLength={600}
            />
          </label>
          <button type="submit" className="empg-secondary-btn">
            Generate redacted correction draft
          </button>
        </form>

        {correctionResult && !correctionResult.ok && (
          <div className="empg-alert empg-alert--error" role="alert">
            <ul>
              {correctionResult.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        {correctionResult?.ok && (
          <pre className="empg-pre">{correctionResult.draftText}</pre>
        )}
      </div>
    </section>
  );
}
