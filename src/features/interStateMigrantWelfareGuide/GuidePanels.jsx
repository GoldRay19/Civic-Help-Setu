/**
 * @file GuidePanels.jsx
 * @description Accessible workflow panels for the Inter-State Migrant Worker
 * Welfare and Registration Guide (#7272).
 */

import { useState } from 'react';
import {
  STATE_PROFILES,
  WORK_SECTORS,
  HIRING_MODES,
  RATION_CARD_TYPES,
  GLOSSARY_TERMS,
} from './catalog.js';
import { getSourceById, evaluateSourceFreshness, filterSources, buildCorrectionDraft } from './engine.js';
import { detectSensitiveData, safeOfficialHttpsUrl } from './privacy.js';
import { getCopy } from './translations.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

function StatusBadge({ status, label }) {
  const symbolMap = {
    verified: '✓',
    stale: '⚠',
    conflicting: '⇄',
    expired: '✕',
    unavailable: '⊘',
    missing_metadata: '?',
  };
  const symbol = symbolMap[status] || '•';
  return (
    <span className={`ismw-badge ismw-badge--${status}`}>
      <span aria-hidden="true">{symbol}</span> {label}
    </span>
  );
}

function SourceCitation({ sourceId, referenceDate }) {
  const source = getSourceById(sourceId);
  if (!source) {
    return (
      <p className="ismw-citation ismw-citation--missing">
        Source unavailable — verify directly at the District Labour Office.
      </p>
    );
  }
  const freshness = evaluateSourceFreshness(source, referenceDate);
  const href = safeOfficialHttpsUrl(source.url);

  return (
    <div className="ismw-citation">
      <div className="ismw-citation__meta">
        <strong>Source:</strong>{' '}
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {source.title}
          </a>
        ) : (
          <span>{source.title} (URL unavailable)</span>
        )}
        <span className="ismw-dot" aria-hidden="true">·</span>
        <span>Jurisdiction: {source.jurisdiction}</span>
        <span className="ismw-dot" aria-hidden="true">·</span>
        <span>Last verified: {source.lastVerifiedDate || 'Not verified'}</span>
      </div>
      <StatusBadge status={freshness.status} label={freshness.label} />
      {freshness.warning && <p className="ismw-citation__warn">{freshness.warning}</p>}
    </div>
  );
}

