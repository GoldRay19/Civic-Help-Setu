import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Info,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import {
  BUILDING_HEIGHT_BANDS,
  CORRECTION_ISSUE_TYPES,
  GLOSSARY_TERMS,
  HAZARD_CATEGORIES,
  ILLUSTRATIVE_EXAMPLES,
  JURISDICTIONS,
  OCCUPANCY_TYPES,
  RECORD_STATUSES,
  USER_ROLES,
  WORKFLOW_GOALS,
} from './catalog.js';
import {
  buildSourceUpdateDraft,
  filterSourcesAndHealth,
  validateObservationInput,
} from './engine.js';
import { isCleanOfficialGovUrl } from './schema.js';

export function SourceBadge({ state, label }) {
  const toneMap = {
    verified: 'fsbn-badge--verified',
    outdated: 'fsbn-badge--outdated',
    incomplete: 'fsbn-badge--incomplete',
    conflicting: 'fsbn-badge--conflicting',
    unavailable: 'fsbn-badge--unavailable',
  };
  const cls = toneMap[state] || 'fsbn-badge--unavailable';
  return (
    <span className={`fsbn-badge ${cls}`}>
      {label || `[${String(state || 'UNAVAILABLE').toUpperCase()}]`}
    </span>
  );
}

export function OfficialSourceLink({ url, label, authority }) {
  if (!url || !isCleanOfficialGovUrl(url)) {
    return (
      <span className="fsbn-unavailable-link">
        Official link unavailable — verify via District Fire Office
      </span>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="fsbn-official-link"
    >
      <span>{label || url}</span>
      {authority && <span className="fsbn-sr-only"> ({authority})</span>}
      <ExternalLink size={14} aria-hidden="true" />
      <span className="fsbn-sr-only"> (opens official government site in a new tab)</span>
    </a>
  );
}

export function ProvenanceStrip({ source, jurisdiction, lastVerifiedAt, freshness }) {
  return (
    <div className="fsbn-provenance" aria-label="Source provenance">
      <div className="fsbn-provenance__row">
        <SourceBadge state={freshness?.state || source?.freshnessState || 'unavailable'} label={freshness?.badge} />
        <span><strong>Jurisdiction:</strong> {jurisdiction || source?.geography || 'Not specified'}</span>
        <span><strong>Last verified:</strong> {lastVerifiedAt || source?.lastVerifiedAt || 'Unavailable'}</span>
      </div>
      {source && (
        <div className="fsbn-provenance__row">
          <span><strong>Authority:</strong> {source.authority}</span>
          <OfficialSourceLink url={source.sourceUrl} label={source.title} authority={source.authority} />
          {source.dataKind === 'illustrative_demo' && (
            <span className="fsbn-badge fsbn-badge--demo">[ILLUSTRATIVE_DEMO]</span>
          )}
        </div>
      )}
    </div>
  );
}

export function EmergencyBanner({ triage, symptoms, selectedSymptoms, onToggleSymptom, onClearEmergency, t }) {
  return (
    <section
      className={`fsbn-emergency ${triage.isEmergency ? 'fsbn-emergency--active' : ''}`}
      aria-labelledby="fsbn-emergency-title"
    >
      <div className="fsbn-emergency__header">
        <PhoneCall size={20} aria-hidden="true" />
        <h2 id="fsbn-emergency-title">{t.emergencyHeading}</h2>
      </div>
      <p className="fsbn-emergency__body">{t.emergencyBody}</p>

      <div className="fsbn-emergency__numbers">
        {triage.contacts.map((c) => (
          <a key={c.id} href={`tel:${c.number}`} className="fsbn-emergency__call-btn">
            <strong>Call {c.number}</strong> — {c.title}
          </a>
        ))}
      </div>

      {triage.isEmergency && (
        <div className="fsbn-alert fsbn-alert--danger" role="alert" aria-live="assertive">
          <ShieldAlert size={18} aria-hidden="true" />
          <div>
            <strong>{t.emergencyActiveBanner}</strong>
            <p>{triage.priorityAction}</p>
            <button type="button" className="fsbn-btn fsbn-btn--secondary" onClick={onClearEmergency}>
              {t.emergencyClearBtn}
            </button>
          </div>
        </div>
      )}

      <fieldset className="fsbn-emergency__fieldset">
        <legend>Quick safety check (select if happening right now):</legend>
        <div className="fsbn-checkbox-grid">
          {symptoms.map((sym) => {
            const checked = selectedSymptoms.includes(sym.id);
            return (
              <label key={sym.id} className="fsbn-check-item">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleSymptom(sym.id)}
                />
                <span>{sym.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </section>
  );
}

export function ApplicabilityAndRoutingPanel({ state, onChange, resolution }) {
  return (
    <div className="fsbn-panel-stack">
      <section className="fsbn-card" aria-labelledby="fsbn-intake-heading">
        <h2 id="fsbn-intake-heading">Step 1: Describe your jurisdiction & building context</h2>
        <p className="fsbn-muted">
          Choose options below to tailor guidance. All routing runs locally in your browser with no server calls or live portal checks.
        </p>

        <div className="fsbn-form-grid">
          <div className="fsbn-field">
            <label htmlFor="fsbn-jurisdiction">State / UT / Special Jurisdiction</label>
            <select
              id="fsbn-jurisdiction"
              value={state.jurisdictionId}
              onChange={(e) => onChange('jurisdictionId', e.target.value)}
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.id} value={j.id}>{j.name}</option>
              ))}
            </select>
          </div>

          <div className="fsbn-field">
            <label htmlFor="fsbn-goal">What do you need help with?</label>
            <select
              id="fsbn-goal"
              value={state.goalId}
              onChange={(e) => onChange('goalId', e.target.value)}
            >
              {WORKFLOW_GOALS.map((g) => (
                <option key={g.id} value={g.id}>{g.label}</option>
              ))}
            </select>
          </div>

          <div className="fsbn-field">
            <label htmlFor="fsbn-occupancy">Building occupancy / use</label>
            <select
              id="fsbn-occupancy"
              value={state.occupancyId}
              onChange={(e) => onChange('occupancyId', e.target.value)}
            >
              {OCCUPANCY_TYPES.map((o) => (
                <option key={o.id} value={o.id}>{o.label} ({o.nbcGroup})</option>
              ))}
            </select>
          </div>

          <div className="fsbn-field">
            <label htmlFor="fsbn-height">Approximate building height band</label>
            <select
              id="fsbn-height"
              value={state.heightBandId}
              onChange={(e) => onChange('heightBandId', e.target.value)}
            >
              {BUILDING_HEIGHT_BANDS.map((h) => (
                <option key={h.id} value={h.id}>{h.label}</option>
              ))}
            </select>
          </div>

          <div className="fsbn-field">
            <label htmlFor="fsbn-role">Your role</label>
            <select
              id="fsbn-role"
              value={state.roleId}
              onChange={(e) => onChange('roleId', e.target.value)}
            >
              {USER_ROLES.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </select>
          </div>

          <div className="fsbn-field">
            <label htmlFor="fsbn-record-status">What did you observe on the official portal / notice board?</label>
            <select
              id="fsbn-record-status"
              value={state.recordStatusId}
              onChange={(e) => onChange('recordStatusId', e.target.value)}
            >
              {RECORD_STATUSES.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {resolution.advisories.length > 0 && (
        <section aria-label="Data quality and status advisories" className="fsbn-advisories">
          {resolution.advisories.map((adv) => (
            <div key={adv.code} className={`fsbn-alert fsbn-alert--${adv.tone}`} role="note">
              {adv.tone === 'danger' ? (
                <ShieldAlert size={18} aria-hidden="true" />
              ) : adv.tone === 'warning' ? (
                <AlertTriangle size={18} aria-hidden="true" />
              ) : (
                <Info size={18} aria-hidden="true" />
              )}
              <div>
                <strong>[{adv.code}]</strong> {adv.message}
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="fsbn-card" aria-labelledby="fsbn-result-heading">
        <div className="fsbn-card__top">
          <h2 id="fsbn-result-heading">Step 2: Tailored authority & applicability guidance</h2>
          <SourceBadge state={resolution.freshness.state} label={resolution.freshness.badge} />
        </div>

        <p className="fsbn-notice-inline">
          <strong>Important:</strong> {resolution.safetyNotice}
        </p>

        <dl className="fsbn-summary-grid">
          <div>
            <dt>Primary competent authority</dt>
            <dd>{resolution.primaryAuthorityLabel}</dd>
          </div>
          <div>
            <dt>Applicable certificate term</dt>
            <dd>{resolution.jurisdiction.certificateLabel}</dd>
          </div>
          <div>
            <dt>Statutory framework</dt>
            <dd>{resolution.jurisdiction.statutoryAct}</dd>
          </div>
          <div>
            <dt>Observed record status</dt>
            <dd>
              <span className="fsbn-badge fsbn-badge--neutral">{resolution.recordStatus.badge}</span>{' '}
              {resolution.recordStatus.plainMeaning}
            </dd>
          </div>
        </dl>

        <div className="fsbn-callout">
          <h3>Applicability guidance ({resolution.occupancy.nbcGroup})</h3>
          <p>{resolution.applicabilitySummary}</p>
          <p className="fsbn-muted">{resolution.heightBand.guidance}</p>
          <ul>
            {resolution.occupancy.focusAreas.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>

        <p className="fsbn-muted">
          <strong>Jurisdiction boundary note:</strong> {resolution.jurisdiction.separationNotice}
        </p>

        <div className="fsbn-links-row">
          <OfficialSourceLink
            url={resolution.jurisdiction.portalUrl}
            label="State / Primary Official Portal"
            authority={resolution.jurisdiction.stateAuthority}
          />
          <OfficialSourceLink
            url={resolution.jurisdiction.localPortalUrl}
            label="Local / Building Sanction Portal"
            authority={resolution.jurisdiction.localAuthority}
          />
          <OfficialSourceLink
            url={resolution.jurisdiction.grievanceUrl}
            label="CPGRAMS Grievance Escalation"
            authority="DARPG, Government of India"
          />
        </div>

        <ProvenanceStrip
          source={resolution.linkedSources[0]}
          jurisdiction={resolution.jurisdiction.name}
          lastVerifiedAt={resolution.jurisdiction.lastVerifiedAt}
          freshness={resolution.freshness}
        />
      </section>
    </div>
  );
}

export function RenewalInspectionPanel({ resolution }) {
  return (
    <div className="fsbn-panel-stack">
      <section className="fsbn-card" aria-labelledby="fsbn-fees-heading">
        <h2 id="fsbn-fees-heading">Rules, fees, validity & turnaround transparency</h2>
        <p className="fsbn-muted">
          Every figure below is linked to a recorded official source or explicitly marked unavailable. Civic Help Setu never invents fees or guarantees processing times.
        </p>

        <div className="fsbn-info-grid">
          <article className="fsbn-subcard">
            <h3>Fee schedule</h3>
            <p>{resolution.feeInfo.value || resolution.feeInfo.label}</p>
            <ProvenanceStrip
              source={resolution.feeInfo.source}
              jurisdiction={resolution.feeInfo.jurisdiction}
              lastVerifiedAt={resolution.feeInfo.lastVerifiedAt}
              freshness={resolution.freshness}
            />
          </article>

          <article className="fsbn-subcard">
            <h3>Turnaround / inspection timeline</h3>
            <p>{resolution.turnaroundInfo.value || resolution.turnaroundInfo.label}</p>
            <ProvenanceStrip
              source={resolution.turnaroundInfo.source}
              jurisdiction={resolution.turnaroundInfo.jurisdiction}
              lastVerifiedAt={resolution.turnaroundInfo.lastVerifiedAt}
              freshness={resolution.freshness}
            />
          </article>

          <article className="fsbn-subcard">
            <h3>Validity reference ({resolution.occupancy.nbcGroup})</h3>
            <p>{resolution.validityEntry.label}</p>
            <ProvenanceStrip
              source={resolution.validityEntry.source}
              jurisdiction={resolution.validityEntry.jurisdiction}
              lastVerifiedAt={resolution.validityEntry.lastVerifiedAt}
              freshness={resolution.freshness}
            />
          </article>
        </div>
      </section>

      <section className="fsbn-card" aria-labelledby="fsbn-stages-heading">
        <h2 id="fsbn-stages-heading">5-stage certification, renewal & inspection pathway</h2>
        <ol className="fsbn-timeline">
          {resolution.pathwayStages.map((stage) => (
            <li
              key={stage.id}
              className={`fsbn-timeline__item ${stage.highlighted ? 'fsbn-timeline__item--active' : ''}`}
            >
              <span className="fsbn-step-num" aria-hidden="true">{stage.step}</span>
              <div>
                <h3>
                  {stage.title}{' '}
                  {stage.highlighted && <span className="fsbn-badge fsbn-badge--verified">Relevant to your goal</span>}
                </h3>
                <p>{stage.detail}</p>
                <p className="fsbn-muted"><strong>Helpful record note:</strong> {stage.docHint}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="fsbn-card" aria-labelledby="fsbn-escalation-heading">
        <h2 id="fsbn-escalation-heading">Follow-up & 4-level escalation ladder</h2>
        <ol className="fsbn-timeline">
          {resolution.followUpSteps.map((step) => (
            <li key={step.id} className="fsbn-timeline__item">
              <span className="fsbn-step-num" aria-hidden="true">{step.level}</span>
              <div>
                <h3>{step.title}</h3>
                <p><strong>Channel:</strong> {step.channelHint}</p>
                <p>{step.whenToUse}</p>
                <p className="fsbn-muted"><strong>Expected follow-up:</strong> {step.expectedOutput}</p>
                {step.source && (
                  <OfficialSourceLink
                    url={step.source.sourceUrl}
                    label={step.source.title}
                    authority={step.source.authority}
                  />
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function EvidenceChecklistPanel({ checklist, onToggleItem, noUploadsNotice }) {
  const mandatory = checklist.items.filter((i) => i.group === 'mandatory');
  const helpful = checklist.items.filter((i) => i.group === 'helpful');
  const avoid = checklist.items.filter((i) => i.group === 'avoid');

  const renderGroup = (title, items, isAvoid = false) => (
    <div className="fsbn-subcard">
      <h3>{title}</h3>
      <ul className="fsbn-checklist">
        {items.map((item) => (
          <li key={item.id}>
            {isAvoid ? (
              <div className="fsbn-avoid-item">
                <AlertTriangle size={16} aria-hidden="true" />
                <div>
                  <strong>{item.label}</strong>
                  <p className="fsbn-muted">{item.why}</p>
                </div>
              </div>
            ) : (
              <label className="fsbn-check-item">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => onToggleItem(item.id)}
                />
                <div>
                  <span>{item.label}</span>
                  <p className="fsbn-muted">{item.why}</p>
                </div>
              </label>
            )}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <section className="fsbn-card" aria-labelledby="fsbn-checklist-heading">
      <div className="fsbn-card__top">
        <h2 id="fsbn-checklist-heading">
          <ClipboardCheck size={20} aria-hidden="true" /> Evidence & document preparation checklist
        </h2>
        <span className="fsbn-badge fsbn-badge--verified">
          {checklist.completedCount} / {checklist.totalActionable} ready ({checklist.completionPercent}%)
        </span>
      </div>

      <div
        className="fsbn-progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={checklist.completionPercent}
        aria-label="Evidence checklist readiness"
      >
        <div className="fsbn-progress__bar" style={{ width: `${checklist.completionPercent}%` }} />
      </div>

      <p className="fsbn-muted">{noUploadsNotice}</p>

      <div className="fsbn-info-grid">
        {mandatory.length > 0 && renderGroup('Core factual items', mandatory)}
        {helpful.length > 0 && renderGroup('Helpful supporting notes', helpful)}
        {avoid.length > 0 && renderGroup('Do NOT include / upload', avoid, true)}
      </div>
    </section>
  );
}

export function HazardReportPanel({ draftState, onUpdateDraft, onSaveObservation, savedObservation, resolution, noUploadsNotice }) {
  const [result, setResult] = useState(null);

  const selectedCategory = HAZARD_CATEGORIES.find((h) => h.id === draftState.hazardCategoryId);

  const handleSubmit = (e) => {
    e.preventDefault();
    const validation = validateObservationInput(draftState);
    setResult(validation);
    if (validation.valid && onSaveObservation) {
      onSaveObservation(validation.sanitizedDraft);
    }
  };

  return (
    <section className="fsbn-card" aria-labelledby="fsbn-report-heading">
      <h2 id="fsbn-report-heading">Prepare a factual hazard observation memo (local & unsent)</h2>
      <p className="fsbn-muted">
        {noUploadsNotice} Submitting this form validates and redacts a local summary you can copy or export before filing on <strong>{resolution.primaryAuthorityLabel}</strong>. It is NOT transmitted to any government office.
      </p>

      <form onSubmit={handleSubmit} noValidate className="fsbn-form-stack">
        <div className="fsbn-form-grid">
          <div className="fsbn-field">
            <label htmlFor="fsbn-obs-building">Public building name / road / landmark *</label>
            <input
              id="fsbn-obs-building"
              type="text"
              value={draftState.buildingLabel}
              onChange={(e) => onUpdateDraft('buildingLabel', e.target.value)}
              aria-invalid={Boolean(result?.errors?.buildingLabel)}
              aria-describedby={result?.errors?.buildingLabel ? 'fsbn-obs-building-err' : undefined}
              placeholder="e.g., Central Market Block B (avoid flat numbers)"
            />
            {result?.errors?.buildingLabel && (
              <p id="fsbn-obs-building-err" className="fsbn-field-error" role="alert">
                {result.errors.buildingLabel}
              </p>
            )}
          </div>

          <div className="fsbn-field">
            <label htmlFor="fsbn-obs-category">Observation category *</label>
            <select
              id="fsbn-obs-category"
              value={draftState.hazardCategoryId}
              onChange={(e) => onUpdateDraft('hazardCategoryId', e.target.value)}
              aria-invalid={Boolean(result?.errors?.hazardCategoryId)}
              aria-describedby={result?.errors?.hazardCategoryId ? 'fsbn-obs-cat-err' : undefined}
            >
              <option value="">Select a category…</option>
              {HAZARD_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.label}</option>
              ))}
            </select>
            {result?.errors?.hazardCategoryId && (
              <p id="fsbn-obs-cat-err" className="fsbn-field-error" role="alert">
                {result.errors.hazardCategoryId}
              </p>
            )}
          </div>

          <div className="fsbn-field">
            <label htmlFor="fsbn-obs-date">Date observed (optional, YYYY-MM-DD)</label>
            <input
              id="fsbn-obs-date"
              type="text"
              value={draftState.observedDate}
              onChange={(e) => onUpdateDraft('observedDate', e.target.value)}
              aria-invalid={Boolean(result?.errors?.observedDate)}
              aria-describedby={result?.errors?.observedDate ? 'fsbn-obs-date-err' : undefined}
              placeholder="e.g., 2026-12-28"
            />
            {result?.errors?.observedDate && (
              <p id="fsbn-obs-date-err" className="fsbn-field-error" role="alert">
                {result.errors.observedDate}
              </p>
            )}
          </div>
        </div>

        <div className="fsbn-field">
          <label htmlFor="fsbn-obs-text">Observable facts (at least 20 characters, no personal IDs) *</label>
          {selectedCategory && (
            <p className="fsbn-muted" id="fsbn-obs-hint">{selectedCategory.observationPrompt}</p>
          )}
          <textarea
            id="fsbn-obs-text"
            rows={4}
            value={draftState.observationText}
            onChange={(e) => onUpdateDraft('observationText', e.target.value)}
            aria-invalid={Boolean(result?.errors?.observationText)}
            aria-describedby={[
              selectedCategory ? 'fsbn-obs-hint' : '',
              result?.errors?.observationText ? 'fsbn-obs-text-err' : '',
            ].filter(Boolean).join(' ') || undefined}
            placeholder="Describe what you observed in a common area, when you saw it, and whether you checked the official portal."
          />
          {result?.errors?.observationText && (
            <p id="fsbn-obs-text-err" className="fsbn-field-error" role="alert">
              {result.errors.observationText}
            </p>
          )}
        </div>

        <div className="fsbn-actions-row">
          <button type="submit" className="fsbn-btn fsbn-btn--primary">
            Validate & prepare local memo
          </button>
        </div>
      </form>

      {result?.sensitiveWarning && (
        <div className="fsbn-alert fsbn-alert--warning" role="status">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{result.sensitiveWarning}</span>
        </div>
      )}

      {result?.judgmentalWarning && (
        <div className="fsbn-alert fsbn-alert--info" role="status">
          <Info size={18} aria-hidden="true" />
          <span>{result.judgmentalWarning}</span>
        </div>
      )}

      {(result?.valid || savedObservation) && (
        <div className="fsbn-alert fsbn-alert--success" role="status" aria-live="polite">
          <CheckCircle2 size={18} aria-hidden="true" />
          <div>
            <strong>Local observation memo ready (not sent to any authority).</strong>
            <pre className="fsbn-code-preview">
              {JSON.stringify(result?.sanitizedDraft || savedObservation, null, 2)}
            </pre>
            <p className="fsbn-muted">
              Next step: submit directly via{' '}
              <OfficialSourceLink
                url={resolution.jurisdiction.portalUrl}
                label={resolution.jurisdiction.stateAuthority}
              />{' '}
              or export a redacted summary from the Privacy & Export controls below.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

export function SourcesRegistryPanel({ referenceDate }) {
  const [tier, setTier] = useState('all');
  const [freshness, setFreshness] = useState('all');
  const [query, setQuery] = useState('');

  const { filtered, health } = filterSourcesAndHealth(
    undefined,
    { tier, freshness, query },
    referenceDate,
  );

  return (
    <div className="fsbn-panel-stack">
      <section className="fsbn-card" aria-labelledby="fsbn-sources-heading">
        <h2 id="fsbn-sources-heading">Official sources & freshness register</h2>
        <p className="fsbn-muted">
          Reference date: <strong>{referenceDate}</strong>. Sources older than 180 days are automatically labelled <strong>[OUTDATED]</strong> until re-verified live.
        </p>

        <div className="fsbn-health-bar" aria-label="Source health summary">
          <span className="fsbn-badge fsbn-badge--verified">Verified: {health.verified}</span>
          <span className="fsbn-badge fsbn-badge--outdated">Outdated: {health.outdated}</span>
          <span className="fsbn-badge fsbn-badge--incomplete">Incomplete: {health.incomplete}</span>
          <span className="fsbn-badge fsbn-badge--conflicting">Conflicting: {health.conflicting}</span>
          <span className="fsbn-badge fsbn-badge--unavailable">Unavailable: {health.unavailable}</span>
        </div>

        <div className="fsbn-form-grid">
          <div className="fsbn-field">
            <label htmlFor="fsbn-src-tier">Filter by tier</label>
            <select id="fsbn-src-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
              <option value="all">All tiers</option>
              <option value="central">Central</option>
              <option value="state">State / UT</option>
              <option value="district">District</option>
              <option value="local_body">Local Body</option>
            </select>
          </div>
          <div className="fsbn-field">
            <label htmlFor="fsbn-src-fresh">Filter by freshness</label>
            <select id="fsbn-src-fresh" value={freshness} onChange={(e) => setFreshness(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="verified">Verified</option>
              <option value="outdated">Outdated</option>
              <option value="incomplete">Incomplete</option>
              <option value="conflicting">Conflicting</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
          <div className="fsbn-field">
            <label htmlFor="fsbn-src-query">Search authority or state</label>
            <input
              id="fsbn-src-query"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Delhi, Mumbai, CPGRAMS"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="fsbn-alert fsbn-alert--info" role="status">
            <Info size={18} aria-hidden="true" />
            <span>No official sources match the selected filters. Clear filters to view all {health.total} entries.</span>
          </div>
        ) : (
          <div className="fsbn-source-list">
            {filtered.map((src) => (
              <article key={src.id} className="fsbn-subcard">
                <div className="fsbn-card__top">
                  <h3>{src.title}</h3>
                  <div className="fsbn-badge-group">
                    <SourceBadge state={src.evaluatedFreshness.state} label={src.evaluatedFreshness.badge} />
                    {src.dataKind === 'illustrative_demo' && (
                      <span className="fsbn-badge fsbn-badge--demo">[ILLUSTRATIVE_DEMO]</span>
                    )}
                  </div>
                </div>
                <p>{src.coverageNote}</p>
                <p className="fsbn-muted">
                  <strong>Authority:</strong> {src.authority} · <strong>Geography:</strong> {src.geography} ·{' '}
                  <strong>Last verified:</strong> {src.lastVerifiedAt || 'Unavailable'} · <strong>Version:</strong> {src.ruleVersion}
                </p>
                <OfficialSourceLink url={src.sourceUrl} label={src.sourceUrl} authority={src.authority} />
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="fsbn-card" aria-labelledby="fsbn-demo-heading">
        <h2 id="fsbn-demo-heading">Illustrative edge-case walkthroughs</h2>
        <p className="fsbn-muted">These entries are synthetic teaching examples tagged <code>illustrative_demo</code> — not live building records.</p>
        <div className="fsbn-info-grid">
          {ILLUSTRATIVE_EXAMPLES.map((ex) => (
            <article key={ex.id} className="fsbn-subcard">
              <span className="fsbn-badge fsbn-badge--demo">[ILLUSTRATIVE_DEMO]</span>
              <h3>{ex.title}</h3>
              <p>{ex.scenario}</p>
              <p className="fsbn-muted"><strong>Safe interpretation:</strong> {ex.safeInterpretation}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function SourceUpdatePanel() {
  const [form, setForm] = useState({
    issueType: 'outdated_url',
    geography: '',
    officialUrl: '',
    summary: '',
  });
  const [result, setResult] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    setResult(buildSourceUpdateDraft(form));
  };

  return (
    <section className="fsbn-card" aria-labelledby="fsbn-update-heading">
      <h2 id="fsbn-update-heading">Flag an outdated rule, link, or accessibility issue</h2>
      <p className="fsbn-muted">
        Prepares a <strong>local, unsent JSON draft</strong> (no personal data, no server transmission) for submitting a repository issue or pull request.
      </p>

      <form onSubmit={handleSubmit} noValidate className="fsbn-form-stack">
        <div className="fsbn-form-grid">
          <div className="fsbn-field">
            <label htmlFor="fsbn-upd-type">Issue type *</label>
            <select
              id="fsbn-upd-type"
              value={form.issueType}
              onChange={(e) => setForm((f) => ({ ...f, issueType: e.target.value }))}
            >
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>
          <div className="fsbn-field">
            <label htmlFor="fsbn-upd-geo">State / district / local body *</label>
            <input
              id="fsbn-upd-geo"
              type="text"
              value={form.geography}
              onChange={(e) => setForm((f) => ({ ...f, geography: e.target.value }))}
              aria-invalid={Boolean(result?.errors?.geography)}
              placeholder="e.g., Maharashtra / Pune"
            />
            {result?.errors?.geography && (
              <p className="fsbn-field-error" role="alert">{result.errors.geography}</p>
            )}
          </div>
          <div className="fsbn-field">
            <label htmlFor="fsbn-upd-url">Official .gov.in / .nic.in URL (optional)</label>
            <input
              id="fsbn-upd-url"
              type="url"
              value={form.officialUrl}
              onChange={(e) => setForm((f) => ({ ...f, officialUrl: e.target.value }))}
              aria-invalid={Boolean(result?.errors?.officialUrl)}
              placeholder="https://example.gov.in/"
            />
            {result?.errors?.officialUrl && (
              <p className="fsbn-field-error" role="alert">{result.errors.officialUrl}</p>
            )}
          </div>
        </div>
        <div className="fsbn-field">
          <label htmlFor="fsbn-upd-summary">Factual update summary (min 15 chars, no personal data) *</label>
          <textarea
            id="fsbn-upd-summary"
            rows={3}
            value={form.summary}
            onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
            aria-invalid={Boolean(result?.errors?.summary)}
            placeholder="Describe what changed and cite the official circular or portal path."
          />
          {result?.errors?.summary && (
            <p className="fsbn-field-error" role="alert">{result.errors.summary}</p>
          )}
        </div>
        <button type="submit" className="fsbn-btn fsbn-btn--primary">
          Generate local unsent draft
        </button>
      </form>

      {result?.sensitiveWarning && (
        <div className="fsbn-alert fsbn-alert--warning" role="status">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{result.sensitiveWarning}</span>
        </div>
      )}

      {result?.valid && result.draft && (
        <div className="fsbn-alert fsbn-alert--success" role="status" aria-live="polite">
          <CheckCircle2 size={18} aria-hidden="true" />
          <div>
            <strong>Local unsent draft generated (not transmitted).</strong>
            <pre className="fsbn-code-preview">{JSON.stringify(result.draft, null, 2)}</pre>
          </div>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="fsbn-card" aria-labelledby="fsbn-glossary-heading">
      <h2 id="fsbn-glossary-heading">Plain-language glossary</h2>
      <dl className="fsbn-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="fsbn-subcard">
            <dt><strong>{item.term}</strong></dt>
            <dd>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
