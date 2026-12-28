import {
  AREA_TYPES,
  AUTHORITY_TIERS,
  CORRECTION_ISSUE_TYPES,
  ESCALATION_LADDER,
  JURISDICTION_PROFILES,
  PROCESS_STAGES,
  STATUS_EXPLANATIONS,
  TASK_TYPES,
  WORKER_CATEGORIES,
} from './catalog.js';
import { evaluateSourceStatus, getSourceById } from './engine.js';
import { safeHttpUrl } from '../../utils/safeContent.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

export function StatusBadge({ status, badge }) {
  const safeStatus = status || 'incomplete';
  return (
    <span className={`uwg-badge uwg-badge--${safeStatus}`}>
      {badge || `[${safeStatus.toUpperCase()}]`}
    </span>
  );
}

export function ProvenanceCard({ source, title = 'Point-of-Use Provenance & Source Freshness' }) {
  if (!source) return null;
  const evaluation = source.evaluation || evaluateSourceStatus(source);
  const href = safeHttpUrl(source.sourceUrl);
  return (
    <aside className="uwg-provenance" aria-label={title}>
      <div className="uwg-provenance__head">
        <strong>{title}</strong>
        <StatusBadge status={evaluation.status} badge={evaluation.badge} />
      </div>
      <dl className="uwg-meta-grid">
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
          <dd>{source.lastVerifiedAt}</dd>
        </div>
        <div>
          <dt>Rule Version</dt>
          <dd>{source.ruleVersion}</dd>
        </div>
      </dl>
      {href && (
        <p className="uwg-provenance__link">
          Official source:{' '}
          <a href={href} target="_blank" rel="noopener noreferrer">
            {href}
          </a>
        </p>
      )}
      {source.notes && <p className="uwg-muted">{source.notes}</p>}
    </aside>
  );
}

