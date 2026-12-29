import {
  EmptyState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  DATA_QUALITY_DEMOS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  TRACK_METADATA,
} from './catalog.js';
import {
  getSafeSourceHref,
} from './privacy.js';
import {
  LOCAL_BODY_TYPES,
  RULE_VERSION_MODES,
  URGENCY_LEVELS,
  WORKFLOW_TRACKS,
} from './schema.js';
import { COASTAL_GLOSSARY } from './translations.js';

const FRESHNESS_BADGE = Object.freeze({
  fresh: 'success',
  aging: 'warning',
  stale: 'danger',
  unknown: 'warning',
  invalid_date: 'danger',
});

const QUALITY_BADGE = Object.freeze({
  verified: 'success',
  partial: 'warning',
  incomplete: 'warning',
  conflicting: 'danger',
  unavailable: 'danger',
  outdated: 'danger',
  superseded: 'neutral',
});

const TIER_LABEL = Object.freeze({
  central: 'Central',
  state: 'State / UT',
  district: 'District',
  local_body: 'Local Body',
});

function SourceLink({ url, label }) {
  const href = getSafeSourceHref(url);
  if (!href) {
    return <span className="crzfg-muted">Official link unavailable — verify directly</span>;
  }
  return (
    <a
      className="crzfg-link"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label}
    </a>
  );
}

