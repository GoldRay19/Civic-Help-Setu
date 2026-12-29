import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  GLOSSARY,
  RELEASE_HISTORY,
  SAFE_PRACTICES,
} from './catalog.js';
import {
  buildRedactedExportSummary,
  computeChecklistProgress,
  filterSources,
} from './engine.js';
import { sanitizeHelplineHref } from './privacy.js';
import { DATA_STATUSES, DATA_STATUS_META, SOURCE_CATEGORIES } from './schema.js';

function StatusBadge({ status }) {
  const meta = DATA_STATUS_META[status] || DATA_STATUS_META.missing;
  return (
    <span className={`cp-status-badge cp-status-badge--${meta.tone}`} title={meta.description}>
      [{meta.label}]
    </span>
  );
}

export function RoutePlanSummary({ plan }) {
  if (!plan || !plan.ok) {
    return (
      <EmptyState
        title="No routing plan generated yet"
        message="Choose a situation, urgency level, broad reporter role, and State / UT to view verified official next steps."
        compact
      />
    );
  }

  return (
    <section className="cp-plan" aria-live="polite" aria-labelledby="cp-plan-heading">
      <div className="cp-plan__header">
        <span className={`cp-priority-pill cp-priority-pill--${plan.priorityBand.toLowerCase()}`}>
          {plan.priorityBand.replaceAll('_', ' ')}
        </span>
        <h3 id="cp-plan-heading" className="cp-plan__title">{plan.headline}</h3>
        <p className="cp-plan__meta">
          Jurisdiction: <strong>{plan.stateProfile.label}</strong> · Generated on{' '}
          <span>{plan.generatedOn}</span> (no live backend integration)
        </p>
      </div>

      <div className="cp-role-note" role="note">
        <strong>Role guidance:</strong> {plan.roleNote}
      </div>

      {plan.transparencyFlags.length > 0 && (
        <div className="cp-caveat-box" role="status">
          <div className="cp-caveat-box__head">
            <AlertTriangle size={18} aria-hidden="true" />
            <strong>Transparent data-limit disclosures for this pathway</strong>
          </div>
          <ul className="cp-caveat-box__list">
            {plan.transparencyFlags.map((flag) => (
              <li key={flag.id}>
                <StatusBadge status={flag.status} /> <strong>{flag.title}:</strong> {flag.caveat}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="cp-helpline-grid" aria-label="Matched emergency helplines">
        {plan.immediateHelplines.map((line) => {
          const href = sanitizeHelplineHref(line.number);
          return (
            <div className="cp-helpline-card" key={line.number}>
              <div className="cp-helpline-card__num">{line.number}</div>
              <div className="cp-helpline-card__body">
                <strong>{line.label}</strong>
                <p>{line.note}</p>
              </div>
              {href && (
                <a className="cp-btn cp-btn--danger" href={href} aria-label={`Call ${line.number} — ${line.label}`}>
                  Call {line.number}
                </a>
              )}
            </div>
          );
        })}
      </div>

      <h4 className="cp-subheading">Step-by-step official actions</h4>
      <ol className="cp-steps">
        {plan.primaryActions.map((action) => (
          <li key={`${action.step}-${action.title}`} className="cp-step-card">
            <div className="cp-step-card__head">
              <span className="cp-step-card__num" aria-hidden="true">{action.step}</span>
              <div>
                <strong>{action.title}</strong>
                <span className="cp-step-card__channel">{action.channel}</span>
              </div>
              {action.source && <StatusBadge status={action.source.effectiveStatus} />}
            </div>
            <p>{action.detail}</p>
            {action.source && (
              <p className="cp-step-card__provenance">
                Source: {action.source.title} · Jurisdiction: {action.source.jurisdiction} · Last verified:{' '}
                {action.source.lastVerifiedDate || 'Unverified / pending'}
                {action.source.safeUrl && (
                  <>
                    {' · '}
                    <a href={action.source.safeUrl} target="_blank" rel="noopener noreferrer">
                      Open official portal <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  </>
                )}
              </p>
            )}
          </li>
        ))}
      </ol>

      <div className="cp-state-note">
        <h4>Local jurisdiction note ({plan.stateProfile.label})</h4>
        <p>{plan.stateProfile.localNote}</p>
        <p className="cp-muted">
          <strong>Known limitation:</strong> {plan.stateProfile.dataGapNote}
        </p>
      </div>
    </section>
  );
}

export function RulesPanel({ plan }) {
  if (!plan || !plan.ok) {
    return (
      <EmptyState
        title="Rules unavailable"
        message="Generate a routing plan first to inspect traceable statutory rules."
        compact
      />
    );
  }

  return (
    <section aria-labelledby="cp-rules-heading">
      <h2 id="cp-rules-heading" className="cp-section-title">
        Traceable eligibility, fee, deadline &amp; authority rules
      </h2>
      <p className="cp-section-lead">
        Every rule below references an official statute, directive, or portal with its jurisdiction, status, and last-verified date.
      </p>
      <div className="cp-card-grid">
        {plan.rules.map((rule) => (
          <article key={rule.id} className="cp-info-card">
            <div className="cp-info-card__head">
              <h3>{rule.topic}</h3>
              <StatusBadge status={rule.source?.effectiveStatus || 'missing'} />
            </div>
            <dl className="cp-dl">
              <div><dt>Eligibility</dt><dd>{rule.eligibility}</dd></div>
              <div><dt>Fee</dt><dd>{rule.fee}</dd></div>
              <div><dt>Deadline / Timing</dt><dd>{rule.deadline}</dd></div>
              <div><dt>Authority</dt><dd>{rule.authority}</dd></div>
              <div><dt>Jurisdiction</dt><dd>{rule.jurisdiction}</dd></div>
              <div><dt>Last verified</dt><dd>{rule.lastVerifiedDate || 'Unverified'}</dd></div>
            </dl>
            {rule.source?.safeUrl && (
              <a
                className="cp-inline-link"
                href={rule.source.safeUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Official source ({rule.source.authority}) <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export function ChecklistPanel({ plan, checkedMap, onToggleItem, onClearChecks }) {
  const [feedback, setFeedback] = useState(null);
  const progress = computeChecklistProgress(plan?.checklist || [], checkedMap);

  const exportSummary = useMemo(
    () => buildRedactedExportSummary(plan, checkedMap),
    [plan, checkedMap]
  );

  if (!plan || !plan.ok) {
    return (
      <EmptyState
        title="Checklist needs a situation"
        message="Choose a situation on the Route & Next Steps tab to load the matching non-identifying readiness checklist."
        compact
      />
    );
  }

  const handleCopyJson = async () => {
    if (!exportSummary) return;
    try {
      const json = JSON.stringify(exportSummary, null, 2);
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(json);
        setFeedback({ type: 'success', text: 'Redacted non-identifying JSON summary copied to clipboard.' });
      } else {
        setFeedback({ type: 'error', text: 'Clipboard is unavailable in this browser. Use Download JSON instead.' });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Could not copy to clipboard. Use Download JSON instead.' });
    }
  };

  const handleDownloadJson = () => {
    if (!exportSummary) return;
    try {
      const blob = new Blob([JSON.stringify(exportSummary, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `child-protection-checklist-${plan.stateProfile.id}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setFeedback({ type: 'success', text: 'Downloaded redacted JSON checklist summary (zero personal child data).' });
    } catch {
      setFeedback({ type: 'error', text: 'Unable to trigger file download in this browser.' });
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <section aria-labelledby="cp-checklist-heading">
      <h2 id="cp-checklist-heading" className="cp-section-title">
        Non-identifying document &amp; evidence readiness checklist
      </h2>
      <div className="cp-warning-inline" role="note">
        <ShieldAlert size={18} aria-hidden="true" />
        <span>
          <strong>Do NOT enter child details here.</strong> Use these checkboxes purely to track items you will hand directly to the police Investigating Officer, CWC, or official portal.
        </span>
      </div>

      <div className="cp-progress-wrap" aria-live="polite">
        <div className="cp-progress-label">
          <span>Readiness progress</span>
          <strong>{progress.completed} / {progress.total} ({progress.percent}%)</strong>
        </div>
        <div className="cp-progress-track" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Checklist completion">
          <div className="cp-progress-fill" style={{ width: `${progress.percent}%` }} />
        </div>
      </div>

      <ul className="cp-checklist">
        {plan.checklist.map((item) => {
          const checked = Boolean(checkedMap[item.id]);
          const inputId = `cp-chk-${item.id}`;
          return (
            <li key={item.id} className={`cp-checklist-item${checked ? ' is-checked' : ''}`}>
              <label htmlFor={inputId} className="cp-checklist-item__label">
                <input
                  id={inputId}
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleItem(item.id)}
                />
                <span>
                  <span className="cp-checklist-item__group">{item.group} · <em>{item.status}</em></span>
                  <strong>{item.label}</strong>
                  <small>{item.safetyNote}</small>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="cp-actions-row">
        <button type="button" className="cp-btn cp-btn--primary" onClick={handleCopyJson}>
          <ClipboardCopy size={16} aria-hidden="true" /> Copy Redacted JSON
        </button>
        <button type="button" className="cp-btn cp-btn--secondary" onClick={handleDownloadJson}>
          <Download size={16} aria-hidden="true" /> Download Redacted JSON
        </button>
        <button type="button" className="cp-btn cp-btn--secondary" onClick={handlePrint}>
          <Printer size={16} aria-hidden="true" /> Print Guide
        </button>
        <button type="button" className="cp-btn cp-btn--ghost" onClick={onClearChecks}>
          Uncheck All
        </button>
      </div>

      {feedback && (
        <div
          className={`cp-feedback cp-feedback--${feedback.type}`}
          role={feedback.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          {feedback.type === 'success' && <CheckCircle2 size={16} aria-hidden="true" />}
          <span>{feedback.text}</span>
        </div>
      )}
    </section>
  );
}

export function SourcesDirectoryPanel({ enrichedSources, isReloading = false, loadError = '', onReload }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const filtered = useMemo(
    () => filterSources(enrichedSources, { query, status: statusFilter, category: categoryFilter }),
    [enrichedSources, query, statusFilter, categoryFilter]
  );

  const resetFilters = () => {
    setQuery('');
    setStatusFilter('all');
    setCategoryFilter('all');
  };

  return (
    <section aria-labelledby="cp-sources-heading">
      <div className="cp-section-header-row">
        <div>
          <h2 id="cp-sources-heading" className="cp-section-title">Official sources &amp; transparency directory</h2>
          <p className="cp-section-lead">
            Records older than 180 days are automatically flagged <strong>[STALE]</strong>. Unverified URLs stay intentionally blank.
          </p>
        </div>
        {onReload && (
          <button type="button" className="cp-btn cp-btn--secondary" onClick={onReload} disabled={isReloading}>
            <RefreshCw size={15} aria-hidden="true" /> {isReloading ? 'Refreshing…' : 'Verify Snapshot'}
          </button>
        )}
      </div>

      <div className="cp-filters" role="search" aria-label="Filter official sources">
        <div className="cp-field">
          <label htmlFor="cp-source-search">
            <Search size={14} aria-hidden="true" /> Search authority, state, or helpline
          </label>
          <input
            id="cp-source-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., 1098, Mission Vatsalya, Kerala, cybercrime"
          />
        </div>
        <div className="cp-field">
          <label htmlFor="cp-source-status">Verification status</label>
          <select id="cp-source-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            {DATA_STATUSES.map((st) => (
              <option key={st} value={st}>{DATA_STATUS_META[st].label}</option>
            ))}
          </select>
        </div>
        <div className="cp-field">
          <label htmlFor="cp-source-category">Category</label>
          <select id="cp-source-category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="all">All categories</option>
            {SOURCE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat.replaceAll('_', ' ')}</option>
            ))}
          </select>
        </div>
      </div>

      {isReloading ? (
        <LoadingState title="Refreshing source snapshot" message="Auditing verification dates and HTTPS allowlist rules…" compact />
      ) : loadError ? (
        <ErrorState
          title="Could not refresh directory"
          message={loadError}
          onRetry={onReload}
          retryLabel="Retry snapshot check"
          compact
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching official sources"
          message="Try clearing your search or status filters to see all verified, stale, conflicting, expired, unavailable, and missing disclosures."
          actionLabel="Clear filters"
          onAction={resetFilters}
          compact
        />
      ) : (
        <>
          <p className="cp-result-count" role="status" aria-live="polite">
            Showing {filtered.length} of {enrichedSources.length} source record{enrichedSources.length === 1 ? '' : 's'}.
          </p>
          <div className="cp-card-grid">
            {filtered.map((source) => (
              <article key={source.id} className="cp-info-card">
                <div className="cp-info-card__head">
                  <h3>{source.title}</h3>
                  <StatusBadge status={source.effectiveStatus} />
                </div>
                <p>{source.summary}</p>
                <dl className="cp-dl">
                  <div><dt>Authority</dt><dd>{source.authority}</dd></div>
                  <div><dt>Jurisdiction</dt><dd>{source.jurisdiction}</dd></div>
                  <div><dt>Fee</dt><dd>{source.feeNote}</dd></div>
                  <div><dt>Helpline</dt><dd>{source.helpline || 'Not listed'}</dd></div>
                  <div>
                    <dt>Last verified</dt>
                    <dd>
                      {source.lastVerifiedDate
                        ? `${source.lastVerifiedDate}${source.ageDays !== null ? ` (${source.ageDays} days ago)` : ''}`
                        : 'Pending / unverified'}
                    </dd>
                  </div>
                </dl>
                {source.caveat && <p className="cp-muted"><strong>Caveat:</strong> {source.caveat}</p>}
                {source.safeUrl ? (
                  <a
                    className="cp-inline-link"
                    href={source.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Visit official link <ExternalLink size={14} aria-hidden="true" />
                  </a>
                ) : (
                  <p className="cp-muted"><em>No verified HTTPS .gov.in / .nic.in URL linked for this record.</em></p>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export function SafetyAndGlossaryPanel() {
  return (
    <section aria-labelledby="cp-safety-heading">
      <h2 id="cp-safety-heading" className="cp-section-title">Safety safeguards, privacy &amp; glossary</h2>

      <div className="cp-info-card cp-info-card--accent">
        <h3>Key safety &amp; anti-scam practices</h3>
        <ul className="cp-bullet-list">
          {SAFE_PRACTICES.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </div>

      <h3 className="cp-subheading">Plain-language glossary</h3>
      <div className="cp-card-grid">
        {GLOSSARY.map((entry) => (
          <article key={entry.term} className="cp-info-card">
            <h4>{entry.term}</h4>
            <p>{entry.meaning}</p>
          </article>
        ))}
      </div>

      <h3 className="cp-subheading">Release history &amp; update cadence</h3>
      <ul className="cp-bullet-list">
        {RELEASE_HISTORY.map((rel) => (
          <li key={rel.version}>
            <strong>v{rel.version}</strong> ({rel.date}): {rel.notes}
          </li>
        ))}
      </ul>
    </section>
  );
}
