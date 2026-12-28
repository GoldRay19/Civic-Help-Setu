import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ACCESSIBILITY_FEATURES,
  CENTRE_TYPES,
  CORRECTION_ISSUE_TYPES,
  DATA_QUALITY_LABELS,
  DATA_QUALITY_STATUSES,
  FEEDBACK_CATEGORIES,
  FEEDBACK_OUTCOME_TAGS,
  GOVERNANCE_TIER_LABELS,
} from './schema.js';
import {
  CATALOG_METADATA,
  GLOSSARY_TERMS,
  ILLUSTRATIVE_SAMPLE_ENTRIES,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  SERVICE_CATEGORIES,
  SERVICE_CENTRES,
} from './catalog.js';
import {
  buildCorrectionDraft,
  buildFeedbackSummary,
  buildSourceFreshnessSummary,
  exportFeedbackToCsv,
  filterAndSortCentres,
  prepareFeedbackEntry,
} from './engine.js';
import { validateOfficialUrl } from './privacy.js';

function SafeOfficialLink({ source, label }) {
  if (!source) return <span>Source unavailable</span>;
  const check = validateOfficialUrl(source.url);
  if (!check.valid) {
    return <span>{source.title} (unverified link blocked)</span>;
  }
  return (
    <a
      className="dsc-link"
      href={check.normalizedUrl}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label || source.title}
    </a>
  );
}

function StatusPill({ status, label }) {
  const safeStatus = DATA_QUALITY_STATUSES.includes(status) ? status : 'unavailable';
  return (
    <span className={`dsc-pill dsc-pill--${safeStatus}`}>
      {label || DATA_QUALITY_LABELS[safeStatus]}
    </span>
  );
}

function formatAccessState(state) {
  switch (state) {
    case 'confirmed':
      return 'Confirmed';
    case 'partial':
      return 'Partial / varies';
    case 'conflicting':
      return 'Conflicting reports';
    case 'unavailable':
      return 'Unavailable';
    default:
      return 'Not reported';
  }
}