export function AuthorityGuidePanel({
  copy,
  guide,
  stateId,
  setStateId,
  district,
  setDistrict,
  trackId,
  setTrackId,
  localBodyType,
  setLocalBodyType,
  urgencyLevel,
  setUrgencyLevel,
  ruleVersionPreference,
  setRuleVersionPreference,
}) {
  const selectedProfile = STATE_PROFILES.find((s) => s.id === stateId) || STATE_PROFILES[0];

  return (
    <div>
      <section className="crzfg-panel" aria-labelledby="crzfg-guide-heading">
        <h2 id="crzfg-guide-heading">Jurisdiction &amp; Decision-Point Selector</h2>
        <p className="crzfg-muted">
          Choose your coastal geography, local-body tier, and issue type to map the correct
          Central, State/UT, District, and Local-Body authorities.
        </p>

        <div className="crzfg-form-grid">
          <div className="crzfg-field">
            <label htmlFor="crzfg-state">{copy.controls.stateLabel}</label>
            <select
              id="crzfg-state"
              className="crzfg-select"
              value={stateId}
              onChange={(e) => {
                setStateId(e.target.value);
                setDistrict('');
              }}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="crzfg-field">
            <label htmlFor="crzfg-district">{copy.controls.districtLabel}</label>
            <select
              id="crzfg-district"
              className="crzfg-select"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              disabled={!selectedProfile.districts.length}
            >
              <option value="">{copy.controls.allDistricts}</option>
              {selectedProfile.districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="crzfg-field">
            <label htmlFor="crzfg-track">{copy.controls.trackLabel}</label>
            <select
              id="crzfg-track"
              className="crzfg-select"
              value={trackId}
              onChange={(e) => setTrackId(e.target.value)}
            >
              {WORKFLOW_TRACKS.map((id) => (
                <option key={id} value={id}>
                  {TRACK_METADATA[id].title}
                </option>
              ))}
            </select>
          </div>

          <div className="crzfg-field">
            <label htmlFor="crzfg-local-body">{copy.controls.localBodyLabel}</label>
            <select
              id="crzfg-local-body"
              className="crzfg-select"
              value={localBodyType}
              onChange={(e) => setLocalBodyType(e.target.value)}
            >
              {LOCAL_BODY_TYPES.map((id) => (
                <option key={id} value={id}>
                  {copy.localBodyOptions[id]}
                </option>
              ))}
            </select>
          </div>

          <div className="crzfg-field">
            <label htmlFor="crzfg-urgency">{copy.controls.urgencyLabel}</label>
            <select
              id="crzfg-urgency"
              className="crzfg-select"
              value={urgencyLevel}
              onChange={(e) => setUrgencyLevel(e.target.value)}
            >
              {URGENCY_LEVELS.map((id) => (
                <option key={id} value={id}>
                  {copy.urgencyOptions[id]}
                </option>
              ))}
            </select>
          </div>

          <div className="crzfg-field">
            <label htmlFor="crzfg-rule-version">{copy.controls.ruleVersionLabel}</label>
            <select
              id="crzfg-rule-version"
              className="crzfg-select"
              value={ruleVersionPreference}
              onChange={(e) => setRuleVersionPreference(e.target.value)}
            >
              {RULE_VERSION_MODES.map((id) => (
                <option key={id} value={id}>
                  {copy.ruleOptions[id]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {guide.warnings.map((w) => (
          <div
            key={w.code}
            className={`crzfg-banner crzfg-banner--${w.severity === 'danger' ? 'danger' : 'warning'}`}
            role={w.severity === 'danger' ? 'alert' : 'status'}
          >
            <strong>{w.severity === 'danger' ? 'Safety Redirect' : 'Jurisdiction / Data Notice'}</strong>
            {w.message}
          </div>
        ))}

        <div className="crzfg-banner crzfg-banner--info">
          <strong>CZMP &amp; Rule Version Context ({guide.profile.name})</strong>
          <p style={{ margin: '0.2rem 0' }}>{guide.czmpStatusNote}</p>
          <p style={{ margin: '0.2rem 0' }}>
            <strong>{copy.sourceMeta.ruleVersion}:</strong> {guide.ruleVersionGuidance}
          </p>
        </div>

        <h3>Four-Tier Authority Routing</h3>
        <div className="crzfg-grid">
          {guide.tiers.map((tier) => (
            <article key={tier.tier} className="crzfg-card">
              <div className="crzfg-badges">
                <span className="crzfg-badge crzfg-badge--accent">
                  {TIER_LABEL[tier.tier] || tier.tier}
                </span>
              </div>
              <h3>{tier.authority}</h3>
              <p className="crzfg-muted">{tier.role}</p>
              <ul className="crzfg-meta-list">
                <li>
                  <strong>{copy.sourceMeta.geography}:</strong> {tier.geography}
                </li>
                <li>
                  <strong>{copy.sourceMeta.ruleVersion}:</strong> {tier.ruleVersion}
                </li>
                <li>
                  <strong>{copy.sourceMeta.lastVerified}:</strong>{' '}
                  {tier.lastVerifiedDate || 'Unconfirmed — verify directly'}
                </li>
                <li>
                  <SourceLink url={tier.sourceUrl} label={copy.sourceMeta.openOfficial} />
                </li>
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="crzfg-panel" aria-labelledby="crzfg-point-of-use-sources">
        <h2 id="crzfg-point-of-use-sources">Verified Official Links for This Selection</h2>
        <div className="crzfg-grid">
          {guide.relevantSources.map((src) => (
            <article key={src.id} className="crzfg-card">
              <div className="crzfg-badges">
                <span className="crzfg-badge crzfg-badge--neutral">{TIER_LABEL[src.tier]}</span>
                <span
                  className={`crzfg-badge crzfg-badge--${FRESHNESS_BADGE[src.freshness.status] || 'neutral'}`}
                >
                  {copy.freshness[src.freshness.status] || src.freshness.label}
                </span>
                <span className="crzfg-badge crzfg-badge--neutral">official_reference</span>
              </div>
              <h3>{src.title}</h3>
              <ul className="crzfg-meta-list">
                <li><strong>{copy.sourceMeta.authority}:</strong> {src.authority}</li>
                <li><strong>{copy.sourceMeta.geography}:</strong> {src.geography}</li>
                <li><strong>{copy.sourceMeta.ruleVersion}:</strong> {src.ruleVersion}</li>
                <li><strong>{copy.sourceMeta.lastVerified}:</strong> {src.lastVerifiedDate || 'Unconfirmed'}</li>
                <li><SourceLink url={src.sourceUrl} label={src.sourceUrl} /></li>
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="crzfg-panel" aria-labelledby="crzfg-glossary-heading">
        <h2 id="crzfg-glossary-heading">{copy.glossaryHeading}</h2>
        <div className="crzfg-glossary-grid">
          {COASTAL_GLOSSARY.map((item) => (
            <div key={item.term} className="crzfg-glossary-item">
              <strong>{item.term}</strong>
              <p className="crzfg-muted" style={{ margin: '0.25rem 0 0' }}>{item.meaning}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function DocumentsPanel({
  guide,
  checkedDocIds,
  onToggleDoc,
  onDownloadCsv,
  onResetDocs,
}) {
  const readyCount = guide.checklist.filter((doc) => checkedDocIds.includes(doc.id)).length;

  return (
    <section className="crzfg-panel" aria-labelledby="crzfg-docs-heading">
      <h2 id="crzfg-docs-heading">Document Preparation Checklist</h2>
      <p className="crzfg-muted">
        Tailored for <strong>{guide.track.title}</strong> in{' '}
        <strong>{guide.district ? `${guide.district}, ` : ''}{guide.profile.name}</strong>.
        Checklist progress stays local in this browser and is never uploaded.
      </p>

      <div className="crzfg-stats-row">
        <span className="crzfg-stat-chip">
          <strong>Prepared:</strong> {readyCount} of {guide.checklist.length}
        </span>
        <span className="crzfg-stat-chip">
          <strong>Rule Note:</strong> {guide.ruleVersionGuidance}
        </span>
      </div>

      <ul className="crzfg-checklist">
        {guide.checklist.map((doc) => {
          const checked = checkedDocIds.includes(doc.id);
          return (
            <li key={doc.id} className="crzfg-checklist-item">
              <input
                id={`doc-${doc.id}`}
                type="checkbox"
                className="crzfg-checkbox"
                checked={checked}
                onChange={() => onToggleDoc(doc.id)}
              />
              <div>
                <label htmlFor={`doc-${doc.id}`} style={{ fontWeight: 700, cursor: 'pointer' }}>
                  {doc.label}
                </label>
                <div className="crzfg-badges" style={{ marginTop: '0.25rem' }}>
                  <span className={`crzfg-badge crzfg-badge--${doc.priority === 'required_to_verify' ? 'warning' : 'accent'}`}>
                    {doc.priority.replaceAll('_', ' ')}
                  </span>
                </div>
                <p className="crzfg-muted" style={{ margin: '0.25rem 0 0' }}>{doc.whyNeeded}</p>
                <p className="crzfg-muted" style={{ margin: '0.2rem 0 0' }}>
                  <strong>Privacy tip:</strong> {doc.privacyTip}
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="crzfg-btn-row crzfg-no-print">
        <button type="button" className="crzfg-btn" onClick={onDownloadCsv}>
          Export Checklist CSV (formula-safe)
        </button>
        <button type="button" className="crzfg-btn crzfg-btn--secondary" onClick={onResetDocs}>
          Reset Checklist Marks
        </button>
      </div>
    </section>
  );
}

export function StagesAndEscalationPanel({ copy, guide }) {
  return (
    <div>
      <section className="crzfg-panel" aria-labelledby="crzfg-stages-heading">
        <h2 id="crzfg-stages-heading">Process Stages &amp; Status Explanations</h2>
        <p className="crzfg-muted">
          Track: <strong>{guide.track.title}</strong>. These explain common official status labels;
          Civic Help Setu does not query live dockets or confirm approvals.
        </p>

        <ol className="crzfg-stage-list">
          {guide.stages.map((stage) => (
            <li key={stage.id} className="crzfg-stage-item">
              <div className="crzfg-badges">
                <span className="crzfg-badge crzfg-badge--accent">Stage {stage.order}</span>
                <span className="crzfg-badge crzfg-badge--neutral">{stage.statusLabel}</span>
              </div>
              <h3 style={{ marginTop: '0.35rem' }}>{stage.title}</h3>
              <p className="crzfg-muted" style={{ margin: '0.2rem 0' }}>{stage.explanation}</p>
              <ul className="crzfg-meta-list">
                <li><strong>Who acts:</strong> {stage.whoActs}</li>
                <li><strong>Next safe step:</strong> {stage.nextSafeStep}</li>
              </ul>
            </li>
          ))}
        </ol>
      </section>

      <section className="crzfg-panel" aria-labelledby="crzfg-escalation-heading">
        <h2 id="crzfg-escalation-heading">Safe Escalation Ladder</h2>
        <p className="crzfg-muted">
          If you face local intimidation or retaliation risk, file collective written representations
          via a registered fisher cooperative or move directly to district/state/CPGRAMS channels.
        </p>
        <div className="crzfg-grid">
          {guide.escalationLadder.map((step) => (
            <article key={step.level} className="crzfg-card">
              <div className="crzfg-badges">
                <span className="crzfg-badge crzfg-badge--accent">Level {step.level}</span>
                <span className="crzfg-badge crzfg-badge--neutral">{TIER_LABEL[step.tier]}</span>
              </div>
              <h3>{step.title}</h3>
              <p className="crzfg-muted">{step.whenToUse}</p>
              <p className="crzfg-muted"><strong>Safety note:</strong> {step.safetyNote}</p>
            </article>
          ))}
        </div>
        <div className="crzfg-btn-row" style={{ marginTop: '1rem' }}>
          <SourceLink url="https://pgportal.gov.in/" label="CPGRAMS (pgportal.gov.in)" />
          <SourceLink url="https://rtionline.gov.in/" label="RTI Online (rtionline.gov.in)" />
          <SourceLink
            url="https://www.greentribunal.gov.in/judgementOrder/zonalbenchwise"
            label="NGT Zonal Benches (greentribunal.gov.in)"
          />
          <span className="crzfg-muted">({copy.sourceMeta.lastVerified}: 2026-12-18 to 2026-12-20)</span>
        </div>
      </section>
    </div>
  );
}

export function SourcesAndQualityPanel({
  copy,
  catalogHealth,
  filteredSources,
  tierFilter,
  setTierFilter,
  freshnessFilter,
  setFreshnessFilter,
  sourceQuery,
  setSourceQuery,
  onClearFilters,
}) {
  return (
    <div>
      <section className="crzfg-panel" aria-labelledby="crzfg-sources-heading">
        <h2 id="crzfg-sources-heading">Official Source Directory &amp; Freshness Tracking</h2>
        <div className="crzfg-stats-row">
          <span className="crzfg-stat-chip">
            <strong>Official References:</strong> {catalogHealth.totalOfficialSources}
          </span>
          <span className="crzfg-stat-chip">
            <strong>Verified:</strong> {catalogHealth.counts.verified}
          </span>
          <span className="crzfg-stat-chip">
            <strong>Partial:</strong> {catalogHealth.counts.partial}
          </span>
          <span className="crzfg-stat-chip">
            <strong>Aging (&gt;90d):</strong> {catalogHealth.counts.agingByDate}
          </span>
          <span className="crzfg-stat-chip">
            <strong>Stale (&gt;180d):</strong> {catalogHealth.counts.staleByDate}
          </span>
        </div>

        <div className="crzfg-form-grid">
          <div className="crzfg-field">
            <label htmlFor="crzfg-source-search">Search sources</label>
            <input
              id="crzfg-source-search"
              type="search"
              className="crzfg-input"
              value={sourceQuery}
              onChange={(e) => setSourceQuery(e.target.value)}
              placeholder="e.g. MCZMA, Kerala, PARIVESH, RTI"
            />
          </div>
          <div className="crzfg-field">
            <label htmlFor="crzfg-tier-filter">Authority tier</label>
            <select
              id="crzfg-tier-filter"
              className="crzfg-select"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
            >
              <option value="all">All tiers</option>
              <option value="central">Central</option>
              <option value="state">State / UT</option>
            </select>
          </div>
          <div className="crzfg-field">
            <label htmlFor="crzfg-freshness-filter">Freshness status</label>
            <select
              id="crzfg-freshness-filter"
              className="crzfg-select"
              value={freshnessFilter}
              onChange={(e) => setFreshnessFilter(e.target.value)}
            >
              <option value="all">All freshness levels</option>
              <option value="fresh">Verified recently (&le;90d)</option>
              <option value="aging">Aging (91–180d)</option>
              <option value="stale">Stale (&gt;180d)</option>
            </select>
          </div>
        </div>

        {filteredSources.length === 0 ? (
          <EmptyState
            title="No matching official sources"
            message="No source records matched your current search or filters. Clear filters to view all verified official portals."
            actionLabel="Clear Filters"
            onAction={onClearFilters}
            compact
          />
        ) : (
          <div className="crzfg-grid">
            {filteredSources.map((src) => (
              <article key={src.id} className="crzfg-card">
                <div className="crzfg-badges">
                  <span className="crzfg-badge crzfg-badge--neutral">{TIER_LABEL[src.tier]}</span>
                  <span className={`crzfg-badge crzfg-badge--${QUALITY_BADGE[src.dataQuality] || 'neutral'}`}>
                    {src.dataQuality}
                  </span>
                  <span className={`crzfg-badge crzfg-badge--${FRESHNESS_BADGE[src.freshness.status] || 'neutral'}`}>
                    {src.freshness.label}
                  </span>
                </div>
                <h3>{src.title}</h3>
                <p className="crzfg-muted">{src.summary}</p>
                <ul className="crzfg-meta-list">
                  <li><strong>{copy.sourceMeta.authority}:</strong> {src.authority}</li>
                  <li><strong>{copy.sourceMeta.geography}:</strong> {src.geography}</li>
                  <li><strong>{copy.sourceMeta.ruleVersion}:</strong> {src.ruleVersion}</li>
                  <li><strong>{copy.sourceMeta.lastVerified}:</strong> {src.lastVerifiedDate || 'Unconfirmed'}</li>
                  <li><strong>Caveat:</strong> {src.freshnessNote}</li>
                  <li><SourceLink url={src.sourceUrl} label={src.sourceUrl} /></li>
                </ul>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="crzfg-panel" aria-labelledby="crzfg-quality-demos">
        <h2 id="crzfg-quality-demos">How Incomplete, Conflicting, Unavailable &amp; Outdated Data Are Handled</h2>
        <p className="crzfg-muted">
          The cards below are clearly marked <strong>illustrative_demo</strong> examples — not live
          government notices — showing how Civic Help Setu surfaces uncertainty transparently.
        </p>
        <div className="crzfg-grid">
          {DATA_QUALITY_DEMOS.map((demo) => (
            <article key={demo.id} className="crzfg-card">
              <div className="crzfg-badges">
                <span className="crzfg-badge crzfg-badge--neutral">illustrative_demo</span>
                <span className={`crzfg-badge crzfg-badge--${QUALITY_BADGE[demo.dataQuality] || 'neutral'}`}>
                  {demo.dataQuality}
                </span>
              </div>
              <h3>{demo.title}</h3>
              <p className="crzfg-muted">{demo.summary}</p>
              <ul className="crzfg-meta-list">
                <li><strong>{copy.sourceMeta.geography}:</strong> {demo.geography}</li>
                <li><strong>{copy.sourceMeta.ruleVersion}:</strong> {demo.ruleVersion}</li>
                <li><strong>{copy.sourceMeta.lastVerified}:</strong> {demo.lastVerifiedDate}</li>
                <li><strong>Recommended Action:</strong> {demo.actionHint}</li>
              </ul>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function PrivateCaseTrackerPanel({
  draft,
  setDraft,
  draftErrors,
  caseLogs,
  trackerFeedback,
  summaryText,
  onSaveCase,
  onRemoveCase,
  onClearAll,
  onCopySummary,
  onPrint,
  copyStatus,
}) {
  return (
    <div>
      <section className="crzfg-panel" aria-labelledby="crzfg-tracker-heading">
        <h2 id="crzfg-tracker-heading">Private Local Case Preparation (Not Sent Anywhere)</h2>
        <div className="crzfg-banner crzfg-banner--info">
          <strong>Data Minimization &amp; Sensitive Submission Protection</strong>
          Do not enter Aadhaar, PAN, phone numbers, email, passwords, bank/UPI details, survey/plot
          numbers, vessel registration numbers, or exact GPS coordinates. Any detected sensitive values
          are automatically redacted and reference codes are stored masked (last 4 characters only).
        </div>

        <form onSubmit={onSaveCase} noValidate>
          <div className="crzfg-form-grid">
            <div className="crzfg-field">
              <label htmlFor="crzfg-case-date">Date checked (YYYY-MM-DD)</label>
              <input
                id="crzfg-case-date"
                type="date"
                className="crzfg-input"
                value={draft.checkedDate}
                onChange={(e) => setDraft((d) => ({ ...d, checkedDate: e.target.value }))}
                aria-invalid={Boolean(draftErrors.checkedDate)}
                aria-describedby={draftErrors.checkedDate ? 'err-case-date' : undefined}
              />
              {draftErrors.checkedDate && (
                <span id="err-case-date" className="crzfg-error-text" role="alert">
                  {draftErrors.checkedDate}
                </span>
              )}
            </div>

            <div className="crzfg-field">
              <label htmlFor="crzfg-case-ref">Optional acknowledgement / diary code (stored masked)</label>
              <input
                id="crzfg-case-ref"
                type="text"
                className="crzfg-input"
                value={draft.referenceCode}
                onChange={(e) => setDraft((d) => ({ ...d, referenceCode: e.target.value }))}
                placeholder="e.g. ACK-2026-4821"
                aria-invalid={Boolean(draftErrors.referenceCode)}
                aria-describedby={draftErrors.referenceCode ? 'err-case-ref' : undefined}
              />
              {draftErrors.referenceCode && (
                <span id="err-case-ref" className="crzfg-error-text" role="alert">
                  {draftErrors.referenceCode}
                </span>
              )}
            </div>
          </div>

          <div className="crzfg-field">
            <label htmlFor="crzfg-case-note">Private summary note (auto-redacted before local save)</label>
            <textarea
              id="crzfg-case-note"
              className="crzfg-textarea"
              value={draft.note}
              onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
              placeholder="Write a brief non-personal reminder, e.g. Checked local CZMP sheet and requested missing annexure."
              aria-invalid={Boolean(draftErrors.note)}
              aria-describedby={draftErrors.note ? 'err-case-note' : undefined}
            />
            {draftErrors.note && (
              <span id="err-case-note" className="crzfg-error-text" role="alert">
                {draftErrors.note}
              </span>
            )}
          </div>

          <div className="crzfg-checkbox-row">
            <input
              id="crzfg-privacy-ack"
              type="checkbox"
              className="crzfg-checkbox"
              checked={Boolean(draft.privacyAck)}
              onChange={(e) => setDraft((d) => ({ ...d, privacyAck: e.target.checked }))}
              aria-invalid={Boolean(draftErrors.privacyAck)}
              aria-describedby={draftErrors.privacyAck ? 'err-privacy-ack' : undefined}
            />
            <label htmlFor="crzfg-privacy-ack">
              I understand this note stays only in my browser storage and is NOT submitted to any
              government office or emergency service.
            </label>
          </div>
          {draftErrors.privacyAck && (
            <p id="err-privacy-ack" className="crzfg-error-text" role="alert">
              {draftErrors.privacyAck}
            </p>
          )}

          <div className="crzfg-btn-row crzfg-no-print">
            <button type="submit" className="crzfg-btn">
              Save Redacted Note Locally
            </button>
            <button type="button" className="crzfg-btn crzfg-btn--danger" onClick={onClearAll}>
              Clear All Local Data
            </button>
          </div>
        </form>

        {trackerFeedback && (
          <div className="crzfg-banner crzfg-banner--success" role="status">
            {trackerFeedback}
          </div>
        )}

        <h3 style={{ marginTop: '1.25rem' }}>Saved Local Notes ({caseLogs.length})</h3>
        {caseLogs.length === 0 ? (
          <EmptyState
            title="No local preparation notes yet"
            message="Notes you save stay privately on this device with sensitive values redacted and reference codes masked."
            compact
          />
        ) : (
          <div className="crzfg-grid">
            {caseLogs.map((log) => (
              <article key={log.id} className="crzfg-card">
                <div className="crzfg-badges">
                  <span className="crzfg-badge crzfg-badge--neutral">{log.checkedDate}</span>
                  <span className="crzfg-badge crzfg-badge--accent">{log.stateId}</span>
                </div>
                {log.maskedReference && (
                  <p className="crzfg-muted"><strong>Masked Ref:</strong> {log.maskedReference}</p>
                )}
                <p className="crzfg-muted">{log.redactedNote || '(No note text saved)'}</p>
                <button
                  type="button"
                  className="crzfg-btn crzfg-btn--secondary crzfg-no-print"
                  onClick={() => onRemoveCase(log.id)}
                >
                  Remove
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="crzfg-panel" aria-labelledby="crzfg-summary-heading">
        <h2 id="crzfg-summary-heading">Printable / Copyable Preparation Summary</h2>
        <pre className="crzfg-summary-pre">{summaryText}</pre>
        <div className="crzfg-btn-row crzfg-no-print">
          <button type="button" className="crzfg-btn" onClick={onCopySummary}>
            Copy Redacted Summary
          </button>
          <button type="button" className="crzfg-btn crzfg-btn--secondary" onClick={onPrint}>
            Print Summary
          </button>
          {copyStatus && <span className="crzfg-muted" role="status">{copyStatus}</span>}
        </div>
      </section>
    </div>
  );
}

export function CorrectionReportPanel({
  draft,
  setDraft,
  errors,
  feedback,
  savedDrafts,
  onSubmit,
}) {
  return (
    <section className="crzfg-panel" aria-labelledby="crzfg-corr-heading">
      <h2 id="crzfg-corr-heading">Report Outdated, Conflicting, or Broken Source Data</h2>
      <p className="crzfg-muted">
        This form creates a redacted correction note locally so you can share it with maintainers
        via the repository issue tracker — it does NOT silently transmit data from this browser.
      </p>

      <form onSubmit={onSubmit} noValidate>
        <div className="crzfg-form-grid">
          <div className="crzfg-field">
            <label htmlFor="crzfg-corr-source">Source / Authority entry</label>
            <select
              id="crzfg-corr-source"
              className="crzfg-select"
              value={draft.sourceId}
              onChange={(e) => setDraft((d) => ({ ...d, sourceId: e.target.value }))}
              aria-invalid={Boolean(errors.sourceId)}
              aria-describedby={errors.sourceId ? 'err-corr-source' : undefined}
            >
              <option value="">Select source entry…</option>
              {OFFICIAL_SOURCES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
            {errors.sourceId && (
              <span id="err-corr-source" className="crzfg-error-text" role="alert">
                {errors.sourceId}
              </span>
            )}
          </div>

          <div className="crzfg-field">
            <label htmlFor="crzfg-corr-type">Issue type</label>
            <select
              id="crzfg-corr-type"
              className="crzfg-select"
              value={draft.issueType}
              onChange={(e) => setDraft((d) => ({ ...d, issueType: e.target.value }))}
              aria-invalid={Boolean(errors.issueType)}
              aria-describedby={errors.issueType ? 'err-corr-type' : undefined}
            >
              <option value="outdated_rule">Outdated rule / amendment</option>
              <option value="broken_link">Broken or moved official link</option>
              <option value="wrong_authority">Incorrect authority tier / routing</option>
              <option value="conflicting_info">Conflicting dates / NDZ values</option>
              <option value="missing_document">Missing document / annexure</option>
              <option value="accessibility_issue">Accessibility issue</option>
            </select>
            {errors.issueType && (
              <span id="err-corr-type" className="crzfg-error-text" role="alert">
                {errors.issueType}
              </span>
            )}
          </div>
        </div>

        <div className="crzfg-field" style={{ marginBottom: '0.85rem' }}>
          <label htmlFor="crzfg-corr-url">Optional official reference URL (.gov.in / .nic.in / .res.in)</label>
          <input
            id="crzfg-corr-url"
            type="url"
            className="crzfg-input"
            value={draft.evidenceUrl}
            onChange={(e) => setDraft((d) => ({ ...d, evidenceUrl: e.target.value }))}
            placeholder="https://parivesh.nic.in/"
            aria-invalid={Boolean(errors.evidenceUrl)}
            aria-describedby={errors.evidenceUrl ? 'err-corr-url' : undefined}
          />
          {errors.evidenceUrl && (
            <span id="err-corr-url" className="crzfg-error-text" role="alert">
              {errors.evidenceUrl}
            </span>
          )}
        </div>

        <div className="crzfg-field">
          <label htmlFor="crzfg-corr-desc">Description (auto-redacted; do not include personal data)</label>
          <textarea
            id="crzfg-corr-desc"
            className="crzfg-textarea"
            value={draft.description}
            onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
            placeholder="Describe which date, URL, rule version, or office contact needs verification."
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? 'err-corr-desc' : undefined}
          />
          {errors.description && (
            <span id="err-corr-desc" className="crzfg-error-text" role="alert">
              {errors.description}
            </span>
          )}
        </div>

        <div className="crzfg-btn-row">
          <button type="submit" className="crzfg-btn">
            Save Local Correction Draft
          </button>
        </div>
      </form>

      {feedback && (
        <div className="crzfg-banner crzfg-banner--success" role="status">
          {feedback}
        </div>
      )}

      {savedDrafts.length > 0 && (
        <div style={{ marginTop: '1.25rem' }}>
          <h3>Saved Correction Drafts ({savedDrafts.length})</h3>
          <div className="crzfg-grid">
            {savedDrafts.map((item) => (
              <article key={item.id} className="crzfg-card">
                <div className="crzfg-badges">
                  <span className="crzfg-badge crzfg-badge--warning">{item.issueType.replaceAll('_', ' ')}</span>
                  <span className="crzfg-badge crzfg-badge--neutral">{item.sourceId}</span>
                </div>
                <p className="crzfg-muted">{item.description}</p>
                {item.evidenceUrl && <SourceLink url={item.evidenceUrl} label={item.evidenceUrl} />}
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
