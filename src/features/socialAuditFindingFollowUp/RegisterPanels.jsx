import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CORRECTION_ISSUE_TYPES,
  DATA_QUALITY_STATUSES,
  DEFAULT_REFERENCE_DATE,
  FINDING_SEVERITIES,
  FINDING_STATUSES,
  GOVERNANCE_TIERS,
  GOVERNANCE_TIER_LABELS,
  LOCAL_BODY_TYPES,
} from './schema.js';
import {
  ESCALATION_LADDER,
  FINDING_CATEGORIES,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  RELATED_INTERNAL_LINKS,
  SCHEME_DOMAINS,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  createSanitizedRegisterEntry,
  evaluateSourceFreshness,
  exportRegisterAsCsv,
  exportRegisterAsJson,
  exportRegisterAsText,
  filterOfficialSources,
  filterRegisterEntries,
  isEntryOverdue,
  summarizeRegister,
} from './engine.js';
import { safeHttpsUrl } from './privacy.js';
import { GLOSSARY_TERMS } from './translations.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

export function SourceMetadataCard({ source, isOffline = false }) {
  const verifiedUrl = source.safeUrl ?? safeHttpsUrl(source.sourceUrl);
  const freshness = source.freshness;

  return (
    <article
      className={`sa-source-card sa-source-card--${freshness.status}`}
      aria-label={`${source.title} source metadata`}
    >
      <div className="sa-source-card__header">
        <div>
          <span className="sa-tier-pill">
            {GOVERNANCE_TIER_LABELS[source.tier] || source.tier}
          </span>
          <h3 className="sa-source-card__title">{source.title}</h3>
        </div>
        <span className={`sa-status-badge sa-status-badge--${freshness.status}`}>
          {freshness.label}
        </span>
      </div>

      <dl className="sa-meta-grid">
        <div>
          <dt>Authority</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Pending / Not recorded'}</dd>
        </div>
        <div>
          <dt>Rule version</dt>
          <dd>
            <code>{source.ruleVersion}</code>
          </dd>
        </div>
      </dl>

      {freshness.needsCaution && (
        <p className="sa-inline-caution" role="note">
          <strong>Data caution:</strong> {freshness.summary}
        </p>
      )}

      <p className="sa-source-card__caveat">{source.caveat}</p>

      <p className="sa-source-card__fallback">
        <strong>Offline / office fallback:</strong> {source.fallbackChannel}
      </p>

      <div className="sa-source-card__actions">
        {verifiedUrl ? (
          <a
            href={verifiedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="sa-official-link"
          >
            {isOffline
              ? 'Official HTTPS link (requires internet)'
              : 'Open official portal'}
            <span className="sa-visually-hidden"> (opens in a new tab)</span>
          </a>
        ) : (
          <span className="sa-muted-text">URL blocked or awaiting verification</span>
        )}
        <span className="sa-url-preview" title={source.sourceUrl}>
          {source.sourceUrl}
        </span>
      </div>
    </article>
  );
}

export function PathwayPanel({
  routingPlan,
  stateCode,
  onStateChange,
  localBodyType,
  onLocalBodyChange,
  schemeId,
  onSchemeChange,
  categoryId,
  onCategoryChange,
  onResetFilters,
  onOpenChecklist,
  onOpenRegister,
  isOffline,
}) {
  return (
    <div className="sa-panel-stack">
      <section className="sa-card" aria-labelledby="sa-decision-heading">
        <div className="sa-card__header-row">
          <div>
            <h2 id="sa-decision-heading">Guided Authority &amp; Pathway Finder</h2>
            <p className="sa-muted-text">
              Select your jurisdiction, local body type, scheme, and finding type to identify the responsible offices and official sources.
            </p>
          </div>
          <button
            type="button"
            className="sa-btn sa-btn--ghost"
            onClick={onResetFilters}
          >
            Reset Filters
          </button>
        </div>

        <div className="sa-form-grid">
          <div className="sa-field">
            <label htmlFor="sa-state-select">State / Union Territory</label>
            <select
              id="sa-state-select"
              value={stateCode}
              onChange={(e) => onStateChange(e.target.value)}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div className="sa-field">
            <label htmlFor="sa-local-body-select">Local Body Tier</label>
            <select
              id="sa-local-body-select"
              value={localBodyType}
              onChange={(e) => onLocalBodyChange(e.target.value)}
            >
              {LOCAL_BODY_TYPES.map((lb) => (
                <option key={lb.id} value={lb.id}>
                  {lb.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sa-field">
            <label htmlFor="sa-scheme-select">Scheme / Audit Domain</label>
            <select
              id="sa-scheme-select"
              value={schemeId}
              onChange={(e) => onSchemeChange(e.target.value)}
            >
              {SCHEME_DOMAINS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sa-field">
            <label htmlFor="sa-category-select">Finding Category</label>
            <select
              id="sa-category-select"
              value={categoryId}
              onChange={(e) => onCategoryChange(e.target.value)}
            >
              {FINDING_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="sa-card" aria-labelledby="sa-result-heading">
        <div className="sa-card__header-row">
          <h2 id="sa-result-heading">
            Recommended Follow-Up Routing — {routingPlan.state.name}
          </h2>
          <span className="sa-tier-pill">
            Rule version: {routingPlan.ruleVersion}
          </span>
        </div>

        {routingPlan.cautionSources.length > 0 && (
          <div className="sa-alert sa-alert--warning" role="alert">
            <strong>
              Transparent data notice ({routingPlan.cautionSources.length} flagged source
              {routingPlan.cautionSources.length > 1 ? 's' : ''}):
            </strong>{' '}
            One or more sources for this selection are aging, stale (&gt;180 days),
            incomplete, conflicting, or intermittently unavailable. Always verify against
            physical signed Gram/Ward Sabha minutes and the office fallback listed below.
          </div>
        )}

        <div className="sa-routing-grid">
          <div className="sa-routing-box">
            <h3>Primary Local / Implementing Office</h3>
            <p>{routingPlan.primaryAuthority}</p>
            <small>{routingPlan.primaryTierLabel}</small>
          </div>
          <div className="sa-routing-box">
            <h3>Independent State Social Audit Unit</h3>
            <p>{routingPlan.sauAuthority}</p>
            <small>State / UT oversight</small>
          </div>
          <div className="sa-routing-box">
            <h3>District Appellate / Escalation Office</h3>
            <p>{routingPlan.districtAuthority}</p>
            <small>{routingPlan.category.escalationHint}</small>
          </div>
        </div>

        <dl className="sa-detail-list">
          <div>
            <dt>Legal / Scheme Basis</dt>
            <dd>{routingPlan.scheme.legalBasis}</dd>
          </div>
          <div>
            <dt>Local-Body Variation</dt>
            <dd>{routingPlan.state.localBodyNote}</dd>
          </div>
          <div>
            <dt>ATR Timeline Guidance</dt>
            <dd>
              {routingPlan.atrWindowHint} {routingPlan.state.atrTimelineNote}
            </dd>
          </div>
          <div>
            <dt>Offline Inspection Fallback</dt>
            <dd>{routingPlan.state.offlineFallback}</dd>
          </div>
        </dl>

        <div className="sa-button-row">
          <button type="button" className="sa-btn sa-btn--primary" onClick={onOpenChecklist}>
            Prepare Document Checklist
          </button>
          <button type="button" className="sa-btn sa-btn--secondary" onClick={onOpenRegister}>
            Log Finding in Local Register
          </button>
        </div>
      </section>

      <section aria-labelledby="sa-point-of-use-sources">
        <h2 id="sa-point-of-use-sources" className="sa-section-heading">
          Official Sources &amp; Freshness for This Pathway
        </h2>
        <div className="sa-source-grid">
          {routingPlan.matchedSources.map((src) => (
            <SourceMetadataCard key={src.id} source={src} isOffline={isOffline} />
          ))}
        </div>
      </section>
    </div>
  );
}

export function DocumentsAndStagesPanel({
  routingPlan,
  checkedDocs,
  onToggleDoc,
  onClearCheckedDocs,
}) {
  const checkedSet = useMemo(() => new Set(checkedDocs), [checkedDocs]);
  const recommendedCount = routingPlan.checklist.filter((d) => d.recommended).length;
  const completedRecommended = routingPlan.checklist.filter(
    (d) => d.recommended && checkedSet.has(d.id),
  ).length;

  return (
    <div className="sa-panel-stack">
      <section className="sa-card" aria-labelledby="sa-checklist-heading">
        <div className="sa-card__header-row">
          <div>
            <h2 id="sa-checklist-heading">
              Privacy-Safe Document Preparation Checklist
            </h2>
            <p className="sa-muted-text">
              Tailored for <strong>{routingPlan.scheme.shortLabel}</strong> ·{' '}
              <strong>{routingPlan.category.label}</strong> ({completedRecommended}/
              {recommendedCount} recommended checked locally)
            </p>
          </div>
          {checkedDocs.length > 0 && (
            <button
              type="button"
              className="sa-btn sa-btn--ghost"
              onClick={onClearCheckedDocs}
            >
              Clear Checks
            </button>
          )}
        </div>

        <ul className="sa-checklist" aria-label="Document checklist">
          {routingPlan.checklist.map((doc) => {
            const isChecked = checkedSet.has(doc.id);
            return (
              <li
                key={doc.id}
                className={`sa-checklist__item${doc.recommended ? ' sa-checklist__item--recommended' : ''}`}
              >
                <label className="sa-checklist__label" htmlFor={`sa-doc-${doc.id}`}>
                  <input
                    id={`sa-doc-${doc.id}`}
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleDoc(doc.id)}
                  />
                  <span>
                    <strong>{doc.label}</strong>{' '}
                    {doc.recommended && (
                      <span className="sa-badge-inline">Recommended</span>
                    )}
                    <span className="sa-checklist__why">{doc.why}</span>
                    <span className="sa-checklist__privacy">
                      Privacy tip: {doc.privacyTip}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="sa-card" aria-labelledby="sa-stages-heading">
        <h2 id="sa-stages-heading">7 Process Stages (Draft Finding to Verified Closure)</h2>
        <ol className="sa-stage-list">
          {PROCESS_STAGES.map((stage) => (
            <li key={stage.id} className="sa-stage-item">
              <div className="sa-stage-item__head">
                <span className="sa-stage-num" aria-hidden="true">
                  {stage.order}
                </span>
                <h3>{stage.title}</h3>
                <span className="sa-tier-pill">
                  {GOVERNANCE_TIER_LABELS[stage.tier] || stage.tier}
                </span>
                <span className="sa-muted-text">{stage.typicalWindow}</span>
              </div>
              <p>{stage.summary}</p>
              <p className="sa-stage-detail">
                <strong>Resident check:</strong> {stage.residentAction}
              </p>
              <p className="sa-stage-caveat">
                <strong>Important boundary:</strong> {stage.whatDoesNotHappen}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="sa-card" aria-labelledby="sa-statuses-heading">
        <h2 id="sa-statuses-heading">Status Explanations</h2>
        <div className="sa-status-grid">
          {Object.values(STATUS_EXPLANATIONS).map((status) => (
            <div key={status.id} className={`sa-status-card sa-status-card--${status.tone}`}>
              <h3>{status.label}</h3>
              <p>{status.meaning}</p>
              <p className="sa-stage-detail">
                <strong>Suggested follow-up:</strong> {status.nextStep}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function SourcesDirectoryPanel({
  isOffline,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [tierFilter, setTierFilter] = useState('all');
  const [qualityFilter, setQualityFilter] = useState('all');
  const [schemeFilter, setSchemeFilter] = useState('all');
  const [query, setQuery] = useState('');

  const results = useMemo(
    () =>
      filterOfficialSources({
        tier: tierFilter,
        quality: qualityFilter,
        schemeId: schemeFilter,
        query,
        referenceDate,
      }),
    [tierFilter, qualityFilter, schemeFilter, query, referenceDate],
  );

  const resetDirectory = () => {
    setTierFilter('all');
    setQualityFilter('all');
    setSchemeFilter('all');
    setQuery('');
  };

  return (
    <div className="sa-panel-stack">
      <section className="sa-card" aria-labelledby="sa-sources-filter-heading">
        <div className="sa-card__header-row">
          <div>
            <h2 id="sa-sources-filter-heading">
              Official Source Directory &amp; Freshness Transparency
            </h2>
            <p className="sa-muted-text">
              Every link is restricted to allowlisted HTTPS official government domains and shows authority, geography, last-verified date, rule version, and offline fallback.
            </p>
          </div>
          <span className="sa-tier-pill" aria-live="polite">
            {results.length} of {OFFICIAL_SOURCES.length} sources shown
          </span>
        </div>

        <div className="sa-form-grid">
          <div className="sa-field">
            <label htmlFor="sa-src-query">Search sources</label>
            <input
              id="sa-src-query"
              type="search"
              value={query}
              placeholder="e.g., Kerala, AuditOnline, RTI, stale..."
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="sa-field">
            <label htmlFor="sa-src-tier">Governance Tier</label>
            <select
              id="sa-src-tier"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
            >
              <option value="all">All tiers</option>
              {GOVERNANCE_TIERS.map((tier) => (
                <option key={tier} value={tier}>
                  {GOVERNANCE_TIER_LABELS[tier]}
                </option>
              ))}
            </select>
          </div>

          <div className="sa-field">
            <label htmlFor="sa-src-quality">Data Freshness / Quality</label>
            <select
              id="sa-src-quality"
              value={qualityFilter}
              onChange={(e) => setQualityFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {DATA_QUALITY_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="sa-field">
            <label htmlFor="sa-src-scheme">Scheme / Domain</label>
            <select
              id="sa-src-scheme"
              value={schemeFilter}
              onChange={(e) => setSchemeFilter(e.target.value)}
            >
              <option value="all">All schemes</option>
              {SCHEME_DOMAINS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.shortLabel}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {results.length === 0 ? (
        <EmptyState
          title="No matching official sources"
          message="Try clearing your search text or broadening the tier, scheme, or freshness filter."
          actionLabel="Reset Source Filters"
          onAction={resetDirectory}
        />
      ) : (
        <div className="sa-source-grid">
          {results.map((src) => (
            <SourceMetadataCard key={src.id} source={src} isOffline={isOffline} />
          ))}
        </div>
      )}
    </div>
  );
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ActionRegisterPanel({
  entries,
  storageMode,
  defaultStateCode,
  defaultLocalBodyType,
  defaultSchemeId,
  defaultCategoryId,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onLoadSamples,
  onClearAll,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [form, setForm] = useState({
    maskedFindingRef: '',
    stateCode: defaultStateCode,
    localBodyType: defaultLocalBodyType,
    districtLabel: '',
    schemeId: defaultSchemeId,
    categoryId: defaultCategoryId,
    severity: 'medium',
    statusId: 'open_draft',
    stageId: 'stage-1',
    responsibleTier: 'local_body',
    observedDate: referenceDate,
    targetDueDate: '',
    shortTitle: '',
    correctiveActionNotes: '',
  });
  const [formErrors, setFormErrors] = useState([]);
  const [formNotice, setFormNotice] = useState('');

  const [statusFilter, setStatusFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [provenanceFilter, setProvenanceFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [exportPreview, setExportPreview] = useState('');
  const [correctionForm, setCorrectionForm] = useState({
    sourceId: OFFICIAL_SOURCES[0].id,
    issueType: 'outdated_url',
    suggestedUrl: '',
    description: '',
  });
  const [correctionErrors, setCorrectionErrors] = useState([]);
  const [correctionDraft, setCorrectionDraft] = useState(null);

  const summary = useMemo(
    () => summarizeRegister(entries, referenceDate),
    [entries, referenceDate],
  );

  const filteredEntries = useMemo(
    () =>
      filterRegisterEntries(entries, {
        statusFilter,
        severityFilter,
        provenanceFilter,
        query: searchQuery,
      }),
    [entries, statusFilter, severityFilter, provenanceFilter, searchQuery],
  );

  const handleCreateEntry = (e) => {
    e.preventDefault();
    const result = createSanitizedRegisterEntry(form);
    if (!result.ok) {
      setFormErrors(result.errors);
      setFormNotice('');
      return;
    }
    setFormErrors([]);
    onAddEntry(result.entry);
    const redactedText =
      result.redactions.length > 0
        ? ` Auto-redacted sensitive patterns: ${result.redactions.map((r) => r.label).join(', ')}.`
        : '';
    setFormNotice(
      `Saved ${result.entry.maskedFindingRef} locally on this device (officiallyConfirmed: false).${redactedText}`,
    );
    setForm((prev) => ({
      ...prev,
      maskedFindingRef: '',
      shortTitle: '',
      correctiveActionNotes: '',
    }));
  };

  const handlePrepareCorrection = (e) => {
    e.preventDefault();
    const result = buildCorrectionReportDraft({
      ...correctionForm,
      referenceDate,
    });
    if (!result.ok) {
      setCorrectionErrors(result.errors);
      setCorrectionDraft(null);
      return;
    }
    setCorrectionErrors([]);
    setCorrectionDraft(result.draft);
  };

  return (
    <div className="sa-panel-stack">
      <section className="sa-card" aria-labelledby="sa-register-summary-heading">
        <div className="sa-card__header-row">
          <div>
            <h2 id="sa-register-summary-heading">
              Privacy-Safe Local Corrective Action Register
            </h2>
            <p className="sa-muted-text">
              Stored only in this browser (<code>{storageMode}</code>). Nothing is sent to a server. Entries are <strong>unconfirmed local notes</strong> unless marked as illustrative samples.
            </p>
          </div>
          <div className="sa-button-row">
            <button type="button" className="sa-btn sa-btn--secondary" onClick={onLoadSamples}>
              Load Illustrative Samples
            </button>
            {entries.length > 0 && (
              <button type="button" className="sa-btn sa-btn--ghost" onClick={onClearAll}>
                Clear Local Data
              </button>
            )}
          </div>
        </div>

        <div className="sa-summary-strip" role="region" aria-label="Register summary counts">
          <div className="sa-stat">
            <span className="sa-stat__val">{summary.total}</span>
            <span className="sa-stat__label">Total ({summary.userEntered} yours · {summary.illustrativeSamples} sample)</span>
          </div>
          <div className="sa-stat">
            <span className="sa-stat__val">{summary.open}</span>
            <span className="sa-stat__label">Open Findings</span>
          </div>
          <div className="sa-stat sa-stat--warn">
            <span className="sa-stat__val">{summary.overdue}</span>
            <span className="sa-stat__label">Overdue ATR</span>
          </div>
          <div className="sa-stat">
            <span className="sa-stat__val">{summary.escalated}</span>
            <span className="sa-stat__label">Escalated</span>
          </div>
          <div className="sa-stat sa-stat--danger">
            <span className="sa-stat__val">{summary.disputedOrUnavailable}</span>
            <span className="sa-stat__label">Disputed / Missing</span>
          </div>
          <div className="sa-stat sa-stat--ok">
            <span className="sa-stat__val">{summary.closedWithProof}</span>
            <span className="sa-stat__label">Closed w/ Proof</span>
          </div>
        </div>
      </section>

      <section className="sa-card" aria-labelledby="sa-add-entry-heading">
        <h2 id="sa-add-entry-heading">Add Finding Follow-Up Note</h2>
        <p className="sa-privacy-note">
          <strong>Minimize personal data:</strong> Do not enter Aadhaar, PAN, phone numbers, bank accounts, raw job-card IDs, or private worker/witness names. Any detected PII patterns are automatically redacted before local save.
        </p>

        {formErrors.length > 0 && (
          <div className="sa-alert sa-alert--danger" role="alert">
            <strong>Please fix the following:</strong>
            <ul>
              {formErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {formNotice && (
          <div className="sa-alert sa-alert--success" role="status" aria-live="polite">
            {formNotice}
          </div>
        )}

        <form onSubmit={handleCreateEntry} noValidate>
          <div className="sa-form-grid">
            <div className="sa-field">
              <label htmlFor="sa-ref">Masked Finding Reference *</label>
              <input
                id="sa-ref"
                type="text"
                required
                placeholder="e.g., SA-TN-2026-014"
                value={form.maskedFindingRef}
                onChange={(e) => setForm({ ...form, maskedFindingRef: e.target.value })}
              />
            </div>

            <div className="sa-field">
              <label htmlFor="sa-entry-state">State / UT *</label>
              <select
                id="sa-entry-state"
                value={form.stateCode}
                onChange={(e) => setForm({ ...form, stateCode: e.target.value })}
              >
                {STATE_PROFILES.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="sa-field">
              <label htmlFor="sa-entry-district">Block / Ward / District (no address)</label>
              <input
                id="sa-entry-district"
                type="text"
                placeholder="e.g., Block A / Ward 12"
                value={form.districtLabel}
                onChange={(e) => setForm({ ...form, districtLabel: e.target.value })}
              />
            </div>

            <div className="sa-field">
              <label htmlFor="sa-entry-local-body">Local Body Tier</label>
              <select
                id="sa-entry-local-body"
                value={form.localBodyType}
                onChange={(e) => setForm({ ...form, localBodyType: e.target.value })}
              >
                {LOCAL_BODY_TYPES.map((lb) => (
                  <option key={lb.id} value={lb.id}>
                    {lb.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sa-field">
              <label htmlFor="sa-entry-scheme">Scheme / Domain *</label>
              <select
                id="sa-entry-scheme"
                value={form.schemeId}
                onChange={(e) => setForm({ ...form, schemeId: e.target.value })}
              >
                {SCHEME_DOMAINS.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sa-field">
              <label htmlFor="sa-entry-category">Finding Category *</label>
              <select
                id="sa-entry-category"
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              >
                {FINDING_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sa-field">
              <label htmlFor="sa-entry-severity">Severity</label>
              <select
                id="sa-entry-severity"
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
              >
                {FINDING_SEVERITIES.map((sv) => (
                  <option key={sv.id} value={sv.id}>
                    {sv.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sa-field">
              <label htmlFor="sa-entry-stage">Process Stage</label>
              <select
                id="sa-entry-stage"
                value={form.stageId}
                onChange={(e) => setForm({ ...form, stageId: e.target.value })}
              >
                {PROCESS_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.order}. {st.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="sa-field">
              <label htmlFor="sa-entry-status">Current Status</label>
              <select
                id="sa-entry-status"
                value={form.statusId}
                onChange={(e) => setForm({ ...form, statusId: e.target.value })}
              >
                {FINDING_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_EXPLANATIONS[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sa-field">
              <label htmlFor="sa-entry-tier">Responsible Authority Tier</label>
              <select
                id="sa-entry-tier"
                value={form.responsibleTier}
                onChange={(e) => setForm({ ...form, responsibleTier: e.target.value })}
              >
                {GOVERNANCE_TIERS.map((tier) => (
                  <option key={tier} value={tier}>
                    {GOVERNANCE_TIER_LABELS[tier]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sa-field">
              <label htmlFor="sa-entry-observed">Observed Date *</label>
              <input
                id="sa-entry-observed"
                type="date"
                value={form.observedDate}
                onChange={(e) => setForm({ ...form, observedDate: e.target.value })}
              />
            </div>

            <div className="sa-field">
              <label htmlFor="sa-entry-due">Target ATR Due Date</label>
              <input
                id="sa-entry-due"
                type="date"
                value={form.targetDueDate}
                onChange={(e) => setForm({ ...form, targetDueDate: e.target.value })}
              />
            </div>
          </div>

          <div className="sa-field sa-field--full">
            <label htmlFor="sa-entry-title">Short Factual Finding Title *</label>
            <input
              id="sa-entry-title"
              type="text"
              required
              placeholder="e.g., Culvert repair billed without signed MB entry"
              value={form.shortTitle}
              onChange={(e) => setForm({ ...form, shortTitle: e.target.value })}
            />
          </div>

          <div className="sa-field sa-field--full">
            <label htmlFor="sa-entry-notes">Corrective Action / Follow-Up Notes (auto-redacted)</label>
            <textarea
              id="sa-entry-notes"
              rows={3}
              placeholder="Summarize hearing date, ATR request receipt, or offline office inspection status..."
              value={form.correctiveActionNotes}
              onChange={(e) =>
                setForm({ ...form, correctiveActionNotes: e.target.value })
              }
            />
          </div>

          <div className="sa-button-row">
            <button type="submit" className="sa-btn sa-btn--primary">
              Save to Local Register
            </button>
          </div>
        </form>
      </section>

      <section className="sa-card" aria-labelledby="sa-register-list-heading">
        <div className="sa-card__header-row">
          <h2 id="sa-register-list-heading">Tracked Findings ({filteredEntries.length})</h2>
          {entries.length > 0 && (
            <div className="sa-button-row">
              <button
                type="button"
                className="sa-btn sa-btn--secondary"
                onClick={() => {
                  const data = exportRegisterAsJson(entries, referenceDate);
                  setExportPreview(data);
                  triggerDownload('social-audit-register.json', data, 'application/json');
                }}
              >
                Export JSON
              </button>
              <button
                type="button"
                className="sa-btn sa-btn--secondary"
                onClick={() => {
                  const data = exportRegisterAsCsv(entries);
                  setExportPreview(data);
                  triggerDownload('social-audit-register.csv', data, 'text/csv');
                }}
              >
                Export CSV
              </button>
              <button
                type="button"
                className="sa-btn sa-btn--secondary"
                onClick={() => {
                  const data = exportRegisterAsText(entries, referenceDate);
                  setExportPreview(data);
                  triggerDownload('social-audit-register.txt', data, 'text/plain');
                }}
              >
                Export TXT
              </button>
            </div>
          )}
        </div>

        <div className="sa-form-grid">
          <div className="sa-field">
            <label htmlFor="sa-reg-search">Filter notes</label>
            <input
              id="sa-reg-search"
              type="search"
              placeholder="Search ref, block, title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="sa-field">
            <label htmlFor="sa-reg-status">Status</label>
            <select
              id="sa-reg-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {FINDING_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {STATUS_EXPLANATIONS[st].label}
                </option>
              ))}
            </select>
          </div>
          <div className="sa-field">
            <label htmlFor="sa-reg-severity">Severity</label>
            <select
              id="sa-reg-severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
            >
              <option value="all">All severities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div className="sa-field">
            <label htmlFor="sa-reg-prov">Provenance</label>
            <select
              id="sa-reg-prov"
              value={provenanceFilter}
              onChange={(e) => setProvenanceFilter(e.target.value)}
            >
              <option value="all">All entries</option>
              <option value="user_only">User-entered only</option>
              <option value="sample_only">Illustrative samples only</option>
            </select>
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <EmptyState
            title="No register entries to display"
            message={
              entries.length === 0
                ? 'Add a privacy-safe finding note above or load illustrative practice samples to explore ATR tracking.'
                : 'No entries match your active filters.'
            }
            actionLabel={entries.length === 0 ? 'Load Illustrative Samples' : 'Reset Filters'}
            onAction={() => {
              if (entries.length === 0) {
                onLoadSamples();
              } else {
                setStatusFilter('all');
                setSeverityFilter('all');
                setProvenanceFilter('all');
                setSearchQuery('');
              }
            }}
          />
        ) : (
          <div className="sa-table-wrap">
            <table className="sa-table">
              <thead>
                <tr>
                  <th scope="col">Reference &amp; Provenance</th>
                  <th scope="col">Finding Summary</th>
                  <th scope="col">Jurisdiction &amp; Dates</th>
                  <th scope="col">Status &amp; Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((entry) => {
                  const overdue = isEntryOverdue(entry, referenceDate);
                  return (
                    <tr key={entry.id}>
                      <td>
                        <strong>{entry.maskedFindingRef}</strong>
                        <div className="sa-provenance-row">
                          <span
                            className={`sa-badge-inline${entry.isIllustrativeSample ? ' sa-badge-inline--sample' : ''}`}
                          >
                            {entry.isIllustrativeSample
                              ? 'Illustrative Sample'
                              : 'User Entered · Unconfirmed'}
                          </span>
                          <span className={`sa-sev-pill sa-sev-pill--${entry.severity}`}>
                            {entry.severity}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="sa-table-title">{entry.shortTitle}</div>
                        {entry.correctiveActionNotes && (
                          <p className="sa-table-notes">{entry.correctiveActionNotes}</p>
                        )}
                      </td>
                      <td>
                        <div>
                          {entry.stateCode} · {entry.districtLabel}
                        </div>
                        <small className="sa-muted-text">
                          Observed: {entry.observedDate}
                          {entry.targetDueDate ? ` · Due: ${entry.targetDueDate}` : ''}
                        </small>
                        {overdue && (
                          <div className="sa-overdue-tag">Overdue target date</div>
                        )}
                      </td>
                      <td>
                        <label
                          className="sa-visually-hidden"
                          htmlFor={`sa-row-status-${entry.id}`}
                        >
                          Update status for {entry.maskedFindingRef}
                        </label>
                        <select
                          id={`sa-row-status-${entry.id}`}
                          value={entry.statusId}
                          onChange={(e) =>
                            onUpdateEntry(entry.id, { statusId: e.target.value })
                          }
                        >
                          {FINDING_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {STATUS_EXPLANATIONS[st].label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="sa-btn sa-btn--ghost sa-btn--small"
                          onClick={() => onDeleteEntry(entry.id)}
                          aria-label={`Delete ${entry.maskedFindingRef}`}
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

        {exportPreview && (
          <div className="sa-preview-box">
            <div className="sa-card__header-row">
              <h3>Last Export Preview (Sanitized Local Copy)</h3>
              <button
                type="button"
                className="sa-btn sa-btn--ghost sa-btn--small"
                onClick={() => setExportPreview('')}
              >
                Hide Preview
              </button>
            </div>
            <pre>{exportPreview}</pre>
          </div>
        )}
      </section>

      <section className="sa-card" aria-labelledby="sa-correction-heading">
        <h2 id="sa-correction-heading">Source Correction Report Draft</h2>
        <p className="sa-muted-text">
          Spot a broken link, outdated ATR circular, or conflicting state portal? Prepare a PII-redacted JSON draft to paste into a GitHub issue referencing <code>#6952</code>. This form never transmits data automatically.
        </p>

        {correctionErrors.length > 0 && (
          <div className="sa-alert sa-alert--danger" role="alert">
            <ul>
              {correctionErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handlePrepareCorrection} noValidate>
          <div className="sa-form-grid">
            <div className="sa-field">
              <label htmlFor="sa-corr-source">Source Entry</label>
              <select
                id="sa-corr-source"
                value={correctionForm.sourceId}
                onChange={(e) =>
                  setCorrectionForm({ ...correctionForm, sourceId: e.target.value })
                }
              >
                {OFFICIAL_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.id})
                  </option>
                ))}
              </select>
            </div>

            <div className="sa-field">
              <label htmlFor="sa-corr-type">Issue Type</label>
              <select
                id="sa-corr-type"
                value={correctionForm.issueType}
                onChange={(e) =>
                  setCorrectionForm({ ...correctionForm, issueType: e.target.value })
                }
              >
                {CORRECTION_ISSUE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sa-field sa-field--span2">
              <label htmlFor="sa-corr-url">
                Suggested Official HTTPS URL (optional, .gov.in / .nic.in only)
              </label>
              <input
                id="sa-corr-url"
                type="url"
                placeholder="https://..."
                value={correctionForm.suggestedUrl}
                onChange={(e) =>
                  setCorrectionForm({ ...correctionForm, suggestedUrl: e.target.value })
                }
              />
            </div>
          </div>

          <div className="sa-field sa-field--full">
            <label htmlFor="sa-corr-desc">What changed or conflicts? *</label>
            <textarea
              id="sa-corr-desc"
              rows={3}
              placeholder="Describe the outdated rule version, broken URL, or conflicting ATR status (do not include personal details)..."
              value={correctionForm.description}
              onChange={(e) =>
                setCorrectionForm({ ...correctionForm, description: e.target.value })
              }
            />
          </div>

          <button type="submit" className="sa-btn sa-btn--secondary">
            Prepare Redacted Correction Draft
          </button>
        </form>

        {correctionDraft && (
          <div className="sa-preview-box" role="status" aria-live="polite">
            <h3>Draft Ready (transmitted: false)</h3>
            <pre>{JSON.stringify(correctionDraft, null, 2)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function EscalationAndGlossaryPanel({
  isOffline,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const nalsaSource = OFFICIAL_SOURCES.find((s) => s.id === 'src-nalsa');

  return (
    <div className="sa-panel-stack">
      <section className="sa-card" aria-labelledby="sa-escalation-heading">
        <h2 id="sa-escalation-heading">Safe, Lawful Escalation Ladder</h2>
        <p className="sa-muted-text">
          Follow each tier in order while keeping stamped receipts and masked para references. Avoid sharing private witness or worker identities in public posts.
        </p>
        <ol className="sa-escalation-list">
          {ESCALATION_LADDER.map((step) => (
            <li key={step.step} className="sa-escalation-item">
              <div className="sa-stage-item__head">
                <span className="sa-stage-num" aria-hidden="true">
                  {step.step}
                </span>
                <h3>{step.authority}</h3>
                <span className="sa-tier-pill">
                  {GOVERNANCE_TIER_LABELS[step.tier] || step.tier}
                </span>
              </div>
              <p>{step.whenToUse}</p>
              <p className="sa-stage-detail">
                <strong>Channel:</strong> {step.channel}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {nalsaSource && (
        <section aria-labelledby="sa-legal-aid-heading">
          <h2 id="sa-legal-aid-heading" className="sa-section-heading">
            Protection &amp; Free Legal Aid Reference
          </h2>
          <SourceMetadataCard
            source={{
              ...nalsaSource,
              safeUrl: safeHttpsUrl(nalsaSource.sourceUrl),
              freshness: evaluateSourceFreshness(nalsaSource, referenceDate),
            }}
            isOffline={isOffline}
          />
        </section>
      )}

      <section className="sa-card" aria-labelledby="sa-related-heading">
        <h2 id="sa-related-heading">Related Civic Help Setu Guides</h2>
        <div className="sa-links-grid">
          {RELATED_INTERNAL_LINKS.map((item) => (
            <Link key={item.to} to={item.to} className="sa-related-card">
              <strong>{item.label}</strong>
              <span>{item.note}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="sa-card" aria-labelledby="sa-glossary-heading">
        <h2 id="sa-glossary-heading">Plain-Language Social Audit Glossary</h2>
        <dl className="sa-glossary-grid">
          {GLOSSARY_TERMS.map((item) => (
            <div key={item.term} className="sa-glossary-item">
              <dt>
                {item.term} <span className="sa-muted-text">({item.hi})</span>
              </dt>
              <dd>{item.meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
