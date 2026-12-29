/**
 * @file GuidancePanels.jsx
 * @description Modular accessible UI panels for Document Prep, Process Stages
 * & Status Explanations, Safe Escalation Routes, Official Sources & Freshness,
 * Correction Reporting, and Glossary (#6967).
 */

import { useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  CORRECTION_ISSUE_TYPES,
  GLOSSARY_TERMS,
  GUIDE_META,
  JURISDICTION_TIERS,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import { buildCorrectionReportDraft, filterSources } from './engine.js';
import { safeHttpUrl } from './privacy.js';

export function ProvenanceBox({ provenance }) {
  if (!provenance) return null;
  const safeUrl = safeHttpUrl(provenance.sourceUrl);
  const statusClass = `cbrg-badge cbrg-badge--${provenance.freshnessStatus || 'verified'}`;

  return (
    <div className="cbrg-provenance" aria-label="Source provenance">
      <div className="cbrg-provenance__row">
        <span className={statusClass}>{provenance.freshnessBadge || '[VERIFIED]'}</span>
        <span>
          <strong>Authority:</strong> {provenance.authority}
        </span>
      </div>
      <div className="cbrg-provenance__meta">
        <span>
          <strong>Geography:</strong> {provenance.geography}
        </span>
        <span>
          <strong>Rule version:</strong> {provenance.ruleVersion}
        </span>
        <span>
          <strong>Last verified:</strong> {provenance.lastVerifiedAt}
        </span>
        {safeUrl && (
          <a href={safeUrl} target="_blank" rel="noopener noreferrer">
            Official source portal
          </a>
        )}
      </div>
    </div>
  );
}

export function DocumentPrepPanel({
  checklist,
  checkedDocIds,
  onToggleDoc,
  draft,
  onDraftChange,
  draftValidation,
  consentGiven,
  onConsentChange,
  onSaveDraft,
  onClearDraft,
  storageMessage,
  onPrint,
  onExportTxt,
  onExportJson,
  t,
}) {
  const doneCount = checklist.filter((item) => checkedDocIds.includes(item.id)).length;
  const percent = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0;

  return (
    <div className="cbrg-stack">
      <section className="cbrg-card" aria-labelledby="cbrg-doc-heading">
        <div className="cbrg-card__head">
          <div>
            <h2 id="cbrg-doc-heading">Tailored Document Preparation Checklist</h2>
            <p className="cbrg-muted">
              No file uploads required. Track readiness locally before visiting the
              official counter or portal.
            </p>
          </div>
          <span className="cbrg-progress-label" aria-live="polite">
            {doneCount} of {checklist.length} ({percent}%)
          </span>
        </div>

        <progress
          className="cbrg-progress"
          value={doneCount}
          max={Math.max(checklist.length, 1)}
          aria-label="Document preparation progress"
        />

        {checklist.length === 0 ? (
          <EmptyState
            compact
            title="No checklist items for this combination"
            message="Adjust the jurisdiction or record type in the Guided Flow tab."
          />
        ) : (
          <ul className="cbrg-checklist">
            {checklist.map((item) => {
              const checked = checkedDocIds.includes(item.id);
              return (
                <li key={item.id} className="cbrg-checklist__item">
                  <label className="cbrg-checklabel">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleDoc(item.id)}
                    />
                    <span className={checked ? 'cbrg-checked-text' : ''}>
                      <strong>{item.label}</strong>
                      <small className="cbrg-muted cbrg-block">{item.privacyNote}</small>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="cbrg-card" aria-labelledby="cbrg-notes-heading">
        <h2 id="cbrg-notes-heading">Optional Private Preparation Notes</h2>
        <p className="cbrg-notice cbrg-notice--privacy">{GUIDE_META.privacyNotice}</p>

        <div className="cbrg-field">
          <label htmlFor="cbrg-facility-label">
            Public facility label (non-personal, e.g., Municipal Zone B Crematorium)
          </label>
          <input
            id="cbrg-facility-label"
            type="text"
            maxLength={120}
            value={draft.facilityLabel}
            onChange={(e) => onDraftChange('facilityLabel', e.target.value)}
            placeholder="Example: Ward 12 Municipal Cremation Ground"
          />
        </div>

        <div className="cbrg-field">
          <label htmlFor="cbrg-notes">
            Questions to ask the authority (do NOT enter personal identifiers)
          </label>
          <textarea
            id="cbrg-notes"
            rows={4}
            maxLength={500}
            value={draft.notes}
            onChange={(e) => onDraftChange('notes', e.target.value)}
            placeholder="Example: Ask whether pre-2015 register is in the zonal archive and confirm the published extract fee."
          />
          <small className="cbrg-muted">{draft.notes.length}/500 characters</small>
        </div>

        {(draftValidation.errors.length > 0 ||
          draftValidation.sensitiveIssues.length > 0) && (
          <div className="cbrg-alert cbrg-alert--warning" role="alert">
            <strong>Privacy check — please review before saving or exporting:</strong>
            <ul>
              {draftValidation.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
              {draftValidation.sensitiveIssues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          </div>
        )}

        <label className="cbrg-consent">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => onConsentChange(e.target.checked)}
          />
          <span>
            <strong>{t.consentLabel}</strong>
            <small className="cbrg-muted cbrg-block">{t.consentHint}</small>
          </span>
        </label>

        <div className="cbrg-actions">
          <button
            type="button"
            className="cbrg-btn cbrg-btn--primary"
            onClick={onSaveDraft}
            disabled={!consentGiven}
          >
            Save Redacted Draft Locally
          </button>
          <button type="button" className="cbrg-btn" onClick={onExportTxt}>
            {t.exportTxtBtn}
          </button>
          <button type="button" className="cbrg-btn" onClick={onExportJson}>
            {t.exportJsonBtn}
          </button>
          <button type="button" className="cbrg-btn" onClick={onPrint}>
            {t.printBtn}
          </button>
          <button
            type="button"
            className="cbrg-btn cbrg-btn--danger"
            onClick={onClearDraft}
          >
            {t.clearDataBtn}
          </button>
        </div>

        {storageMessage && (
          <p className="cbrg-status-msg" role="status" aria-live="polite">
            {storageMessage}
          </p>
        )}
      </section>
    </div>
  );
}

export function StagesAndStatusPanel({ stages }) {
  return (
    <div className="cbrg-stack">
      <section className="cbrg-card" aria-labelledby="cbrg-stages-heading">
        <h2 id="cbrg-stages-heading">Process Stages (General Official Workflow)</h2>
        <p className="cbrg-muted">
          Exact steps, office counters, and timelines vary by state and local body.
          Civic Help Setu does not process or approve any stage.
        </p>
        <ol className="cbrg-stage-list">
          {stages.map((stage) => (
            <li key={stage.id} className="cbrg-stage-item">
              <div className="cbrg-stage-num" aria-hidden="true">
                {stage.order}
              </div>
              <div className="cbrg-stage-body">
                <h3>{stage.title}</h3>
                <p>{stage.description}</p>
                <p className="cbrg-muted">
                  <strong>Typical official statuses:</strong>{' '}
                  {stage.officialStatuses.join(' • ')}
                </p>
                <ProvenanceBox provenance={stage.provenance} />
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="cbrg-card" aria-labelledby="cbrg-status-explainer-heading">
        <h2 id="cbrg-status-explainer-heading">Common Status Explanations</h2>
        <div className="cbrg-grid cbrg-grid--2">
          {STATUS_EXPLANATIONS.map((entry) => (
            <article key={entry.code} className="cbrg-subcard">
              <div className="cbrg-subcard__head">
                <span className="cbrg-badge cbrg-badge--info">{entry.badge}</span>
                <h3>{entry.label}</h3>
              </div>
              <p>{entry.meaning}</p>
              <p className="cbrg-muted">
                <strong>Suggested next step:</strong> {entry.nextAction}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function EscalationPanel({ routes, notEmergencyNote }) {
  return (
    <div className="cbrg-stack">
      <div className="cbrg-alert cbrg-alert--warning" role="note">
        <strong>Safe Escalation & Scope Limit:</strong> {notEmergencyNote} Always
        keep sensitive personal IDs out of public complaints and verify that the
        target URL ends with an official government domain (such as <code>.gov.in</code>{' '}
        or <code>.nic.in</code>).
      </div>

      <section className="cbrg-card" aria-labelledby="cbrg-escalation-heading">
        <h2 id="cbrg-escalation-heading">Tiered Escalation Ladder</h2>
        <ol className="cbrg-escalation-list">
          {routes.map((route) => (
            <li key={route.level} className="cbrg-subcard">
              <div className="cbrg-subcard__head">
                <span className="cbrg-badge cbrg-badge--tier">
                  Level {route.level} • {route.tier.replace('_', ' ')}
                </span>
                <h3>{route.title}</h3>
              </div>
              <p>
                <strong>When to use:</strong> {route.whenToUse}
              </p>
              <p>
                <strong>What to request:</strong> {route.whatToAsk}
              </p>
              {route.note && <p className="cbrg-muted">{route.note}</p>}
              <ProvenanceBox provenance={route.provenance} />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function SourcesPanel({
  sources,
  dataHealth,
  viewState,
  onResetState,
}) {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');

  if (viewState === 'loading') {
    return (
      <LoadingState
        title="Loading official sources"
        message="Checking catalogued source metadata and freshness dates..."
      />
    );
  }

  if (viewState === 'error') {
    return (
      <ErrorState
        title="Unable to display source directory"
        errorCode="SOURCE_STATE_DEMO"
        message="Simulated error state for verification. In normal use, retry or open the National Portal of India directory directly."
        onRetry={onResetState}
        retryLabel="Return to ready state"
      />
    );
  }

  const filtered = filterSources(sources, {
    query,
    tier,
    status: statusFilter,
    dataKind: kindFilter,
  });

  return (
    <div className="cbrg-stack">
      <section className="cbrg-card" aria-labelledby="cbrg-health-heading">
        <h2 id="cbrg-health-heading">Source Freshness & Data-Quality Summary</h2>
        <div className="cbrg-health-grid">
          <div className="cbrg-health-pill">
            <strong>{dataHealth.officialCount}</strong> Official refs
          </div>
          <div className="cbrg-health-pill">
            <strong>{dataHealth.demoCount}</strong> Illustrative demos
          </div>
          <div className="cbrg-health-pill cbrg-badge--verified">
            <strong>{dataHealth.verified}</strong> [VERIFIED]
          </div>
          <div className="cbrg-health-pill cbrg-badge--outdated">
            <strong>{dataHealth.outdated}</strong> [OUTDATED]
          </div>
          <div className="cbrg-health-pill cbrg-badge--conflicting">
            <strong>{dataHealth.conflicting}</strong> [CONFLICT]
          </div>
          <div className="cbrg-health-pill cbrg-badge--unavailable">
            <strong>{dataHealth.unavailable}</strong> [UNAVAILABLE]
          </div>
          <div className="cbrg-health-pill cbrg-badge--incomplete">
            <strong>{dataHealth.incomplete}</strong> [INCOMPLETE]
          </div>
        </div>

        <div className="cbrg-filter-bar">
          <div className="cbrg-field">
            <label htmlFor="cbrg-source-query">Search sources</label>
            <input
              id="cbrg-source-query"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Authority, state, act, or keyword..."
            />
          </div>
          <div className="cbrg-field">
            <label htmlFor="cbrg-source-tier">Jurisdiction tier</label>
            <select
              id="cbrg-source-tier"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
            >
              <option value="all">All tiers</option>
              {JURISDICTION_TIERS.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.label}
                </option>
              ))}
            </select>
          </div>
          <div className="cbrg-field">
            <label htmlFor="cbrg-source-status">Freshness / quality</label>
            <select
              id="cbrg-source-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All states</option>
              <option value="verified">[VERIFIED]</option>
              <option value="outdated">[OUTDATED]</option>
              <option value="conflicting">[CONFLICT]</option>
              <option value="unavailable">[UNAVAILABLE]</option>
              <option value="incomplete">[INCOMPLETE]</option>
            </select>
          </div>
          <div className="cbrg-field">
            <label htmlFor="cbrg-source-kind">Record kind</label>
            <select
              id="cbrg-source-kind"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
            >
              <option value="all">All entries</option>
              <option value="official_reference">Official references only</option>
              <option value="illustrative_demo">Illustrative demos only</option>
            </select>
          </div>
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching source entries"
          message="No official references or sample entries match your current filters."
          actionLabel="Clear filters"
          onAction={() => {
            setQuery('');
            setTier('all');
            setStatusFilter('all');
            setKindFilter('all');
          }}
        />
      ) : (
        <div className="cbrg-grid cbrg-grid--2">
          {filtered.map((src) => {
            const safeUrl = safeHttpUrl(src.sourceUrl);
            return (
              <article key={src.id} className="cbrg-card cbrg-source-card">
                <div className="cbrg-subcard__head">
                  <span
                    className={`cbrg-badge cbrg-badge--${src.evaluated.status}`}
                  >
                    {src.evaluated.badge}
                  </span>
                  {src.dataKind === 'illustrative_demo' && (
                    <span className="cbrg-badge cbrg-badge--demo">
                      [DEMO SAMPLE]
                    </span>
                  )}
                </div>
                <h3>{src.title}</h3>
                <p>{src.summary}</p>
                <dl className="cbrg-dl">
                  <div>
                    <dt>Authority</dt>
                    <dd>{src.authority}</dd>
                  </div>
                  <div>
                    <dt>Geography</dt>
                    <dd>{src.geography}</dd>
                  </div>
                  <div>
                    <dt>Tier</dt>
                    <dd>{src.tier.replace('_', ' ')}</dd>
                  </div>
                  <div>
                    <dt>Rule version</dt>
                    <dd>{src.ruleVersion}</dd>
                  </div>
                  <div>
                    <dt>Last verified</dt>
                    <dd>{src.lastVerifiedAt}</dd>
                  </div>
                </dl>
                {safeUrl && (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cbrg-source-link"
                  >
                    Open official source
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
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
    const draft = buildCorrectionReportDraft({
      issueType,
      geography,
      officialUrl,
      summary,
    });
    setResult(draft);
  };

  return (
    <section className="cbrg-card" aria-labelledby="cbrg-correction-heading">
      <h2 id="cbrg-correction-heading">Report an Outdated or Incorrect Source</h2>
      <p className="cbrg-muted">
        Help keep this civic guide accurate. This form builds a redacted local
        correction draft for you to review — it does NOT submit personal data to
        any server or government agency.
      </p>

      <form className="cbrg-form" onSubmit={handleSubmit} noValidate>
        <div className="cbrg-field">
          <label htmlFor="cbrg-corr-type">Issue type</label>
          <select
            id="cbrg-corr-type"
            value={issueType}
            onChange={(e) => setIssueType(e.target.value)}
          >
            {CORRECTION_ISSUE_TYPES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="cbrg-field">
          <label htmlFor="cbrg-corr-geo">State / district / local body</label>
          <input
            id="cbrg-corr-geo"
            type="text"
            maxLength={120}
            value={geography}
            onChange={(e) => setGeography(e.target.value)}
            placeholder="Example: Municipal Corporation ward area, Karnataka"
            aria-invalid={Boolean(result?.errors?.geography)}
          />
          {result?.errors?.geography && (
            <span className="cbrg-error-text" role="alert">
              {result.errors.geography}
            </span>
          )}
        </div>

        <div className="cbrg-field">
          <label htmlFor="cbrg-corr-url">
            Official HTTPS source URL (optional, .gov.in / .nic.in)
          </label>
          <input
            id="cbrg-corr-url"
            type="url"
            maxLength={240}
            value={officialUrl}
            onChange={(e) => setOfficialUrl(e.target.value)}
            placeholder="https://example.gov.in/"
            aria-invalid={Boolean(result?.errors?.officialUrl)}
          />
          {result?.errors?.officialUrl && (
            <span className="cbrg-error-text" role="alert">
              {result.errors.officialUrl}
            </span>
          )}
        </div>

        <div className="cbrg-field">
          <label htmlFor="cbrg-corr-summary">
            What should be corrected? (do NOT include personal or family data)
          </label>
          <textarea
            id="cbrg-corr-summary"
            rows={4}
            maxLength={600}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe the broken link, changed authority, or outdated rule version..."
            aria-invalid={Boolean(result?.errors?.summary)}
          />
          {result?.errors?.summary && (
            <span className="cbrg-error-text" role="alert">
              {result.errors.summary}
            </span>
          )}
        </div>

        <button type="submit" className="cbrg-btn cbrg-btn--primary">
          Prepare Redacted Correction Draft
        </button>
      </form>

      {result && result.sensitiveIssues?.length > 0 && (
        <div className="cbrg-alert cbrg-alert--warning" role="alert">
          <strong>Sensitive details detected & redacted in preview:</strong>
          <ul>
            {result.sensitiveIssues.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      {result?.ok && result.payload && (
        <div className="cbrg-draft-preview" role="status" aria-live="polite">
          <h3>Local Correction Draft Ready (Not Sent)</h3>
          <pre>{JSON.stringify(result.payload, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="cbrg-card" aria-labelledby="cbrg-glossary-heading">
      <h2 id="cbrg-glossary-heading">Plain-Language Glossary</h2>
      <dl className="cbrg-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="cbrg-subcard">
            <dt>{item.term}</dt>
            <dd>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
