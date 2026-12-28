import { useState } from 'react';
import {
  ACCESSIBILITY_FEATURE_LABELS,
  CORRECTION_CATEGORIES,
  ESSENTIAL_SERVICE_LABELS,
  FRESHNESS_BADGES,
  GLOSSARY_TERMS,
  STATUS_EXPLANATIONS,
  TIER_META,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  evaluateShelterCapacity,
  evaluateSourceStatus,
  filterSources,
  validateEnquiryNote,
} from './engine.js';
import { safeStrippedUrl } from './privacy.js';

const FEATURE_VALUE_LABELS = {
  yes: 'Yes',
  partial: 'Partial',
  no: 'No',
  separate_zone: 'Separate zone',
  not_allowed_verify: 'Verify locally',
  unknown: 'Unknown',
};

const SERVICE_VALUE_LABELS = {
  available: 'Available',
  limited: 'Limited',
  on_call: 'On call',
  disrupted: 'Disrupted',
  no: 'Not reported',
  unknown: 'Unknown',
};

export function FreshnessBadge({ state }) {
  const badge = FRESHNESS_BADGES[state] || FRESHNESS_BADGES.incomplete;
  return (
    <span className={`dsad-badge dsad-badge--${badge.tone}`}>
      <span className="dsad-badge__code">{badge.code}</span> {badge.label}
    </span>
  );
}

export function SafeExternalLink({ href, label, isOnline = true }) {
  const clean = safeStrippedUrl(href);
  if (!clean) return <span className="dsad-muted">No verified official URL</span>;
  if (!isOnline) {
    return (
      <span className="dsad-offline-link" title="Requires internet connectivity">
        {label} (offline — URL: {clean})
      </span>
    );
  }
  return (
    <a
      className="dsad-link"
      href={clean}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label}
      <span className="dsad-sr-only"> (opens external official website in a new tab)</span>
    </a>
  );
}

export function ProvenanceMeta({ record, isOnline = true, compact = false }) {
  if (!record) return null;
  const status = evaluateSourceStatus(record);
  return (
    <div
      className={`dsad-provenance${compact ? ' dsad-provenance--compact' : ''}`}
      aria-label="Source provenance metadata"
    >
      <div className="dsad-provenance__top">
        <FreshnessBadge state={status.effectiveState} />
        <span className="dsad-provenance__rule">Rule: {record.ruleVersion}</span>
      </div>
      <dl className="dsad-provenance__grid">
        <div>
          <dt>Authority</dt>
          <dd>{record.authority}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{record.geography}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{record.lastVerifiedAt}</dd>
        </div>
        <div>
          <dt>Official link</dt>
          <dd>
            <SafeExternalLink
              href={record.sourceUrl}
              label={record.sourceUrl}
              isOnline={isOnline}
            />
          </dd>
        </div>
      </dl>
      {status.needsWarning && (
        <p className="dsad-provenance__warn" role="note">
          <strong>Transparency flag:</strong> {status.reason}
        </p>
      )}
    </div>
  );
}

