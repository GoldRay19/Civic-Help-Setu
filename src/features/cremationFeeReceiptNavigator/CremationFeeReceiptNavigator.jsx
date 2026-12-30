import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AUTHORITY_TIERS,
  CHARGE_TYPES,
  FACILITY_TYPES,
  FRESHNESS_STATUS_META,
  GUIDE_METADATA,
  GUIDE_STEPS,
  ISSUE_TYPES,
  JURISDICTION_ENTRIES,
  NATIONAL_FALLBACK_SOURCES,
  RECEIPT_STATUS_OPTIONS,
  SAFEGUARD_NOTICES,
} from './catalog.js';
import {
  buildGrievanceDraftText,
  evaluateFeeDisplayGuardrail,
  evaluateFreshness,
  filterJurisdictions,
  sanitizeOfficialUrl,
  scanSensitiveData,
  validateGrievanceDraft,
} from './engine.js';
import './workspace.css';

function createInitialDraft(defaultJurisdictionId = JURISDICTION_ENTRIES[0].id) {
  return {
    jurisdictionId: defaultJurisdictionId,
    customAuthority: '',
    facilityLabel: '',
    facilityType: FACILITY_TYPES[0].id,
    serviceDate: '',
    issueType: ISSUE_TYPES[0].id,
    receiptStatus: RECEIPT_STATUS_OPTIONS[0].id,
    receiptRef: '',
    amountCharged: '',
    officialNoticeUrl: '',
    description: '',
    redactPii: true,
  };
}

function triggerDownloadText(filename, content) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(href);
  return true;
}

function OfficialLink({ url, label }) {
  const safeHref = sanitizeOfficialUrl(url);
  if (!safeHref) {
    return <span>{label} (official URL unavailable)</span>;
  }
  return (
    <a href={safeHref} target="_blank" rel="noopener noreferrer">
      {label}
      <span className="cfrn-sr-only"> (opens official government portal in a new tab)</span>
    </a>
  );
}