export function DirectoryExplorerPanel({
  stateCode,
  onStateCodeChange,
  serviceId,
  onServiceIdChange,
  onOpenRouting,
  referenceDate,
  copy,
}) {
  const [centreType, setCentreType] = useState('ALL');
  const [qualityFilter, setQualityFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [accessibilityRequired, setAccessibilityRequired] = useState([]);

  const results = useMemo(
    () =>
      filterAndSortCentres({
        centres: SERVICE_CENTRES,
        stateCode,
        centreType,
        serviceId,
        accessibilityRequired,
        qualityFilter,
        searchQuery,
        referenceDate,
      }),
    [stateCode, centreType, serviceId, accessibilityRequired, qualityFilter, searchQuery, referenceDate],
  );

  const toggleAccessibility = (id) => {
    setAccessibilityRequired((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const resetFilters = () => {
    onStateCodeChange('ALL');
    setCentreType('ALL');
    onServiceIdChange('ALL');
    setQualityFilter('ALL');
    setSearchQuery('');
    setAccessibilityRequired([]);
  };

  return (
    <section aria-labelledby="dsc-dir-heading">
      <div className="dsc-card">
        <h2 id="dsc-dir-heading" className="dsc-card__title">
          Verified Service Centre Channel Directory
        </h2>
        <p className="dsc-card__subtitle">
          Every listing is linked to an official source with jurisdiction and last-verified date.
          Missing, conflicting, expired, and unavailable details are shown explicitly instead of guessed.
        </p>

        <div className="dsc-grid" style={{ marginTop: '0.9rem' }}>
          <div className="dsc-field">
            <label htmlFor="dsc-filter-state">State / UT jurisdiction</label>
            <select
              id="dsc-filter-state"
              className="dsc-select"
              value={stateCode}
              onChange={(e) => onStateCodeChange(e.target.value)}
            >
              <option value="ALL">All States &amp; UTs</option>
              {JURISDICTIONS.map((j) => (
                <option key={j.code} value={j.code}>
                  {j.name}
                </option>
              ))}
            </select>
          </div>

          <div className="dsc-field">
            <label htmlFor="dsc-filter-type">Centre type</label>
            <select
              id="dsc-filter-type"
              className="dsc-select"
              value={centreType}
              onChange={(e) => setCentreType(e.target.value)}
            >
              <option value="ALL">All centre types</option>
              {CENTRE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="dsc-field">
            <label htmlFor="dsc-filter-service">Supported service</label>
            <select
              id="dsc-filter-service"
              className="dsc-select"
              value={serviceId}
              onChange={(e) => onServiceIdChange(e.target.value)}
            >
              <option value="ALL">All services</option>
              {SERVICE_CATEGORIES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="dsc-field">
            <label htmlFor="dsc-filter-quality">Verification / quality status</label>
            <select
              id="dsc-filter-quality"
              className="dsc-select"
              value={qualityFilter}
              onChange={(e) => setQualityFilter(e.target.value)}
            >
              <option value="ALL">All statuses</option>
              {DATA_QUALITY_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {DATA_QUALITY_LABELS[status]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="dsc-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="dsc-filter-search">Search directory text</label>
          <input
            id="dsc-filter-search"
            className="dsc-input"
            type="search"
            placeholder="e.g., Seva Sindhu, Akshaya, e-Mitra, Sakala, fee"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <fieldset style={{ border: 'none', padding: 0, margin: '0.85rem 0 0' }}>
          <legend style={{ fontWeight: 600, fontSize: '0.88rem' }}>
            Require confirmed accessibility feature
          </legend>
          <div className="dsc-checkbox-row">
            {ACCESSIBILITY_FEATURES.map((feat) => (
              <label key={feat.id} className="dsc-checkbox-label">
                <input
                  type="checkbox"
                  checked={accessibilityRequired.includes(feat.id)}
                  onChange={() => toggleAccessibility(feat.id)}
                />
                <span>{feat.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="dsc-btn-row" style={{ alignItems: 'center' }}>
          <span role="status" aria-live="polite">
            Showing <strong>{results.length}</strong> of {SERVICE_CENTRES.length} directory records
          </span>
          <button type="button" className="dsc-btn" onClick={resetFilters}>
            {copy.clearFilters}
          </button>
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          title={copy.emptyDirectoryTitle}
          message={copy.emptyDirectoryMessage}
          actionLabel={copy.clearFilters}
          onAction={resetFilters}
          provenanceNote="No centre data is fabricated when filters return zero matches."
        />
      ) : (
        results.map((centre) => (
          <article key={centre.id} className="dsc-card" aria-labelledby={`dsc-centre-${centre.id}`}>
            <div className="dsc-card__header">
              <div>
                <h3 id={`dsc-centre-${centre.id}`} className="dsc-card__title">
                  {centre.name}
                </h3>
                <p className="dsc-card__subtitle">
                  {centre.jurisdiction} • {GOVERNANCE_TIER_LABELS[centre.tier] || centre.tier}
                </p>
              </div>
              <div className="dsc-pill-row">
                <StatusPill status={centre.quality.overallStatus} />
                <span className="dsc-pill dsc-pill--neutral">{copy.noLiveBadge}</span>
              </div>
            </div>

            <div className="dsc-pill-row">
              <span className="dsc-pill dsc-pill--neutral">
                Last verified: {centre.lastVerified || 'Unavailable'}
              </span>
              <span className="dsc-pill dsc-pill--neutral">
                Provenance: Official portal reference
              </span>
            </div>

            {centre.quality.transparencyWarnings.length > 0 && (
              <div className="dsc-warning-box" role="note">
                <strong>Transparency notice</strong>
                <ul className="dsc-detail-list">
                  {centre.quality.transparencyWarnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="dsc-grid--two" style={{ marginTop: '0.75rem' }}>
              <div>
                <strong>Published charges &amp; receipts</strong>
                <p style={{ margin: '0.25rem 0' }}>{centre.feeSchedule.amountDisplay}</p>
                <p style={{ margin: '0.25rem 0', fontSize: '0.88rem' }}>{centre.feeSchedule.summary}</p>
                <p style={{ margin: '0.25rem 0', fontSize: '0.85rem' }}>
                  Source: <SafeOfficialLink source={centre.feeSource} />
                </p>
              </div>

              <div>
                <strong>Grievance &amp; escalation channel</strong>
                <p style={{ margin: '0.25rem 0' }}>{centre.grievanceChannel.authority}</p>
                <p style={{ margin: '0.25rem 0', fontSize: '0.88rem' }}>
                  {centre.grievanceChannel.channelSummary}
                </p>
                <p style={{ margin: '0.25rem 0', fontSize: '0.85rem' }}>
                  Source: <SafeOfficialLink source={centre.grievanceSource} />
                </p>
              </div>
            </div>

            <div style={{ marginTop: '0.75rem' }}>
              <strong>Accessibility disclosures</strong>
              <ul className="dsc-detail-list" style={{ fontSize: '0.88rem' }}>
                {ACCESSIBILITY_FEATURES.map((feat) => (
                  <li key={feat.id}>
                    {feat.label}: <strong>{formatAccessState(centre.accessibility?.[feat.id])}</strong>
                  </li>
                ))}
              </ul>
              <p style={{ margin: '0.25rem 0', fontSize: '0.85rem' }}>{centre.accessibility?.note}</p>
            </div>

            <div style={{ marginTop: '0.65rem', fontSize: '0.86rem' }}>
              <strong>Official portal links: </strong>
              {centre.sources.map((src, idx) => (
                <span key={src.id}>
                  {idx > 0 ? ' • ' : ''}
                  <SafeOfficialLink source={src} />
                </span>
              ))}
            </div>

            <div className="dsc-btn-row">
              <button
                type="button"
                className="dsc-btn dsc-btn--primary"
                onClick={() => onOpenRouting(centre)}
              >
                Open Service Routing &amp; Checklist
              </button>
            </div>
          </article>
        ))
      )}
    </section>
  );
}

export function ServiceWorkflowPanel({
  routingPlan,
  stateCode,
  onStateCodeChange,
  serviceId,
  onServiceIdChange,
  checkedDocs,
  onToggleDoc,
  onClearCheckedDocs,
}) {
  const {
    jurisdiction,
    service,
    selectedCentre,
    checklistItems,
    followUpSteps,
    officialSources,
    warnings,
  } = routingPlan;

  const checkedCount = checklistItems.filter((item) => checkedDocs.includes(item.id)).length;

  return (
    <section aria-labelledby="dsc-workflow-heading">
      <div className="dsc-card">
        <h2 id="dsc-workflow-heading" className="dsc-card__title">
          Jurisdiction-Aware Service Routing &amp; Preparation Checklist
        </h2>
        <p className="dsc-card__subtitle">
          Plain-language guidance for preparing your documents, checking official fees, and following up
          if timelines slip.
        </p>

        <div className="dsc-grid--two" style={{ marginTop: '0.9rem' }}>
          <div className="dsc-field">
            <label htmlFor="dsc-route-state">Jurisdiction (State / UT)</label>
            <select
              id="dsc-route-state"
              className="dsc-select"
              value={stateCode === 'ALL' ? 'KA' : stateCode}
              onChange={(e) => onStateCodeChange(e.target.value)}
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.code} value={j.code}>
                  {j.name}
                </option>
              ))}
            </select>
          </div>

          <div className="dsc-field">
            <label htmlFor="dsc-route-service">Service category</label>
            <select
              id="dsc-route-service"
              className="dsc-select"
              value={serviceId === 'ALL' ? SERVICE_CATEGORIES[0].id : serviceId}
              onChange={(e) => onServiceIdChange(e.target.value)}
            >
              {SERVICE_CATEGORIES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="dsc-banner dsc-banner--safeguard" style={{ marginTop: '1rem' }}>
          <strong>{jurisdiction.name} — {jurisdiction.rtpsActName}</strong>
          <span>{service.plainExplanation}</span>
          <p style={{ margin: '0.45rem 0 0', fontSize: '0.88rem' }}>
            <strong>Timeline / SLA note:</strong> {service.deadlineNote}
          </p>
        </div>

        {warnings.length > 0 && (
          <div className="dsc-warning-box" role="note">
            <strong>Data freshness &amp; gap alerts</strong>
            <ul className="dsc-detail-list">
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {selectedCentre && (
          <div style={{ marginTop: '0.75rem' }}>
            <strong>Recommended official channel:</strong> {selectedCentre.name}
            <br />
            <small>
              Fee status: {selectedCentre.feeSchedule.amountDisplay} • Last verified:{' '}
              {selectedCentre.lastVerified || 'Unavailable'}
            </small>
          </div>
        )}
      </div>

      <div className="dsc-card">
        <div className="dsc-card__header">
          <div>
            <h3 className="dsc-card__title">Document &amp; Evidence Checklist</h3>
            <p className="dsc-card__subtitle">
              Saved locally in this browser ({checkedCount} of {checklistItems.length} checked). Do not upload IDs here.
            </p>
          </div>
          <button
            type="button"
            className="dsc-btn"
            onClick={onClearCheckedDocs}
            disabled={checkedCount === 0}
          >
            Reset checklist
          </button>
        </div>

        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.55rem' }}>
          {checklistItems.map((item) => (
            <li key={item.id} className="dsc-step">
              <label className="dsc-checkbox-label">
                <input
                  type="checkbox"
                  checked={checkedDocs.includes(item.id)}
                  onChange={() => onToggleDoc(item.id)}
                />
                <span>
                  <strong>{item.text}</strong>
                  <br />
                  <small>{item.note}</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div className="dsc-card">
        <h3 className="dsc-card__title">Clear Follow-Up Steps</h3>
        <ol className="dsc-steps">
          {followUpSteps.map((s) => (
            <li key={s.step} className="dsc-step">
              <strong>
                Step {s.step}: {s.title}
              </strong>
              <p style={{ margin: '0.25rem 0 0' }}>{s.detail}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className="dsc-card">
        <h3 className="dsc-card__title">Linked Official Sources for This Route</h3>
        <ul className="dsc-detail-list">
          {officialSources.map((src) => (
            <li key={src.id}>
              <SafeOfficialLink source={src} /> — {src.jurisdiction} • Last verified:{' '}
              {src.lastVerified || 'Unavailable'} ({src.freshness.label})
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function SourcesAndProvenancePanel({ referenceDate }) {
  const { counts, sources } = useMemo(
    () => buildSourceFreshnessSummary(OFFICIAL_SOURCES, referenceDate),
    [referenceDate],
  );

  return (
    <section aria-labelledby="dsc-sources-heading">
      <div className="dsc-card">
        <h2 id="dsc-sources-heading" className="dsc-card__title">
          Provenance, Verification Dates &amp; Data Limitations
        </h2>
        <p className="dsc-card__subtitle">
          Catalog version {CATALOG_METADATA.ruleVersion} • Reference date {referenceDate} •{' '}
          {CATALOG_METADATA.updateCadence}
        </p>

        <div className="dsc-stats" style={{ marginTop: '1rem' }}>
          <div className="dsc-stat">
            <span className="dsc-stat__value">{counts.total}</span>
            <span className="dsc-stat__label">Official Sources</span>
          </div>
          <div className="dsc-stat">
            <span className="dsc-stat__value">{counts.verified}</span>
            <span className="dsc-stat__label">Verified (&le;90d)</span>
          </div>
          <div className="dsc-stat">
            <span className="dsc-stat__value">{counts.aging}</span>
            <span className="dsc-stat__label">Aging (91–180d)</span>
          </div>
          <div className="dsc-stat">
            <span className="dsc-stat__value">{counts.stale}</span>
            <span className="dsc-stat__label">Expired (&gt;180d)</span>
          </div>
          <div className="dsc-stat">
            <span className="dsc-stat__value">{counts.unavailable}</span>
            <span className="dsc-stat__label">Date Unavailable</span>
          </div>
        </div>

        <div className="dsc-warning-box" role="note">
          <strong>Assumptions &amp; Limitations</strong>
          <ul className="dsc-detail-list">
            {CATALOG_METADATA.limitations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="dsc-card">
        <h3 className="dsc-card__title">Official Source Registry</h3>
        <div className="dsc-table-wrap">
          <table className="dsc-table">
            <thead>
              <tr>
                <th scope="col">Source &amp; Publisher</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Last Verified</th>
                <th scope="col">Status &amp; Notes</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((src) => (
                <tr key={src.id}>
                  <td>
                    <SafeOfficialLink source={src} />
                    <br />
                    <small>{src.publisher}</small>
                  </td>
                  <td>{src.jurisdiction}</td>
                  <td>{src.lastVerified || 'Unavailable'}</td>
                  <td>
                    <StatusPill status={src.freshness.status} label={src.freshness.label} />
                    <p style={{ margin: '0.3rem 0 0', fontSize: '0.84rem' }}>
                      {src.verificationNote}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function FeedbackRegisterPanel({
  entries,
  storageMode,
  onAddEntry,
  onDeleteEntry,
  onClearEntries,
  onLoadSamples,
  referenceDate,
}) {
  const [maskedReference, setMaskedReference] = useState('');
  const [stateCode, setStateCode] = useState('KA');
  const [centreId, setCentreId] = useState(SERVICE_CENTRES[0].id);
  const [categoryId, setCategoryId] = useState('overcharging_receipt');
  const [outcomeTag, setOutcomeTag] = useState('token_pending');
  const [visitDate, setVisitDate] = useState(referenceDate);
  const [summary, setSummary] = useState('');
  const [feeObservedNote, setFeeObservedNote] = useState('');
  const [accessibilityNote, setAccessibilityNote] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [successMsg, setSuccessMsg] = useState('');
  const [exportMsg, setExportMsg] = useState('');

  const stats = useMemo(() => buildFeedbackSummary(entries), [entries]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSuccessMsg('');
    const result = prepareFeedbackEntry({
      maskedReference,
      stateCode,
      centreId,
      categoryId,
      outcomeTag,
      visitDate,
      summary,
      feeObservedNote,
      accessibilityNote,
    });
    if (!result.valid) {
      setFormErrors(result.errors);
      return;
    }
    setFormErrors([]);
    onAddEntry(result.entry);
    const redactNotice =
      result.redactedCount > 0
        ? ` (${result.redactedCount} sensitive detail(s) automatically redacted for privacy.)`
        : '';
    setSuccessMsg(
      `Saved ${result.entry.maskedReference} in local browser log only.${redactNotice}`,
    );
    setMaskedReference('');
    setSummary('');
    setFeeObservedNote('');
    setAccessibilityNote('');
  };

  const handleExportCsv = () => {
    const csv = exportFeedbackToCsv(entries);
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'district-service-centre-local-feedback.csv';
      anchor.click();
      URL.revokeObjectURL(url);
      setExportMsg('Downloaded safe CSV (formula-injection protected).');
    } catch {
      setExportMsg('CSV export could not start in this environment.');
    }
  };

  return (
    <section aria-labelledby="dsc-feedback-heading">
      <div className="dsc-banner dsc-banner--warning">
        <strong>Privacy-Safe Local Feedback Log — Not Published or Official</strong>
        <span>
          Entries stay in your browser ({storageMode}). Do not enter Aadhaar, phone numbers, email,
          UPI, bank accounts, or staff names — detected sensitive values are redacted automatically.
        </span>
      </div>

      <div className="dsc-card">
        <h2 id="dsc-feedback-heading" className="dsc-card__title">
          Record a Visit Observation (Local Only)
        </h2>

        {formErrors.length > 0 && (
          <div className="dsc-banner dsc-banner--error" role="alert" style={{ marginTop: '0.75rem' }}>
            <strong>Please fix the following before saving:</strong>
            <ul className="dsc-detail-list">
              {formErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {successMsg && (
          <div className="dsc-banner dsc-banner--success" role="status" aria-live="polite" style={{ marginTop: '0.75rem' }}>
            <strong>Saved locally</strong>
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate style={{ marginTop: '0.85rem' }}>
          <div className="dsc-grid">
            <div className="dsc-field">
              <label htmlFor="dsc-fb-ref">Masked visit reference</label>
              <input
                id="dsc-fb-ref"
                className="dsc-input"
                type="text"
                placeholder="e.g. DSC-KA-2026-X1"
                value={maskedReference}
                onChange={(e) => setMaskedReference(e.target.value)}
                required
              />
            </div>

            <div className="dsc-field">
              <label htmlFor="dsc-fb-state">State / UT</label>
              <select
                id="dsc-fb-state"
                className="dsc-select"
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
              >
                {JURISDICTIONS.map((j) => (
                  <option key={j.code} value={j.code}>
                    {j.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="dsc-field">
              <label htmlFor="dsc-fb-centre">Service centre channel</label>
              <select
                id="dsc-fb-centre"
                className="dsc-select"
                value={centreId}
                onChange={(e) => setCentreId(e.target.value)}
              >
                {SERVICE_CENTRES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="dsc-field">
              <label htmlFor="dsc-fb-date">Visit date</label>
              <input
                id="dsc-fb-date"
                className="dsc-input"
                type="date"
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                required
              />
            </div>

            <div className="dsc-field">
              <label htmlFor="dsc-fb-category">Observation category</label>
              <select
                id="dsc-fb-category"
                className="dsc-select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {FEEDBACK_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dsc-field">
              <label htmlFor="dsc-fb-outcome">Visit outcome</label>
              <select
                id="dsc-fb-outcome"
                className="dsc-select"
                value={outcomeTag}
                onChange={(e) => setOutcomeTag(e.target.value)}
              >
                {FEEDBACK_OUTCOME_TAGS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="dsc-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="dsc-fb-summary">Observation summary (no personal data)</label>
            <textarea
              id="dsc-fb-summary"
              className="dsc-textarea"
              placeholder="Factual note on receipts, displayed fee chart, wait experience, or accessibility..."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              required
            />
          </div>

          <div className="dsc-grid--two" style={{ marginTop: '0.85rem' }}>
            <div className="dsc-field">
              <label htmlFor="dsc-fb-fee">Fee / receipt note (optional)</label>
              <input
                id="dsc-fb-fee"
                className="dsc-input"
                type="text"
                placeholder="e.g. Printed receipt provided / not provided"
                value={feeObservedNote}
                onChange={(e) => setFeeObservedNote(e.target.value)}
              />
            </div>

            <div className="dsc-field">
              <label htmlFor="dsc-fb-access">Accessibility note (optional)</label>
              <input
                id="dsc-fb-access"
                className="dsc-input"
                type="text"
                placeholder="e.g. Ramp present at front gate"
                value={accessibilityNote}
                onChange={(e) => setAccessibilityNote(e.target.value)}
              />
            </div>
          </div>

          <div className="dsc-btn-row">
            <button type="submit" className="dsc-btn dsc-btn--primary">
              Save Local Observation
            </button>
            <button
              type="button"
              className="dsc-btn"
              onClick={() => onLoadSamples(ILLUSTRATIVE_SAMPLE_ENTRIES)}
            >
              Load Illustrative Examples
            </button>
            <button
              type="button"
              className="dsc-btn"
              onClick={handleExportCsv}
              disabled={entries.length === 0}
            >
              Export Safe CSV
            </button>
            <button
              type="button"
              className="dsc-btn dsc-btn--danger"
              onClick={onClearEntries}
              disabled={entries.length === 0}
            >
              Clear All Local Entries
            </button>
          </div>

          {exportMsg && (
            <p role="status" aria-live="polite" style={{ marginTop: '0.5rem', fontSize: '0.88rem' }}>
              {exportMsg}
            </p>
          )}
        </form>
      </div>

      <div className="dsc-card">
        <h3 className="dsc-card__title">Saved Local &amp; Illustrative Entries ({stats.total})</h3>
        <p className="dsc-card__subtitle">
          {stats.userEnteredCount} user-entered local • {stats.sampleCount} illustrative samples.{' '}
          {stats.disclaimer}
        </p>

        {entries.length === 0 ? (
          <EmptyState
            title="No local feedback entries saved yet"
            message="Use the form above to record a private observation or load clearly labeled illustrative examples."
          />
        ) : (
          <div style={{ display: 'grid', gap: '0.75rem', marginTop: '0.75rem' }}>
            {entries.map((entry) => (
              <article key={entry.id} className="dsc-step">
                <div className="dsc-card__header" style={{ marginBottom: '0.35rem' }}>
                  <div>
                    <strong>{entry.maskedReference}</strong> • {entry.stateCode} • {entry.visitDate}
                  </div>
                  <div className="dsc-pill-row" style={{ margin: 0 }}>
                    <span className="dsc-pill dsc-pill--neutral">
                      {entry.isIllustrativeSample ? 'Illustrative sample' : 'Local user note'}
                    </span>
                    <button
                      type="button"
                      className="dsc-btn dsc-btn--danger"
                      onClick={() => onDeleteEntry(entry.id)}
                      aria-label={`Delete local entry ${entry.maskedReference}`}
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <p style={{ margin: '0.2rem 0' }}>{entry.summary}</p>
                {(entry.feeObservedNote || entry.accessibilityNote) && (
                  <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: '#475569' }}>
                    {entry.feeObservedNote && `Fee note: ${entry.feeObservedNote}. `}
                    {entry.accessibilityNote && `Accessibility: ${entry.accessibilityNote}.`}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function CorrectionAndGrievancePanel() {
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [targetId, setTargetId] = useState(SERVICE_CENTRES[0].id);
  const [jurisdictionLabel, setJurisdictionLabel] = useState('');
  const [suggestedOfficialUrl, setSuggestedOfficialUrl] = useState('');
  const [description, setDescription] = useState('');
  const [result, setResult] = useState(null);
  const [copyMsg, setCopyMsg] = useState('');

  const handleGenerate = (e) => {
    e.preventDefault();
    setCopyMsg('');
    const built = buildCorrectionDraft({
      issueType,
      targetId,
      jurisdictionLabel,
      suggestedOfficialUrl,
      description,
    });
    setResult(built);
  };

  const handleCopyDraft = async () => {
    if (!result?.draftText) return;
    try {
      await navigator.clipboard.writeText(result.draftText);
      setCopyMsg('Correction draft copied to clipboard.');
    } catch {
      setCopyMsg('Clipboard unavailable — select and copy the text box manually.');
    }
  };

  const cpgramsSource = OFFICIAL_SOURCES.find((s) => s.id === 'src_pgportal');
  const rtiSource = OFFICIAL_SOURCES.find((s) => s.id === 'src_rtionline');

  return (
    <section aria-labelledby="dsc-correction-heading">
      <div className="dsc-card">
        <h2 id="dsc-correction-heading" className="dsc-card__title">
          Directory Correction Process (Draft Builder)
        </h2>
        <p className="dsc-card__subtitle">
          Spotted a broken portal link, outdated fee schedule, or missing accessibility audit? Prepare a
          verified correction draft below. Nothing is submitted automatically; review it and share via
          the project issue tracker or verified maintainer channel.
        </p>

        <form onSubmit={handleGenerate} noValidate style={{ marginTop: '0.85rem' }}>
          <div className="dsc-grid">
            <div className="dsc-field">
              <label htmlFor="dsc-corr-type">Discrepancy type</label>
              <select
                id="dsc-corr-type"
                className="dsc-select"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              >
                {CORRECTION_ISSUE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dsc-field">
              <label htmlFor="dsc-corr-target">Target centre or official source</label>
              <select
                id="dsc-corr-target"
                className="dsc-select"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
              >
                <optgroup label="Service Centres">
                  {SERVICE_CENTRES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Official Sources">
                  {OFFICIAL_SOURCES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="dsc-field">
              <label htmlFor="dsc-corr-jurisdiction">District / State label (optional)</label>
              <input
                id="dsc-corr-jurisdiction"
                className="dsc-input"
                type="text"
                placeholder="e.g. Mysuru, Karnataka"
                value={jurisdictionLabel}
                onChange={(e) => setJurisdictionLabel(e.target.value)}
              />
            </div>

            <div className="dsc-field">
              <label htmlFor="dsc-corr-url">Official HTTPS .gov.in / .nic.in URL (optional)</label>
              <input
                id="dsc-corr-url"
                className="dsc-input"
                type="url"
                placeholder="https://example.gov.in/..."
                value={suggestedOfficialUrl}
                onChange={(e) => setSuggestedOfficialUrl(e.target.value)}
              />
            </div>
          </div>

          <div className="dsc-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="dsc-corr-desc">Discrepancy details (no personal data)</label>
            <textarea
              id="dsc-corr-desc"
              className="dsc-textarea"
              placeholder="Explain what needs updating and cite the official circular date if known..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div className="dsc-btn-row">
            <button type="submit" className="dsc-btn dsc-btn--primary">
              Generate Correction Draft
            </button>
          </div>
        </form>

        {result && !result.valid && (
          <div className="dsc-banner dsc-banner--error" role="alert" style={{ marginTop: '0.85rem' }}>
            <strong>Draft could not be generated:</strong>
            <ul className="dsc-detail-list">
              {result.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {result && result.valid && (
          <div style={{ marginTop: '0.9rem' }}>
            <div className="dsc-banner dsc-banner--success" role="status" aria-live="polite">
              <strong>Correction draft ready (not sent automatically)</strong>
              <span>
                {result.redactedCount > 0
                  ? `${result.redactedCount} sensitive item(s) were redacted.`
                  : 'Verify there is no personal data before sharing.'}
              </span>
            </div>
            <pre className="dsc-pre">{result.draftText}</pre>
            <div className="dsc-btn-row">
              <button type="button" className="dsc-btn" onClick={handleCopyDraft}>
                Copy Correction Draft
              </button>
            </div>
            {copyMsg && <p role="status">{copyMsg}</p>}
          </div>
        )}
      </div>

      <div className="dsc-card">
        <h3 className="dsc-card__title">Official Grievance Escalation Channels</h3>
        <ul className="dsc-detail-list">
          <li>
            <strong>State RTPS / Citizen Service Appeal:</strong> Start with the appellate authority
            printed on your official acknowledgement slip.
          </li>
          <li>
            <strong>Central / Linked Department Grievances:</strong>{' '}
            <SafeOfficialLink source={cpgramsSource} /> (DARPG CPGRAMS)
          </li>
          <li>
            <strong>Right to Information (Central Authorities):</strong>{' '}
            <SafeOfficialLink source={rtiSource} /> (for rate-card orders or inspection records)
          </li>
        </ul>
      </div>

      <div className="dsc-card">
        <h3 className="dsc-card__title">Plain-Language Glossary</h3>
        <dl style={{ margin: 0, display: 'grid', gap: '0.65rem' }}>
          {GLOSSARY_TERMS.map((item) => (
            <div key={item.term}>
              <dt style={{ fontWeight: 700 }}>{item.term}</dt>
              <dd style={{ margin: '0.15rem 0 0', fontSize: '0.9rem' }}>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