export function ShelterCard({ shelter, isOnline = true }) {
  const cap = evaluateShelterCapacity(shelter);
  const tier = TIER_META[shelter.tier] || TIER_META.local_body;
  return (
    <article className="dsad-card dsad-shelter-card" aria-labelledby={`shelter-${shelter.id}`}>
      <div className="dsad-card__header">
        <div>
          <div className="dsad-pill-row">
            <span className="dsad-pill dsad-pill--demo">[ILLUSTRATIVE DEMO]</span>
            <span className="dsad-pill">{tier.shortCode} {tier.label}</span>
          </div>
          <h3 id={`shelter-${shelter.id}`} className="dsad-card__title">
            {shelter.name}
          </h3>
          <p className="dsad-card__sub">
            {shelter.districtLabel} · {shelter.localBodyLabel}
          </p>
        </div>
        <span className={`dsad-badge dsad-badge--${cap.tone}`}>
          <span className="dsad-badge__code">{cap.code}</span> {cap.label}
        </span>
      </div>

      <section className="dsad-shelter-section" aria-label="Capacity breakdown">
        <h4>Capacity Snapshot (Not a Live Reservation)</h4>
        <div className="dsad-cap-grid">
          <div className="dsad-stat">
            <span>Design rated</span>
            <strong>{cap.designRated ?? 'Not listed'}</strong>
          </div>
          <div className="dsad-stat">
            <span>Usable estimate</span>
            <strong>{cap.usableFloorEstimate ?? 'Unknown'}</strong>
          </div>
          <div className="dsad-stat">
            <span>Accessible bays</span>
            <strong>{cap.accessibleSpaces ?? 'Unknown'}</strong>
          </div>
          <div className="dsad-stat">
            <span>Reported occupancy</span>
            <strong>{cap.reportedOccupancy ?? 'Unavailable'}</strong>
          </div>
          <div className="dsad-stat">
            <span>Est. remaining</span>
            <strong>{cap.remainingEstimate ?? 'Unconfirmed'}</strong>
          </div>
        </div>
        <p className="dsad-note">{cap.snapshotNote || cap.guidanceNote}</p>
      </section>

      <div className="dsad-two-col">
        <section aria-label="Accessibility features">
          <h4>Accessibility</h4>
          <ul className="dsad-kv-list">
            {Object.entries(ACCESSIBILITY_FEATURE_LABELS).map(([key, label]) => {
              const raw = shelter.accessibility?.[key] || 'unknown';
              return (
                <li key={key}>
                  <span>{label}</span>
                  <span className={`dsad-tag dsad-tag--${raw}`}>
                    {FEATURE_VALUE_LABELS[raw] || 'Unknown'}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-label="Essential services">
          <h4>Essential Services</h4>
          <ul className="dsad-kv-list">
            {Object.entries(ESSENTIAL_SERVICE_LABELS).map(([key, label]) => {
              const raw = shelter.essentialServices?.[key] || 'unknown';
              return (
                <li key={key}>
                  <span>{label}</span>
                  <span className={`dsad-tag dsad-tag--${raw}`}>
                    {SERVICE_VALUE_LABELS[raw] || 'Unknown'}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {shelter.dataGapNote && (
        <p className="dsad-gap-note">
          <strong>Known data gap / caution:</strong> {shelter.dataGapNote}
        </p>
      )}

      <ProvenanceMeta record={shelter} isOnline={isOnline} compact />
    </article>
  );
}

export function DocumentPrepPanel({
  checklist,
  checkedIds,
  onToggleItem,
  enquiryNote,
  onNoteChange,
  consent,
  onConsentChange,
  storageMessage,
  onClearDraft,
  onExportTxt,
  onExportJson,
  onPrint,
  labels,
}) {
  const noteCheck = validateEnquiryNote(enquiryNote);

  return (
    <div className="dsad-stack">
      <div className="dsad-callout dsad-callout--privacy" role="note">
        <strong>Data Minimization &amp; No Uploads:</strong> {labels.privacyNotice}
      </div>

      <section className="dsad-card" aria-labelledby="doc-prep-heading">
        <h2 id="doc-prep-heading">Tailored Preparation Checklist</h2>
        <p className="dsad-muted">
          Completed {checkedIds.filter((id) => checklist.some((c) => c.id === id)).length} of{' '}
          {checklist.length} items. Emergency shelter should not be delayed solely because paper IDs are missing.
        </p>
        <ul className="dsad-checklist">
          {checklist.map((item) => {
            const checked = checkedIds.includes(item.id);
            return (
              <li key={item.id} className="dsad-checklist__item">
                <label className="dsad-checkbox-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleItem(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    {item.optional && <span className="dsad-optional"> (Optional)</span>}
                    <small>{item.detail}</small>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="dsad-card" aria-labelledby="enquiry-note-heading">
        <h2 id="enquiry-note-heading">Optional Non-Personal Preparation Note</h2>
        <label htmlFor="dsad-enquiry-note" className="dsad-field-label">
          Questions to ask the shelter desk or DDMA control room (no personal/medical IDs)
        </label>
        <textarea
          id="dsad-enquiry-note"
          className="dsad-textarea"
          rows={4}
          maxLength={800}
          value={enquiryNote}
          onChange={(e) => onNoteChange(e.target.value)}
          placeholder="Example: Confirm whether the ground-floor ramp is clear after rain and whether daytime charging is available."
        />
        <div className="dsad-meta-row">
          <span className="dsad-muted">{enquiryNote.length} / 800 characters</span>
          {noteCheck.hasSensitiveData && (
            <span className="dsad-badge dsad-badge--warn" role="status" aria-live="polite">
              [REDACTED] Sensitive text detected and masked on save/export
            </span>
          )}
        </div>

        <label className="dsad-checkbox-label dsad-consent-box">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => onConsentChange(e.target.checked)}
          />
          <span>{labels.consentLabel}</span>
        </label>

        {storageMessage && (
          <p className="dsad-note" role="status" aria-live="polite">
            {storageMessage}
          </p>
        )}

        <div className="dsad-btn-row">
          <button type="button" className="dsad-btn dsad-btn--primary" onClick={onExportTxt}>
            {labels.exportTxtBtn}
          </button>
          <button type="button" className="dsad-btn" onClick={onExportJson}>
            {labels.exportJsonBtn}
          </button>
          <button type="button" className="dsad-btn" onClick={onPrint}>
            {labels.printBtn}
          </button>
          <button type="button" className="dsad-btn dsad-btn--danger" onClick={onClearDraft}>
            {labels.clearDraftBtn}
          </button>
        </div>
      </section>
    </div>
  );
}

export function StagesAndStatusPanel({ stages, isOnline = true }) {
  return (
    <div className="dsad-stack">
      <section className="dsad-card" aria-labelledby="stages-heading">
        <h2 id="stages-heading">Shelter Access &amp; Essential-Service Process Stages</h2>
        <ol className="dsad-stage-list">
          {stages.map((stage) => {
            const tier = TIER_META[stage.tier] || TIER_META.local_body;
            return (
              <li key={stage.id} className="dsad-stage">
                <div className="dsad-stage__head">
                  <span className="dsad-stage__num">Stage {stage.step}</span>
                  <span className="dsad-pill">{tier.shortCode} {tier.label}</span>
                </div>
                <h3>{stage.title}</h3>
                <p>{stage.description}</p>
                {stage.source && <ProvenanceMeta record={stage.source} isOnline={isOnline} compact />}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="dsad-card" aria-labelledby="status-explain-heading">
        <h2 id="status-explain-heading">Data Freshness &amp; Uncertainty Labels Explained</h2>
        <div className="dsad-status-grid">
          {STATUS_EXPLANATIONS.map((item) => (
            <article key={item.code} className="dsad-status-card">
              <h3>
                <span className="dsad-badge__code">{item.code}</span> {item.label}
              </h3>
              <p>{item.meaning}</p>
              <p className="dsad-note">
                <strong>Recommended step:</strong> {item.action}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function EscalationPanel({ ladder, isOnline = true }) {
  return (
    <div className="dsad-stack">
      <div className="dsad-callout dsad-callout--alert" role="alert">
        <strong>Immediate Life-Safety Emergency:</strong> Civic Help Setu is NOT an emergency dispatch service. If someone is in immediate danger, contact local emergency control rooms or dial <strong>112</strong>.
      </div>
      <section className="dsad-card" aria-labelledby="escalation-heading">
        <h2 id="escalation-heading">Safe Non-Emergency Escalation Ladder</h2>
        <ol className="dsad-stage-list">
          {ladder.map((step) => {
            const tier = TIER_META[step.tier] || TIER_META.local_body;
            return (
              <li key={step.level} className="dsad-stage">
                <div className="dsad-stage__head">
                  <span className="dsad-stage__num">Level {step.level}</span>
                  <span className="dsad-pill">{tier.shortCode} {tier.label}</span>
                </div>
                <h3>{step.title}</h3>
                <p><strong>When to use:</strong> {step.whenToUse}</p>
                <p>{step.channelNote}</p>
                {step.source && <ProvenanceMeta record={step.source} isOnline={isOnline} compact />}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

export function SourcesPanel({ sources, health, isOnline = true }) {
  const [tier, setTier] = useState('all');
  const [freshness, setFreshness] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = filterSources(sources, { tier, freshness, query });

  return (
    <div className="dsad-stack">
      <section className="dsad-card" aria-labelledby="source-health-heading">
        <h2 id="source-health-heading">Official Source Registry &amp; Freshness Health</h2>
        <div className="dsad-cap-grid">
          <div className="dsad-stat"><span>Total sources</span><strong>{health.total}</strong></div>
          <div className="dsad-stat"><span>Verified</span><strong>{health.verified}</strong></div>
          <div className="dsad-stat"><span>Outdated</span><strong>{health.outdated}</strong></div>
          <div className="dsad-stat"><span>Conflicting</span><strong>{health.conflicting}</strong></div>
          <div className="dsad-stat"><span>Unavailable</span><strong>{health.unavailable}</strong></div>
          <div className="dsad-stat"><span>Incomplete</span><strong>{health.incomplete}</strong></div>
        </div>

        <div className="dsad-filter-grid">
          <div>
            <label htmlFor="dsad-src-tier" className="dsad-field-label">Authority tier</label>
            <select id="dsad-src-tier" className="dsad-select" value={tier} onChange={(e) => setTier(e.target.value)}>
              <option value="all">All tiers</option>
              <option value="central">Central</option>
              <option value="state">State / UT</option>
              <option value="district">District (DDMA)</option>
              <option value="local_body">Local Body</option>
            </select>
          </div>
          <div>
            <label htmlFor="dsad-src-freshness" className="dsad-field-label">Freshness state</label>
            <select id="dsad-src-freshness" className="dsad-select" value={freshness} onChange={(e) => setFreshness(e.target.value)}>
              <option value="all">All states</option>
              <option value="verified">Verified</option>
              <option value="outdated">Outdated (&gt;180 days)</option>
              <option value="conflicting">Conflicting</option>
              <option value="unavailable">Unavailable</option>
              <option value="incomplete">Incomplete</option>
            </select>
          </div>
          <div>
            <label htmlFor="dsad-src-query" className="dsad-field-label">Search registry</label>
            <input
              id="dsad-src-query"
              type="search"
              className="dsad-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., NDMA, KSDMA, Balasore"
            />
          </div>
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="dsad-card" role="status">
          <p>No official sources match the current filters.</p>
        </div>
      ) : (
        <div className="dsad-stack">
          {filtered.map((src) => (
            <article key={src.id} className="dsad-card">
              <div className="dsad-pill-row">
                <span className="dsad-pill">{TIER_META[src.tier]?.shortCode} {TIER_META[src.tier]?.label}</span>
              </div>
              <h3>{src.title}</h3>
              <p>{src.summary}</p>
              <ProvenanceMeta record={src} isOnline={isOnline} compact />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function CorrectionReportPanel() {
  const [category, setCategory] = useState('accessibility_gap');
  const [geography, setGeography] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState([]);
  const [draftJson, setDraftJson] = useState('');
  const [redactedNotice, setRedactedNotice] = useState(false);

  const handleGenerate = (e) => {
    e.preventDefault();
    const res = buildCorrectionReportDraft({ category, geography, officialUrl, summary });
    if (!res.valid) {
      setErrors(res.errors);
      setDraftJson('');
      setRedactedNotice(false);
      return;
    }
    setErrors([]);
    setRedactedNotice(res.draft.redactionApplied);
    setDraftJson(JSON.stringify(res.draft, null, 2));
  };

  return (
    <section className="dsad-card" aria-labelledby="corr-heading">
      <h2 id="corr-heading">Generate a Local Correction Report Draft</h2>
      <p className="dsad-muted">
        This creates an <strong>unsent local JSON draft</strong> only. No data is submitted from this page and no files are uploaded. Remove any personal or medical details before opening a GitHub issue.
      </p>

      <form className="dsad-stack" onSubmit={handleGenerate} noValidate>
        <div>
          <label htmlFor="dsad-corr-cat" className="dsad-field-label">Issue category</label>
          <select id="dsad-corr-cat" className="dsad-select" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CORRECTION_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="dsad-corr-geo" className="dsad-field-label">State, district, or local body geography *</label>
          <input
            id="dsad-corr-geo"
            type="text"
            className="dsad-input"
            value={geography}
            onChange={(e) => setGeography(e.target.value)}
            placeholder="e.g., Nagapattinam District, Tamil Nadu"
          />
        </div>

        <div>
          <label htmlFor="dsad-corr-url" className="dsad-field-label">Optional official HTTPS URL (.gov.in / .nic.in)</label>
          <input
            id="dsad-corr-url"
            type="url"
            className="dsad-input"
            value={officialUrl}
            onChange={(e) => setOfficialUrl(e.target.value)}
            placeholder="https://example.nic.in/disaster-management/"
          />
        </div>

        <div>
          <label htmlFor="dsad-corr-summary" className="dsad-field-label">Correction summary (min 15 chars, zero personal data) *</label>
          <textarea
            id="dsad-corr-summary"
            rows={4}
            className="dsad-textarea"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe which source link, capacity figure, ramp/toilet note, or authority detail changed."
          />
        </div>

        {errors.length > 0 && (
          <div className="dsad-callout dsad-callout--alert" role="alert">
            <ul>
              {errors.map((err) => <li key={err}>{err}</li>)}
            </ul>
          </div>
        )}

        <div className="dsad-btn-row">
          <button type="submit" className="dsad-btn dsad-btn--primary">
            Validate &amp; Build Local Draft
          </button>
          <button
            type="button"
            className="dsad-btn"
            onClick={() => {
              setGeography('');
              setOfficialUrl('');
              setSummary('');
              setErrors([]);
              setDraftJson('');
              setRedactedNotice(false);
            }}
          >
            Clear form
          </button>
        </div>
      </form>

      {draftJson && (
        <div className="dsad-draft-output" role="status" aria-live="polite">
          <h3>Unsent Local JSON Draft</h3>
          {redactedNotice && (
            <p className="dsad-note">
              <strong>[REDACTED]</strong> Potential sensitive identifiers were automatically masked in this draft.
            </p>
          )}
          <pre>{draftJson}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="dsad-card" aria-labelledby="glossary-heading">
      <h2 id="glossary-heading">Plain-Language Shelter &amp; Governance Glossary</h2>
      <dl className="dsad-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="dsad-glossary__item">
            <dt>{item.term}</dt>
            <dd>{item.plain}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