export function JourneyPanel({ state, plan, onChange, onLoadSample, onReset, lang }) {
  const copy = getCopy(lang);
  const { errors, warnings } = plan.validation;
  const notePrivacy = detectSensitiveData(state.notes || '');

  return (
    <section className="ismw-panel" aria-labelledby="ismw-heading-journey">
      <div className="ismw-panel__head">
        <h2 id="ismw-heading-journey">{copy.sectionTitles.journey}</h2>
        <div className="ismw-inline-actions">
          <button type="button" className="ismw-btn ismw-btn--secondary" onClick={onLoadSample}>
            {copy.loadSampleBtn}
          </button>
          <button type="button" className="ismw-btn" onClick={onReset}>
            {copy.resetBtn}
          </button>
        </div>
      </div>

      {!plan.validation.valid && (
        <div className="ismw-callout ismw-callout--error" role="alert">
          <strong>{copy.validationErrorHeading}</strong>
          <ul>
            {Object.values(errors).map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      {plan.validation.valid && (
        <div className="ismw-callout ismw-callout--success" role="status" aria-live="polite">
          <strong>{copy.validationSuccess}</strong>{' '}
          <span>
            Active corridor: <strong>{plan.meta.corridorLabel}</strong> (
            {plan.meta.isInterState ? 'Inter-State' : 'Intra-State'}).
          </span>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="ismw-callout ismw-callout--warning" role="note">
          <ul>
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="ismw-grid ismw-grid--2">
        <div className="ismw-field">
          <label htmlFor="ismw-origin-state">{copy.fields.originState}</label>
          <select
            id="ismw-origin-state"
            className="ismw-select"
            value={state.originStateId}
            aria-invalid={Boolean(errors.originStateId)}
            aria-describedby={errors.originStateId ? 'ismw-err-origin' : undefined}
            onChange={(e) => onChange({ originStateId: e.target.value })}
          >
            {STATE_PROFILES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>
          {errors.originStateId && (
            <span id="ismw-err-origin" className="ismw-error-text" role="alert">
              {errors.originStateId}
            </span>
          )}
        </div>

        <div className="ismw-field">
          <label htmlFor="ismw-destination-state">{copy.fields.destinationState}</label>
          <select
            id="ismw-destination-state"
            className="ismw-select"
            value={state.destinationStateId}
            aria-invalid={Boolean(errors.destinationStateId)}
            aria-describedby={errors.destinationStateId ? 'ismw-err-dest' : undefined}
            onChange={(e) => onChange({ destinationStateId: e.target.value })}
          >
            {STATE_PROFILES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>
          {errors.destinationStateId && (
            <span id="ismw-err-dest" className="ismw-error-text" role="alert">
              {errors.destinationStateId}
            </span>
          )}
        </div>

        <div className="ismw-field">
          <label htmlFor="ismw-sector">{copy.fields.sector}</label>
          <select
            id="ismw-sector"
            className="ismw-select"
            value={state.sectorId}
            onChange={(e) => onChange({ sectorId: e.target.value })}
          >
            {WORK_SECTORS.map((sec) => (
              <option key={sec.id} value={sec.id}>
                {sec.label}
              </option>
            ))}
          </select>
          <small className="ismw-hint">{plan.sector.shortDesc}</small>
        </div>

        <div className="ismw-field">
          <label htmlFor="ismw-hiring-mode">{copy.fields.hiringMode}</label>
          <select
            id="ismw-hiring-mode"
            className="ismw-select"
            value={state.hiringMode}
            onChange={(e) => onChange({ hiringMode: e.target.value })}
          >
            {HIRING_MODES.map((mode) => (
              <option key={mode.id} value={mode.id}>
                {mode.label}
              </option>
            ))}
          </select>
        </div>

        <div className="ismw-field">
          <label htmlFor="ismw-ration-card">{copy.fields.rationCard}</label>
          <select
            id="ismw-ration-card"
            className="ismw-select"
            value={state.rationCardType}
            onChange={(e) => onChange({ rationCardType: e.target.value })}
          >
            {RATION_CARD_TYPES.map((rt) => (
              <option key={rt.id} value={rt.id}>
                {rt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="ismw-field">
          <label htmlFor="ismw-days">{copy.fields.daysAtDestination}</label>
          <input
            id="ismw-days"
            type="number"
            min="0"
            max="18250"
            inputMode="numeric"
            className="ismw-input"
            value={state.daysAtDestination}
            placeholder="e.g., 95"
            aria-invalid={Boolean(errors.daysAtDestination)}
            aria-describedby={errors.daysAtDestination ? 'ismw-err-days' : undefined}
            onChange={(e) => onChange({ daysAtDestination: e.target.value })}
          />
          {errors.daysAtDestination && (
            <span id="ismw-err-days" className="ismw-error-text" role="alert">
              {errors.daysAtDestination}
            </span>
          )}
        </div>

        <div className="ismw-field">
          <label htmlFor="ismw-move-date">{copy.fields.moveDate}</label>
          <input
            id="ismw-move-date"
            type="date"
            className="ismw-input"
            value={state.moveDate}
            aria-invalid={Boolean(errors.moveDate)}
            aria-describedby={errors.moveDate ? 'ismw-err-date' : undefined}
            onChange={(e) => onChange({ moveDate: e.target.value })}
          />
          {errors.moveDate && (
            <span id="ismw-err-date" className="ismw-error-text" role="alert">
              {errors.moveDate}
            </span>
          )}
        </div>
      </div>

      <fieldset className="ismw-fieldset">
        <legend>{copy.flagsLegend}</legend>
        <div className="ismw-checkgrid">
          {Object.entries(copy.flags).map(([key, label]) => (
            <label key={key} className="ismw-check">
              <input
                type="checkbox"
                checked={Boolean(state[key])}
                onChange={(e) => onChange({ [key]: e.target.checked })}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="ismw-field">
        <label htmlFor="ismw-notes">{copy.fields.notes}</label>
        <textarea
          id="ismw-notes"
          rows={3}
          className="ismw-textarea"
          value={state.notes}
          maxLength={1000}
          placeholder="Example: Ask District Labour Office about 90-day work proof..."
          onChange={(e) => onChange({ notes: e.target.value })}
        />
        {notePrivacy.hasSensitive && (
          <p className="ismw-error-text" role="alert">
            Sensitive-looking pattern detected ({notePrivacy.categories.join(', ')}). It will be
            automatically redacted on save and export — please remove personal IDs.
          </p>
        )}
      </div>

      {plan.urgentAlerts.length > 0 ? (
        <div className="ismw-card ismw-card--critical" role="alert">
          <h3>{copy.emergencyTitle}</h3>
          {plan.urgentAlerts.map((alert) => (
            <div key={alert.title} className="ismw-alert-row">
              <strong>{alert.title}</strong>
              <p>{alert.action}</p>
              <p className="ismw-helpline-pills">
                {alert.helplines.map((num) => (
                  <a key={num} href={`tel:${num}`} className="ismw-pill">
                    Call {num}
                  </a>
                ))}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="ismw-hint">{copy.noUrgentAlerts}</p>
      )}
    </section>
  );
}

export function RegistrationPanel({ plan, lang }) {
  const copy = getCopy(lang);
  return (
    <section className="ismw-panel" aria-labelledby="ismw-heading-registration">
      <h2 id="ismw-heading-registration">{copy.sectionTitles.registration}</h2>
      <p className="ismw-lead">
        Corridor: <strong>{plan.meta.corridorLabel}</strong> · Sector:{' '}
        <strong>{plan.sector.label}</strong>
      </p>

      <div className="ismw-grid ismw-grid--2">
        <article className="ismw-card">
          <h3>Origin State Caveat — {plan.origin.name}</h3>
          <p>{plan.origin.localRegistrationNote}</p>
          <p>
            <strong>Portability caveat:</strong> {plan.origin.portabilityCaveat}
          </p>
          <p>
            <strong>Fee status:</strong> {plan.origin.feeStatus}
          </p>
          <SourceCitation
            sourceId={plan.origin.officialSourceId}
            referenceDate={plan.meta.referenceDate}
          />
        </article>
        <article className="ismw-card">
          <h3>Destination State Caveat — {plan.destination.name}</h3>
          <p>{plan.destination.localRegistrationNote}</p>
          <p>
            <strong>Portability caveat:</strong> {plan.destination.portabilityCaveat}
          </p>
          <p>
            <strong>Fee status:</strong> {plan.destination.feeStatus}
          </p>
          <SourceCitation
            sourceId={plan.destination.officialSourceId}
            referenceDate={plan.meta.referenceDate}
          />
        </article>
      </div>

      <div className="ismw-stack">
        {plan.registrationTracks.map((track) => (
          <article key={track.id} className="ismw-card">
            <div className="ismw-card__top">
              <h3>{track.title}</h3>
              <span className="ismw-tag">{track.jurisdiction}</span>
            </div>
            <p>{track.action}</p>
            <dl className="ismw-dl">
              <div>
                <dt>Fee</dt>
                <dd>{track.fee}</dd>
              </div>
              <div>
                <dt>Deadline / Renewal</dt>
                <dd>{track.deadline}</dd>
              </div>
            </dl>
            <SourceCitation sourceId={track.sourceId} referenceDate={plan.meta.referenceDate} />
            {track.conflictSourceId && (
              <SourceCitation
                sourceId={track.conflictSourceId}
                referenceDate={plan.meta.referenceDate}
              />
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export function RationPanel({ plan, lang }) {
  const copy = getCopy(lang);
  const { rationGuidance } = plan;

  return (
    <section className="ismw-panel" aria-labelledby="ismw-heading-ration">
      <h2 id="ismw-heading-ration">{copy.sectionTitles.ration}</h2>

      <article className="ismw-card">
        <div className="ismw-card__top">
          <h3>{rationGuidance.headline}</h3>
          <span className="ismw-tag">{plan.rationType.label}</span>
        </div>
        <ol className="ismw-list">
          {rationGuidance.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className="ismw-callout ismw-callout--warning" role="note">
          <strong>Important Caveat:</strong> {rationGuidance.caveat}
        </div>
        <p>
          <strong>Fee:</strong> {rationGuidance.fee}
        </p>
        <p>
          <strong>ONORC Helpline:</strong>{' '}
          <a href="tel:14445" className="ismw-pill">
            Call 14445
          </a>
        </p>
        <SourceCitation
          sourceId={rationGuidance.sourceId}
          referenceDate={plan.meta.referenceDate}
        />
      </article>

      <article className="ismw-card">
        <h3>Expired Relief Notice Safeguard</h3>
        <p>
          Historical COVID-era temporary foodgrain circulars are shown transparently below so
          citizens do not rely on expired entitlements.
        </p>
        <SourceCitation
          sourceId="src-edge-expired-circular"
          referenceDate={plan.meta.referenceDate}
        />
      </article>
    </section>
  );
}

export function BenefitsPanel({ plan, state, onChange, lang }) {
  const copy = getCopy(lang);
  const checkedIds = Array.isArray(state.checkedDocIds) ? state.checkedDocIds : [];

  function toggleDoc(id) {
    const next = checkedIds.includes(id)
      ? checkedIds.filter((item) => item !== id)
      : [...checkedIds, id];
    onChange({ checkedDocIds: next });
  }

  return (
    <section className="ismw-panel" aria-labelledby="ismw-heading-benefits">
      <h2 id="ismw-heading-benefits">{copy.sectionTitles.benefits}</h2>

      <div className="ismw-grid ismw-grid--2">
        {plan.relevantPrograms.map((prog) => (
          <article key={prog.id} className="ismw-card">
            <div className="ismw-card__top">
              <h3>{prog.name}</h3>
              <span className="ismw-tag">{prog.scope}</span>
            </div>
            <p>{prog.summary}</p>
            <dl className="ismw-dl">
              <div>
                <dt>Fee</dt>
                <dd>{prog.fee}</dd>
              </div>
              <div>
                <dt>Deadline / Timing</dt>
                <dd>{prog.deadline}</dd>
              </div>
            </dl>
            <SourceCitation sourceId={prog.sourceId} referenceDate={plan.meta.referenceDate} />
          </article>
        ))}
      </div>

      <article className="ismw-card">
        <div className="ismw-card__top">
          <h3>Document Readiness Checklist</h3>
          <span className="ismw-tag" aria-live="polite">
            {plan.completedChecklistCount} / {plan.checklist.length} ready
          </span>
        </div>
        <p className="ismw-hint">
          Checklist tracking is local only. Never upload scans or hand over original documents to
          unofficial agents.
        </p>
        <ul className="ismw-checklist">
          {plan.checklist.map((item) => (
            <li key={item.id} className="ismw-checklist__item">
              <label className="ismw-check">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => toggleDoc(item.id)}
                />
                <span>
                  <strong>{item.title}</strong> — {item.caveat}
                </span>
              </label>
              <small className="ismw-hint">Used for: {item.requiredFor.join(', ')}</small>
            </li>
          ))}
        </ul>
      </article>
    </section>
  );
}

export function GrievancePanel({ plan, lang }) {
  const copy = getCopy(lang);
  return (
    <section className="ismw-panel" aria-labelledby="ismw-heading-grievance">
      <h2 id="ismw-heading-grievance">{copy.sectionTitles.grievance}</h2>

      <article className="ismw-card">
        <h3>Official National Emergency & Support Helplines</h3>
        <div className="ismw-grid ismw-grid--2">
          {plan.helplines.map((hl) => (
            <div key={hl.id} className="ismw-helpline-card">
              <div className="ismw-card__top">
                <strong>{hl.name}</strong>
                <a href={`tel:${hl.number}`} className="ismw-pill">
                  {hl.number}
                </a>
              </div>
              <p className="ismw-hint">{hl.availability}</p>
              <p>{hl.whenToUse}</p>
            </div>
          ))}
        </div>
      </article>

      <article className="ismw-card">
        <h3>Origin, Destination & Central Contact Directory</h3>
        <div className="ismw-stack">
          {plan.officialDirectory.map((entry) => (
            <div key={entry.role} className="ismw-directory-row">
              <div className="ismw-card__top">
                <strong>{entry.role}</strong>
                <StatusBadge status={entry.freshness.status} label={entry.freshness.label} />
              </div>
              <p>
                <strong>{entry.name}</strong> · {entry.board}
              </p>
              <p>Channel: {entry.channel}</p>
              <p className="ismw-hint">
                Last verified: {entry.lastVerifiedDate}{' '}
                {entry.url && (
                  <>
                    ·{' '}
                    <a href={entry.url} target="_blank" rel="noopener noreferrer">
                      Open official portal
                    </a>
                  </>
                )}
              </p>
            </div>
          ))}
        </div>
      </article>

      <article className="ismw-card">
        <h3>Grievance Escalation Ladder</h3>
        <ol className="ismw-list">
          {plan.escalationLadder.map((step) => (
            <li key={step.step}>
              <strong>
                Step {step.step}: {step.title}
              </strong>{' '}
              — {step.detail} <em>({step.channel})</em>
            </li>
          ))}
        </ol>
        <SourceCitation sourceId="src-cpgrams" referenceDate={plan.meta.referenceDate} />
      </article>
    </section>
  );
}

export function SourcesPanel({ plan, lang }) {
  const copy = getCopy(lang);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [draft, setDraft] = useState({
    issueType: 'stale',
    jurisdiction: plan.destination.name,
    topic: '',
    officialUrl: '',
    details: '',
  });
  const [draftResult, setDraftResult] = useState(null);

  const filtered = filterSources({
    query,
    statusFilter,
    includeIllustrative: true,
    referenceDate: plan.meta.referenceDate,
  });

  function handleBuildDraft(e) {
    e.preventDefault();
    setDraftResult(buildCorrectionDraft(draft));
  }

  return (
    <section className="ismw-panel" aria-labelledby="ismw-heading-sources">
      <h2 id="ismw-heading-sources">{copy.sectionTitles.sources}</h2>

      <div className="ismw-grid ismw-grid--2">
        <div className="ismw-field">
          <label htmlFor="ismw-src-search">Search official sources</label>
          <input
            id="ismw-src-search"
            type="search"
            className="ismw-input"
            placeholder="e.g., ONORC, Bihar, BOCW, Maharashtra"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="ismw-field">
          <label htmlFor="ismw-src-status">Filter by verification status</label>
          <select
            id="ismw-src-status"
            className="ismw-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="stale">Stale (&gt;180 days)</option>
            <option value="conflicting">Conflicting</option>
            <option value="expired">Expired</option>
            <option value="unavailable">Unavailable / Missing URL</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={copy.states.emptyTitle}
          message={copy.states.emptyMessage}
          actionLabel="Clear source filters"
          onAction={() => {
            setQuery('');
            setStatusFilter('all');
          }}
        />
      ) : (
        <div className="ismw-stack">
          {filtered.map((src) => (
            <article key={src.id} className="ismw-card">
              <div className="ismw-card__top">
                <h3>{src.title}</h3>
                <StatusBadge status={src.freshness.status} label={src.freshness.label} />
              </div>
              <p className="ismw-hint">
                {src.authority} · Jurisdiction: <strong>{src.jurisdiction}</strong> · Last verified:{' '}
                <strong>{src.lastVerifiedDate || 'Not verified'}</strong>
                {src.dataKind === 'illustrative_edge_case' && ' · Illustrative edge-case example'}
              </p>
              <p>
                <strong>Fee note:</strong> {src.feeNote}
              </p>
              <p>
                <strong>Deadline note:</strong> {src.deadlineNote}
              </p>
              {src.freshness.warning && (
                <p className="ismw-citation__warn">{src.freshness.warning}</p>
              )}
              {src.safeUrl ? (
                <a href={src.safeUrl} target="_blank" rel="noopener noreferrer">
                  Visit official HTTPS source
                </a>
              ) : (
                <span className="ismw-hint">URL unavailable — do not guess or invent links.</span>
              )}
            </article>
          ))}
        </div>
      )}

      <article className="ismw-card">
        <h3>{copy.sectionTitles.glossary}</h3>
        <dl className="ismw-glossary">
          {GLOSSARY_TERMS.map((item) => (
            <div key={item.term}>
              <dt>{item.term}</dt>
              <dd>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </article>

      <article className="ismw-card">
        <h3>Prepare a Sanitized Data-Gap / Correction Note</h3>
        <p className="ismw-hint">
          Nothing is submitted automatically. This generates a redacted summary you can review and
          share with maintainers if a link or rule has changed.
        </p>
        <form onSubmit={handleBuildDraft} className="ismw-stack" noValidate>
          <div className="ismw-grid ismw-grid--2">
            <div className="ismw-field">
              <label htmlFor="ismw-gap-type">Issue type</label>
              <select
                id="ismw-gap-type"
                className="ismw-select"
                value={draft.issueType}
                onChange={(e) => setDraft((prev) => ({ ...prev, issueType: e.target.value }))}
              >
                <option value="stale">Stale rule or date</option>
                <option value="broken_link">Broken / moved official link</option>
                <option value="conflicting">Conflicting state guidance</option>
                <option value="missing_state">Missing State / UT profile</option>
                <option value="incorrect_fee">Fee / deadline update</option>
              </select>
            </div>
            <div className="ismw-field">
              <label htmlFor="ismw-gap-jurisdiction">Affected jurisdiction</label>
              <input
                id="ismw-gap-jurisdiction"
                type="text"
                className="ismw-input"
                value={draft.jurisdiction}
                onChange={(e) => setDraft((prev) => ({ ...prev, jurisdiction: e.target.value }))}
              />
            </div>
          </div>
          <div className="ismw-field">
            <label htmlFor="ismw-gap-topic">Short topic summary</label>
            <input
              id="ismw-gap-topic"
              type="text"
              className="ismw-input"
              placeholder="e.g., Updated UPBOCW renewal notice"
              value={draft.topic}
              onChange={(e) => setDraft((prev) => ({ ...prev, topic: e.target.value }))}
            />
          </div>
          <div className="ismw-field">
            <label htmlFor="ismw-gap-url">Official HTTPS URL (optional)</label>
            <input
              id="ismw-gap-url"
              type="url"
              className="ismw-input"
              placeholder="https://..."
              value={draft.officialUrl}
              onChange={(e) => setDraft((prev) => ({ ...prev, officialUrl: e.target.value }))}
            />
          </div>
          <div className="ismw-field">
            <label htmlFor="ismw-gap-details">Details (do NOT include personal IDs)</label>
            <textarea
              id="ismw-gap-details"
              rows={2}
              className="ismw-textarea"
              value={draft.details}
              onChange={(e) => setDraft((prev) => ({ ...prev, details: e.target.value }))}
            />
          </div>
          <div>
            <button type="submit" className="ismw-btn ismw-btn--secondary">
              Generate Sanitized Summary
            </button>
          </div>
        </form>

        {draftResult && !draftResult.valid && (
          <div className="ismw-callout ismw-callout--error" role="alert">
            <ul>
              {Object.values(draftResult.errors).map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        {draftResult && draftResult.valid && (
          <div className="ismw-callout ismw-callout--success" role="status">
            <strong>Sanitized correction draft ready (not submitted):</strong>
            <pre className="ismw-pre">{draftResult.text}</pre>
          </div>
        )}
      </article>
    </section>
  );
}
