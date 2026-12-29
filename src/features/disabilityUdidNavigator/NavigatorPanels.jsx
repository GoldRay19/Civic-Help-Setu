/**
 * Modular accessible panels for Disability Certificate & UDID Cross-State Service Navigator (#7271).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CENTRAL_VS_STATE_MATRIX,
  ESCALATION_LADDER,
  GUIDE_META,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildSourceGapDraft,
  evaluateSourceFreshness,
  getSourceById,
} from './engine.js';
import { safeOfficialHttpsUrl } from './privacy.js';
import { validateGapReportDraft } from './schema.js';
import { GLOSSARY_TERMS } from './translations.js';

const STATUS_META = {
  active: { label: 'Verified Active', symbol: '[OK]', cls: 'dun-badge--ok' },
  stale: { label: 'Stale (>180d)', symbol: '[STALE]', cls: 'dun-badge--warn' },
  conflicting: { label: 'Conflicting Guidance', symbol: '[CONFLICT]', cls: 'dun-badge--conflict' },
  expired: { label: 'Expired / Superseded', symbol: '[EXPIRED]', cls: 'dun-badge--bad' },
  unavailable: { label: 'Unavailable Offline', symbol: '[UNAVAILABLE]', cls: 'dun-badge--bad' },
  unverified: { label: 'Unverified Link / Rule', symbol: '[UNVERIFIED]', cls: 'dun-badge--warn' },
};

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.unverified;
  return (
    <span className={`dun-badge ${meta.cls}`}>
      <span aria-hidden="true">{meta.symbol}</span> {meta.label}
    </span>
  );
}

export function SourceLink({ sourceId, fallbackLabel = 'View official source' }) {
  const source = getSourceById(sourceId);
  if (!source) return null;
  const href = safeOfficialHttpsUrl(source.url);
  const freshness = evaluateSourceFreshness(source);
  return (
    <div className="dun-source-inline">
      <span>
        <strong>Source:</strong> {source.title} ({source.jurisdiction})
      </span>
      <span className="dun-source-date">
        Last verified: {source.lastVerifiedDate || 'Not recorded'}
      </span>
      <StatusBadge status={freshness.status} />
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="dun-link">
          {fallbackLabel} (opens external official site)
        </a>
      ) : (
        <span className="dun-muted">No verified HTTPS link recorded — do not rely on unverified mirrors.</span>
      )}
    </div>
  );
}

export function RouteChecklistPanel({ result, checkedItems, onToggleItem }) {
  const completedCount = result.checklist.filter((item) => checkedItems[item.id]).length;
  return (
    <div className="dun-stack">
      {result.freshnessWarnings.length > 0 && (
        <div className="dun-banner dun-banner--warn" role="alert">
          <strong>Verification warning for selected state(s):</strong>
          <ul className="dun-list">
            {result.freshnessWarnings.map((w) => (
              <li key={w.sourceId}>
                <strong>{w.title}</strong> ({w.jurisdiction}): {w.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.portabilitySummary && (
        <section className="dun-card dun-card--highlight" aria-labelledby="portability-heading">
          <h3 id="portability-heading">Cross-State Portability Assessment</h3>
          <p className="dun-lead">{result.portabilitySummary.panIndiaRule}</p>
          <p>{result.portabilitySummary.explanation}</p>
          <p className="dun-meta">
            <strong>Likely new medical assessment needed?</strong>{' '}
            {result.portabilitySummary.requiresNewAssessment === 'likely'
              ? 'Likely yes (card expired or no certificate yet)'
              : result.portabilitySummary.requiresNewAssessment === 'conditional'
                ? 'Conditional (legacy paper certificate digitization or temporary renewal)'
                : 'No — valid permanent UDID card carries pan-India validity unless disputed or reassessment is requested'}
          </p>
          <SourceLink sourceId="src-udid-portal" fallbackLabel="Swavlamban Portal" />
        </section>
      )}

      {result.appealWindow && (
        <section className="dun-card dun-card--highlight" aria-labelledby="appeal-box-heading">
          <h3 id="appeal-box-heading">Section 59(1) Appeal Window Estimate</h3>
          <p>{result.appealWindow.summary}</p>
          <p className="dun-muted">
            Note: Filing on CPGRAMS or emailing a department does not pause the statutory 90-day appeal deadline.
          </p>
          <SourceLink sourceId="src-rpwd-amendment-2024" fallbackLabel="RPwD Amendment Rules (eGazette)" />
        </section>
      )}

      <div className="dun-grid-2">
        <section className="dun-card" aria-labelledby="origin-state-heading">
          <h3 id="origin-state-heading">
            {result.destinationState ? `Origin State: ${result.originState.name}` : `State Procedure: ${result.originState.name}`}
          </h3>
          <p>
            <strong>Medical board authority:</strong> {result.originState.medicalBoardLabel}
          </p>
          <p>
            <strong>State nodal / commissioner body:</strong> {result.originState.stateNodalBody}
          </p>
          <p>
            <strong>Appellate hint:</strong> {result.originState.appellateBodyHint}
          </p>
          <ul className="dun-list">
            {result.originState.stateNotes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
          <SourceLink sourceId={result.originState.localPortalSourceId} fallbackLabel="State / Nodal Portal" />
        </section>

        {result.destinationState ? (
          <section className="dun-card" aria-labelledby="dest-state-heading">
            <h3 id="dest-state-heading">Destination State: {result.destinationState.name}</h3>
            <p>
              <strong>Medical board authority:</strong> {result.destinationState.medicalBoardLabel}
            </p>
            <p>
              <strong>State nodal / commissioner body:</strong> {result.destinationState.stateNodalBody}
            </p>
            <p>
              <strong>Transfer note:</strong> {result.destinationState.localTransferNote}
            </p>
            <ul className="dun-list">
              {result.destinationState.stateNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
            <SourceLink sourceId={result.destinationState.localPortalSourceId} fallbackLabel="Destination Portal" />
          </section>
        ) : (
          <section className="dun-card" aria-labelledby="central-baseline-heading">
            <h3 id="central-baseline-heading">Central Statutory Baseline</h3>
            <p>
              <strong>Portal:</strong> Swavlamban (<code>swavlambancard.gov.in</code>) — mandatory electronic issuance under Rules 17–18.
            </p>
            <p>
              <strong>Fee status:</strong> No central portal fee published. Verify any assisted-centre or hospital test fee locally before paying.
            </p>
            <p>
              <strong>Waiting period:</strong> Not fixed in this guide; check state citizen charter and portal status directly.
            </p>
            <SourceLink sourceId="src-depwd" fallbackLabel="DEPwD Portal" />
          </section>
        )}
      </div>

      <section className="dun-card" aria-labelledby="checklist-heading">
        <div className="dun-row-between">
          <h3 id="checklist-heading">Actionable Preparation Checklist</h3>
          <span className="dun-badge dun-badge--info" role="status" aria-live="polite">
            {completedCount} of {result.checklist.length} done
          </span>
        </div>
        <p className="dun-muted">
          Saved strictly in your browser if you click &ldquo;Save Progress Locally&rdquo;. No data leaves this device.
        </p>
        <ul className="dun-checklist">
          {result.checklist.map((item) => {
            const checked = Boolean(checkedItems[item.id]);
            return (
              <li key={item.id} className={`dun-check-item ${checked ? 'is-checked' : ''}`}>
                <label className="dun-check-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleItem(item.id)}
                  />
                  <span>
                    <strong className="dun-check-group">{item.group}:</strong> {item.text}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export function DocumentVariantsPanel({ result }) {
  return (
    <section className="dun-stack" aria-labelledby="docs-heading">
      <h2 id="docs-heading" className="dun-section-title">
        Relevant Document &amp; Card Variants
      </h2>
      <p className="dun-muted">
        Showing central statutory forms (RPwD Rules as amended in 2024) and variants matching your selected journey, scope, and percentage band.
      </p>
      {result.documentVariants.length === 0 ? (
        <EmptyState
          title="No document variants matched"
          message="Adjust your journey, scope, or percentage band in Tab 1 to view matching forms."
          compact
        />
      ) : (
        <div className="dun-grid-2">
          {result.documentVariants.map((doc) => (
            <article key={doc.id} className="dun-card">
              <span className="dun-kicker">{doc.jurisdiction}</span>
              <h3>{doc.title}</h3>
              <p>{doc.summary}</p>
              <p className="dun-muted">
                <strong>Important:</strong> {doc.notes}
              </p>
              <SourceLink sourceId={doc.sourceId} fallbackLabel="Official Rule Reference" />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function CentralVsStatePanel() {
  return (
    <section className="dun-stack" aria-labelledby="cvs-heading">
      <h2 id="cvs-heading" className="dun-section-title">
        Central Guidance vs. State Medical-Board Procedures
      </h2>
      <p className="dun-muted">
        Understanding which authority controls each rule prevents unnecessary duplicate assessments when moving between states.
      </p>
      <div className="dun-table-wrap">
        <table className="dun-table">
          <caption>Comparison of central statutory framework and state-level implementation</caption>
          <thead>
            <tr>
              <th scope="col">Area</th>
              <th scope="col">Central Statutory Framework</th>
              <th scope="col">State / District Procedure</th>
            </tr>
          </thead>
          <tbody>
            {CENTRAL_VS_STATE_MATRIX.map((row) => (
              <tr key={row.topic}>
                <th scope="row">{row.topic}</th>
                <td>{row.central}</td>
                <td>
                  <p>{row.state}</p>
                  <SourceLink sourceId={row.sourceId} fallbackLabel="Reference" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function AppealsEscalationPanel({ result }) {
  return (
    <section className="dun-stack" aria-labelledby="esc-heading">
      <h2 id="esc-heading" className="dun-section-title">
        Appeals, Rejections &amp; Escalation Ladder
      </h2>
      {result.appealWindow && (
        <div className="dun-banner dun-banner--info" role="status">
          <strong>Your Section 59(1) appeal check:</strong> {result.appealWindow.summary}
        </div>
      )}
      <ol className="dun-steps">
        {ESCALATION_LADDER.map((step) => (
          <li key={step.step} className="dun-card">
            <span className="dun-kicker">Step {step.step} — {step.level}</span>
            <h3>When to use: {step.when}</h3>
            <p>{step.action}</p>
            <SourceLink sourceId={step.sourceId} fallbackLabel="Official Forum" />
          </li>
        ))}
      </ol>
      <div className="dun-banner dun-banner--warn">
        <strong>Boundary safeguard:</strong> Do not assume a local complaint on CPGRAMS suspends or extends a statutory 90-day appeal window under Section 59(1). File formal certificate appeals directly with the notified Appellate Authority.
      </div>
    </section>
  );
}

export function SourcesProvenancePanel() {
  const [jurisdictionFilter, setJurisdictionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [query, setQuery] = useState('');

  const enriched = useMemo(
    () =>
      OFFICIAL_SOURCES.map((source) => ({
        ...source,
        freshness: evaluateSourceFreshness(source, GUIDE_META.referenceDate),
      })),
    [],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((src) => {
      if (jurisdictionFilter === 'CENTRAL' && src.jurisdictionCode !== 'CENTRAL') return false;
      if (jurisdictionFilter === 'STATE' && src.jurisdictionCode === 'CENTRAL') return false;
      if (statusFilter !== 'ALL' && src.freshness.status !== statusFilter) return false;
      if (q) {
        const hay = `${src.title} ${src.authority} ${src.jurisdiction} ${src.ruleRef} ${src.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, jurisdictionFilter, statusFilter, query]);

  return (
    <section className="dun-stack" aria-labelledby="sources-heading">
      <h2 id="sources-heading" className="dun-section-title">
        Official Sources, Freshness &amp; Edge-Case Register
      </h2>
      <p className="dun-muted">
        Every policy, deadline, fee note, and authority detail shows its jurisdiction, verification date, and transparent status (reference date: {GUIDE_META.referenceDate}; stale threshold: {GUIDE_META.staleThresholdDays} days).
      </p>

      <div className="dun-filter-bar">
        <label className="dun-field">
          <span>Search sources</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Form-VIII, Maharashtra, CCPD"
          />
        </label>
        <label className="dun-field">
          <span>Jurisdiction</span>
          <select value={jurisdictionFilter} onChange={(e) => setJurisdictionFilter(e.target.value)}>
            <option value="ALL">All (Central &amp; States)</option>
            <option value="CENTRAL">Central / National only</option>
            <option value="STATE">State / UT profiles only</option>
          </select>
        </label>
        <label className="dun-field">
          <span>Status</span>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All statuses</option>
            <option value="active">Verified Active</option>
            <option value="stale">Stale (&gt;180d)</option>
            <option value="conflicting">Conflicting</option>
            <option value="expired">Expired / Superseded</option>
            <option value="unavailable">Unavailable</option>
            <option value="unverified">Unverified</option>
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching sources found"
          message="Try clearing the search query or selecting All statuses."
          actionLabel="Clear Filters"
          onAction={() => {
            setJurisdictionFilter('ALL');
            setStatusFilter('ALL');
            setQuery('');
          }}
        />
      ) : (
        <div className="dun-stack">
          {filtered.map((src) => {
            const href = safeOfficialHttpsUrl(src.url);
            return (
              <article key={src.id} className="dun-card">
                <div className="dun-row-between">
                  <span className="dun-kicker">
                    {src.jurisdiction} • {src.dataKind === 'illustrative_edge_case' ? 'Illustrative Edge Case' : 'Official Reference'}
                  </span>
                  <StatusBadge status={src.freshness.status} />
                </div>
                <h3>{src.title}</h3>
                <p>{src.summary}</p>
                <dl className="dun-dl">
                  <div>
                    <dt>Rule / Statutory Ref</dt>
                    <dd>{src.ruleRef}</dd>
                  </div>
                  <div>
                    <dt>Fee note</dt>
                    <dd>{src.feeNote}</dd>
                  </div>
                  <div>
                    <dt>Timeline / Deadline</dt>
                    <dd>{src.deadlineNote}</dd>
                  </div>
                  <div>
                    <dt>Last verified</dt>
                    <dd>{src.lastVerifiedDate || 'Not recorded'} — {src.freshness.reason}</dd>
                  </div>
                </dl>
                <p className="dun-muted">
                  <strong>Caveat:</strong> {src.caveat}
                </p>
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="dun-link">
                    Visit official HTTPS link ({href})
                  </a>
                ) : (
                  <span className="dun-muted">No verified HTTPS link available.</span>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function GapReportPanel({ onAnnounce }) {
  const [draft, setDraft] = useState({
    topic: '',
    stateCode: 'CENTRAL',
    issueType: 'outdated_rule',
    officialUrl: '',
    details: '',
  });
  const [errors, setErrors] = useState({});
  const [generated, setGenerated] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const check = validateGapReportDraft(draft);
    if (!check.valid) {
      setErrors(check.errors);
      setGenerated('');
      onAnnounce('Fix validation errors before generating the gap report draft.');
      return;
    }
    setErrors({});
    const markdown = buildSourceGapDraft(draft);
    setGenerated(markdown);
    onAnnounce('Sanitized gap report draft generated. Nothing was sent over the network.');
  };

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(generated);
        onAnnounce('Gap report draft copied to clipboard.');
      }
    } catch {
      onAnnounce('Unable to copy automatically — select the text manually.');
    }
  };

  return (
    <section className="dun-stack" aria-labelledby="gap-heading">
      <h2 id="gap-heading" className="dun-section-title">
        Report a Broken Link, Rule Update, or Conflicting Guidance
      </h2>
      <p className="dun-muted">
        Generates a redacted, privacy-safe draft you can share with maintainers. Sensitive numbers (Aadhaar, UDID IDs, phone, email, OTPs, bank accounts) are automatically stripped. Nothing is submitted automatically.
      </p>

      <form className="dun-card dun-form" onSubmit={handleSubmit} noValidate>
        <div className="dun-field">
          <label htmlFor="gap-topic">Affected rule, form, or portal</label>
          <input
            id="gap-topic"
            type="text"
            value={draft.topic}
            onChange={(e) => setDraft({ ...draft, topic: e.target.value })}
            aria-invalid={Boolean(errors.topic)}
            aria-describedby={errors.topic ? 'gap-topic-err' : undefined}
          />
          {errors.topic && <p id="gap-topic-err" className="dun-err" role="alert">{errors.topic}</p>}
        </div>

        <div className="dun-grid-2">
          <div className="dun-field">
            <label htmlFor="gap-state">Jurisdiction</label>
            <select
              id="gap-state"
              value={draft.stateCode}
              onChange={(e) => setDraft({ ...draft, stateCode: e.target.value })}
            >
              <option value="CENTRAL">India (Central)</option>
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="dun-field">
            <label htmlFor="gap-type">Type of discrepancy</label>
            <select
              id="gap-type"
              value={draft.issueType}
              onChange={(e) => setDraft({ ...draft, issueType: e.target.value })}
            >
              <option value="broken_link">Broken / moved official link</option>
              <option value="outdated_rule">Outdated rule or deadline</option>
              <option value="conflicting_guidance">Conflicting central vs. state guidance</option>
              <option value="missing_state_detail">Missing state medical-board detail</option>
              <option value="accessibility_issue">Screen-reader / keyboard accessibility issue</option>
            </select>
          </div>
        </div>

        <div className="dun-field">
          <label htmlFor="gap-url">Official HTTPS URL (optional)</label>
          <input
            id="gap-url"
            type="url"
            placeholder="https://..."
            value={draft.officialUrl}
            onChange={(e) => setDraft({ ...draft, officialUrl: e.target.value })}
            aria-invalid={Boolean(errors.officialUrl)}
            aria-describedby={errors.officialUrl ? 'gap-url-err' : undefined}
          />
          {errors.officialUrl && <p id="gap-url-err" className="dun-err" role="alert">{errors.officialUrl}</p>}
        </div>

        <div className="dun-field">
          <label htmlFor="gap-details">Factual details (no personal or medical data)</label>
          <textarea
            id="gap-details"
            rows={4}
            value={draft.details}
            onChange={(e) => setDraft({ ...draft, details: e.target.value })}
            aria-invalid={Boolean(errors.details)}
            aria-describedby={errors.details ? 'gap-details-err' : undefined}
          />
          {errors.details && <p id="gap-details-err" className="dun-err" role="alert">{errors.details}</p>}
        </div>

        <div className="dun-actions">
          <button type="submit" className="dun-btn dun-btn--primary">
            Generate Sanitized Draft
          </button>
        </div>
      </form>

      {generated && (
        <div className="dun-card dun-card--success" role="status" aria-live="polite">
          <div className="dun-row-between">
            <h3>Sanitized Draft Ready</h3>
            <button type="button" className="dun-btn" onClick={handleCopy}>
              Copy Draft
            </button>
          </div>
          <pre className="dun-pre">{generated}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="dun-stack" aria-labelledby="glossary-heading">
      <h2 id="glossary-heading" className="dun-section-title">
        Plain-Language Glossary
      </h2>
      <dl className="dun-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="dun-card">
            <dt className="dun-glossary-term">{item.term}</dt>
            <dd>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