export function NavigatorPanel({ state, onChange, route }) {
  return (
    <section className="uwg-panel" aria-labelledby="uwg-nav-heading">
      <h2 id="uwg-nav-heading">Jurisdiction &amp; Decision Navigator</h2>
      <p className="uwg-muted">
        Select your State/UT, authority tier, worker type, and task to identify the right official
        office and spot conflicts before submitting anything. Do not enter personal IDs or OTPs.
      </p>

      <div className="uwg-form-grid">
        <div className="uwg-field">
          <label htmlFor="uwg-jurisdiction">State / UT Geography</label>
          <select
            id="uwg-jurisdiction"
            className="uwg-select"
            value={state.jurisdictionId}
            onChange={(e) => onChange('jurisdictionId', e.target.value)}
          >
            {JURISDICTION_PROFILES.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>
        </div>

        <div className="uwg-field">
          <label htmlFor="uwg-tier">Preferred Authority Tier</label>
          <select
            id="uwg-tier"
            className="uwg-select"
            value={state.tierId}
            onChange={(e) => onChange('tierId', e.target.value)}
          >
            {AUTHORITY_TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="uwg-field">
          <label htmlFor="uwg-area">Area Type</label>
          <select
            id="uwg-area"
            className="uwg-select"
            value={state.areaType}
            onChange={(e) => onChange('areaType', e.target.value)}
          >
            {AREA_TYPES.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </div>

        <div className="uwg-field">
          <label htmlFor="uwg-worker-cat">Worker Category</label>
          <select
            id="uwg-worker-cat"
            className="uwg-select"
            value={state.workerCategoryId}
            onChange={(e) => onChange('workerCategoryId', e.target.value)}
          >
            {WORKER_CATEGORIES.map((w) => (
              <option key={w.id} value={w.id}>
                {w.label}
              </option>
            ))}
          </select>
        </div>

        <div className="uwg-field uwg-field--full">
          <label htmlFor="uwg-task">What Do You Need to Do?</label>
          <select
            id="uwg-task"
            className="uwg-select"
            value={state.taskId}
            onChange={(e) => onChange('taskId', e.target.value)}
          >
            {TASK_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label} — {t.description}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="uwg-fieldset">
        <legend>Decision Checkpoints (no personal IDs required)</legend>
        <div className="uwg-checks-grid">
          <label className="uwg-check">
            <input
              type="checkbox"
              checked={state.hasEshramUan}
              onChange={(e) => onChange('hasEshramUan', e.target.checked)}
            />
            <span>I already have an e-Shram registration</span>
          </label>
          <label className="uwg-check">
            <input
              type="checkbox"
              checked={state.hasStateBoardCard}
              onChange={(e) => onChange('hasStateBoardCard', e.target.checked)}
            />
            <span>I also hold a State welfare / BOCW board card</span>
          </label>
          <label className="uwg-check">
            <input
              type="checkbox"
              checked={state.otpAccessLost}
              onChange={(e) => onChange('otpAccessLost', e.target.checked)}
            />
            <span>I lost access to my Aadhaar-linked mobile OTP</span>
          </label>
          <label className="uwg-check">
            <input
              type="checkbox"
              checked={state.moneyDemanded}
              onChange={(e) => onChange('moneyDemanded', e.target.checked)}
            />
            <span>Someone demanded OTP, bank PIN, or unofficial fees</span>
          </label>
        </div>
      </fieldset>

      {route.warnings.length > 0 && (
        <div className="uwg-stack" role="region" aria-label="Guidance alerts">
          {route.warnings.map((w) => (
            <div key={w.id} className={`uwg-alert uwg-alert--${w.severity}`} role="alert">
              <strong>{w.title}</strong>
              <p>{w.message}</p>
            </div>
          ))}
        </div>
      )}

      <div className="uwg-card">
        <div className="uwg-card__head">
          <h3>Recommended Official Pathway</h3>
          <StatusBadge
            status={route.primarySource?.evaluation?.status || route.jurisdiction.freshnessState}
            badge={route.primarySource?.evaluation?.badge}
          />
        </div>
        <p>
          <strong>Target Authority:</strong> {route.authorityLabel}
        </p>
        <p>
          <strong>Authority Tier:</strong> {route.recommendedTier.label}
        </p>
        <p>
          <strong>State Board Note:</strong> {route.jurisdiction.stateBoardNote}
        </p>
        <p>
          <strong>Local Channel:</strong> {route.localChannelHint}
        </p>
        <p className="uwg-muted">{route.jurisdiction.localBodyNote}</p>
      </div>

      <h3>Central, State, District &amp; Local-Body Differences</h3>
      <div className="uwg-table-wrap">
        <table className="uwg-table">
          <thead>
            <tr>
              <th scope="col">Tier</th>
              <th scope="col">Typically Handles</th>
              <th scope="col">Does Not Handle</th>
            </tr>
          </thead>
          <tbody>
            {AUTHORITY_TIERS.map((tier) => (
              <tr
                key={tier.id}
                className={tier.id === route.recommendedTier.id ? 'uwg-row--highlight' : undefined}
              >
                <th scope="row">{tier.label}</th>
                <td>{tier.handles}</td>
                <td>{tier.doesNotHandle}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ProvenanceCard source={route.primarySource} />
    </section>
  );
}

export function DocumentsPanel({ checklist, onToggleDoc, route }) {
  return (
    <section className="uwg-panel" aria-labelledby="uwg-docs-heading">
      <div className="uwg-card__head">
        <h2 id="uwg-docs-heading">Document Preparation Checklist</h2>
        <span className="uwg-pill" aria-live="polite">
          {checklist.completed} / {checklist.total} prepared ({checklist.percent}%)
        </span>
      </div>
      <p className="uwg-muted">
        Tailored for <strong>{route.workerCategory.label}</strong> — <strong>{route.task.label}</strong>.
        No file uploads are accepted here. Check items off privately for your own readiness.
      </p>

      <div
        className="uwg-progress"
        role="progressbar"
        aria-valuenow={checklist.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Document preparation progress"
      >
        <div className="uwg-progress__fill" style={{ width: `${checklist.percent}%` }} />
      </div>

      <ul className="uwg-list">
        {checklist.items.map((item) => {
          const href = item.source ? safeHttpUrl(item.source.sourceUrl) : '';
          return (
            <li key={item.id} className="uwg-list-item">
              <label className="uwg-check uwg-check--top">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => onToggleDoc(item.id)}
                />
                <span>
                  <strong>{item.label}</strong>
                  <span className="uwg-block uwg-muted">{item.tip}</span>
                </span>
              </label>
              {item.source && (
                <div className="uwg-inline-meta">
                  <StatusBadge status={item.evaluation.status} badge={item.evaluation.badge} />
                  <span>{item.source.authority}</span>
                  <span>Verified: {item.source.lastVerifiedAt}</span>
                  {href && (
                    <a href={href} target="_blank" rel="noopener noreferrer">
                      Official link
                    </a>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function StagesPanel() {
  return (
    <section className="uwg-panel" aria-labelledby="uwg-stages-heading">
      <h2 id="uwg-stages-heading">Process Stages</h2>
      <p className="uwg-muted">
        Follow each step on official portals only. Timelines are not fabricated here — verify any
        notified service charters on the linked authority portal.
      </p>
      <ol className="uwg-stage-list">
        {PROCESS_STAGES.map((stage) => {
          const source = getSourceById(stage.sourceId);
          const evaluation = source ? evaluateSourceStatus(source) : null;
          const href = source ? safeHttpUrl(source.sourceUrl) : '';
          return (
            <li key={stage.id} className="uwg-card">
              <div className="uwg-card__head">
                <h3>
                  Step {stage.order}: {stage.title}
                </h3>
                {evaluation && <StatusBadge status={evaluation.status} badge={evaluation.badge} />}
              </div>
              <p>{stage.summary}</p>
              <p>
                <strong>Official action:</strong> {stage.officialAction}
              </p>
              <p className="uwg-muted">{stage.slaNote}</p>
              {href && (
                <p className="uwg-provenance__link">
                  Reference:{' '}
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {source.title}
                  </a>{' '}
                  (verified {source.lastVerifiedAt}, v{source.ruleVersion})
                </p>
              )}
            </li>
          );
        })}
      </ol>

      <h2>Common Status Explanations</h2>
      <div className="uwg-grid-2">
        {STATUS_EXPLANATIONS.map((item) => {
          const source = getSourceById(item.sourceId);
          const href = source ? safeHttpUrl(source.sourceUrl) : '';
          return (
            <article key={item.id} className="uwg-card">
              <h3>{item.label}</h3>
              <p>{item.meaning}</p>
              <p>
                <strong>Possible cause:</strong> {item.possibleCause}
              </p>
              <p>
                <strong>Safe next step:</strong> {item.safeNextStep}
              </p>
              <p className="uwg-muted">{item.escalationHint}</p>
              {href && (
                <a href={href} target="_blank" rel="noopener noreferrer">
                  Official reference ({source.lastVerifiedAt})
                </a>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function SchemesPanel({ schemes, workerCategoryLabel }) {
  return (
    <section className="uwg-panel" aria-labelledby="uwg-schemes-heading">
      <h2 id="uwg-schemes-heading">Scheme Linkage Map</h2>
      <p className="uwg-muted">
        Showing informational linkages relevant to <strong>{workerCategoryLabel}</strong>. Holding
        an e-Shram card does <strong>not</strong> guarantee automatic approval or payout; check each
        scheme’s official portal separately.
      </p>
      <div className="uwg-table-wrap">
        <table className="uwg-table">
          <thead>
            <tr>
              <th scope="col">Scheme / Record</th>
              <th scope="col">Tier</th>
              <th scope="col">Linkage Rule</th>
              <th scope="col">Status &amp; Source</th>
            </tr>
          </thead>
          <tbody>
            {schemes.map((scheme) => {
              const href = scheme.source ? safeHttpUrl(scheme.source.sourceUrl) : '';
              return (
                <tr key={scheme.id}>
                  <th scope="row">
                    {scheme.schemeName}
                    {scheme.dataKind === 'illustrative_demo' && (
                      <span className="uwg-block uwg-tag-demo">Illustrative demo</span>
                    )}
                    <span className="uwg-block uwg-muted">{scheme.description}</span>
                  </th>
                  <td>{scheme.tier}</td>
                  <td>
                    {scheme.requiresSeparateApplication
                      ? 'Separate application required'
                      : 'Check / exclusion only'}
                    <span className="uwg-block uwg-muted">{scheme.linkageType}</span>
                    {scheme.conflictNote && (
                      <span className="uwg-block uwg-note-warn">{scheme.conflictNote}</span>
                    )}
                  </td>
                  <td>
                    {scheme.evaluation && (
                      <StatusBadge
                        status={scheme.evaluation.status}
                        badge={scheme.evaluation.badge}
                      />
                    )}
                    {scheme.source && (
                      <div className="uwg-source-mini">
                        <span>{scheme.source.authority}</span>
                        <span>Verified: {scheme.source.lastVerifiedAt}</span>
                        <span>Rule: {scheme.source.ruleVersion}</span>
                        {href && (
                          <a href={href} target="_blank" rel="noopener noreferrer">
                            Open portal
                          </a>
                        )}
                      </div>
                    )}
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

export function SourcesPanel({
  sources,
  filters,
  onFilterChange,
  onResetFilters,
  emptyTitle,
  emptyMessage,
  resetLabel,
}) {
  return (
    <section className="uwg-panel" aria-labelledby="uwg-sources-heading">
      <h2 id="uwg-sources-heading">Official Sources &amp; Freshness Directory</h2>
      <p className="uwg-muted">
        All official URLs are restricted to HTTPS <code>.gov.in</code> or <code>.nic.in</code>{' '}
        domains. Records older than 180 days are automatically promoted to <strong>[OUTDATED]</strong>.
      </p>

      <div className="uwg-form-grid">
        <div className="uwg-field">
          <label htmlFor="uwg-src-tier">Filter by Tier</label>
          <select
            id="uwg-src-tier"
            className="uwg-select"
            value={filters.tier}
            onChange={(e) => onFilterChange('tier', e.target.value)}
          >
            <option value="all">All tiers</option>
            {AUTHORITY_TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="uwg-field">
          <label htmlFor="uwg-src-status">Filter by Data Status</label>
          <select
            id="uwg-src-status"
            className="uwg-select"
            value={filters.status}
            onChange={(e) => onFilterChange('status', e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="conflicting">Conflicting</option>
            <option value="incomplete">Incomplete</option>
            <option value="unavailable">Unavailable</option>
            <option value="outdated">Outdated (&gt;180 days)</option>
          </select>
        </div>

        <div className="uwg-field uwg-field--full">
          <label htmlFor="uwg-src-query">Search Authority, Geography, or Title</label>
          <input
            id="uwg-src-query"
            type="search"
            className="uwg-input"
            placeholder="e.g., Maharashtra, UIDAI, BOCW, grievance"
            value={filters.query}
            onChange={(e) => onFilterChange('query', e.target.value)}
          />
        </div>
      </div>

      {sources.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          message={emptyMessage}
          actionLabel={resetLabel}
          onAction={onResetFilters}
        />
      ) : (
        <div className="uwg-grid-2">
          {sources.map((src) => {
            const href = safeHttpUrl(src.sourceUrl);
            return (
              <article key={src.id} className="uwg-card">
                <div className="uwg-card__head">
                  <h3>{src.title}</h3>
                  <StatusBadge status={src.evaluation.status} badge={src.evaluation.badge} />
                </div>
                <p>
                  <strong>Authority:</strong> {src.authority}
                </p>
                <p className="uwg-muted">
                  {src.geography} • Tier: {src.tier} • Rule: {src.ruleVersion} • Verified:{' '}
                  {src.lastVerifiedAt}
                  {typeof src.evaluation.ageDays === 'number'
                    ? ` (${src.evaluation.ageDays}d old)`
                    : ''}
                </p>
                {src.dataKind === 'illustrative_demo' && (
                  <p className="uwg-tag-demo">Illustrative demo record</p>
                )}
                {src.notes && <p className="uwg-muted">{src.notes}</p>}
                {href && (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {href}
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function EscalationPanel({
  state,
  onChange,
  consentGiven,
  onConsentChange,
  storageMessage,
  onSaveDraft,
  onClearDraft,
  onExport,
}) {
  return (
    <section className="uwg-panel" aria-labelledby="uwg-esc-heading">
      <h2 id="uwg-esc-heading">Safe Escalation Ladder</h2>
      <ol className="uwg-stage-list">
        {ESCALATION_LADDER.map((item) => {
          const source = getSourceById(item.sourceId);
          const href = source ? safeHttpUrl(source.sourceUrl) : '';
          return (
            <li key={item.step} className="uwg-card">
              <h3>
                {item.step}. {item.level}
              </h3>
              <p>
                <strong>Authority:</strong> {item.authority}
              </p>
              <p>{item.whenToUse}</p>
              <p className="uwg-muted">
                <strong>Safety tip:</strong> {item.safetyTip}
              </p>
              {href && (
                <a href={href} target="_blank" rel="noopener noreferrer">
                  Open {source.title} (verified {source.lastVerifiedAt})
                </a>
              )}
            </li>
          );
        })}
      </ol>

      <h2>Optional Local Notes &amp; Redacted Export</h2>
      <p className="uwg-muted">
        Nothing leaves your browser. Data is saved in <code>localStorage</code> ONLY if you opt in
        below, and personal identifiers (Aadhaar, UAN, phone, email, OTP, bank/IFSC/UPI, names) are
        automatically redacted before saving or exporting.
      </p>

      <div className="uwg-field">
        <label htmlFor="uwg-notes">Preparation Notes (no IDs, OTPs, or phone numbers)</label>
        <textarea
          id="uwg-notes"
          className="uwg-textarea"
          value={state.notes}
          onChange={(e) => onChange('notes', e.target.value)}
          placeholder="Example: Ask CSC about biometric update hours and keep receipt date."
        />
      </div>

      <div className="uwg-field">
        <label htmlFor="uwg-followup">Follow-Up Reminder (non-sensitive)</label>
        <textarea
          id="uwg-followup"
          className="uwg-textarea"
          value={state.followUpNote}
          onChange={(e) => onChange('followUpNote', e.target.value)}
          placeholder="Example: Re-check bank seeding status after visiting the branch."
        />
      </div>

      <label className="uwg-check uwg-consent">
        <input
          type="checkbox"
          checked={consentGiven}
          onChange={(e) => onConsentChange(e.target.checked)}
        />
        <span>
          I explicitly consent to saving this redacted draft locally in my browser. Unchecking
          immediately removes saved data.
        </span>
      </label>

      <div className="uwg-actions">
        <button type="button" className="uwg-btn uwg-btn--primary" onClick={onSaveDraft}>
          Save Local Draft
        </button>
        <button type="button" className="uwg-btn" onClick={() => onExport('txt')}>
          Export Redacted .txt
        </button>
        <button type="button" className="uwg-btn" onClick={() => onExport('json')}>
          Export Redacted .json
        </button>
        <button type="button" className="uwg-btn uwg-btn--danger" onClick={onClearDraft}>
          Clear Local Data
        </button>
      </div>

      {storageMessage && (
        <p className="uwg-status-msg" role="status" aria-live="polite">
          {storageMessage}
        </p>
      )}
    </section>
  );
}

export function CorrectionReportPanel({
  form,
  onFormChange,
  onSubmit,
  result,
  onDownloadDraft,
}) {
  return (
    <section className="uwg-panel" aria-labelledby="uwg-corr-heading">
      <h2 id="uwg-corr-heading">Report a Source or Rule Correction (Local Draft Only)</h2>
      <p className="uwg-muted">
        Build an unsent local JSON draft to flag outdated URLs, rule changes, conflicting guidance,
        accessibility barriers, or privacy concerns. Never include Aadhaar, UAN, phone, email, OTP,
        or personal case details.
      </p>

      <form
        className="uwg-form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        noValidate
      >
        <div className="uwg-field">
          <label htmlFor="uwg-corr-type">Issue Type</label>
          <select
            id="uwg-corr-type"
            className="uwg-select"
            value={form.issueType}
            onChange={(e) => onFormChange('issueType', e.target.value)}
          >
            {CORRECTION_ISSUE_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="uwg-field">
          <label htmlFor="uwg-corr-geo">Affected Geography</label>
          <input
            id="uwg-corr-geo"
            type="text"
            className="uwg-input"
            placeholder="e.g., Maharashtra or All India"
            value={form.geography}
            onChange={(e) => onFormChange('geography', e.target.value)}
          />
        </div>

        <div className="uwg-field uwg-field--full">
          <label htmlFor="uwg-corr-url">Optional Official URL (.gov.in / .nic.in HTTPS)</label>
          <input
            id="uwg-corr-url"
            type="url"
            className="uwg-input"
            placeholder="https://eshram.gov.in/..."
            value={form.officialUrl}
            onChange={(e) => onFormChange('officialUrl', e.target.value)}
          />
        </div>

        <div className="uwg-field uwg-field--full">
          <label htmlFor="uwg-corr-summary">Summary of Issue (min 15 characters, no personal data)</label>
          <textarea
            id="uwg-corr-summary"
            className="uwg-textarea"
            placeholder="Describe what link, rule version, or conflict needs updating."
            value={form.summary}
            onChange={(e) => onFormChange('summary', e.target.value)}
          />
        </div>

        <div className="uwg-field uwg-field--full">
          <button type="submit" className="uwg-btn uwg-btn--primary">
            Validate &amp; Build Local Draft
          </button>
        </div>
      </form>

      {result && !result.valid && (
        <div className="uwg-alert uwg-alert--high" role="alert">
          <strong>{result.blockedForPrivacy ? 'Blocked for Privacy Safety' : 'Validation Needed'}</strong>
          <ul>
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.valid && result.draft && (
        <div className="uwg-card" role="status" aria-live="polite">
          <div className="uwg-card__head">
            <h3>Local Correction Draft Ready (Not Sent)</h3>
            <button type="button" className="uwg-btn" onClick={onDownloadDraft}>
              Download Draft JSON
            </button>
          </div>
          <pre className="uwg-code">{JSON.stringify(result.draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}
