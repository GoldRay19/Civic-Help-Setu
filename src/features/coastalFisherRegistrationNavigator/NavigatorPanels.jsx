import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ILLUSTRATIVE_EDGE_CASES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import { getSafeSourceHref } from './privacy.js';
import { CORRECTION_ISSUE_TYPES } from './schema.js';
import { CIVIC_GLOSSARY } from './translations.js';

function FreshnessBadge({ freshness }) {
  const tier = freshness?.tier || 'unknown';
  const cls =
    tier === 'fresh'
      ? 'cfn-badge cfn-badge--fresh'
      : tier === 'aging'
        ? 'cfn-badge cfn-badge--aging'
        : 'cfn-badge cfn-badge--stale';
  return <span className={cls}>{freshness?.label || 'Verification date unavailable'}</span>;
}

export function RouteAndRulesPanel({ guide, copy }) {
  return (
    <div>
      {guide.warnings.length > 0 && (
        <div className="cfn-banner cfn-banner--warning" role="note">
          <strong>Important Verification Notes</strong>
          <ul className="cfn-steps">
            {guide.warnings.map((warning, idx) => (
              <li key={idx}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="cfn-grid-2">
        <section className="cfn-card" aria-labelledby="cfn-authority-heading">
          <h2 id="cfn-authority-heading" className="cfn-section-title">
            4-Tier Authority Ladder ({guide.state.name})
          </h2>
          <p className="cfn-meta-text">
            Jurisdiction scope: {guide.state.type}
            {guide.districtLabel ? ` — ${guide.districtLabel}` : ''}
          </p>
          <ul className="cfn-list" style={{ marginTop: '0.75rem' }}>
            {guide.authorityLadder.map((step) => (
              <li key={step.tier} className="cfn-item">
                <span className="cfn-badge cfn-badge--core">{step.label}</span>
                <p className="cfn-item-title">{step.body}</p>
                <p className="cfn-meta-text">{step.role}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="cfn-card" aria-labelledby="cfn-track-heading">
          <h2 id="cfn-track-heading" className="cfn-section-title">
            {guide.track.label}
          </h2>
          <p style={{ margin: '0 0 0.65rem' }}>{guide.track.shortDesc}</p>

          <div className="cfn-item" style={{ marginBottom: '0.7rem' }}>
            <p className="cfn-item-title">Fees &amp; Charges</p>
            <p className="cfn-meta-text">{guide.track.feeSummary}</p>
            <p className="cfn-meta-text" style={{ marginTop: '0.35rem' }}>
              <strong>State fee status:</strong> {guide.state.stateFeeNote}
            </p>
          </div>

          <div className="cfn-item" style={{ marginBottom: '0.7rem' }}>
            <p className="cfn-item-title">Deadlines &amp; Windows</p>
            <p className="cfn-meta-text">{guide.track.deadlineSummary}</p>
          </div>

          <h3 style={{ fontSize: '0.98rem', margin: '0.75rem 0 0.35rem' }}>
            Clear Follow-Up Steps
          </h3>
          <ol className="cfn-steps">
            {guide.track.followUpSteps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>

          <div className="cfn-item" style={{ marginTop: '0.85rem' }}>
            <p className="cfn-item-title">Grievance Routing Note</p>
            <p className="cfn-meta-text">{guide.state.grievanceNote}</p>
          </div>
        </section>
      </div>

      <section className="cfn-card" aria-labelledby="cfn-portals-heading">
        <h2 id="cfn-portals-heading" className="cfn-section-title">
          Linked Official Sources for This Selection
        </h2>
        <ul className="cfn-list">
          {guide.relevantSources.map((src) => {
            const href = getSafeSourceHref(src.sourceUrl);
            return (
              <li key={src.id} className="cfn-item">
                <div>
                  <FreshnessBadge freshness={src.freshness} />
                  <span className="cfn-badge cfn-badge--core">{src.tier}</span>
                </div>
                <p className="cfn-item-title">{src.title}</p>
                <p className="cfn-meta-text">
                  Authority: {src.authority} | Jurisdiction: {src.geography} | Last verified:{' '}
                  {src.lastVerifiedDate || 'Unknown'}
                </p>
                <p className="cfn-meta-text">{src.notes}</p>
                {href && (
                  <p style={{ margin: '0.35rem 0 0' }}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cfn-link"
                    >
                      Open official portal ({href})
                    </a>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="cfn-card" aria-labelledby="cfn-glossary-heading">
        <h2 id="cfn-glossary-heading" className="cfn-section-title">
          {copy.glossaryTitle}
        </h2>
        <div className="cfn-grid-2">
          {CIVIC_GLOSSARY.map((item) => (
            <div key={item.term} className="cfn-item">
              <p className="cfn-item-title">{item.term}</p>
              <p className="cfn-meta-text">{item.meaning}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function DocumentChecklistPanel({
  guide,
  checkedDocIds,
  onToggleDoc,
  onCopySummary,
  onExportCsv,
  printableSummary,
  csvPreview,
  copy,
}) {
  const checkedSet = new Set(checkedDocIds);
  const completedCount = guide.checklist.filter((doc) => checkedSet.has(doc.id)).length;

  return (
    <section className="cfn-card" aria-labelledby="cfn-docs-heading">
      <h2 id="cfn-docs-heading" className="cfn-section-title">
        Evidence &amp; Document Checklist ({completedCount}/{guide.checklist.length} prepared)
      </h2>
      <p className="cfn-meta-text" style={{ marginBottom: '0.75rem' }}>
        Tailored for <strong>{guide.state.name}</strong> · <strong>{guide.track.label}</strong> ·{' '}
        <strong>{guide.vessel.label}</strong>. {guide.vessel.docHint}
      </p>

      {guide.checklist.length === 0 ? (
        <EmptyState
          title="No checklist items match this combination"
          message="Choose another workflow track or vessel category to view document preparation guidance."
          compact
        />
      ) : (
        <ul className="cfn-list">
          {guide.checklist.map((doc) => {
            const href = doc.source ? getSafeSourceHref(doc.source.sourceUrl) : '';
            const isChecked = checkedSet.has(doc.id);
            return (
              <li key={doc.id} className="cfn-item">
                <label className="cfn-checklist-row" htmlFor={`cfn-doc-${doc.id}`}>
                  <input
                    id={`cfn-doc-${doc.id}`}
                    type="checkbox"
                    className="cfn-checkbox"
                    checked={isChecked}
                    onChange={() => onToggleDoc(doc.id)}
                  />
                  <div>
                    <span className="cfn-badge cfn-badge--core">
                      {doc.required ? 'Core' : 'Situational'}
                    </span>
                    <p className="cfn-item-title">{doc.title}</p>
                    <p className="cfn-meta-text">{doc.note}</p>
                    {href && (
                      <p style={{ margin: '0.3rem 0 0' }}>
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cfn-link"
                        >
                          Source: {doc.source.authority} (Verified:{' '}
                          {doc.source.lastVerifiedDate || 'Unknown'})
                        </a>
                      </p>
                    )}
                  </div>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <div className="cfn-actions">
        <button type="button" className="cfn-btn cfn-btn--primary" onClick={onCopySummary}>
          {copy.printBtn}
        </button>
        <button type="button" className="cfn-btn" onClick={onExportCsv}>
          {copy.exportCsvBtn}
        </button>
      </div>

      <div style={{ marginTop: '0.9rem' }}>
        <p className="cfn-item-title">Printable Summary Preview (Redacted, Local Only)</p>
        <pre className="cfn-preview-box" tabIndex={0}>
          {printableSummary}
        </pre>
      </div>

      {csvPreview && (
        <div style={{ marginTop: '0.9rem' }}>
          <p className="cfn-item-title">Checklist CSV Output (Formula-Safe)</p>
          <pre className="cfn-preview-box" tabIndex={0}>
            {csvPreview}
          </pre>
        </div>
      )}
    </section>
  );
}

export function WelfareAndBanPanel({ guide }) {
  return (
    <div className="cfn-grid-2">
      <section className="cfn-card" aria-labelledby="cfn-ban-heading">
        <h2 id="cfn-ban-heading" className="cfn-section-title">
          Seasonal Fishing Ban Reference ({guide.state.name})
        </h2>
        <div className="cfn-item" style={{ marginBottom: '0.75rem' }}>
          <span className="cfn-badge cfn-badge--core">{guide.banWindow.durationDays} days (EEZ)</span>
          <p className="cfn-item-title">{guide.banWindow.label}</p>
          <p style={{ margin: '0.35rem 0', fontWeight: 600 }}>{guide.banWindow.dates}</p>
          <p className="cfn-meta-text">{guide.banWindow.exemption}</p>
        </div>

        <div className="cfn-item" style={{ marginBottom: '0.75rem' }}>
          <p className="cfn-item-title">Impact for: {guide.vessel.label}</p>
          <p className="cfn-meta-text">{guide.vessel.banNote}</p>
        </div>

        <div className="cfn-banner cfn-banner--warning" role="note">
          <strong>Territorial Waters (12 NM) Caveat</strong>
          {guide.banWindow.territorialCaveat}
        </div>
      </section>

      <section className="cfn-card" aria-labelledby="cfn-welfare-heading">
        <h2 id="cfn-welfare-heading" className="cfn-section-title">
          Welfare &amp; Livelihood Support Pathways
        </h2>
        <ul className="cfn-list">
          <li className="cfn-item">
            <span className="cfn-badge cfn-badge--core">Central Framework</span>
            <p className="cfn-item-title">PMMSY Livelihood &amp; Nutritional Support (Saving-cum-Relief)</p>
            <p className="cfn-meta-text">
              Supports eligible active traditional fisher families during the annual fishing ban /
              lean period through combined central and state assistance. Exact rupee amounts and
              enrolment windows vary by year and State/UT — verify directly on{' '}
              <a
                href="https://dof.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="cfn-link"
              >
                dof.gov.in
              </a>{' '}
              and your State Fisheries portal.
            </p>
          </li>
          <li className="cfn-item">
            <span className="cfn-badge cfn-badge--core">Insurance</span>
            <p className="cfn-item-title">Group Accident Insurance for Fishers (PMMSY / NFDB)</p>
            <p className="cfn-meta-text">
              Check current coverage, nomination rules, and claim timelines directly with NFDB (
              <a
                href="https://nfdb.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="cfn-link"
              >
                nfdb.gov.in
              </a>
              ) and your District Fisheries Officer.
            </p>
          </li>
          <li className="cfn-item">
            <span className="cfn-badge cfn-badge--missing">No Live Status</span>
            <p className="cfn-item-title">DBT Payment &amp; Application Tracking</p>
            <p className="cfn-meta-text">
              This platform does NOT connect to NFDP, ReALCRaft, or treasury payment APIs. Never
              enter bank account numbers, Aadhaar numbers, or OTPs here.
            </p>
          </li>
        </ul>
      </section>
    </div>
  );
}

export function SourcesAndQualityPanel({
  catalogHealth,
  filteredSources,
  sourceQuery,
  onSourceQueryChange,
  tierFilter,
  onTierFilterChange,
  freshnessFilter,
  onFreshnessFilterChange,
  referenceDate,
}) {
  return (
    <div>
      <section className="cfn-card" aria-labelledby="cfn-health-heading">
        <h2 id="cfn-health-heading" className="cfn-section-title">
          Official Source Catalog Health (UTC Reference: {referenceDate})
        </h2>
        <div className="cfn-stat-grid">
          <div className="cfn-stat-box">
            <div className="cfn-stat-value">{catalogHealth.total}</div>
            <div className="cfn-stat-label">Verified Official Sources</div>
          </div>
          <div className="cfn-stat-box">
            <div className="cfn-stat-value">{catalogHealth.fresh}</div>
            <div className="cfn-stat-label">Fresh (0–90d)</div>
          </div>
          <div className="cfn-stat-box">
            <div className="cfn-stat-value">{catalogHealth.aging}</div>
            <div className="cfn-stat-label">Aging (91–180d)</div>
          </div>
          <div className="cfn-stat-box">
            <div className="cfn-stat-value">{catalogHealth.stale + catalogHealth.unknown}</div>
            <div className="cfn-stat-label">Stale / Unknown</div>
          </div>
        </div>

        <div className="cfn-controls-grid" style={{ marginBottom: '0.9rem' }}>
          <div className="cfn-field">
            <label htmlFor="cfn-src-search" className="cfn-label">
              Filter official sources
            </label>
            <input
              id="cfn-src-search"
              type="search"
              className="cfn-input"
              placeholder="Search state, portal, or authority..."
              value={sourceQuery}
              onChange={(e) => onSourceQueryChange(e.target.value)}
            />
          </div>
          <div className="cfn-field">
            <label htmlFor="cfn-src-tier" className="cfn-label">
              Authority tier
            </label>
            <select
              id="cfn-src-tier"
              className="cfn-select"
              value={tierFilter}
              onChange={(e) => onTierFilterChange(e.target.value)}
            >
              <option value="all">All tiers</option>
              <option value="central">Central</option>
              <option value="state">State / UT</option>
            </select>
          </div>
          <div className="cfn-field">
            <label htmlFor="cfn-src-fresh" className="cfn-label">
              Freshness tier
            </label>
            <select
              id="cfn-src-fresh"
              className="cfn-select"
              value={freshnessFilter}
              onChange={(e) => onFreshnessFilterChange(e.target.value)}
            >
              <option value="all">All freshness levels</option>
              <option value="fresh">Fresh (0–90d)</option>
              <option value="aging">Aging (91–180d)</option>
              <option value="stale">Stale (&gt;180d)</option>
              <option value="unknown">Unknown</option>
            </select>
          </div>
        </div>

        {filteredSources.length === 0 ? (
          <EmptyState
            title="No matching official sources"
            message="Adjust or clear your search and filter selections to view verified department sources."
            actionLabel="Reset Filters"
            onAction={() => {
              onSourceQueryChange('');
              onTierFilterChange('all');
              onFreshnessFilterChange('all');
            }}
            compact
          />
        ) : (
          <ul className="cfn-list">
            {filteredSources.map((src) => {
              const href = getSafeSourceHref(src.sourceUrl);
              return (
                <li key={src.id} className="cfn-item">
                  <div>
                    <FreshnessBadge freshness={src.freshness} />
                    <span className="cfn-badge cfn-badge--core">{src.tier}</span>
                  </div>
                  <p className="cfn-item-title">{src.title}</p>
                  <p className="cfn-meta-text">
                    {src.authority} · {src.geography} · Rule version: {src.ruleVersion} · Verified:{' '}
                    {src.lastVerifiedDate || 'Unknown'}
                  </p>
                  <p className="cfn-meta-text">{src.notes}</p>
                  {href && (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cfn-link"
                    >
                      {href}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="cfn-card" aria-labelledby="cfn-edge-heading">
        <h2 id="cfn-edge-heading" className="cfn-section-title">
          How Missing, Conflicting, Expired &amp; Unavailable Data Are Handled (Illustrative Examples)
        </h2>
        <p className="cfn-meta-text" style={{ marginBottom: '0.75rem' }}>
          The items below are strictly separated <strong>illustrative examples</strong> showing
          data-quality states — they are not live notices or official records.
        </p>
        <ul className="cfn-list">
          {ILLUSTRATIVE_EDGE_CASES.map((item) => (
            <li key={item.id} className="cfn-item">
              <div>
                <span className="cfn-badge cfn-badge--demo">Illustrative Demo</span>
                <span className={`cfn-badge cfn-badge--${item.status}`}>{item.status}</span>
              </div>
              <p className="cfn-item-title">{item.title}</p>
              <p className="cfn-meta-text">{item.summary}</p>
              <p className="cfn-meta-text">
                <strong>Recommended action:</strong> {item.userAction}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function PrivateNotesPanel({
  draft,
  errors,
  feedback,
  caseLogs,
  onChange,
  onSubmit,
  onDelete,
  onClearAll,
  copy,
}) {
  return (
    <section className="cfn-card" aria-labelledby="cfn-tracker-heading">
      <h2 id="cfn-tracker-heading" className="cfn-section-title">
        Private Local Preparation Notes (On-Device Only)
      </h2>
      <div className="cfn-banner cfn-banner--info" role="note">
        <strong>Privacy Safeguard — Automatic Redaction Enabled</strong>
        Do not enter Aadhaar, PAN, bank account numbers, IFSC/UPI IDs, vessel registration numbers,
        NFDP IDs, phone numbers, OTPs, or personal names. Detected identifiers are automatically
        redacted before saving locally; reference codes retain only the last 4 characters.
      </div>

      <form onSubmit={onSubmit} noValidate>
        <div className="cfn-controls-grid">
          <div className="cfn-field">
            <label htmlFor="cfn-note-date" className="cfn-label">
              Date checked (YYYY-MM-DD)
            </label>
            <input
              id="cfn-note-date"
              type="date"
              className="cfn-input"
              value={draft.checkedDate}
              onChange={(e) => onChange('checkedDate', e.target.value)}
              aria-invalid={Boolean(errors.checkedDate)}
            />
            {errors.checkedDate && <span className="cfn-field-error">{errors.checkedDate}</span>}
          </div>

          <div className="cfn-field">
            <label htmlFor="cfn-note-ref" className="cfn-label">
              Optional reference code (stored masked)
            </label>
            <input
              id="cfn-note-ref"
              type="text"
              className="cfn-input"
              placeholder="e.g. ACK-2026-1234"
              value={draft.referenceCode}
              onChange={(e) => onChange('referenceCode', e.target.value)}
              aria-invalid={Boolean(errors.referenceCode)}
            />
            {errors.referenceCode && (
              <span className="cfn-field-error">{errors.referenceCode}</span>
            )}
          </div>
        </div>

        <div className="cfn-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="cfn-note-text" className="cfn-label">
            Non-personal preparation note
          </label>
          <textarea
            id="cfn-note-text"
            className="cfn-textarea"
            placeholder="e.g. Visited district office to check ban-period relief circular date; requested stamped receipt."
            value={draft.note}
            onChange={(e) => onChange('note', e.target.value)}
            aria-invalid={Boolean(errors.note)}
          />
          {errors.note && <span className="cfn-field-error">{errors.note}</span>}
        </div>

        <div className="cfn-actions">
          <button type="submit" className="cfn-btn cfn-btn--primary">
            Save Redacted Note Locally
          </button>
          <button type="button" className="cfn-btn cfn-btn--danger" onClick={onClearAll}>
            {copy.clearAllBtn}
          </button>
        </div>
      </form>

      {feedback && (
        <div
          className={`cfn-banner ${feedback.type === 'warning' ? 'cfn-banner--warning' : 'cfn-banner--success'}`}
          role="status"
          aria-live="polite"
        >
          <strong>{feedback.title}</strong>
          {feedback.message}
        </div>
      )}

      <div style={{ marginTop: '1rem' }}>
        <h3 style={{ fontSize: '1rem', margin: '0 0 0.5rem' }}>
          Saved Notes ({caseLogs.length})
        </h3>
        {caseLogs.length === 0 ? (
          <EmptyState
            title="No saved notes yet"
            message="Notes you save stay strictly in your browser storage and are never transmitted."
            compact
          />
        ) : (
          <ul className="cfn-list">
            {caseLogs.map((entry) => (
              <li key={entry.id} className="cfn-item">
                <p className="cfn-item-title">
                  {entry.stateId} · {entry.trackId} · {entry.checkedDate}
                </p>
                {entry.maskedReference && (
                  <p className="cfn-meta-text">Masked reference: {entry.maskedReference}</p>
                )}
                <p className="cfn-meta-text">{entry.redactedNote || '(Reference-only log)'}</p>
                <div className="cfn-actions">
                  <button
                    type="button"
                    className="cfn-btn cfn-btn--danger"
                    onClick={() => onDelete(entry.id)}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function CorrectionReportPanel({
  draft,
  errors,
  feedback,
  correctionDrafts,
  onChange,
  onSubmit,
}) {
  return (
    <section className="cfn-card" aria-labelledby="cfn-corr-heading">
      <h2 id="cfn-corr-heading" className="cfn-section-title">
        Draft a Source Correction Report (Local Only)
      </h2>
      <p className="cfn-meta-text" style={{ marginBottom: '0.75rem' }}>
        Found an outdated ban notice, broken official link, wrong fee note, or accessibility issue?
        Save a redacted draft below and submit it manually on the repository issue tracker for
        maintainer verification against official `.gov.in` sources.
      </p>

      <form onSubmit={onSubmit} noValidate>
        <div className="cfn-controls-grid">
          <div className="cfn-field">
            <label htmlFor="cfn-corr-source" className="cfn-label">
              Affected official source
            </label>
            <select
              id="cfn-corr-source"
              className="cfn-select"
              value={draft.sourceId}
              onChange={(e) => onChange('sourceId', e.target.value)}
              aria-invalid={Boolean(errors.sourceId)}
            >
              {OFFICIAL_SOURCES.map((src) => (
                <option key={src.id} value={src.id}>
                  {src.title}
                </option>
              ))}
            </select>
            {errors.sourceId && <span className="cfn-field-error">{errors.sourceId}</span>}
          </div>

          <div className="cfn-field">
            <label htmlFor="cfn-corr-type" className="cfn-label">
              Issue type
            </label>
            <select
              id="cfn-corr-type"
              className="cfn-select"
              value={draft.issueType}
              onChange={(e) => onChange('issueType', e.target.value)}
              aria-invalid={Boolean(errors.issueType)}
            >
              {CORRECTION_ISSUE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
            {errors.issueType && <span className="cfn-field-error">{errors.issueType}</span>}
          </div>
        </div>

        <div className="cfn-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="cfn-corr-url" className="cfn-label">
            Official HTTPS evidence URL (optional)
          </label>
          <input
            id="cfn-corr-url"
            type="url"
            className="cfn-input"
            placeholder="https://dof.gov.in/..."
            value={draft.evidenceUrl}
            onChange={(e) => onChange('evidenceUrl', e.target.value)}
            aria-invalid={Boolean(errors.evidenceUrl)}
          />
          {errors.evidenceUrl && <span className="cfn-field-error">{errors.evidenceUrl}</span>}
        </div>

        <div className="cfn-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="cfn-corr-desc" className="cfn-label">
            Description (no personal data)
          </label>
          <textarea
            id="cfn-corr-desc"
            className="cfn-textarea"
            placeholder="Explain what changed, which circular replaced it, or what link is broken..."
            value={draft.description}
            onChange={(e) => onChange('description', e.target.value)}
            aria-invalid={Boolean(errors.description)}
          />
          {errors.description && <span className="cfn-field-error">{errors.description}</span>}
        </div>

        <div className="cfn-actions">
          <button type="submit" className="cfn-btn cfn-btn--primary">
            Save Correction Draft Locally
          </button>
        </div>
      </form>

      {feedback && (
        <div className="cfn-banner cfn-banner--success" role="status" aria-live="polite">
          <strong>{feedback.title}</strong>
          {feedback.message}
        </div>
      )}

      {correctionDrafts.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <h3 style={{ fontSize: '1rem', margin: '0 0 0.5rem' }}>
            Saved Correction Drafts ({correctionDrafts.length})
          </h3>
          <ul className="cfn-list">
            {correctionDrafts.map((item) => (
              <li key={item.id} className="cfn-item">
                <span className="cfn-badge cfn-badge--core">{item.issueType.replace(/_/g, ' ')}</span>
                <p className="cfn-item-title">Source ID: {item.sourceId}</p>
                <p className="cfn-meta-text">{item.description}</p>
                {item.evidenceUrl && (
                  <p className="cfn-meta-text">Evidence URL: {item.evidenceUrl}</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
