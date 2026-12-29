/**
 * @file PreparationPanels.jsx
 * @description Modular accessible panels for the RTI Information Commission
 * Second Appeal and Hearing Preparation workflow (#6948).
 */

import { useState } from 'react';
import {
  CORRECTION_ISSUE_TYPES,
  GLOSSARY_TERMS,
  GUIDE_META,
  PROCESS_STAGES,
  STATUS_EXPLANATIONS,
  TIER_OPTIONS,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  evaluateSourceStatus,
  filterSources,
  getOrderedEscalationSteps,
  summarizeSourceHealth,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';

export function StatusBadge({ status, badge }) {
  const safeClass = ['verified', 'outdated', 'conflicting', 'unavailable', 'incomplete'].includes(
    status,
  )
    ? status
    : 'incomplete';
  return <span className={`rsa-badge rsa-badge--${safeClass}`}>{badge}</span>;
}

export function ProvenanceBox({ source, evaluation, heading = 'Source & Freshness Metadata' }) {
  if (!source) return null;
  const evalResult = evaluation || evaluateSourceStatus(source);
  const href = safeHttpUrl(source.sourceUrl);

  return (
    <aside className="rsa-provenance" aria-label={heading}>
      <div className="rsa-provenance__header">
        <strong>{heading}</strong>
        <StatusBadge status={evalResult.status} badge={evalResult.badge} />
        {evalResult.isDemo && <span className="rsa-badge rsa-badge--demo">[DEMO]</span>}
      </div>
      <dl className="rsa-provenance__dl">
        <div>
          <dt>Authority</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Last Verified</dt>
          <dd>
            {source.lastVerifiedAt}
            {evalResult.ageDays !== null ? ` (${evalResult.ageDays}d ago)` : ''}
          </dd>
        </div>
        <div>
          <dt>Rule Version</dt>
          <dd>{source.ruleVersion}</dd>
        </div>
        <div>
          <dt>Official URL</dt>
          <dd>
            {href ? (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="rsa-link"
              >
                {href}
              </a>
            ) : (
              <span>Unavailable — verify via official portal directory</span>
            )}
          </dd>
        </div>
      </dl>
    </aside>
  );
}

export function DocumentPrepPanel({
  checklist,
  checkedDocIds,
  onToggleDoc,
  notes,
  onNotesChange,
  publicAuthorityNote,
  onPublicAuthorityNoteChange,
  privacyCheck,
  consentGiven,
  onConsentChange,
  onSaveDraft,
  onClearDraft,
  onExportTxt,
  onExportJson,
  storageFeedback,
  copy,
  primarySource,
  sourceEvaluation,
}) {
  const checkedSet = new Set(checkedDocIds);
  const completedCount = checklist.filter((item) => checkedSet.has(item.id)).length;
  const percent = checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;

  return (
    <section aria-labelledby="rsa-docs-heading" className="rsa-card">
      <h2 id="rsa-docs-heading">Document Bundle Preparation</h2>
      <p className="rsa-hint">
        Checklist adapts to your chosen pathway and hearing mode. File uploads are intentionally
        disabled to protect personal records.
      </p>

      <div aria-live="polite" style={{ marginTop: '0.75rem' }}>
        <strong>
          Bundle progress: {completedCount} / {checklist.length} items ready ({percent}%)
        </strong>
        <div
          className="rsa-progress"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Document bundle completion"
        >
          <div className="rsa-progress__bar" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <ul className="rsa-checklist">
        {checklist.map((item) => (
          <li key={item.id} className="rsa-checklist__item">
            <label className="rsa-check-label">
              <input
                type="checkbox"
                checked={checkedSet.has(item.id)}
                onChange={() => onToggleDoc(item.id)}
              />
              <span>
                <strong>{item.label}</strong>{' '}
                <span className="rsa-badge rsa-badge--demo">
                  {item.required ? '[TYPICAL]' : '[IF APPLICABLE]'}
                </span>
              </span>
            </label>
            <p className="rsa-item-detail">{item.detail}</p>
            <p className="rsa-item-detail">
              <em>Privacy note: {item.privacyHint}</em>
            </p>
          </li>
        ))}
      </ul>

      <div className="rsa-banner rsa-banner--privacy" style={{ marginTop: '1.25rem' }}>
        <h3 className="rsa-banner__title">{copy.privacy.heading}</h3>
        <p className="rsa-banner__body">{copy.privacy.warning}</p>
      </div>

      <div className="rsa-grid rsa-grid--2">
        <div className="rsa-field">
          <label htmlFor="rsa-authority-note" className="rsa-label">
            Generic Public Authority Type (Optional, No Personal Names)
          </label>
          <input
            id="rsa-authority-note"
            type="text"
            className="rsa-input"
            value={publicAuthorityNote}
            onChange={(e) => onPublicAuthorityNoteChange(e.target.value)}
            placeholder="e.g., Municipal Roads Department / District Education Office"
          />
        </div>
        <div className="rsa-field">
          <label htmlFor="rsa-private-notes" className="rsa-label">
            Personal Preparation Notes (Redacted on Save/Export)
          </label>
          <textarea
            id="rsa-private-notes"
            className="rsa-textarea"
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="e.g., Verify page index before postal dispatch; ask about unresolved point #2."
          />
        </div>
      </div>

      {!privacyCheck.ok && (
        <div className="rsa-banner rsa-banner--offline" role="alert" style={{ marginTop: '0.85rem' }}>
          <p className="rsa-banner__title">[PRIVACY CHECK] Sensitive content detected</p>
          <p className="rsa-banner__body">{privacyCheck.message}</p>
        </div>
      )}

      <div style={{ marginTop: '1rem' }}>
        <label className="rsa-check-label">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => onConsentChange(e.target.checked)}
          />
          <span>{copy.privacy.consentLabel}</span>
        </label>
      </div>

      <div className="rsa-actions">
        <button
          type="button"
          className="rsa-btn rsa-btn--primary"
          onClick={onSaveDraft}
          disabled={!consentGiven}
        >
          {copy.privacy.saveBtn}
        </button>
        <button
          type="button"
          className="rsa-btn rsa-btn--danger"
          onClick={onClearDraft}
        >
          {copy.privacy.clearBtn}
        </button>
        <button type="button" className="rsa-btn" onClick={onExportTxt}>
          {copy.privacy.exportTxtBtn}
        </button>
        <button type="button" className="rsa-btn" onClick={onExportJson}>
          {copy.privacy.exportJsonBtn}
        </button>
      </div>

      {storageFeedback && (
        <p className="rsa-hint" role="status" aria-live="polite" style={{ marginTop: '0.6rem' }}>
          {storageFeedback}
        </p>
      )}

      <ProvenanceBox
        source={primarySource}
        evaluation={sourceEvaluation}
        heading="Checklist Source & Freshness"
      />
    </section>
  );
}