export default function CremationFeeReceiptNavigator({
  entries = JURISDICTION_ENTRIES,
  referenceDate = GUIDE_METADATA.referenceDate,
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [draft, setDraft] = useState(() => createInitialDraft(entries[0]?.id || 'other_unlisted'));
  const [errors, setErrors] = useState({});
  const [warnings, setWarnings] = useState([]);
  const [generatedText, setGeneratedText] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const builderRef = useRef(null);
  const errorSummaryRef = useRef(null);

  const filteredEntries = useMemo(
    () =>
      filterJurisdictions(entries, {
        query,
        statusFilter,
        tierFilter,
        referenceDate,
      }),
    [entries, query, statusFilter, tierFilter, referenceDate],
  );

  const selectedJurisdiction = useMemo(
    () => entries.find((item) => item.id === draft.jurisdictionId) || null,
    [entries, draft.jurisdictionId],
  );

  const selectedGuardrail = useMemo(
    () =>
      selectedJurisdiction
        ? evaluateFeeDisplayGuardrail(selectedJurisdiction, { referenceDate })
        : null,
    [selectedJurisdiction, referenceDate],
  );

  const selectedIssue = useMemo(
    () => ISSUE_TYPES.find((item) => item.id === draft.issueType) || null,
    [draft.issueType],
  );

  const livePrivacyScan = useMemo(
    () =>
      scanSensitiveData(
        [draft.facilityLabel, draft.customAuthority, draft.description, draft.receiptRef].join('\n'),
      ),
    [draft.facilityLabel, draft.customAuthority, draft.description, draft.receiptRef],
  );

  function updateField(field, value) {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleSelectJurisdiction(jurisdictionId) {
    updateField('jurisdictionId', jurisdictionId);
    const match = entries.find((item) => item.id === jurisdictionId);
    setStatusMessage(
      match
        ? `Selected ${match.name} for grievance preparation.`
        : 'Jurisdiction updated.',
    );
    if (builderRef.current && typeof builderRef.current.scrollIntoView === 'function') {
      builderRef.current.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }

  function handleResetFilters() {
    setQuery('');
    setStatusFilter('all');
    setTierFilter('all');
    setStatusMessage('Search and filters cleared.');
  }

  function handleGenerateDraft(event) {
    event.preventDefault();
    const result = validateGrievanceDraft(draft, {
      jurisdiction: selectedJurisdiction,
      referenceDate,
    });
    setErrors(result.errors);
    setWarnings(result.warnings);

    if (!result.valid) {
      setGeneratedText('');
      setStatusMessage(
        `Please fix ${Object.keys(result.errors).length} validation issue(s) before generating your draft.`,
      );
      if (errorSummaryRef.current && typeof errorSummaryRef.current.focus === 'function') {
        errorSummaryRef.current.focus();
      }
      return;
    }

    const text = buildGrievanceDraftText(draft, {
      jurisdiction: selectedJurisdiction,
      referenceDate,
      redactPii: draft.redactPii,
    });
    setGeneratedText(text);
    setStatusMessage(
      draft.redactPii
        ? 'Complaint preparation note generated with automatic PII redaction.'
        : 'Complaint preparation note generated (review carefully before sharing).',
    );
  }

  async function handleCopyDraft() {
    if (!generatedText) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(generatedText);
        setStatusMessage('Draft copied to clipboard. Review before submitting on an official portal.');
        return;
      } catch {
        setStatusMessage(
          'Clipboard access was blocked by the browser. Select the text box below or use Download (.txt).',
        );
        return;
      }
    }
    setStatusMessage(
      'Automatic copy is unavailable in this browser. Select the draft text below or use Download (.txt).',
    );
  }

  function handleDownloadDraft() {
    if (!generatedText) return;
    const ok = triggerDownloadText('cremation-fee-receipt-grievance-draft.txt', generatedText);
    setStatusMessage(
      ok
        ? 'Draft downloaded as cremation-fee-receipt-grievance-draft.txt.'
        : 'File download is unavailable in this environment. Copy the text from the draft box.',
    );
  }

  function handleClearDraft() {
    setDraft(createInitialDraft(entries[0]?.id || 'other_unlisted'));
    setErrors({});
    setWarnings([]);
    setGeneratedText('');
    setStatusMessage('Draft cleared from memory.');
  }

  const errorKeys = Object.keys(errors);

  return (
    <div className="cfrn-workspace">
      <a className="cfrn-skip-link" href="#cfrn-main">
        Skip to main content
      </a>

      <div className="cfrn-container">
        <header className="cfrn-header">
          <nav className="cfrn-breadcrumb" aria-label="Breadcrumb">
            <Link to="/learn">← Back to civic guides</Link>
          </nav>

          <h1>{GUIDE_METADATA.title}</h1>
          <p className="cfrn-lead">
            Locate official government portals for cremation service fee schedules, check
            source verification dates, and prepare a privacy-safe complaint note about missing
            receipts or unexplained charges.
          </p>

          <div className="cfrn-meta-row" aria-label="Guide metadata">
            <span className="cfrn-pill">Reference date: {referenceDate}</span>
            <span className="cfrn-pill">
              Review window: {GUIDE_METADATA.staleThresholdDays} days
            </span>
            <span className="cfrn-pill">Issue {GUIDE_METADATA.issueRef}</span>
            <span className="cfrn-pill">No data saved to server</span>
          </div>

          <div className="cfrn-notice-grid" role="note" aria-label="Important safeguards">
            <div className="cfrn-callout">
              <strong>Independent preparation tool</strong>
              {SAFEGUARD_NOTICES.notGovernmentApp}
            </div>
            <div className="cfrn-callout cfrn-callout--warning">
              <strong>No unverified fee rates</strong>
              {SAFEGUARD_NOTICES.noUnverifiedRates}
            </div>
            <div className="cfrn-callout">
              <strong>Privacy-first &amp; no guarantees</strong>
              {SAFEGUARD_NOTICES.noGuarantees}
            </div>
          </div>
        </header>

        <nav className="cfrn-section-nav" aria-label="Jump to section">
          <a href="#cfrn-steps">Plain-language steps</a>
          <a href="#cfrn-sources">Official municipal sources</a>
          <a href="#cfrn-charges">Charge &amp; receipt guide</a>
          <a href="#cfrn-builder">Grievance note builder</a>
          <a href="#cfrn-fallback">National fallback portals</a>
        </nav>

        <main id="cfrn-main">
          <section className="cfrn-panel" id="cfrn-steps" aria-labelledby="cfrn-steps-heading">
            <h2 id="cfrn-steps-heading">Plain-language steps</h2>
            <p className="cfrn-panel-intro">
              Follow these five steps to check the right authority and document a missing receipt
              or unexplained charge without sharing unnecessary personal information.
            </p>
            <ol className="cfrn-steps">
              {GUIDE_STEPS.map((item) => (
                <li className="cfrn-step-card" key={item.step}>
                  <span className="cfrn-step-num" aria-hidden="true">
                    {item.step}
                  </span>
                  <h3>
                    Step {item.step}: {item.title}
                  </h3>
                  <p>{item.detail}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="cfrn-panel" id="cfrn-sources" aria-labelledby="cfrn-sources-heading">
            <h2 id="cfrn-sources-heading">Official municipal sources &amp; fee-date checks</h2>
            <p className="cfrn-panel-intro">
              Every link below points to an official HTTPS <code>.gov.in</code> or{' '}
              <code>.nic.in</code> domain. Entries older than {GUIDE_METADATA.staleThresholdDays}{' '}
              days are flagged as outdated, and unverified rupee amounts are deliberately withheld.
            </p>

            <div className="cfrn-filters" role="search" aria-label="Filter official sources">
              <div className="cfrn-field">
                <label htmlFor="cfrn-search">Search city, state, or authority</label>
                <input
                  id="cfrn-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g., Delhi, Mumbai, BBMP, Cantonment"
                />
              </div>

              <div className="cfrn-field">
                <label htmlFor="cfrn-status-filter">Verification status</label>
                <select
                  id="cfrn-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  {Object.values(FRESHNESS_STATUS_META).map((meta) => (
                    <option key={meta.id} value={meta.id}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="cfrn-field">
                <label htmlFor="cfrn-tier-filter">Authority type</label>
                <select
                  id="cfrn-tier-filter"
                  value={tierFilter}
                  onChange={(e) => setTierFilter(e.target.value)}
                >
                  <option value="all">All authority types</option>
                  {Object.entries(AUTHORITY_TIERS).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <p className="cfrn-hint" style={{ marginBottom: '0.85rem' }}>
              Showing {filteredEntries.length} of {entries.length} jurisdiction record(s).
            </p>

            {filteredEntries.length === 0 ? (
              <div className="cfrn-empty-state" role="status">
                <p>
                  No indexed jurisdictions matched your search or filter. Use &ldquo;Other /
                  Unlisted City or Municipality&rdquo; or the national fallback portals below.
                </p>
                <div className="cfrn-btn-row" style={{ justifyContent: 'center' }}>
                  <button type="button" className="cfrn-btn" onClick={handleResetFilters}>
                    Clear filters
                  </button>
                  <button
                    type="button"
                    className="cfrn-btn cfrn-btn--primary"
                    onClick={() => handleSelectJurisdiction('other_unlisted')}
                  >
                    Use unlisted jurisdiction guide
                  </button>
                </div>
              </div>
            ) : (
              <div className="cfrn-jurisdiction-grid">
                {filteredEntries.map((entry) => {
                  const freshness = evaluateFreshness(entry, { referenceDate });
                  const guardrail = evaluateFeeDisplayGuardrail(entry, { referenceDate });
                  const isSelected = draft.jurisdictionId === entry.id;
                  return (
                    <article
                      key={entry.id}
                      className={`cfrn-source-card${isSelected ? ' cfrn-source-card--selected' : ''}`}
                    >
                      <div className="cfrn-card-top">
                        <div>
                          <h3>{entry.name}</h3>
                          <p className="cfrn-jurisdiction-label">{entry.jurisdictionLabel}</p>
                        </div>
                        <span className={`cfrn-badge cfrn-badge--${freshness.status}`}>
                          {freshness.meta.shortLabel}
                        </span>
                      </div>

                      <div className="cfrn-fee-box">
                        <strong>Fee disclosure safeguard</strong>
                        <span>{guardrail.amountLabel}</span>
                      </div>

                      <p className="cfrn-hint" style={{ color: 'var(--cfrn-text-secondary)' }}>
                        {guardrail.reason}
                      </p>

                      <ul className="cfrn-meta-list">
                        <li>
                          <strong>Authority type:</strong> {AUTHORITY_TIERS[entry.tier] || entry.tier}
                        </li>
                        <li>
                          <strong>Schedule ref:</strong> {entry.feeScheduleLabel}
                        </li>
                        <li>
                          <strong>Effective date:</strong>{' '}
                          {entry.effectiveDate || 'Not confirmed in catalog'}
                        </li>
                        <li>
                          <strong>Last verified:</strong>{' '}
                          {freshness.lastVerifiedAt || 'Not available'}
                          {freshness.ageDays !== null && freshness.ageDays >= 0
                            ? ` (${freshness.ageDays} days ago)`
                            : ''}
                        </li>
                      </ul>

                      <ul className="cfrn-link-list" aria-label={`Official links for ${entry.name}`}>
                        <li>
                          <OfficialLink
                            url={entry.primarySource?.url}
                            label={entry.primarySource?.title || 'Official portal'}
                          />
                        </li>
                        <li>
                          <OfficialLink
                            url={entry.grievanceSource?.url}
                            label={entry.grievanceSource?.title || 'Grievance portal'}
                          />
                        </li>
                        {(entry.additionalSources || []).map((extra) => (
                          <li key={extra.url}>
                            <OfficialLink url={extra.url} label={extra.title} />
                          </li>
                        ))}
                      </ul>

                      <div className="cfrn-btn-row">
                        <button
                          type="button"
                          className={`cfrn-btn${isSelected ? ' cfrn-btn--primary' : ''}`}
                          aria-pressed={isSelected}
                          onClick={() => handleSelectJurisdiction(entry.id)}
                        >
                          {isSelected ? 'Selected for complaint note' : 'Use in complaint note'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="cfrn-panel" id="cfrn-charges" aria-labelledby="cfrn-charges-heading">
            <h2 id="cfrn-charges-heading">What to check on a receipt or charge list</h2>
            <p className="cfrn-panel-intro">
              Use this checklist before calling a charge unlawful. An unlisted item may require
              written clarification from the local authority rather than assuming an official rate.
            </p>
            <div className="cfrn-charge-grid">
              {CHARGE_TYPES.map((item) => (
                <article key={item.id} className="cfrn-charge-card">
                  <h3>{item.label}</h3>
                  <p>
                    <strong>Expectation:</strong> {item.expectation}
                  </p>
                  <p>
                    <strong>What to ask for:</strong> {item.askFor}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section
            className="cfrn-panel"
            id="cfrn-builder"
            ref={builderRef}
            aria-labelledby="cfrn-builder-heading"
          >
            <h2 id="cfrn-builder-heading">Prepare a missing-receipt or fee grievance note</h2>
            <p className="cfrn-panel-intro">{SAFEGUARD_NOTICES.privacyFirst}</p>

            {selectedJurisdiction && selectedGuardrail && (
              <div
                className={`cfrn-callout${
                  selectedGuardrail.freshness.status === 'verified'
                    ? ' cfrn-callout--success'
                    : ' cfrn-callout--warning'
                }`}
                style={{ marginBottom: '1rem' }}
              >
                <strong>Selected jurisdiction: {selectedJurisdiction.jurisdictionLabel}</strong>
                {selectedGuardrail.freshness.bannerText}
              </div>
            )}

            {errorKeys.length > 0 && (
              <div
                ref={errorSummaryRef}
                tabIndex={-1}
                role="alert"
                className="cfrn-callout cfrn-callout--danger"
                style={{ marginBottom: '1rem' }}
              >
                <strong>Please fix the following before generating your draft:</strong>
                <ul className="cfrn-alert-list">
                  {errorKeys.map((key) => (
                    <li key={key}>{errors[key]}</li>
                  ))}
                </ul>
              </div>
            )}

            {livePrivacyScan.hasSensitiveData && (
              <div
                role="status"
                className="cfrn-callout cfrn-callout--warning"
                style={{ marginBottom: '1rem' }}
              >
                <strong>Possible personal or sensitive data detected</strong>
                Detected categories: {livePrivacyScan.categories.join(', ')}. Consider removing
                them. Automatic redaction is enabled by default in the generated draft.
              </div>
            )}

            <form onSubmit={handleGenerateDraft} noValidate>
              <div className="cfrn-form-grid">
                <div className="cfrn-field">
                  <label htmlFor="cfrn-jurisdiction">Jurisdiction *</label>
                  <select
                    id="cfrn-jurisdiction"
                    value={draft.jurisdictionId}
                    onChange={(e) => updateField('jurisdictionId', e.target.value)}
                    aria-invalid={Boolean(errors.jurisdictionId)}
                    aria-describedby={errors.jurisdictionId ? 'cfrn-err-jurisdiction' : undefined}
                  >
                    {entries.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  {errors.jurisdictionId && (
                    <p id="cfrn-err-jurisdiction" className="cfrn-error-text">
                      {errors.jurisdictionId}
                    </p>
                  )}
                </div>

                {draft.jurisdictionId === 'other_unlisted' && (
                  <div className="cfrn-field">
                    <label htmlFor="cfrn-custom-authority">Local body / municipality name *</label>
                    <input
                      id="cfrn-custom-authority"
                      type="text"
                      value={draft.customAuthority}
                      onChange={(e) => updateField('customAuthority', e.target.value)}
                      placeholder="e.g., Pune Municipal Corporation"
                      aria-invalid={Boolean(errors.customAuthority)}
                      aria-describedby={
                        errors.customAuthority ? 'cfrn-err-custom-authority' : undefined
                      }
                    />
                    {errors.customAuthority && (
                      <p id="cfrn-err-custom-authority" className="cfrn-error-text">
                        {errors.customAuthority}
                      </p>
                    )}
                  </div>
                )}

                <div className="cfrn-field">
                  <label htmlFor="cfrn-facility-type">Facility type *</label>
                  <select
                    id="cfrn-facility-type"
                    value={draft.facilityType}
                    onChange={(e) => updateField('facilityType', e.target.value)}
                    aria-invalid={Boolean(errors.facilityType)}
                  >
                    {FACILITY_TYPES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cfrn-field">
                  <label htmlFor="cfrn-facility-label">
                    Facility name or ward (optional, no personal names)
                  </label>
                  <input
                    id="cfrn-facility-label"
                    type="text"
                    value={draft.facilityLabel}
                    onChange={(e) => updateField('facilityLabel', e.target.value)}
                    placeholder="e.g., Ward 14 municipal crematorium"
                  />
                </div>

                <div className="cfrn-field">
                  <label htmlFor="cfrn-service-date">Service date (YYYY-MM-DD) *</label>
                  <input
                    id="cfrn-service-date"
                    type="date"
                    value={draft.serviceDate}
                    max={referenceDate}
                    onChange={(e) => updateField('serviceDate', e.target.value)}
                    aria-invalid={Boolean(errors.serviceDate)}
                    aria-describedby={errors.serviceDate ? 'cfrn-err-service-date' : undefined}
                  />
                  {errors.serviceDate && (
                    <p id="cfrn-err-service-date" className="cfrn-error-text">
                      {errors.serviceDate}
                    </p>
                  )}
                </div>

                <div className="cfrn-field">
                  <label htmlFor="cfrn-issue-type">Main issue *</label>
                  <select
                    id="cfrn-issue-type"
                    value={draft.issueType}
                    onChange={(e) => updateField('issueType', e.target.value)}
                    aria-describedby="cfrn-issue-hint"
                  >
                    {ISSUE_TYPES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  {selectedIssue && (
                    <p id="cfrn-issue-hint" className="cfrn-hint">
                      {selectedIssue.guidance}
                    </p>
                  )}
                </div>

                <div className="cfrn-field">
                  <label htmlFor="cfrn-receipt-status">Receipt status *</label>
                  <select
                    id="cfrn-receipt-status"
                    value={draft.receiptStatus}
                    onChange={(e) => updateField('receiptStatus', e.target.value)}
                  >
                    {RECEIPT_STATUS_OPTIONS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cfrn-field">
                  <label htmlFor="cfrn-receipt-ref">Receipt / slip number (optional)</label>
                  <input
                    id="cfrn-receipt-ref"
                    type="text"
                    value={draft.receiptRef}
                    onChange={(e) => updateField('receiptRef', e.target.value)}
                    placeholder="Non-personal slip ref, if any"
                  />
                </div>

                <div className="cfrn-field">
                  <label htmlFor="cfrn-amount">Amount paid or requested (₹, optional)</label>
                  <input
                    id="cfrn-amount"
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={draft.amountCharged}
                    onChange={(e) => updateField('amountCharged', e.target.value)}
                    placeholder="Leave blank if uncertain"
                    aria-invalid={Boolean(errors.amountCharged)}
                    aria-describedby={errors.amountCharged ? 'cfrn-err-amount' : undefined}
                  />
                  {errors.amountCharged && (
                    <p id="cfrn-err-amount" className="cfrn-error-text">
                      {errors.amountCharged}
                    </p>
                  )}
                </div>

                <div className="cfrn-field cfrn-field--full">
                  <label htmlFor="cfrn-notice-url">
                    Official notice / circular URL (optional — HTTPS .gov.in / .nic.in only)
                  </label>
                  <input
                    id="cfrn-notice-url"
                    type="url"
                    value={draft.officialNoticeUrl}
                    onChange={(e) => updateField('officialNoticeUrl', e.target.value)}
                    placeholder="https://example.gov.in/cremation-schedule"
                    aria-invalid={Boolean(errors.officialNoticeUrl)}
                    aria-describedby={
                      errors.officialNoticeUrl ? 'cfrn-err-notice-url' : 'cfrn-notice-hint'
                    }
                  />
                  <p id="cfrn-notice-hint" className="cfrn-hint">
                    Only official HTTPS <code>.gov.in</code> or <code>.nic.in</code> links are
                    included in the draft.
                  </p>
                  {errors.officialNoticeUrl && (
                    <p id="cfrn-err-notice-url" className="cfrn-error-text">
                      {errors.officialNoticeUrl}
                    </p>
                  )}
                </div>

                <div className="cfrn-field cfrn-field--full">
                  <label htmlFor="cfrn-description">
                    Factual summary (do not include names, IDs, or phone numbers) *
                  </label>
                  <textarea
                    id="cfrn-description"
                    value={draft.description}
                    onChange={(e) => updateField('description', e.target.value)}
                    placeholder="Example: Paid for an electric slot and requested an official itemized receipt, but only a plain unnumbered slip was offered without a rate-board citation."
                    aria-invalid={Boolean(errors.description)}
                    aria-describedby={errors.description ? 'cfrn-err-description' : undefined}
                  />
                  {errors.description && (
                    <p id="cfrn-err-description" className="cfrn-error-text">
                      {errors.description}
                    </p>
                  )}
                </div>
              </div>

              <label className="cfrn-checkbox-row" htmlFor="cfrn-redact-pii">
                <input
                  id="cfrn-redact-pii"
                  type="checkbox"
                  checked={draft.redactPii}
                  onChange={(e) => updateField('redactPii', e.target.checked)}
                />
                <span>
                  Automatically redact phone numbers, emails, Aadhaar/PAN, UPI IDs, account-like
                  numbers, OTPs, and labeled family names in the generated draft (recommended).
                </span>
              </label>

              <div className="cfrn-btn-row">
                <button type="submit" className="cfrn-btn cfrn-btn--primary">
                  Generate complaint note
                </button>
                <button type="button" className="cfrn-btn" onClick={handleClearDraft}>
                  Clear draft
                </button>
              </div>
            </form>

            {warnings.length > 0 && (
              <div
                className="cfrn-callout cfrn-callout--warning"
                role="status"
                style={{ marginTop: '1rem' }}
              >
                <strong>Review these verification &amp; privacy warnings:</strong>
                <ul className="cfrn-alert-list">
                  {warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            )}

            {generatedText && (
              <div className="cfrn-draft-output" aria-labelledby="cfrn-draft-heading">
                <h3 id="cfrn-draft-heading">Generated complaint preparation note</h3>
                <pre className="cfrn-draft-pre" tabIndex={0}>
                  {generatedText}
                </pre>
                <div className="cfrn-btn-row">
                  <button type="button" className="cfrn-btn cfrn-btn--primary" onClick={handleCopyDraft}>
                    Copy draft
                  </button>
                  <button type="button" className="cfrn-btn" onClick={handleDownloadDraft}>
                    Download (.txt)
                  </button>
                </div>
              </div>
            )}

            <p
              className="cfrn-hint"
              style={{ marginTop: '0.75rem' }}
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {statusMessage}
            </p>
          </section>

          <section className="cfrn-panel" id="cfrn-fallback" aria-labelledby="cfrn-fallback-heading">
            <h2 id="cfrn-fallback-heading">National fallback &amp; escalation portals</h2>
            <p className="cfrn-panel-intro">
              When a municipality is unlisted, outdated, or unresponsive, verify the official
              portal or escalation path below.
            </p>
            <ul className="cfrn-fallback-list">
              {NATIONAL_FALLBACK_SOURCES.map((source) => (
                <li key={source.id} className="cfrn-fallback-item">
                  <OfficialLink url={source.url} label={source.title} />
                  <p className="cfrn-jurisdiction-label">{source.jurisdictionLabel}</p>
                  <p>{source.note}</p>
                  <p className="cfrn-hint">Last verified: {source.lastVerifiedAt}</p>
                </li>
              ))}
            </ul>
          </section>
        </main>
      </div>
    </div>
  );
}
