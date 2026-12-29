/**
 * @file CitizenPanels.jsx
 * @description Citizen-facing workflow panels for Issue #7298:
 * - Source status badges & inline citations
 * - e-Shram vs Upstream Matrix
 * - Linked Scheme Discovery (with separate-enrolment disclaimer)
 * - Tailored Evidence Checklist & Redacted Brief Builder
 * - Escalation Ladder & Local Follow-Up Diary
 * - Filterable Official Sources Directory
 * - Citizen Gap / Outdated-Source Report Form
 * - Plain-Language Glossary
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  GLOSSARY_TERMS,
  HUB_META,
  PROFILE_VS_UPSTREAM_MATRIX,
  URGENT_HELPLINES,
  WORKER_CATEGORIES,
} from './catalog.js';
import {
  buildFollowUpEntry,
  buildRedactedPrepBrief,
  filterLinkedSchemes,
  validateAndBuildGapReport,
} from './engine.js';
import {
  VALID_FOLLOWUP_CHANNELS,
  VALID_FOLLOWUP_STATUSES,
  VALID_GAP_TYPES,
} from './schema.js';
import { STATUS_BADGES } from './translations.js';

export function SourceStatusBadge({ status = 'unavailable', language = 'en' }) {
  const meta = STATUS_BADGES[status] || STATUS_BADGES.unavailable;
  const label = language === 'hi' ? meta.hiLabel : meta.label;
  return (
    <span className={`iwe-badge ${meta.className}`}>
      <span aria-hidden="true">{meta.symbol}</span> {label}
    </span>
  );
}

export function InlineSourceCitation({ source, language = 'en' }) {
  if (!source) {
    return (
      <div className="iwe-citation">
        <SourceStatusBadge status="unavailable" language={language} />
        <span className="iwe-muted">Source record unavailable — do not guess official terms.</span>
      </div>
    );
  }
  return (
    <div className="iwe-citation">
      <SourceStatusBadge status={source.effectiveStatus} language={language} />
      <span className="iwe-citation__meta">
        <strong>{source.authority}</strong> · {source.jurisdiction} · Verified{' '}
        <time dateTime={source.lastVerifiedDate}>{source.lastVerifiedDate}</time>
        {source.expiresOn ? ` · Expires ${source.expiresOn}` : ''} · v{source.ruleVersion}
      </span>
      {source.safeUrl ? (
        <a
          className="iwe-link"
          href={source.safeUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Official portal ↗
        </a>
      ) : (
        <span className="iwe-muted">No verified direct URL available</span>
      )}
    </div>
  );
}

export function UpstreamMatrixPanel({ evaluatedSources, language = 'en' }) {
  const sourceMap = useMemo(
    () => new Map(evaluatedSources.map((s) => [s.id, s])),
    [evaluatedSources]
  );

  return (
    <section className="iwe-card" aria-labelledby="iwe-matrix-heading">
      <h2 id="iwe-matrix-heading">Where to Correct Each Field: e-Shram vs. Upstream Authorities</h2>
      <p className="iwe-lead">
        Many update failures happen because citizens edit only e-Shram while the underlying record lives inside UIDAI (Aadhaar), a bank’s NPCI DBT mapper, EPFO/ESIC, or a separate State Welfare Board.
      </p>
      <div className="iwe-table-wrap">
        <table className="iwe-table">
          <thead>
            <tr>
              <th scope="col">Profile Field / Record</th>
              <th scope="col">Where to Update</th>
              <th scope="col">Official Channel</th>
              <th scope="col">Key Dependency &amp; Caveat</th>
              <th scope="col">Source &amp; Status</th>
            </tr>
          </thead>
          <tbody>
            {PROFILE_VS_UPSTREAM_MATRIX.map((row) => {
              const src = sourceMap.get(row.sourceId);
              return (
                <tr key={row.id}>
                  <th scope="row">{row.field}</th>
                  <td><strong>{row.editLocation}</strong></td>
                  <td>{row.channel}</td>
                  <td>
                    <div>{row.dependency}</div>
                    <div className="iwe-muted">{row.caveat}</div>
                  </td>
                  <td>
                    <InlineSourceCitation source={src} language={language} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function BenefitDiscoveryPanel({
  workerCategoryId,
  evaluatedSources,
  language = 'en',
}) {
  const [filterWorker, setFilterWorker] = useState(workerCategoryId || 'all');
  const [searchQuery, setSearchQuery] = useState('');

  const schemes = useMemo(
    () =>
      filterLinkedSchemes(
        { workerCategoryId: filterWorker, query: searchQuery },
        evaluatedSources
      ),
    [filterWorker, searchQuery, evaluatedSources]
  );

  return (
    <section className="iwe-card" aria-labelledby="iwe-schemes-heading">
      <h2 id="iwe-schemes-heading">Benefit &amp; Separate Scheme Discovery</h2>
      <div className="iwe-callout iwe-callout--warning" role="note">
        <strong>{HUB_META.noGuaranteeStatement}</strong>
      </div>

      <div className="iwe-filter-row">
        <div className="iwe-field">
          <label htmlFor="iwe-scheme-worker">Filter by worker category</label>
          <select
            id="iwe-scheme-worker"
            value={filterWorker}
            onChange={(e) => setFilterWorker(e.target.value)}
          >
            <option value="all">All informal worker categories</option>
            {WORKER_CATEGORIES.map((w) => (
              <option key={w.id} value={w.id}>
                {w.label}
              </option>
            ))}
          </select>
        </div>
        <div className="iwe-field">
          <label htmlFor="iwe-scheme-search">Search scheme, authority, or keyword</label>
          <input
            id="iwe-scheme-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="e.g., pension, ration, vendor, BOCW"
          />
        </div>
      </div>

      {schemes.length === 0 ? (
        <EmptyState
          title="No schemes match this filter"
          message="Try clearing the search text or selecting all worker categories."
          actionLabel="Reset scheme filters"
          onAction={() => {
            setFilterWorker('all');
            setSearchQuery('');
          }}
        />
      ) : (
        <div className="iwe-grid iwe-grid--2">
          {schemes.map((scheme) => (
            <article key={scheme.id} className="iwe-subcard">
              <div className="iwe-subcard__head">
                <span className="iwe-chip">{scheme.category}</span>
                <span className="iwe-chip iwe-chip--warn">Separate enrolment required</span>
              </div>
              <h3>{scheme.name}</h3>
              <p><strong>Who may check:</strong> {scheme.whoMayCheck}</p>
              <p><strong>Important caveat:</strong> {scheme.keyCaveat}</p>
              <p className="iwe-muted"><strong>Fees / deadlines:</strong> {scheme.feeAndDeadlineNote}</p>
              <p className="iwe-muted"><strong>Administering authority:</strong> {scheme.authority}</p>
              <InlineSourceCitation source={scheme.source} language={language} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function ChecklistAndBriefPanel({ state, plan, onToggleEvidence }) {
  const [briefText, setBriefText] = useState('');
  const [copyStatus, setCopyStatus] = useState('');

  const checkedSet = new Set(state.checkedEvidenceIds || []);
  const completedCount = plan.checklist.filter((item) => checkedSet.has(item.id)).length;

  function handleBuildBrief() {
    const text = buildRedactedPrepBrief(state, plan);
    setBriefText(text);
    setCopyStatus('Redacted preparation brief generated locally (no personal IDs included).');
  }

  async function handleCopyBrief() {
    if (!briefText) return;
    try {
      await navigator.clipboard.writeText(briefText);
      setCopyStatus('Copied redacted brief to clipboard.');
    } catch {
      setCopyStatus('Copy unavailable in this browser; select and copy the text manually.');
    }
  }

  return (
    <section className="iwe-card" aria-labelledby="iwe-checklist-heading">
      <h2 id="iwe-checklist-heading">
        Document &amp; Evidence Checklist ({completedCount}/{plan.checklist.length} ready)
      </h2>
      <p className="iwe-lead">
        Tailored for <strong>{plan.track.label}</strong> · <strong>{plan.worker.shortLabel}</strong> ·{' '}
        <strong>{plan.jurisdiction.name}</strong>. Zero file uploads are accepted here.
      </p>

      <ul className="iwe-checklist">
        {plan.checklist.map((item) => {
          const checked = checkedSet.has(item.id);
          return (
            <li key={item.id} className="iwe-checklist__item">
              <label className="iwe-checkbox">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleEvidence(item.id)}
                />
                <span>
                  <strong>{item.label}</strong>
                  <span className="iwe-block iwe-muted">{item.why}</span>
                  <span className="iwe-block iwe-safe-note">Privacy: {item.safeReminder}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="iwe-actions">
        <button type="button" className="iwe-btn iwe-btn--primary" onClick={handleBuildBrief}>
          Generate Redacted Prep Brief
        </button>
        {briefText && (
          <>
            <button type="button" className="iwe-btn" onClick={handleCopyBrief}>
              Copy Brief
            </button>
            <button type="button" className="iwe-btn" onClick={() => window.print()}>
              Print Sheet
            </button>
          </>
        )}
      </div>

      {copyStatus && (
        <p className="iwe-status" role="status" aria-live="polite">
          {copyStatus}
        </p>
      )}

      {briefText && (
        <div className="iwe-field">
          <label htmlFor="iwe-brief-output">Local Redacted Preparation Brief (plain text)</label>
          <textarea
            id="iwe-brief-output"
            readOnly
            rows={14}
            value={briefText}
            className="iwe-mono"
          />
        </div>
      )}
    </section>
  );
}

const CHANNEL_LABELS = {
  eshram_self: 'e-Shram Self-Service (register.eshram.gov.in)',
  umang_portal: 'UMANG Portal / App',
  csc_assisted: 'CSC Assisted Centre',
  ask_uidai: 'UIDAI Aadhaar Seva Kendra',
  bank_branch: 'Bank Branch / NPCI DBT Desk',
  state_board: 'State Welfare Board Portal',
  district_labour: 'District Labour Office / ALC',
  eshram_gms: 'e-Shram GMS (gms.eshram.gov.in / 14434)',
  cpgrams: 'CPGRAMS (pgportal.gov.in)',
  dlsa_legal_aid: 'DLSA / NALSA Legal Aid (15100)',
};

const STATUS_LABELS = {
  prepared_local: 'Prepared locally',
  submitted_officially: 'Submitted on official portal',
  awaiting_upstream: 'Awaiting upstream (UIDAI / Bank / EPFO)',
  deficiency_raised: 'Deficiency / correction requested',
  resolved_verified: 'Resolved & verified officially',
  escalated: 'Escalated to GMS / District / CPGRAMS',
};

export function FollowUpDiaryPanel({
  state,
  plan,
  onAddFollowUp,
  onDeleteFollowUp,
  language = 'en',
}) {
  const [label, setLabel] = useState('');
  const [channelId, setChannelId] = useState('eshram_self');
  const [status, setStatus] = useState('prepared_local');
  const [actionDate, setActionDate] = useState(HUB_META.referenceDate);
  const [nextCheckDate, setNextCheckDate] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState([]);
  const [feedback, setFeedback] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const res = buildFollowUpEntry({
      label,
      channelId,
      trackId: state.trackId,
      status,
      actionDate,
      nextCheckDate,
      note,
    });
    if (!res.valid) {
      setErrors(res.errors);
      setFeedback('');
      return;
    }
    onAddFollowUp(res.entry);
    setLabel('');
    setNextCheckDate('');
    setNote('');
    setErrors([]);
    setFeedback('Follow-up entry added locally. Nothing was transmitted to any server.');
  }

  return (
    <div className="iwe-stack">
      <section className="iwe-card" aria-labelledby="iwe-escalation-heading">
        <h2 id="iwe-escalation-heading">Clear Follow-Up &amp; Escalation Ladder</h2>
        <ol className="iwe-ladder">
          {plan.escalationSteps.map((step) => (
            <li key={step.step} className="iwe-ladder__item">
              <div className="iwe-ladder__num">Step {step.step}</div>
              <div className="iwe-ladder__body">
                <h3>{step.level}</h3>
                <p>{step.whenToUse}</p>
                <p className="iwe-muted"><strong>{step.officialLabel}</strong> — {step.note}</p>
                <InlineSourceCitation source={step.source} language={language} />
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="iwe-card" aria-labelledby="iwe-diary-heading">
        <h2 id="iwe-diary-heading">Local Follow-Up Diary (Non-Sensitive Nicknames Only)</h2>
        <div className="iwe-callout iwe-callout--info" role="note">
          Do NOT type your real Aadhaar, 12-digit UAN, OTP, bank account, IFSC, phone number, email, or grievance reference number. Use short nicknames such as &quot;Bank DBT visit #1&quot;.
        </div>

        <form onSubmit={handleSubmit} noValidate className="iwe-form">
          {errors.length > 0 && (
            <div className="iwe-callout iwe-callout--error" role="alert">
              <strong>Please fix before adding:</strong>
              <ul>
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}
          {feedback && (
            <p className="iwe-status" role="status" aria-live="polite">
              {feedback}
            </p>
          )}

          <div className="iwe-grid iwe-grid--2">
            <div className="iwe-field">
              <label htmlFor="iwe-fu-label">Non-sensitive label *</label>
              <input
                id="iwe-fu-label"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g., Bank DBT consent visit"
              />
            </div>
            <div className="iwe-field">
              <label htmlFor="iwe-fu-channel">Official channel *</label>
              <select
                id="iwe-fu-channel"
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
              >
                {VALID_FOLLOWUP_CHANNELS.map((id) => (
                  <option key={id} value={id}>
                    {CHANNEL_LABELS[id] || id}
                  </option>
                ))}
              </select>
            </div>
            <div className="iwe-field">
              <label htmlFor="iwe-fu-status">Status *</label>
              <select
                id="iwe-fu-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {VALID_FOLLOWUP_STATUSES.map((id) => (
                  <option key={id} value={id}>
                    {STATUS_LABELS[id] || id}
                  </option>
                ))}
              </select>
            </div>
            <div className="iwe-field">
              <label htmlFor="iwe-fu-action-date">Action date (YYYY-MM-DD)</label>
              <input
                id="iwe-fu-action-date"
                type="date"
                value={actionDate}
                onChange={(e) => setActionDate(e.target.value)}
              />
            </div>
            <div className="iwe-field">
              <label htmlFor="iwe-fu-next-date">Next check date (optional)</label>
              <input
                id="iwe-fu-next-date"
                type="date"
                value={nextCheckDate}
                onChange={(e) => setNextCheckDate(e.target.value)}
              />
            </div>
          </div>

          <div className="iwe-field">
            <label htmlFor="iwe-fu-note">Short note (optional, redacted automatically)</label>
            <textarea
              id="iwe-fu-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Asked clerk for stamped receipt; follow up next week."
            />
          </div>

          <button type="submit" className="iwe-btn iwe-btn--primary">
            Add Local Follow-Up Entry
          </button>
        </form>

        {(state.followUps || []).length === 0 ? (
          <EmptyState
            title="No local follow-up entries yet"
            message="Use the form above to track non-sensitive reminder steps. Entries are only persisted if you enable browser-only consent."
            compact
          />
        ) : (
          <ul className="iwe-list">
            {state.followUps.map((entry) => (
              <li key={entry.id} className="iwe-list__item">
                <div>
                  <strong>{entry.label}</strong>
                  <div className="iwe-muted">
                    {CHANNEL_LABELS[entry.channelId] || entry.channelId} ·{' '}
                    {STATUS_LABELS[entry.status] || entry.status} · Action: {entry.actionDate}
                    {entry.nextCheckDate ? ` · Next check: ${entry.nextCheckDate}` : ''}
                  </div>
                  {entry.note && <p className="iwe-note-line">{entry.note}</p>}
                </div>
                <button
                  type="button"
                  className="iwe-btn iwe-btn--small"
                  onClick={() => onDeleteFollowUp(entry.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function OfficialSourcesPanel({ evaluatedSources, language = 'en' }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return evaluatedSources.filter((src) => {
      if (statusFilter !== 'all' && src.effectiveStatus !== statusFilter) return false;
      if (tierFilter !== 'all' && src.tier !== tierFilter) return false;
      if (!q) return true;
      return `${src.title} ${src.authority} ${src.jurisdiction} ${src.summary}`
        .toLowerCase()
        .includes(q);
    });
  }, [evaluatedSources, statusFilter, tierFilter, query]);

  return (
    <section className="iwe-card" aria-labelledby="iwe-sources-heading">
      <h2 id="iwe-sources-heading">Official Source Registry &amp; Freshness Transparency</h2>
      <p className="iwe-lead">
        Showing {filtered.length} of {evaluatedSources.length} source records relative to reference date{' '}
        <time dateTime={HUB_META.referenceDate}>{HUB_META.referenceDate}</time>. Records older than 90 days are marked <strong>Aging</strong>; older than 180 days are auto-promoted to <strong>Stale</strong>.
      </p>

      <div className="iwe-filter-row">
        <div className="iwe-field">
          <label htmlFor="iwe-src-status">Freshness state</label>
          <select
            id="iwe-src-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All states</option>
            <option value="verified">Verified</option>
            <option value="aging">Aging (&gt;90d)</option>
            <option value="stale">Stale (&gt;180d)</option>
            <option value="conflicting">Conflicting</option>
            <option value="missing">Missing</option>
            <option value="expired">Expired</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
        <div className="iwe-field">
          <label htmlFor="iwe-src-tier">Jurisdiction tier</label>
          <select
            id="iwe-src-tier"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
          >
            <option value="all">All tiers</option>
            <option value="central">Central</option>
            <option value="state">State / UT</option>
            <option value="district">District</option>
            <option value="local_body">Local Body / CSC</option>
          </select>
        </div>
        <div className="iwe-field">
          <label htmlFor="iwe-src-query">Search sources</label>
          <input
            id="iwe-src-query"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Maharashtra, NPCI, stale"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No source records match these filters"
          message="Reset filters to inspect the full verified and degraded-data registry."
          actionLabel="Reset filters"
          onAction={() => {
            setStatusFilter('all');
            setTierFilter('all');
            setQuery('');
          }}
        />
      ) : (
        <div className="iwe-grid iwe-grid--2">
          {filtered.map((src) => (
            <article key={src.id} className="iwe-subcard">
              <div className="iwe-subcard__head">
                <SourceStatusBadge status={src.effectiveStatus} language={language} />
                <span className="iwe-chip">{src.tier}</span>
                {src.dataKind === 'illustrative_edge_case' && (
                  <span className="iwe-chip iwe-chip--warn">Illustrative example</span>
                )}
                {src.isLocallyOverridden && (
                  <span className="iwe-chip iwe-chip--accent">Local admin override</span>
                )}
              </div>
              <h3>{src.title}</h3>
              <p>{src.summary}</p>
              <p className="iwe-muted">
                <strong>Authority:</strong> {src.authority} · <strong>Jurisdiction:</strong>{' '}
                {src.jurisdiction} · <strong>Verified:</strong> {src.lastVerifiedDate} (
                {src.ageDays}d ago) · <strong>Version:</strong> v{src.ruleVersion}
                {src.expiresOn ? ` · Expires: ${src.expiresOn}` : ''}
              </p>
              {src.reasons.length > 0 && (
                <ul className="iwe-reasons">
                  {src.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              )}
              {src.adminNote && (
                <p className="iwe-safe-note">Admin override note: {src.adminNote}</p>
              )}
              {src.safeUrl ? (
                <a
                  className="iwe-link"
                  href={src.safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open official HTTPS source ↗
                </a>
              ) : (
                <span className="iwe-muted">URL intentionally blank (missing or unavailable)</span>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

const GAP_TYPE_LABELS = {
  outdated_url: 'Broken or outdated official URL',
  fee_or_deadline_change: 'Fee or deadline changed',
  authority_routing_gap: 'Wrong or incomplete authority routing',
  conflicting_rule: 'Conflicting central vs State rule',
  missing_state_detail: 'Missing State/UT portal or SLA',
  accessibility_or_language: 'Accessibility or translation issue',
  privacy_or_safety_concern: 'Privacy or fraud-safety concern',
};

export function GapReportPanel({ gapReports, onQueueGapReport }) {
  const [gapType, setGapType] = useState('missing_state_detail');
  const [jurisdiction, setJurisdiction] = useState('');
  const [suggestedUrl, setSuggestedUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState([]);
  const [feedback, setFeedback] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const res = validateAndBuildGapReport({
      gapType,
      jurisdiction,
      suggestedUrl,
      summary,
    });
    if (!res.valid) {
      setErrors(res.errors);
      setFeedback('');
      return;
    }
    onQueueGapReport(res.report);
    setJurisdiction('');
    setSuggestedUrl('');
    setSummary('');
    setErrors([]);
    setFeedback(
      'Gap report queued locally for Admin Console review. No data was transmitted externally.'
    );
  }

  return (
    <section className="iwe-card" aria-labelledby="iwe-gap-heading">
      <h2 id="iwe-gap-heading">Report Missing, Outdated, or Conflicting Information</h2>
      <p className="iwe-lead">
        Help maintainers identify stale URLs, State-specific fee updates, or conflicting rules. Submissions stay strictly inside this browser as unsent local drafts and appear inside <strong>9. Admin Console</strong>.
      </p>

      <form onSubmit={handleSubmit} noValidate className="iwe-form">
        {errors.length > 0 && (
          <div className="iwe-callout iwe-callout--error" role="alert">
            <strong>Validation failed:</strong>
            <ul>
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        {feedback && (
          <p className="iwe-status" role="status" aria-live="polite">
            {feedback}
          </p>
        )}

        <div className="iwe-grid iwe-grid--2">
          <div className="iwe-field">
            <label htmlFor="iwe-gap-type">Issue type *</label>
            <select
              id="iwe-gap-type"
              value={gapType}
              onChange={(e) => setGapType(e.target.value)}
            >
              {VALID_GAP_TYPES.map((t) => (
                <option key={t} value={t}>
                  {GAP_TYPE_LABELS[t] || t}
                </option>
              ))}
            </select>
          </div>
          <div className="iwe-field">
            <label htmlFor="iwe-gap-jurisdiction">Affected State/UT or All India *</label>
            <input
              id="iwe-gap-jurisdiction"
              type="text"
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              placeholder="e.g., Bihar or All India"
            />
          </div>
        </div>

        <div className="iwe-field">
          <label htmlFor="iwe-gap-url">Official HTTPS .gov.in/.nic.in URL (optional)</label>
          <input
            id="iwe-gap-url"
            type="url"
            value={suggestedUrl}
            onChange={(e) => setSuggestedUrl(e.target.value)}
            placeholder="https://eshram.gov.in/..."
          />
        </div>

        <div className="iwe-field">
          <label htmlFor="iwe-gap-summary">Summary (no personal data, min 15 chars) *</label>
          <textarea
            id="iwe-gap-summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe the outdated link, missing State detail, or rule change without any IDs or contact details."
          />
        </div>

        <button type="submit" className="iwe-btn iwe-btn--primary">
          Queue Local Gap Report
        </button>
      </form>

      {(gapReports || []).length > 0 && (
        <div className="iwe-subsection">
          <h3>Queued Local Drafts ({gapReports.length})</h3>
          <ul className="iwe-list">
            {gapReports.map((r) => (
              <li key={r.id} className="iwe-list__item">
                <div>
                  <strong>{GAP_TYPE_LABELS[r.gapType] || r.gapType}</strong> · {r.jurisdiction}{' '}
                  <span className="iwe-chip">{r.status}</span>
                  <p className="iwe-note-line">{r.summary}</p>
                  <div className="iwe-muted">Created {r.createdAt} · Unsent local draft</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="iwe-card" aria-labelledby="iwe-glossary-heading">
      <h2 id="iwe-glossary-heading">Plain-Language Glossary &amp; Official Helplines</h2>
      <dl className="iwe-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="iwe-glossary__item">
            <dt>{item.term}</dt>
            <dd>{item.plain}</dd>
          </div>
        ))}
      </dl>

      <h3>Official Public Helplines</h3>
      <ul className="iwe-list">
        {URGENT_HELPLINES.map((h) => (
          <li key={h.id} className="iwe-list__item">
            <div>
              <strong>{h.number}</strong> — {h.label}
              <div className="iwe-muted">{h.note}</div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