export function HearingPrepPanel({
  hearingMode,
  readiness,
  onToggleHearingItem,
  primarySource,
  sourceEvaluation,
}) {
  return (
    <section aria-labelledby="rsa-hearing-heading" className="rsa-card">
      <h2 id="rsa-hearing-heading">Hearing Day Preparation — {hearingMode.label}</h2>
      <p className="rsa-hint">
        Civic Help Setu provides practical preparation reminders only — it does not represent you or
        predict Commission decisions.
      </p>

      <div className="rsa-card" style={{ marginTop: '1rem' }}>
        <h3 style={{ marginTop: 0 }}>Mode-Specific Tips ({hearingMode.shortLabel})</h3>
        <ul className="rsa-notice-list">
          {hearingMode.prepTips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </div>

      <div className="rsa-card">
        <h3 style={{ marginTop: 0 }}>60-Second Factual Opening Structure</h3>
        <ol className="rsa-notice-list">
          <li>
            <strong>Original Request:</strong> State the date and 1-sentence summary of the specific
            records asked under Section 6(1).
          </li>
          <li>
            <strong>Responses &amp; Dates:</strong> Cite PIO reply date (or non-response) and FAA
            order date (or 45-day elapsed date) with page numbers.
          </li>
          <li>
            <strong>Unresolved Point &amp; Relief:</strong> Identify the exact item still missing
            and whether you seek certified copies, inspection, or a speaking order.
          </li>
        </ol>
      </div>

      <div aria-live="polite">
        <strong>
          Hearing readiness: {readiness.completed} / {readiness.total} ({readiness.percent}%) —{' '}
          {readiness.statusLabel}
        </strong>
        <div
          className="rsa-progress"
          role="progressbar"
          aria-valuenow={readiness.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Hearing preparation readiness"
        >
          <div className="rsa-progress__bar" style={{ width: `${readiness.percent}%` }} />
        </div>
      </div>

      <ul className="rsa-checklist">
        {readiness.items.map((item) => (
          <li key={item.id} className="rsa-checklist__item">
            <label className="rsa-check-label">
              <input
                type="checkbox"
                checked={item.checked}
                onChange={() => onToggleHearingItem(item.id)}
              />
              <span>{item.label}</span>
            </label>
          </li>
        ))}
      </ul>

      <ProvenanceBox
        source={primarySource}
        evaluation={sourceEvaluation}
        heading="Hearing Mode Source & Freshness"
      />
    </section>
  );
}

export function StagesAndStatusPanel({ primarySource, sourceEvaluation }) {
  return (
    <section aria-labelledby="rsa-stages-heading" className="rsa-card">
      <h2 id="rsa-stages-heading">Second Appeal Stages &amp; Status Explanations</h2>
      <p className="rsa-hint">
        Actual processing timelines vary widely by Information Commission bench backlog and
        scrutiny queue.
      </p>

      <h3>Typical Process Stages</h3>
      <ol className="rsa-stage-list">
        {PROCESS_STAGES.map((stage) => (
          <li key={stage.id} className="rsa-stage-card">
            <h3>
              Stage {stage.order}: {stage.title}
            </h3>
            <p>{stage.summary}</p>
            <p className="rsa-hint">
              <strong>Handled by:</strong> {stage.owner}
            </p>
          </li>
        ))}
      </ol>

      <h3 style={{ marginTop: '1.5rem' }}>Common Portal / Notice Status Decoder</h3>
      <div className="rsa-grid rsa-grid--2">
        {STATUS_EXPLANATIONS.map((entry) => (
          <article key={entry.code} className="rsa-stage-card">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
              <strong>{entry.code.replaceAll('_', ' ')}</strong>
              <span className="rsa-badge rsa-badge--demo">{entry.badge}</span>
            </div>
            <p>{entry.meaning}</p>
            <p className="rsa-hint">
              <strong>Typical next step:</strong> {entry.nextStep}
            </p>
          </article>
        ))}
      </div>

      <ProvenanceBox
        source={primarySource}
        evaluation={sourceEvaluation}
        heading="Process Reference & Freshness"
      />
    </section>
  );
}

export function EscalationPanel() {
  const steps = getOrderedEscalationSteps();
  return (
    <section aria-labelledby="rsa-escalation-heading" className="rsa-card">
      <h2 id="rsa-escalation-heading">Safe Escalation Options</h2>
      <p className="rsa-hint">
        Ordered from routine procedural cures to independent statutory bodies and legal aid.
        Civic Help Setu does not expedite cases or provide legal representation.
      </p>

      <ol className="rsa-stage-list">
        {steps.map((item) => (
          <li key={item.step} className="rsa-stage-card">
            <h3>
              Step {item.step}: {item.title}
            </h3>
            <p>
              <strong>When:</strong> {item.condition}
            </p>
            <p>
              <strong>Official channel:</strong> {item.channel}
            </p>
            <p className="rsa-hint">{item.outcomeNote}</p>
            <ProvenanceBox
              source={item.source}
              evaluation={item.sourceEvaluation}
              heading={`Step ${item.step} Official Source`}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SourcesPanel() {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [includeDemo, setIncludeDemo] = useState(true);

  const health = summarizeSourceHealth();
  const filtered = filterSources({
    query,
    statusFilter,
    tierFilter,
    includeDemo,
  });

  return (
    <section aria-labelledby="rsa-sources-heading" className="rsa-card">
      <h2 id="rsa-sources-heading">Official Sources &amp; Data Freshness Register</h2>
      <p className="rsa-hint">
        Reference date: <strong>{GUIDE_META.referenceDate}</strong> · Freshness threshold:{' '}
        <strong>{GUIDE_META.staleThresholdDays} days</strong>. Records older than 180 days are
        automatically promoted to <strong>[OUTDATED]</strong>.
      </p>

      <div className="rsa-stat-grid" aria-label="Source health summary">
        <div className="rsa-stat-box">
          <span className="rsa-stat-box__num">{health.verified}</span>
          <span className="rsa-stat-box__label">Verified</span>
        </div>
        <div className="rsa-stat-box">
          <span className="rsa-stat-box__num">{health.outdated}</span>
          <span className="rsa-stat-box__label">Outdated</span>
        </div>
        <div className="rsa-stat-box">
          <span className="rsa-stat-box__num">{health.conflicting}</span>
          <span className="rsa-stat-box__label">Conflict</span>
        </div>
        <div className="rsa-stat-box">
          <span className="rsa-stat-box__num">{health.unavailable}</span>
          <span className="rsa-stat-box__label">Unavailable</span>
        </div>
        <div className="rsa-stat-box">
          <span className="rsa-stat-box__num">{health.incomplete}</span>
          <span className="rsa-stat-box__label">Incomplete</span>
        </div>
        <div className="rsa-stat-box">
          <span className="rsa-stat-box__num">{health.demoCount}</span>
          <span className="rsa-stat-box__label">Demo Notes</span>
        </div>
      </div>

      <div className="rsa-grid rsa-grid--3" style={{ marginBottom: '1rem' }}>
        <div className="rsa-field">
          <label htmlFor="rsa-source-search" className="rsa-label">
            Search sources
          </label>
          <input
            id="rsa-source-search"
            type="search"
            className="rsa-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="CIC, Maharashtra, Delhi, NALSA..."
          />
        </div>
        <div className="rsa-field">
          <label htmlFor="rsa-source-status" className="rsa-label">
            Freshness status
          </label>
          <select
            id="rsa-source-status"
            className="rsa-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">[VERIFIED]</option>
            <option value="outdated">[OUTDATED]</option>
            <option value="conflicting">[CONFLICT]</option>
            <option value="unavailable">[UNAVAILABLE]</option>
            <option value="incomplete">[INCOMPLETE]</option>
          </select>
        </div>
        <div className="rsa-field">
          <label htmlFor="rsa-source-tier" className="rsa-label">
            Jurisdiction tier
          </label>
          <select
            id="rsa-source-tier"
            className="rsa-select"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
          >
            <option value="all">All tiers</option>
            {TIER_OPTIONS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.id.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>
      </div>

      <label className="rsa-check-label" style={{ marginBottom: '0.75rem' }}>
        <input
          type="checkbox"
          checked={includeDemo}
          onChange={(e) => setIncludeDemo(e.target.checked)}
        />
        <span>Show illustrative edge-case notes ([DEMO])</span>
      </label>

      {filtered.length === 0 ? (
        <p className="rsa-hint" role="status">
          No sources match your current filters. Clear the search or choose &ldquo;All statuses&rdquo;.
        </p>
      ) : (
        <div className="rsa-stage-list">
          {filtered.map((source) => (
            <article key={source.id} className="rsa-stage-card">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                <h3 style={{ margin: 0 }}>{source.title}</h3>
                <StatusBadge status={source.evaluation.status} badge={source.evaluation.badge} />
                {source.evaluation.isDemo && (
                  <span className="rsa-badge rsa-badge--demo">[DEMO]</span>
                )}
              </div>
              <p>{source.note}</p>
              <ProvenanceBox
                source={source}
                evaluation={source.evaluation}
                heading="Record Metadata"
              />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function CorrectionReportPanel() {
  const [issueType, setIssueType] = useState('outdated_url');
  const [geography, setGeography] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    const built = buildCorrectionReportDraft({
      issueType,
      geography,
      officialUrl,
      summary,
    });
    setResult(built);
  };

  return (
    <section aria-labelledby="rsa-correction-heading" className="rsa-card">
      <h2 id="rsa-correction-heading">Report an Outdated Link or Rule Error (Local Draft)</h2>
      <p className="rsa-hint">
        Generates a <strong>local, unsent JSON draft</strong> that contributors can file as a
        GitHub issue or PR. Do not include personal names, live appeal/RTI IDs, or private
        documents.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <div className="rsa-grid rsa-grid--2">
          <div className="rsa-field">
            <label htmlFor="rsa-corr-type" className="rsa-label">
              Issue type
            </label>
            <select
              id="rsa-corr-type"
              className="rsa-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            {result?.errors?.issueType && (
              <p className="rsa-error-text" role="alert">
                {result.errors.issueType}
              </p>
            )}
          </div>

          <div className="rsa-field">
            <label htmlFor="rsa-corr-geo" className="rsa-label">
              Jurisdiction / Geography scope
            </label>
            <input
              id="rsa-corr-geo"
              type="text"
              className="rsa-input"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
              placeholder="e.g., Karnataka (District / Municipal)"
              aria-invalid={Boolean(result?.errors?.geography)}
            />
            {result?.errors?.geography && (
              <p className="rsa-error-text" role="alert">
                {result.errors.geography}
              </p>
            )}
          </div>
        </div>

        <div className="rsa-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="rsa-corr-url" className="rsa-label">
            Official HTTPS .gov.in / .nic.in URL (Optional)
          </label>
          <input
            id="rsa-corr-url"
            type="url"
            className="rsa-input"
            value={officialUrl}
            onChange={(e) => setOfficialUrl(e.target.value)}
            placeholder="https://cic.gov.in/"
            aria-invalid={Boolean(result?.errors?.officialUrl)}
          />
          {result?.errors?.officialUrl && (
            <p className="rsa-error-text" role="alert">
              {result.errors.officialUrl}
            </p>
          )}
        </div>

        <div className="rsa-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="rsa-corr-summary" className="rsa-label">
            Plain-language description (minimum 15 characters, no personal data)
          </label>
          <textarea
            id="rsa-corr-summary"
            className="rsa-textarea"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe the updated Gazette rule, broken link, or bench change."
            aria-invalid={Boolean(result?.errors?.summary)}
          />
          {result?.errors?.summary && (
            <p className="rsa-error-text" role="alert">
              {result.errors.summary}
            </p>
          )}
        </div>

        <div className="rsa-actions">
          <button type="submit" className="rsa-btn rsa-btn--primary">
            Generate Local Correction Draft
          </button>
          <button
            type="button"
            className="rsa-btn"
            onClick={() => {
              setGeography('');
              setOfficialUrl('');
              setSummary('');
              setResult(null);
            }}
          >
            Reset Form
          </button>
        </div>
      </form>

      {result?.ok && result.draft && (
        <div style={{ marginTop: '1rem' }} role="status" aria-live="polite">
          <p>
            <strong>[DRAFT READY]</strong> Nothing has been sent. Copy this redacted draft to open a
            maintenance correction issue:
          </p>
          <pre className="rsa-code-preview">{JSON.stringify(result.draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section aria-labelledby="rsa-glossary-heading" className="rsa-card">
      <h2 id="rsa-glossary-heading">Plain-Language RTI Second Appeal Glossary</h2>
      <div className="rsa-grid rsa-grid--2">
        {GLOSSARY_TERMS.map((entry) => (
          <article key={entry.term} className="rsa-stage-card">
            <h3>{entry.term}</h3>
            <p>{entry.definition}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
