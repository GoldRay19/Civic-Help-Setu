import {
  CORRECTION_ISSUE_TYPES,
  CROWD_SCALES,
  DEMO_SCENARIOS,
  EVENT_TYPES,
  GEOGRAPHY_PROFILES,
  JURISDICTION_TIERS,
  ROAD_IMPACT_OPTIONS,
  ROAD_OWNER_OPTIONS,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import { ALLOWED_FRESHNESS_STATES } from './schema.js';

const FRESHNESS_LABELS = {
  verified: 'Verified',
  outdated: 'Outdated / Historical',
  conflicting: 'Conflicting',
  unavailable: 'Unavailable',
  incomplete: 'Incomplete',
};

function SourceProvenanceCard({ source }) {
  const state = source.freshness.effectiveState;
  const isDemo = source.dataKind === 'illustrative_demo';

  return (
    <article
      className={`pe-card pe-source-card pe-state-${state}`}
      data-testid={`source-card-${source.id}`}
    >
      <div className="pe-source-header">
        <div>
          <h4 className="pe-card-title">{source.title}</h4>
          <p className="pe-meta-line">
            <strong>Authority:</strong> {source.authority}
          </p>
        </div>
        <div className="pe-badge-group">
          <span className={`pe-badge pe-badge-${state}`}>
            {FRESHNESS_LABELS[state] || state}
          </span>
          <span className="pe-badge pe-badge-tier">{source.tier.toUpperCase()}</span>
          {isDemo && <span className="pe-badge pe-badge-demo">Illustrative Demo</span>}
        </div>
      </div>

      <dl className="pe-provenance-grid">
        <div>
          <dt>Geography</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Rule Version</dt>
          <dd>{source.ruleVersion}</dd>
        </div>
        <div>
          <dt>Last Verified</dt>
          <dd>
            {source.lastVerifiedAt}
            {source.freshness.ageDays !== null ? ` (${source.freshness.ageDays}d ago)` : ''}
          </dd>
        </div>
        <div>
          <dt>Official Source</dt>
          <dd>
            {source.freshness.effectiveState === 'unavailable' ? (
              <span className="pe-muted">Link marked unavailable during review</span>
            ) : source.cleanUrl ? (
              <a
                href={source.cleanUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pe-link"
              >
                {source.cleanUrl}
              </a>
            ) : (
              <span className="pe-muted">No valid official URL</span>
            )}
          </dd>
        </div>
      </dl>

      {source.freshness.withholdOperationalReliance && (
        <div className="pe-inline-alert" role="note">
          <strong>Verify directly before relying on this record:</strong>{' '}
          {source.freshness.reasons.join(' ')}
        </div>
      )}

      {source.notes && <p className="pe-card-note">{source.notes}</p>}
    </article>
  );
}

export function IntakePanel({ intake, errors, warnings, onChange, onNext }) {
  return (
    <section aria-labelledby="pe-intake-heading" className="pe-panel">
      <h2 id="pe-intake-heading" className="pe-panel-title">
        1. Event &amp; Jurisdiction Intake
      </h2>
      <p className="pe-panel-desc">
        Answer these non-personal decision questions to tailor your authority checklist, document
        list, and escalation options. Do not enter names, phone numbers, Aadhaar, or home addresses.
      </p>

      <div className="pe-form-grid">
        <div className="pe-field">
          <label htmlFor="pe-geo">State / City Jurisdiction Profile</label>
          <select
            id="pe-geo"
            value={intake.geographyProfile}
            aria-invalid={Boolean(errors.geographyProfile)}
            aria-describedby={errors.geographyProfile ? 'pe-geo-err' : undefined}
            onChange={(e) => onChange('geographyProfile', e.target.value)}
          >
            {GEOGRAPHY_PROFILES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
          {errors.geographyProfile && (
            <p id="pe-geo-err" className="pe-error" role="alert">
              {errors.geographyProfile}
            </p>
          )}
        </div>

        <div className="pe-field">
          <label htmlFor="pe-event-type">Event Category</label>
          <select
            id="pe-event-type"
            value={intake.eventType}
            aria-invalid={Boolean(errors.eventType)}
            aria-describedby={errors.eventType ? 'pe-event-err' : undefined}
            onChange={(e) => {
              const selected = EVENT_TYPES.find((ev) => ev.id === e.target.value);
              onChange('eventType', e.target.value);
              if (selected) onChange('roadImpact', selected.defaultRoadImpact);
            }}
          >
            {EVENT_TYPES.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.label}
              </option>
            ))}
          </select>
          {errors.eventType && (
            <p id="pe-event-err" className="pe-error" role="alert">
              {errors.eventType}
            </p>
          )}
        </div>

        <div className="pe-field">
          <label htmlFor="pe-crowd">Expected Crowd Scale</label>
          <select
            id="pe-crowd"
            value={intake.crowdScale}
            aria-invalid={Boolean(errors.crowdScale)}
            onChange={(e) => onChange('crowdScale', e.target.value)}
          >
            {CROWD_SCALES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="pe-field">
          <label htmlFor="pe-road-impact">Public Road / Traffic Impact</label>
          <select
            id="pe-road-impact"
            value={intake.roadImpact}
            aria-invalid={Boolean(errors.roadImpact)}
            onChange={(e) => onChange('roadImpact', e.target.value)}
          >
            {ROAD_IMPACT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="pe-field">
          <label htmlFor="pe-road-owner">Road / Venue Frontage Ownership</label>
          <select
            id="pe-road-owner"
            value={intake.roadOwner}
            aria-invalid={Boolean(errors.roadOwner)}
            onChange={(e) => onChange('roadOwner', e.target.value)}
          >
            {ROAD_OWNER_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="pe-field">
          <label htmlFor="pe-event-date">Planned Event Date (optional)</label>
          <input
            id="pe-event-date"
            type="date"
            value={intake.eventDate}
            aria-invalid={Boolean(errors.eventDate)}
            aria-describedby={errors.eventDate ? 'pe-date-err' : 'pe-date-help'}
            onChange={(e) => onChange('eventDate', e.target.value)}
          />
          <span id="pe-date-help" className="pe-help">
            Used only locally to flag short lead times or past dates.
          </span>
          {errors.eventDate && (
            <p id="pe-date-err" className="pe-error" role="alert">
              {errors.eventDate}
            </p>
          )}
        </div>
      </div>

      <fieldset className="pe-fieldset">
        <legend>Additional Permission Triggers</legend>
        <label className="pe-checkbox-row">
          <input
            type="checkbox"
            checked={intake.usesAmplifiedSound}
            onChange={(e) => onChange('usesAmplifiedSound', e.target.checked)}
          />
          <span>Amplified sound, PA system, or loudspeakers will be used</span>
        </label>
        <label className="pe-checkbox-row">
          <input
            type="checkbox"
            checked={intake.hasTempStructures}
            onChange={(e) => onChange('hasTempStructures', e.target.checked)}
          />
          <span>Temporary stage, tent/pandal, lighting rig, or generator planned</span>
        </label>
      </fieldset>

      {warnings.length > 0 && (
        <div className="pe-warnings" aria-label="Jurisdiction and safety notes">
          {warnings.map((w) => (
            <div key={w.id} className={`pe-warning-item pe-sev-${w.severity}`} role="status">
              {w.text}
            </div>
          ))}
        </div>
      )}

      <div className="pe-panel-actions">
        <button type="button" className="pe-btn pe-btn-primary" onClick={onNext}>
          View Applicable Authorities →
        </button>
      </div>
    </section>
  );
}

export function AuthoritiesPanel({ plan, relevantSources, onPrev, onNext }) {
  return (
    <section aria-labelledby="pe-auth-heading" className="pe-panel">
      <h2 id="pe-auth-heading" className="pe-panel-title">
        2. Central, State, District &amp; Local-Body Authorities
      </h2>
      <p className="pe-panel-desc">
        Selected profile: <strong>{plan.profile.label}</strong>. {plan.profile.commissionerateNote}{' '}
        {plan.profile.leadTimeNote}
      </p>

      <div className="pe-tier-grid">
        {plan.applicableTiers.map((tier) => (
          <article
            key={tier.id}
            className={`pe-card pe-tier-card ${tier.applicable ? 'pe-tier-active' : 'pe-tier-reference'}`}
          >
            <div className="pe-source-header">
              <h3 className="pe-card-title">{tier.label}</h3>
              <span className={`pe-badge ${tier.applicable ? 'pe-badge-verified' : 'pe-badge-tier'}`}>
                {tier.applicable ? 'Likely Relevant' : 'Reference Only'}
              </span>
            </div>
            <p className="pe-card-note">
              <strong>Focus for your scenario:</strong> {tier.primaryFocus}
            </p>
            <p className="pe-meta-line">
              <strong>How this tier differs:</strong> {tier.keyDifference}
            </p>
            <ul className="pe-list">
              {tier.typicalRoles.map((role) => (
                <li key={role}>{role}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <h3 className="pe-subheading">Official Portal References for This Profile</h3>
      <p className="pe-help-block">
        Authority, official HTTPS URL, last-verified date, geography, and rule version are shown at
        point of use. Verify current notices directly before applying.
      </p>
      <div className="pe-stack">
        {relevantSources.slice(0, 6).map((src) => (
          <SourceProvenanceCard key={src.id} source={src} />
        ))}
      </div>

      <div className="pe-panel-actions">
        <button type="button" className="pe-btn" onClick={onPrev}>
          ← Back to Intake
        </button>
        <button type="button" className="pe-btn pe-btn-primary" onClick={onNext}>
          Prepare Documents →
        </button>
      </div>
    </section>
  );
}

export function DocumentsPanel({
  items,
  checkedIds,
  onToggle,
  onSaveDraft,
  onRestoreDraft,
  onClearDraft,
  storageMessage,
  onPrev,
  onNext,
}) {
  const requiredItems = items.filter((item) => item.priority === 'required');
  const requiredDone = requiredItems.filter((item) => checkedIds.includes(item.id)).length;
  const totalDone = items.filter((item) => checkedIds.includes(item.id)).length;

  return (
    <section aria-labelledby="pe-docs-heading" className="pe-panel">
      <h2 id="pe-docs-heading" className="pe-panel-title">
        3. Document Preparation Checklist (No File Uploads)
      </h2>
      <p className="pe-panel-desc">
        Keep personal data to a minimum. Civic Help Setu does not accept PDF, photo, ID-proof, or
        route-map uploads—use this checklist purely to track your private preparation.
      </p>

      <div className="pe-progress-box">
        <div className="pe-progress-row">
          <strong role="status" aria-live="polite">
            {requiredDone} of {requiredItems.length} core items checked ({totalDone} of {items.length}{' '}
            total)
          </strong>
        </div>
        <progress
          value={requiredDone}
          max={Math.max(1, requiredItems.length)}
          aria-label="Core document checklist progress"
          className="pe-progress"
        />
      </div>

      <div className="pe-stack">
        {items.map((item) => {
          const checked = checkedIds.includes(item.id);
          return (
            <label key={item.id} className={`pe-card pe-check-card ${checked ? 'pe-checked' : ''}`}>
              <input type="checkbox" checked={checked} onChange={() => onToggle(item.id)} />
              <div>
                <div className="pe-check-top">
                  <span className="pe-check-label">{item.label}</span>
                  <span className={`pe-badge pe-badge-prio-${item.priority}`}>{item.priority}</span>
                  <span className="pe-badge pe-badge-tier">{item.tier.toUpperCase()}</span>
                </div>
                <p className="pe-card-note">
                  <strong>{item.stage}:</strong> {item.detail}
                </p>
              </div>
            </label>
          );
        })}
      </div>

      <div className="pe-storage-box">
        <p className="pe-help-block">
          <strong>Optional device-only save:</strong> Saves only your dropdown selections and
          checkbox flags in this browser. Do not save on shared/public computers.
        </p>
        <div className="pe-btn-row">
          <button type="button" className="pe-btn" onClick={onSaveDraft}>
            Save selections on this device
          </button>
          <button type="button" className="pe-btn" onClick={onRestoreDraft}>
            Restore saved draft
          </button>
          <button type="button" className="pe-btn pe-btn-danger" onClick={onClearDraft}>
            Clear saved copy
          </button>
        </div>
        {storageMessage && (
          <p className="pe-status-msg" role="status" aria-live="polite">
            {storageMessage}
          </p>
        )}
      </div>

      <div className="pe-panel-actions">
        <button type="button" className="pe-btn" onClick={onPrev}>
          ← Back to Authorities
        </button>
        <button type="button" className="pe-btn pe-btn-primary" onClick={onNext}>
          Process Stages &amp; Status →
        </button>
      </div>
    </section>
  );
}

export function ProcessPanel({ stages, onPrev, onNext }) {
  return (
    <section aria-labelledby="pe-process-heading" className="pe-panel">
      <h2 id="pe-process-heading" className="pe-panel-title">
        4. Typical Process Stages &amp; Status Explanations
      </h2>
      <p className="pe-panel-desc">
        Processes vary by state and city. Civic Help Setu does not track live application status,
        guarantee processing timelines, or issue permissions.
      </p>

      <ol className="pe-stage-list">
        {stages.map((stage) => (
          <li key={stage.id} className="pe-card pe-stage-card">
            <h3 className="pe-card-title">
              Stage {stage.step}: {stage.title}
            </h3>
            <p className="pe-card-note">{stage.summary}</p>
            {stage.tailoredNotes.length > 0 && (
              <ul className="pe-list">
                {stage.tailoredNotes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
            <p className="pe-meta-line">
              <strong>Important boundary:</strong> {stage.doesNotMean}
            </p>
          </li>
        ))}
      </ol>

      <h3 className="pe-subheading">What Official Status Labels Commonly Mean</h3>
      <div className="pe-status-grid">
        {STATUS_EXPLANATIONS.map((st) => (
          <article key={st.id} className="pe-card">
            <div className="pe-source-header">
              <h4 className="pe-card-title">{st.label}</h4>
              <span className={`pe-badge ${st.isApproval ? 'pe-badge-verified' : 'pe-badge-tier'}`}>
                {st.isApproval ? 'Written Permission' : 'Not Final Approval'}
              </span>
            </div>
            <p className="pe-card-note">{st.meaning}</p>
            <p className="pe-meta-line">
              <strong>Suggested next step:</strong> {st.nextStep}
            </p>
          </article>
        ))}
      </div>

      <div className="pe-panel-actions">
        <button type="button" className="pe-btn" onClick={onPrev}>
          ← Back to Documents
        </button>
        <button type="button" className="pe-btn pe-btn-primary" onClick={onNext}>
          Sources &amp; Escalation →
        </button>
      </div>
    </section>
  );
}

export function SourcesAndEscalationPanel({
  filteredSources,
  escalations,
  filters,
  onFilterChange,
  onResetFilters,
  onPrev,
  onNext,
}) {
  return (
    <section aria-labelledby="pe-sources-heading" className="pe-panel">
      <h2 id="pe-sources-heading" className="pe-panel-title">
        5. Official Source Index, Freshness Checks &amp; Safe Escalation
      </h2>
      <p className="pe-panel-desc">
        Inspect source provenance and freshness before acting on any notice. Outdated, conflicting,
        incomplete, and unavailable records are flagged transparently and must be verified with the
        issuing office.
      </p>

      <div className="pe-filter-bar" role="region" aria-label="Filter official sources">
        <div className="pe-field">
          <label htmlFor="pe-filter-tier">Tier</label>
          <select
            id="pe-filter-tier"
            value={filters.tier}
            onChange={(e) => onFilterChange('tier', e.target.value)}
          >
            <option value="all">All tiers</option>
            {JURISDICTION_TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="pe-field">
          <label htmlFor="pe-filter-fresh">Freshness State</label>
          <select
            id="pe-filter-fresh"
            value={filters.freshness}
            onChange={(e) => onFilterChange('freshness', e.target.value)}
          >
            <option value="all">All states</option>
            {ALLOWED_FRESHNESS_STATES.map((st) => (
              <option key={st} value={st}>
                {FRESHNESS_LABELS[st] || st}
              </option>
            ))}
          </select>
        </div>

        <div className="pe-field">
          <label htmlFor="pe-filter-scenario">Review Scenario</label>
          <select
            id="pe-filter-scenario"
            value={filters.scenario}
            onChange={(e) => onFilterChange('scenario', e.target.value)}
          >
            {DEMO_SCENARIOS.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.label}
              </option>
            ))}
          </select>
        </div>

        <div className="pe-field pe-field-grow">
          <label htmlFor="pe-filter-query">Search Authority / Rule / City</label>
          <input
            id="pe-filter-query"
            type="search"
            value={filters.query}
            placeholder="e.g., Goa, Noise, MCD, Triathlon"
            onChange={(e) => onFilterChange('query', e.target.value)}
          />
        </div>

        <button type="button" className="pe-btn" onClick={onResetFilters}>
          Reset filters
        </button>
      </div>

      <p className="pe-status-msg" role="status" aria-live="polite">
        Showing {filteredSources.length} reference{filteredSources.length === 1 ? '' : 's'}.
      </p>

      {filteredSources.length === 0 ? (
        <div className="pe-empty-box" role="status">
          <p>
            <strong>No matching records found.</strong> Clear your filters or switch Review
            Scenario back to Default. When no local rule is indexed, consult the official state
            police and municipal portals directly.
          </p>
          <button type="button" className="pe-btn" onClick={onResetFilters}>
            Clear filters
          </button>
        </div>
      ) : (
        <div className="pe-stack">
          {filteredSources.map((src) => (
            <SourceProvenanceCard key={src.id} source={src} />
          ))}
        </div>
      )}

      <h3 className="pe-subheading">Safe &amp; Lawful Escalation Options</h3>
      <div className="pe-status-grid">
        {escalations.map((esc) => (
          <article
            key={esc.id}
            className={`pe-card ${esc.highlighted ? 'pe-tier-active' : ''}`}
          >
            <div className="pe-source-header">
              <h4 className="pe-card-title">{esc.title}</h4>
              <span className="pe-badge pe-badge-tier">{esc.tier.toUpperCase()}</span>
            </div>
            <p className="pe-card-note">
              <strong>When to use:</strong> {esc.when}
            </p>
            <p className="pe-card-note">{esc.action}</p>
            {esc.url && (
              <p className="pe-meta-line">
                <a href={esc.url} target="_blank" rel="noopener noreferrer" className="pe-link">
                  {esc.url}
                </a>
              </p>
            )}
            <p className="pe-meta-line pe-muted">{esc.safetyNote}</p>
          </article>
        ))}
      </div>

      <div className="pe-panel-actions">
        <button type="button" className="pe-btn" onClick={onPrev}>
          ← Back to Process
        </button>
        <button type="button" className="pe-btn pe-btn-primary" onClick={onNext}>
          Report a Source Correction →
        </button>
      </div>
    </section>
  );
}

export function CorrectionPanel({
  form,
  errors,
  preview,
  findings,
  copiedMsg,
  onFieldChange,
  onGenerate,
  onCopy,
  onReset,
  onPrev,
}) {
  return (
    <section aria-labelledby="pe-corr-heading" className="pe-panel">
      <h2 id="pe-corr-heading" className="pe-panel-title">
        6. Privacy-Minimized Source Correction Draft
      </h2>
      <p className="pe-panel-desc">
        Found a broken `.gov.in`/`.nic.in` link, outdated rule version, or conflicting traffic
        diversion notice? Generate a redacted plain-text correction draft locally.{' '}
        <strong>Nothing is sent to any server or attached as a file.</strong>
      </p>

      <form
        className="pe-form-stack"
        onSubmit={(e) => {
          e.preventDefault();
          onGenerate();
        }}
        noValidate
      >
        <div className="pe-form-grid">
          <div className="pe-field">
            <label htmlFor="pe-corr-issue">Issue Category *</label>
            <select
              id="pe-corr-issue"
              value={form.issueType}
              aria-invalid={Boolean(errors.issueType)}
              aria-describedby={errors.issueType ? 'pe-corr-issue-err' : undefined}
              onChange={(e) => onFieldChange('issueType', e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            {errors.issueType && (
              <p id="pe-corr-issue-err" className="pe-error" role="alert">
                {errors.issueType}
              </p>
            )}
          </div>

          <div className="pe-field">
            <label htmlFor="pe-corr-tier">Jurisdiction Tier *</label>
            <select
              id="pe-corr-tier"
              value={form.tier}
              aria-invalid={Boolean(errors.tier)}
              aria-describedby={errors.tier ? 'pe-corr-tier-err' : undefined}
              onChange={(e) => onFieldChange('tier', e.target.value)}
            >
              {JURISDICTION_TIERS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            {errors.tier && (
              <p id="pe-corr-tier-err" className="pe-error" role="alert">
                {errors.tier}
              </p>
            )}
          </div>
        </div>

        <div className="pe-form-grid">
          <div className="pe-field">
            <label htmlFor="pe-corr-geo">Affected State, District, or Local Body *</label>
            <input
              id="pe-corr-geo"
              type="text"
              value={form.geography}
              placeholder="e.g., North Goa District, Goa"
              aria-invalid={Boolean(errors.geography)}
              aria-describedby={errors.geography ? 'pe-corr-geo-err' : undefined}
              onChange={(e) => onFieldChange('geography', e.target.value)}
            />
            {errors.geography && (
              <p id="pe-corr-geo-err" className="pe-error" role="alert">
                {errors.geography}
              </p>
            )}
          </div>

          <div className="pe-field">
            <label htmlFor="pe-corr-url">Official HTTPS `.gov.in` / `.nic.in` URL (optional)</label>
            <input
              id="pe-corr-url"
              type="url"
              value={form.officialUrl}
              placeholder="https://example.gov.in/notice"
              aria-invalid={Boolean(errors.officialUrl)}
              aria-describedby={errors.officialUrl ? 'pe-corr-url-err' : 'pe-corr-url-help'}
              onChange={(e) => onFieldChange('officialUrl', e.target.value)}
            />
            <span id="pe-corr-url-help" className="pe-help">
              Query strings and fragments are stripped automatically.
            </span>
            {errors.officialUrl && (
              <p id="pe-corr-url-err" className="pe-error" role="alert">
                {errors.officialUrl}
              </p>
            )}
          </div>
        </div>

        <div className="pe-field">
          <label htmlFor="pe-corr-summary">Factual Summary (no personal details) *</label>
          <textarea
            id="pe-corr-summary"
            rows={4}
            value={form.summary}
            placeholder="Describe which source link, rule version, date, or jurisdiction detail needs review."
            aria-invalid={Boolean(errors.summary)}
            aria-describedby={errors.summary ? 'pe-corr-summary-err' : 'pe-corr-summary-help'}
            onChange={(e) => onFieldChange('summary', e.target.value)}
          />
          <span id="pe-corr-summary-help" className="pe-help">
            Emails, phone numbers, Aadhaar/PAN, OTPs, vehicle numbers, permit IDs, and house/flat
            identifiers are automatically redacted in the preview.
          </span>
          {errors.summary && (
            <p id="pe-corr-summary-err" className="pe-error" role="alert">
              {errors.summary}
            </p>
          )}
        </div>

        <div className="pe-btn-row">
          <button type="submit" className="pe-btn pe-btn-primary">
            Generate Redacted Draft Preview
          </button>
          <button type="button" className="pe-btn" onClick={onReset}>
            Clear Form
          </button>
        </div>
      </form>

      {preview && (
        <div className="pe-preview-box" role="region" aria-label="Redacted correction draft preview">
          <h3 className="pe-card-title">Redacted Plain-Text Preview (Local Only)</h3>
          {findings.length > 0 && (
            <p className="pe-inline-alert" role="status">
              Sensitive patterns scrubbed before preview: <strong>{findings.join(', ')}</strong>.
            </p>
          )}
          <pre className="pe-pre">{preview}</pre>
          <div className="pe-btn-row">
            <button type="button" className="pe-btn" onClick={onCopy}>
              Copy Redacted Draft
            </button>
          </div>
          {copiedMsg && (
            <p className="pe-status-msg" role="status" aria-live="polite">
              {copiedMsg}
            </p>
          )}
        </div>
      )}

      <div className="pe-panel-actions">
        <button type="button" className="pe-btn" onClick={onPrev}>
          ← Back to Sources &amp; Escalation
        </button>
      </div>
    </section>
  );
}
