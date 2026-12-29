/**
 * @file NavigatorPanels.jsx
 * @description Accessible tab panels for Issue #7276:
 * Rural Land Boundary Demarcation and Survey Objection Navigator.
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CATALOG_METADATA,
  CROSS_LINKS,
  NOTICE_STATUS_META,
  OFFICIAL_SOURCES,
  RECORD_CONDITION_META,
  RECORD_TYPES,
  SCENARIO_OPTIONS,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildDraftSummaryText,
  buildSafeCsvExport,
  buildSafeJsonExport,
  calculateVerifiedTimelineDate,
  createSanitizedCaseEntry,
  filterSources,
  getEvaluatedSources,
} from './engine.js';
import { validateOfficialUrl } from './privacy.js';
import { CASE_STAGES, CASE_STAGE_LABELS, DATA_QUALITY_STATUSES, isValidIsoDate } from './schema.js';

const QUALITY_BADGE_LABELS = Object.freeze({
  verified: 'Verified link',
  aging: 'Aging (>90d)',
  stale: 'Stale (>180d)',
  expired: 'Expired (>365d)',
  conflicting: 'Conflicting',
  missing: 'Missing / Unverified',
  unavailable: 'Unavailable',
});

function QualityPill({ status }) {
  const safeStatus = DATA_QUALITY_STATUSES.includes(status) ? status : 'missing';
  return (
    <span className={`rlbd-pill rlbd-pill--${safeStatus}`}>
      {QUALITY_BADGE_LABELS[safeStatus] || safeStatus}
    </span>
  );
}

function OfficialSourceCard({ source }) {
  const urlCheck = validateOfficialUrl(source.url);
  return (
    <article className="rlbd-source-card">
      <div className="rlbd-card-head">
        <h4>{source.title}</h4>
        <QualityPill status={source.quality?.status || source.catalogStatus} />
      </div>
      <p className="rlbd-meta-line">
        <strong>Authority:</strong> {source.authority}
      </p>
      <p className="rlbd-meta-line">
        <strong>Jurisdiction:</strong> {source.jurisdiction}
      </p>
      <p className="rlbd-meta-line">
        <strong>Publication date:</strong>{' '}
        {source.publicationDate || 'Not stated on official source'}
        {' · '}
        <strong>Last verified:</strong> {source.lastVerifiedDate || 'Missing'}
      </p>
      <p className="rlbd-body-copy">{source.coverage}</p>
      {source.quality?.reasons?.length > 0 && (
        <p className="rlbd-muted-note">{source.quality.reasons[0]}</p>
      )}
      {urlCheck.valid ? (
        <a
          className="rlbd-link"
          href={urlCheck.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open official source ({urlCheck.host})
        </a>
      ) : (
        <span className="rlbd-muted-note">
          Link unavailable or blocked by HTTPS allowlist.
        </span>
      )}
    </article>
  );
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function OfficeRoutingPanel({
  routingPlan,
  stateCode,
  onStateChange,
  scenarioId,
  onScenarioChange,
  recordCondition,
  onRecordConditionChange,
  noticeStatus,
  onNoticeStatusChange,
  copy,
}) {
  const { profile, scenario, uncertaintyFlags, titleDisclaimer } = routingPlan;
  const stateList = Object.values(STATE_PROFILES);

  return (
    <section className="rlbd-panel" aria-labelledby="rlbd-routing-heading">
      <h2 id="rlbd-routing-heading">State Revenue-Office Routing</h2>
      <p className="rlbd-lead">
        Select your State/UT and situation to see the relevant revenue office, local terminology,
        and source-linked rules. Unlisted states show a safe fallback without invented local rules.
      </p>

      <div className="rlbd-form-grid">
        <div className="rlbd-field">
          <label htmlFor="rlbd-state-select">State / Union Territory</label>
          <select
            id="rlbd-state-select"
            value={stateCode}
            onChange={(e) => onStateChange(e.target.value)}
          >
            {stateList.map((st) => (
              <option key={st.code} value={st.code}>
                {st.name}
              </option>
            ))}
          </select>
        </div>

        <div className="rlbd-field">
          <label htmlFor="rlbd-scenario-select">What do you need help with?</label>
          <select
            id="rlbd-scenario-select"
            value={scenarioId}
            onChange={(e) => onScenarioChange(e.target.value)}
          >
            {SCENARIO_OPTIONS.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.label}
              </option>
            ))}
          </select>
        </div>

        <div className="rlbd-field">
          <label htmlFor="rlbd-record-condition">Condition of your records / maps</label>
          <select
            id="rlbd-record-condition"
            value={recordCondition}
            onChange={(e) => onRecordConditionChange(e.target.value)}
          >
            {RECORD_CONDITION_META.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="rlbd-field">
          <label htmlFor="rlbd-notice-status">Notice or hearing status</label>
          <select
            id="rlbd-notice-status"
            value={noticeStatus}
            onChange={(e) => onNoticeStatusChange(e.target.value)}
          >
            {NOTICE_STATUS_META.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="rlbd-callout rlbd-callout--warning" role="note">
        <strong>Title-determination warning:</strong> {titleDisclaimer}
      </div>

      <div className="rlbd-summary-grid">
        <article className="rlbd-info-card">
          <h3>{profile.name}</h3>
          <dl className="rlbd-dl">
            <div>
              <dt>Local demarcation term</dt>
              <dd>{profile.localTerm}</dd>
            </div>
            <div>
              <dt>Parcel identifier unit</dt>
              <dd>{profile.parcelUnit}</dd>
            </div>
            <div>
              <dt>Primary statute</dt>
              <dd>{profile.primaryStatute}</dd>
            </div>
            <div>
              <dt>Receiving office (verify locally)</dt>
              <dd>{profile.receivingOffice}</dd>
            </div>
            <div>
              <dt>Field survey team</dt>
              <dd>{profile.fieldSurveyTeam}</dd>
            </div>
            <div>
              <dt>Appellate / review forum</dt>
              <dd>{profile.appellateOffice}</dd>
            </div>
          </dl>
          <p className="rlbd-body-copy">{profile.routingNotes}</p>
        </article>

        <article className="rlbd-info-card">
          <h3>Selected workflow: {scenario.label}</h3>
          <p className="rlbd-body-copy">{scenario.summary}</p>
          <div className="rlbd-subblock">
            <h4>Fee transparency</h4>
            <QualityPill status={profile.fees.status} />
            <p className="rlbd-body-copy">{profile.fees.summary}</p>
            {(() => {
              const feeSource = OFFICIAL_SOURCES.find((s) => s.id === profile.fees.sourceId);
              const feeUrl = feeSource ? validateOfficialUrl(feeSource.url) : { valid: false };
              if (!feeSource) return null;
              return (
                <p className="rlbd-muted-note">
                  Source:{' '}
                  {feeUrl.valid ? (
                    <a
                      className="rlbd-link"
                      href={feeUrl.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {feeSource.title}
                    </a>
                  ) : (
                    feeSource.title
                  )}{' '}
                  ({feeSource.jurisdiction} · Last verified {feeSource.lastVerifiedDate})
                </p>
              );
            })()}
          </div>
          <div className="rlbd-subblock">
            <h4>Verified timeline coverage</h4>
            <p className="rlbd-body-copy">
              {routingPlan.verifiedTimelineCount} verified statutory timeline(s) ·{' '}
              {routingPlan.unverifiedTimelineCount} explicitly marked missing/unavailable.
            </p>
          </div>
        </article>
      </div>

      {uncertaintyFlags.length > 0 && (
        <div className="rlbd-flags-list" aria-label="Uncertainty and verification flags">
          <h3>Items requiring local verification</h3>
          <ul>
            {uncertaintyFlags.map((flag) => (
              <li
                key={flag.code}
                className={`rlbd-flag rlbd-flag--${flag.severity}`}
              >
                {flag.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rlbd-subblock">
        <h3>{copy.glossaryTitle}</h3>
        <div className="rlbd-glossary-grid">
          {copy.glossary.map((item) => (
            <div key={item.term} className="rlbd-glossary-card">
              <strong>{item.term}</strong>
              <p>{item.meaning}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rlbd-subblock">
        <h3>Related Civic Help Setu Guides</h3>
        <ul className="rlbd-crosslinks">
          {CROSS_LINKS.map((link) => (
            <li key={link.to}>
              <Link className="rlbd-link" to={link.to}>
                {link.label}
              </Link>
              <span> — {link.note}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function RecordsAndSourcesPanel({ routingPlan, referenceDate }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [scope, setScope] = useState('jurisdiction');

  const allEvaluated = useMemo(
    () => getEvaluatedSources(null, referenceDate),
    [referenceDate],
  );
  const sourcePool = scope === 'all' ? allEvaluated : routingPlan.sources;
  const filtered = useMemo(
    () => filterSources(sourcePool, { query, statusFilter }),
    [sourcePool, query, statusFilter],
  );

  return (
    <section className="rlbd-panel" aria-labelledby="rlbd-records-heading">
      <h2 id="rlbd-records-heading">Survey Records & Official Sources</h2>
      <p className="rlbd-lead">
        Every policy, record portal, and statutory reference is linked to an allowlisted HTTPS
        source with jurisdiction and last-verified date ({CATALOG_METADATA.lastVerifiedDate}).
      </p>

      <div className="rlbd-subblock">
        <h3>Types of rural land & survey records</h3>
        <div className="rlbd-record-grid">
          {RECORD_TYPES.map((rec) => (
            <article key={rec.id} className="rlbd-info-card">
              <h4>{rec.title}</h4>
              <p className="rlbd-meta-line">
                <strong>Examples:</strong> {rec.examples}
              </p>
              <p className="rlbd-body-copy">{rec.purpose}</p>
              <p className="rlbd-muted-note">
                <strong>Limitation:</strong> {rec.limitation}
              </p>
            </article>
          ))}
        </div>
      </div>

      <div className="rlbd-form-grid">
        <div className="rlbd-field">
          <label htmlFor="rlbd-source-search">Search official sources</label>
          <input
            id="rlbd-source-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Bhulekh, e-Mojni, SVAMITVA, Sec. 24"
          />
        </div>
        <div className="rlbd-field">
          <label htmlFor="rlbd-source-scope">Show sources for</label>
          <select
            id="rlbd-source-scope"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
          >
            <option value="jurisdiction">
              {routingPlan.profile.name} only ({routingPlan.sources.length})
            </option>
            <option value="all">
              All catalogued official sources ({OFFICIAL_SOURCES.length})
            </option>
          </select>
        </div>
        <div className="rlbd-field">
          <label htmlFor="rlbd-source-status">Verification status filter</label>
          <select
            id="rlbd-source-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            {DATA_QUALITY_STATUSES.map((st) => (
              <option key={st} value={st}>
                {QUALITY_BADGE_LABELS[st]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching official sources"
          message="Try clearing your search or switching to all catalogued sources."
          actionLabel="Reset filters"
          onAction={() => {
            setQuery('');
            setStatusFilter('all');
            setScope('all');
          }}
        />
      ) : (
        <div className="rlbd-source-grid">
          {filtered.map((source) => (
            <OfficialSourceCard key={source.id} source={source} />
          ))}
        </div>
      )}

      <div className="rlbd-callout" role="note">
        <strong>Data-update process:</strong> {CATALOG_METADATA.dataUpdateProcess}
      </div>
    </section>
  );
}

export function EvidenceAndHearingPanel({
  routingPlan,
  checkedIds,
  onToggleCheck,
}) {
  const checkedSet = new Set(checkedIds);
  const completedCount = routingPlan.prioritizedChecklist.filter((item) =>
    checkedSet.has(item.id),
  ).length;
  const totalCount = routingPlan.prioritizedChecklist.length;

  return (
    <section className="rlbd-panel" aria-labelledby="rlbd-evidence-heading">
      <h2 id="rlbd-evidence-heading">Boundary Evidence & Hearing Preparation</h2>
      <p className="rlbd-lead">
        Checklist tailored for <strong>{routingPlan.scenario.label}</strong> in{' '}
        <strong>{routingPlan.profile.name}</strong>. Keep original title deeds offline and share
        sensitive documents only directly with an official or legal-aid lawyer.
      </p>

      <div className="rlbd-progress-bar" role="status" aria-live="polite">
        <strong>
          Preparation progress: {completedCount} of {totalCount} items marked ready
        </strong>
        <div className="rlbd-meter" aria-hidden="true">
          <span
            style={{
              width: `${totalCount ? Math.round((completedCount / totalCount) * 100) : 0}%`,
            }}
          />
        </div>
      </div>

      <ul className="rlbd-checklist">
        {routingPlan.prioritizedChecklist.map((item) => {
          const isChecked = checkedSet.has(item.id);
          return (
            <li
              key={item.id}
              className={`rlbd-check-item${item.recommended ? ' rlbd-check-item--priority' : ''}`}
            >
              <label htmlFor={`rlbd-check-${item.id}`}>
                <input
                  id={`rlbd-check-${item.id}`}
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleCheck(item.id)}
                />
                <span>
                  <strong>{item.title}</strong>
                  <span className="rlbd-badge-inline">
                    {item.priority === 'essential' ? 'Essential' : item.priority === 'conditional' ? 'If applicable' : 'Helpful'}
                  </span>
                  <small>{item.reason}</small>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="rlbd-info-card">
        <h3>Key questions to ask at the site survey or hearing</h3>
        <ol className="rlbd-questions">
          {routingPlan.hearingQuestions.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function TimelinesAndObjectionsPanel({ routingPlan }) {
  const [triggerDate, setTriggerDate] = useState('');
  const [dateError, setDateError] = useState('');

  const handleDateChange = (nextVal) => {
    setTriggerDate(nextVal);
    if (!nextVal) {
      setDateError('');
      return;
    }
    if (!isValidIsoDate(nextVal)) {
      setDateError('Enter a valid calendar date in YYYY-MM-DD format (e.g. 2026-12-15).');
    } else {
      setDateError('');
    }
  };

  return (
    <section className="rlbd-panel" aria-labelledby="rlbd-objections-heading">
      <h2 id="rlbd-objections-heading">Verified Escalation Timelines & Objections</h2>
      <p className="rlbd-lead">
        Showing timelines for <strong>{routingPlan.profile.name}</strong> ONLY where verified
        against statutory text. Missing or variable deadlines are flagged transparently rather
        than guessed.
      </p>

      <div className="rlbd-field rlbd-field--narrow">
        <label htmlFor="rlbd-trigger-date">
          Optional notice / order / application date (YYYY-MM-DD)
        </label>
        <input
          id="rlbd-trigger-date"
          type="text"
          inputMode="numeric"
          placeholder="YYYY-MM-DD"
          value={triggerDate}
          onChange={(e) => handleDateChange(e.target.value)}
          aria-invalid={Boolean(dateError)}
          aria-describedby={dateError ? 'rlbd-trigger-date-err' : 'rlbd-trigger-date-help'}
        />
        {dateError ? (
          <p id="rlbd-trigger-date-err" className="rlbd-error-text" role="alert">
            {dateError}
          </p>
        ) : (
          <p id="rlbd-trigger-date-help" className="rlbd-muted-note">
            Used strictly for illustrative calendar estimates on verified statutory day counts.
            Holidays, service dates, and certified-copy exclusions are NOT auto-computed.
          </p>
        )}
      </div>

      <div className="rlbd-timeline-grid">
        {routingPlan.timelines.map((tl) => {
          const source = OFFICIAL_SOURCES.find((s) => s.id === tl.sourceId);
          const urlCheck = source ? validateOfficialUrl(source.url) : { valid: false };
          const estimate = calculateVerifiedTimelineDate(tl, triggerDate);
          return (
            <article key={tl.id} className="rlbd-info-card">
              <div className="rlbd-card-head">
                <h3>{tl.label}</h3>
                <QualityPill status={tl.status} />
              </div>
              <p className="rlbd-highlight-value">{tl.value}</p>
              <p className="rlbd-meta-line">
                <strong>Trigger:</strong> {tl.trigger}
              </p>
              <p className="rlbd-body-copy">{tl.caveat}</p>
              {triggerDate && !dateError && (
                <div className="rlbd-estimate-box" role="status">
                  {estimate.computable ? (
                    <>
                      <strong>Illustrative date: {estimate.estimatedDate}</strong>
                      <p className="rlbd-muted-note">{estimate.caveat}</p>
                    </>
                  ) : (
                    <p className="rlbd-muted-note">{estimate.reason}</p>
                  )}
                </div>
              )}
              {source && (
                <p className="rlbd-meta-line">
                  <strong>Source:</strong>{' '}
                  {urlCheck.valid ? (
                    <a
                      className="rlbd-link"
                      href={urlCheck.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {source.title}
                    </a>
                  ) : (
                    source.title
                  )} ({source.jurisdiction} · Last verified {source.lastVerifiedDate})
                </p>
              )}
            </article>
          );
        })}
      </div>

      <div className="rlbd-info-card">
        <h3>Escalation ladder & safeguards</h3>
        <ol className="rlbd-escalation-list">
          <li>
            <strong>1. Field survey & written objection:</strong> Attend the measurement if safe,
            verify starting benchmarks, and request your objection be noted in the panchnama/mahazar.
          </li>
          <li>
            <strong>2. Certified copies:</strong> Apply promptly for certified copies of the
            measurement sheet, map, notice-service proof, and speaking order.
          </li>
          <li>
            <strong>3. Statutory revenue appeal / challenge:</strong> Use the forum listed on your
            order copy and verified statutory text (e.g., Divisional Commissioner in UP, SDO in MP,
            AC/DC in KA).
          </li>
          <li>
            <strong>4. Legal aid & Civil Court (for title disputes):</strong> Revenue officers do
            not finally decide complex title/ownership. Approach your District Legal Services
            Authority (DLSA) or a civil advocate when ownership is contested.
          </li>
          <li>
            <strong>5. Administrative delay grievance / RTI:</strong> RTI or CPGRAMS can address
            missing records or administrative delay, but does NOT replace a statutory appeal clock.
          </li>
        </ol>
      </div>
    </section>
  );
}

export function LocalLogAndExportPanel({
  routingPlan,
  entries,
  checkedIds,
  storageMode,
  onAddEntry,
  onDeleteEntry,
  onResetWorkspace,
}) {
  const [form, setForm] = useState({
    parcelAlias: '',
    stage: 'records_check',
    eventDate: CATALOG_METADATA.lastVerifiedDate,
    orderOrNoticeDate: '',
    hearingDate: '',
    maskedRef: '',
    approxLat: '',
    approxLng: '',
    notes: '',
  });
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [showPreview, setShowPreview] = useState(false);

  const draftPreview = useMemo(
    () => buildDraftSummaryText(routingPlan, entries, checkedIds),
    [routingPlan, entries, checkedIds],
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = createSanitizedCaseEntry(
      {
        ...form,
        stateCode: routingPlan.profile.code,
        scenarioId: routingPlan.scenario.id,
        recordCondition: routingPlan.recordCondition.id,
        noticeStatus: routingPlan.noticeStatus,
      },
      { existingCount: entries.length },
    );

    if (!result.ok) {
      setErrors(result.errors);
      setFeedback({
        type: 'error',
        message: 'Please fix the highlighted fields before saving locally.',
      });
      return;
    }

    setErrors({});
    onAddEntry(result.entry);
    setFeedback({
      type: 'success',
      message: result.redactions.length
        ? `Saved locally with automatic privacy redaction (${result.redactions.join(', ')}).`
        : 'Saved locally in your browser only. Nothing was transmitted to any server.',
    });
    setForm((prev) => ({
      ...prev,
      parcelAlias: '',
      maskedRef: '',
      orderOrNoticeDate: '',
      hearingDate: '',
      approxLat: '',
      approxLng: '',
      notes: '',
    }));
  };

  return (
    <section className="rlbd-panel" aria-labelledby="rlbd-log-heading">
      <h2 id="rlbd-log-heading">Local Case Log & Redacted Export</h2>
      <p className="rlbd-lead">
        Optional notes stored strictly in your browser (
        <strong>{storageMode === 'localStorage' ? 'localStorage' : 'in-memory fallback'}</strong>
        ). Do not enter Aadhaar, PAN, phone numbers, OTPs, full private names, or exact GPS pins;
        detected patterns are automatically redacted.
      </p>

      <form className="rlbd-info-card" onSubmit={handleSubmit} noValidate>
        <h3>Add a local preparation note</h3>
        <div className="rlbd-form-grid">
          <div className="rlbd-field">
            <label htmlFor="rlbd-alias">Non-identifying parcel alias *</label>
            <input
              id="rlbd-alias"
              type="text"
              value={form.parcelAlias}
              onChange={(e) => setForm((p) => ({ ...p, parcelAlias: e.target.value }))}
              placeholder="e.g. East Field Parcel A"
              aria-invalid={Boolean(errors.parcelAlias)}
            />
            {errors.parcelAlias && (
              <p className="rlbd-error-text" role="alert">{errors.parcelAlias}</p>
            )}
          </div>

          <div className="rlbd-field">
            <label htmlFor="rlbd-stage">Preparation stage</label>
            <select
              id="rlbd-stage"
              value={form.stage}
              onChange={(e) => setForm((p) => ({ ...p, stage: e.target.value }))}
            >
              {CASE_STAGES.map((st) => (
                <option key={st} value={st}>
                  {CASE_STAGE_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div className="rlbd-field">
            <label htmlFor="rlbd-event-date">Event / log date (YYYY-MM-DD) *</label>
            <input
              id="rlbd-event-date"
              type="text"
              value={form.eventDate}
              onChange={(e) => setForm((p) => ({ ...p, eventDate: e.target.value }))}
              aria-invalid={Boolean(errors.eventDate)}
            />
            {errors.eventDate && (
              <p className="rlbd-error-text" role="alert">{errors.eventDate}</p>
            )}
          </div>

          <div className="rlbd-field">
            <label htmlFor="rlbd-masked-ref">Masked reference (optional)</label>
            <input
              id="rlbd-masked-ref"
              type="text"
              value={form.maskedRef}
              onChange={(e) => setForm((p) => ({ ...p, maskedRef: e.target.value }))}
              placeholder="e.g. DEM-***14"
              aria-invalid={Boolean(errors.maskedRef)}
            />
            {errors.maskedRef && (
              <p className="rlbd-error-text" role="alert">{errors.maskedRef}</p>
            )}
          </div>

          <div className="rlbd-field">
            <label htmlFor="rlbd-notice-date">Notice / order date (optional)</label>
            <input
              id="rlbd-notice-date"
              type="text"
              placeholder="YYYY-MM-DD"
              value={form.orderOrNoticeDate}
              onChange={(e) => setForm((p) => ({ ...p, orderOrNoticeDate: e.target.value }))}
              aria-invalid={Boolean(errors.orderOrNoticeDate)}
            />
            {errors.orderOrNoticeDate && (
              <p className="rlbd-error-text" role="alert">{errors.orderOrNoticeDate}</p>
            )}
          </div>

          <div className="rlbd-field">
            <label htmlFor="rlbd-hearing-date">Hearing / survey date (optional)</label>
            <input
              id="rlbd-hearing-date"
              type="text"
              placeholder="YYYY-MM-DD"
              value={form.hearingDate}
              onChange={(e) => setForm((p) => ({ ...p, hearingDate: e.target.value }))}
              aria-invalid={Boolean(errors.hearingDate)}
            />
            {errors.hearingDate && (
              <p className="rlbd-error-text" role="alert">{errors.hearingDate}</p>
            )}
          </div>

          <div className="rlbd-field">
            <label htmlFor="rlbd-lat">Approx. latitude (optional, max 3 decimals)</label>
            <input
              id="rlbd-lat"
              type="text"
              placeholder="e.g. 26.847"
              value={form.approxLat}
              onChange={(e) => setForm((p) => ({ ...p, approxLat: e.target.value }))}
              aria-invalid={Boolean(errors.coordinates)}
            />
          </div>

          <div className="rlbd-field">
            <label htmlFor="rlbd-lng">Approx. longitude (optional, max 3 decimals)</label>
            <input
              id="rlbd-lng"
              type="text"
              placeholder="e.g. 80.946"
              value={form.approxLng}
              onChange={(e) => setForm((p) => ({ ...p, approxLng: e.target.value }))}
              aria-invalid={Boolean(errors.coordinates)}
            />
          </div>
        </div>
        {errors.coordinates && (
          <p className="rlbd-error-text" role="alert">{errors.coordinates}</p>
        )}

        <div className="rlbd-field">
          <label htmlFor="rlbd-notes">Factual notes (redacted automatically)</label>
          <textarea
            id="rlbd-notes"
            rows={3}
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            placeholder="Record map edition mismatches, missing signatures, or questions for the surveyor..."
          />
          {errors.notes && <p className="rlbd-error-text" role="alert">{errors.notes}</p>}
        </div>

        <div className="rlbd-actions-row">
          <button type="submit" className="rlbd-btn rlbd-btn--primary">
            Save Note Locally
          </button>
          <button
            type="button"
            className="rlbd-btn"
            onClick={() => setShowPreview((prev) => !prev)}
          >
            {showPreview ? 'Hide Draft Preview' : 'Preview Redacted Summary'}
          </button>
          <button
            type="button"
            className="rlbd-btn"
            onClick={() =>
              triggerDownload(
                'rural-land-demarcation-summary.txt',
                draftPreview,
                'text/plain;charset=utf-8',
              )
            }
          >
            Export TXT
          </button>
          <button
            type="button"
            className="rlbd-btn"
            onClick={() =>
              triggerDownload(
                'rural-land-demarcation-summary.json',
                buildSafeJsonExport(routingPlan, entries, checkedIds),
                'application/json;charset=utf-8',
              )
            }
          >
            Export JSON
          </button>
          <button
            type="button"
            className="rlbd-btn"
            onClick={() =>
              triggerDownload(
                'rural-land-demarcation-log.csv',
                buildSafeCsvExport(entries),
                'text/csv;charset=utf-8',
              )
            }
          >
            Export CSV
          </button>
          <button
            type="button"
            className="rlbd-btn rlbd-btn--danger"
            onClick={onResetWorkspace}
          >
            Clear Local Data
          </button>
        </div>

        {feedback && (
          <p
            className={
              feedback.type === 'error' ? 'rlbd-error-text' : 'rlbd-success-text'
            }
            role={feedback.type === 'error' ? 'alert' : 'status'}
          >
            {feedback.message}
          </p>
        )}
      </form>

      {showPreview && (
        <div className="rlbd-info-card">
          <h3>Redacted Draft Summary Preview</h3>
          <pre className="rlbd-preview-pre">{draftPreview}</pre>
        </div>
      )}

      <div className="rlbd-subblock">
        <h3>Saved entries ({entries.length})</h3>
        {entries.length === 0 ? (
          <EmptyState
            title="No local notes yet"
            message="Add a preparation note above to track your demarcation records and hearing questions privately in this browser."
          />
        ) : (
          <ul className="rlbd-entry-list">
            {entries.map((entry) => (
              <li key={entry.id} className="rlbd-entry-card">
                <div className="rlbd-card-head">
                  <div>
                    <strong>{entry.parcelAlias}</strong>
                    <span className="rlbd-badge-inline">
                      {entry.isIllustrativeSample ? 'Illustrative sample' : 'User-entered (unverified)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="rlbd-btn rlbd-btn--small"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label={`Remove ${entry.parcelAlias}`}
                  >
                    Remove
                  </button>
                </div>
                <p className="rlbd-meta-line">
                  <strong>State:</strong> {entry.stateCode} ·{' '}
                  <strong>Stage:</strong> {CASE_STAGE_LABELS[entry.stage] || entry.stage} ·{' '}
                  <strong>Date:</strong> {entry.eventDate}
                  {entry.maskedRef ? ` · Ref: ${entry.maskedRef}` : ''}
                </p>
                {entry.notes && <p className="rlbd-body-copy">{entry.notes}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
