import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  EMERGENCY_CHANNELS,
  EVIDENCE_HANDLING_RULES,
  HUB_META,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  SUPPORT_CHANNELS,
} from './catalog.js';
import {
  assessSourceRecord,
  buildRedactedObservationSummary,
  filterGuidanceByAudience,
  filterSources,
  hasRedactedTokens,
  redactSensitiveNote,
  safeHelplineHref,
} from './engine.js';

function StatusBadge({ assessment }) {
  return (
    <span className={`rcvh-badge rcvh-badge--${assessment.status}`}>
      {assessment.badgeLabel}
    </span>
  );
}

function SourceAttribution({ source, referenceDate = HUB_META.referenceDate }) {
  const assessment = assessSourceRecord(source, referenceDate);

  return (
    <div className="rcvh-source-line">
      <div>
        <strong>Source status:</strong> <StatusBadge assessment={assessment} />{' '}
        <span>• Jurisdiction: {source?.jurisdiction || 'Not verified'}</span>{' '}
        <span>• Last verified: {source?.lastVerifiedDate || 'Not verified'}</span>
      </div>
      <div>
        <strong>Authority:</strong> {source?.authority || 'Unavailable — confirm officially'}
      </div>
      {assessment.isAccessible && assessment.safeUrl ? (
        <div>
          <strong>Official URL:</strong>{' '}
          <a href={assessment.safeUrl} target="_blank" rel="noopener noreferrer">
            {assessment.safeUrl}
          </a>
        </div>
      ) : (
        <div role="note">
          <strong>Official URL:</strong> Unavailable / inaccessible — no URL invented. Use Pan-India
          emergency channels (112, 108, 1033) or{' '}
          <a href="https://nalsa.gov.in/" target="_blank" rel="noopener noreferrer">
            https://nalsa.gov.in/
          </a>
          .
        </div>
      )}
      {assessment.warning && <div>{assessment.warning}</div>}
    </div>
  );
}

export function ImmediateEmergencyPanel({ audience, jurisdictionSummary, sourceMap }) {
  const channels = filterGuidanceByAudience(EMERGENCY_CHANNELS, audience);
  const supportChannels = filterGuidanceByAudience(SUPPORT_CHANNELS, audience);

  return (
    <div className="rcvh-stack">
      <div className="rcvh-card rcvh-card--emergency">
        <p className="rcvh-phase-tag rcvh-phase-tag--emergency">
          Phase 1 — Immediate Emergency Contact Only
        </p>
        <h3>Pause documentation if anyone may be injured or unsafe</h3>
        <p>
          Reach official emergency dispatch channels first. Keep away from active traffic lanes.
          This phase is intentionally separated from post-incident paperwork, hospital records, and
          police reporting.
        </p>
        <p>
          <strong>No medical instructions:</strong> {HUB_META.medicalBoundary}
        </p>
      </div>

      <div className="rcvh-grid">
        {channels.map((channel) => {
          const telHref = safeHelplineHref(channel.number);
          const source = sourceMap.get(channel.sourceId) || null;
          return (
            <article key={channel.id} className="rcvh-card">
              <div className="rcvh-card__head">
                <div>
                  <h4>{channel.name}</h4>
                  <p>
                    {channel.coverage} • {channel.hours} • {channel.cost}
                  </p>
                </div>
                {telHref ? (
                  <a
                    className="rcvh-helpline-link"
                    href={telHref}
                    aria-label={`Call ${channel.number} — ${channel.name}`}
                  >
                    {channel.number}
                  </a>
                ) : (
                  <span className="rcvh-badge rcvh-badge--unavailable">Not dialable</span>
                )}
              </div>
              <p>{channel.role}</p>
              <p>
                <strong>Uncertainty note:</strong> {channel.availabilityNote}
              </p>
              <SourceAttribution source={source} />
            </article>
          );
        })}
      </div>

      <div className="rcvh-card">
        <h4>Immediate safety boundary for {audience === 'witness' ? 'witnesses' : 'affected families'}</h4>
        <p>
          {audience === 'witness'
            ? 'When reporting to 112/108/1033, share only the general road location and rough situation. Under Section 134A (Motor Vehicles Act), Good Samaritans cannot be forced to disclose personal details at a hospital or share photos of victims.'
            : 'Focus on emergency dispatch and reaching a qualified medical team first. Keep post-incident record checks (FIR, MLC, cashless desk 14555, legal aid 15100) for Phase 2 once emergency care is underway.'}
        </p>
        <p>
          <strong>Selected jurisdiction:</strong> {jurisdictionSummary.jurisdiction.name} (
          {jurisdictionSummary.overallState === 'verified'
            ? 'State source verified'
            : jurisdictionSummary.overallState === 'stale'
              ? 'State source is stale — rely on 112/108/1033 first'
              : 'State source unavailable — rely on Pan-India 112/108/1033'}
          ).
        </p>
      </div>

      <div className="rcvh-card">
        <h4>Follow-on official support desks (once safe)</h4>
        <div className="rcvh-helpline-grid rcvh-helpline-grid--two">
          {supportChannels.map((ch) => {
            const telHref = safeHelplineHref(ch.number);
            return (
              <div key={ch.id} className="rcvh-helpline-card">
                {telHref && (
                  <a
                    className="rcvh-helpline-link rcvh-helpline-link--support"
                    href={telHref}
                    aria-label={`Call ${ch.number} — ${ch.name}`}
                  >
                    {ch.number}
                  </a>
                )}
                <div className="rcvh-helpline-meta">
                  <strong>{ch.name}</strong>
                  <span>{ch.role}</span>
                  <span>{ch.availabilityNote}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function PostIncidentPanel({ scopedData, sourceMap }) {
  const { jurisdictionSummary, hospitalGuidance, policeSteps, assistanceServices } = scopedData;
  const { jurisdiction, hasStale, hasUnavailable, assessedSources, fallbackSources } =
    jurisdictionSummary;

  return (
    <div className="rcvh-stack">
      <div className="rcvh-card">
        <p className="rcvh-phase-tag">Phase 2 — Post-Incident Documentation & Assistance</p>
        <h3>{jurisdiction.name}</h3>
        <p>
          Use this section only after immediate emergency response is underway. This hub does not
          invent local office hours, hospital bed counts, fees, or response deadlines.
        </p>
      </div>

      {hasUnavailable && (
        <div className="rcvh-notice rcvh-notice--unavailable" role="status">
          <strong>Unavailable / inaccessible state source:</strong> {jurisdiction.localUncertainty}
          <p>
            Verified Pan-India fallback channels remain available below so you never have to rely on
            an unverified or broken link.
          </p>
        </div>
      )}

      {!hasUnavailable && hasStale && (
        <div className="rcvh-notice rcvh-notice--stale" role="status">
          <strong>Stale state data warning:</strong> {jurisdiction.localUncertainty}
          <p>
            Confirm active circulars directly through the issuing department or Pan-India desks
            (14555 / 15100) before acting.
          </p>
        </div>
      )}

      {!hasUnavailable && !hasStale && (
        <div className="rcvh-notice" role="note">
          <strong>Scope & uncertainty note:</strong> {jurisdiction.localUncertainty}
        </div>
      )}

      <section aria-labelledby="rcvh-hosp-heading" className="rcvh-stack">
        <h3 id="rcvh-hosp-heading">Public hospital information</h3>
        <p>{jurisdiction.publicHospitalNote}</p>
        <div className="rcvh-grid">
          {hospitalGuidance.map((item) => (
            <article key={item.id} className="rcvh-card">
              <h4>{item.title}</h4>
              <p>{item.plainSummary}</p>
              <p>
                <strong>What is not verified here:</strong> {item.uncertaintyNote}
              </p>
              <SourceAttribution source={sourceMap.get(item.sourceId) || null} />
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="rcvh-police-heading" className="rcvh-stack">
        <h3 id="rcvh-police-heading">Police reporting procedures</h3>
        <p>{jurisdiction.policeProcedureNote}</p>
        <div className="rcvh-grid">
          {policeSteps.map((step) => (
            <article key={step.id} className="rcvh-card">
              <p className="rcvh-phase-tag">Step {step.step} (Post-incident)</p>
              <h4>{step.title}</h4>
              <p>{step.detail}</p>
              <p>
                <strong>Record to keep privately:</strong> {step.recordToKeep}
              </p>
              <SourceAttribution source={sourceMap.get(step.sourceId) || null} />
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="rcvh-assist-heading" className="rcvh-stack">
        <h3 id="rcvh-assist-heading">Applicable victim assistance services</h3>
        <p>{jurisdiction.victimSupportNote}</p>
        <div className="rcvh-grid">
          {assistanceServices.map((svc) => (
            <article key={svc.id} className="rcvh-card">
              <h4>{svc.title}</h4>
              <p>{svc.summary}</p>
              <p>
                <strong>Scope note:</strong> {svc.scopeNote}
              </p>
              <SourceAttribution source={sourceMap.get(svc.sourceId) || null} />
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="rcvh-state-links-heading" className="rcvh-stack">
        <h3 id="rcvh-state-links-heading">Official links for {jurisdiction.name}</h3>
        <div className="rcvh-grid">
          {assessedSources.map(({ source, assessment }, idx) => (
            <article
              key={source?.id || `missing-${idx}`}
              className={`rcvh-card rcvh-card--${assessment.status}`}
            >
              <div className="rcvh-card__head">
                <h4>{source?.title || 'Unavailable state record'}</h4>
                <StatusBadge assessment={assessment} />
              </div>
              <p>{source?.note || 'No verified record available.'}</p>
              <SourceAttribution source={source} />
            </article>
          ))}
        </div>

        {fallbackSources.length > 0 && (
          <div className="rcvh-card">
            <h4>Verified Pan-India fallback channels</h4>
            <div className="rcvh-grid">
              {fallbackSources.map(({ source }) => (
                <div key={source.id}>
                  <strong>{source.title}</strong>
                  <SourceAttribution source={source} />
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export function EvidencePrivacyPanel({
  audience,
  jurisdictionCode,
  checklist,
  checkedIds,
  onToggleChecklist,
  consentGranted,
  onToggleConsent,
  onSavePreferences,
  onClearPreferences,
  storageMessage,
}) {
  const [roadType, setRoadType] = useState('');
  const [generalLocation, setGeneralLocation] = useState('');
  const [timeWindow, setTimeWindow] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [draftSummary, setDraftSummary] = useState('');

  const sensitiveDetected = useMemo(
    () =>
      hasRedactedTokens(generalLocation) ||
      hasRedactedTokens(timeWindow) ||
      hasRedactedTokens(note),
    [generalLocation, timeWindow, note],
  );

  const handleBuildSummary = (event) => {
    event.preventDefault();
    if (!generalLocation.trim() && !note.trim()) {
      setFormError(
        'Enter a general public landmark or a brief non-identifying note before generating a local reminder.',
      );
      setDraftSummary('');
      return;
    }
    setFormError('');
    setDraftSummary(
      buildRedactedObservationSummary({
        audience,
        jurisdictionCode,
        roadType,
        generalLocation,
        timeWindow,
        note,
      }),
    );
  };

  const handleClearNote = () => {
    setRoadType('');
    setGeneralLocation('');
    setTimeWindow('');
    setNote('');
    setFormError('');
    setDraftSummary('');
  };

  return (
    <div className="rcvh-stack">
      <div className="rcvh-notice rcvh-notice--safety" role="note">
        <strong>Privacy-safe evidence rule (NO victim photos):</strong> {HUB_META.photoBoundary}
      </div>

      <div className="rcvh-grid">
        <div className="rcvh-card rcvh-card--safe">
          <h3>Safe practices (DO)</h3>
          {EVIDENCE_HANDLING_RULES.filter((r) => r.type === 'safe').map((rule) => (
            <div key={rule.id}>
              <h4>{rule.title}</h4>
              <p>{rule.detail}</p>
            </div>
          ))}
        </div>

        <div className="rcvh-card rcvh-card--avoid">
          <h3>Avoid these risks (DO NOT)</h3>
          {EVIDENCE_HANDLING_RULES.filter((r) => r.type === 'avoid').map((rule) => (
            <div key={rule.id}>
              <h4>{rule.title}</h4>
              <p>{rule.detail}</p>
            </div>
          ))}
        </div>
      </div>

      <section aria-labelledby="rcvh-checklist-heading" className="rcvh-card">
        <h3 id="rcvh-checklist-heading">Preparation checklist (local only)</h3>
        <p>
          Completed {checkedIds.filter((id) => checklist.some((c) => c.id === id)).length} of{' '}
          {checklist.length} items. Nothing is sent to any server.
        </p>
        <ul className="rcvh-checklist">
          {checklist.map((item) => (
            <li key={item.id} className="rcvh-check-item">
              <input
                id={item.id}
                type="checkbox"
                checked={checkedIds.includes(item.id)}
                onChange={() => onToggleChecklist(item.id)}
              />
              <label htmlFor={item.id}>{item.label}</label>
            </li>
          ))}
        </ul>

        <div className="rcvh-check-item" style={{ marginTop: '0.85rem' }}>
          <input
            id="rcvh-consent-storage"
            type="checkbox"
            checked={consentGranted}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <label htmlFor="rcvh-consent-storage">
            Allow saving my non-identifying role, State/UT selection, and checklist ticks only in
            this browser (never free-text notes).
          </label>
        </div>

        <div className="rcvh-btn-row">
          <button type="button" className="rcvh-btn" onClick={onSavePreferences}>
            Save checklist locally
          </button>
          <button
            type="button"
            className="rcvh-btn rcvh-btn--secondary"
            onClick={onClearPreferences}
          >
            Withdraw consent &amp; clear saved data
          </button>
        </div>
        {storageMessage && (
          <p role="status" aria-live="polite">
            {storageMessage}
          </p>
        )}
      </section>

      <section aria-labelledby="rcvh-note-heading" className="rcvh-card">
        <h3 id="rcvh-note-heading">Optional local factual reminder (no photo upload)</h3>
        <p>
          This helper is strictly for preparing a private, non-identifying factual note to take to
          official authorities. Photo uploads are intentionally disabled. Personal phone numbers,
          emails, vehicle plates, Aadhaar/PAN, driving licences, UPI IDs, coordinates, and FIR/MLC
          numbers are automatically redacted below and never stored or transmitted.
        </p>

        <form onSubmit={handleBuildSummary} noValidate className="rcvh-stack">
          <div className="rcvh-filter-row">
            <div className="rcvh-field">
              <label htmlFor="rcvh-road-type">Road type (optional)</label>
              <select
                id="rcvh-road-type"
                value={roadType}
                onChange={(e) => setRoadType(e.target.value)}
              >
                <option value="">Not specified</option>
                <option value="National Highway">National Highway</option>
                <option value="State Highway">State Highway</option>
                <option value="City / Municipal Road">City / Municipal Road</option>
                <option value="Rural Road">Rural Road</option>
              </select>
            </div>
            <div className="rcvh-field">
              <label htmlFor="rcvh-time-window">Approximate time window (optional)</label>
              <input
                id="rcvh-time-window"
                type="text"
                value={timeWindow}
                onChange={(e) => setTimeWindow(e.target.value)}
                placeholder="e.g., Late morning, around 10:30 AM"
              />
            </div>
          </div>

          <div className="rcvh-field">
            <label htmlFor="rcvh-general-location">
              General public landmark (do not enter private home addresses)
            </label>
            <input
              id="rcvh-general-location"
              type="text"
              value={generalLocation}
              onChange={(e) => setGeneralLocation(e.target.value)}
              aria-invalid={formError ? 'true' : undefined}
              placeholder="e.g., Near bus stand junction on main ring road"
            />
          </div>

          <div className="rcvh-field">
            <label htmlFor="rcvh-factual-note">
              Brief factual note (no names, phone numbers, vehicle plates, or medical claims)
            </label>
            <textarea
              id="rcvh-factual-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              aria-invalid={formError ? 'true' : undefined}
              placeholder="e.g., Rainy visibility; 112 contacted; waiting to confirm police station jurisdiction."
            />
          </div>

          {sensitiveDetected && (
            <div className="rcvh-notice rcvh-notice--stale" role="status">
              <strong>Privacy redaction active:</strong> Sensitive identifier pattern detected. It
              will be replaced automatically in the summary preview below. Preview:{' '}
              <span>{redactSensitiveNote(note || generalLocation || timeWindow, { max: 200 })}</span>
            </div>
          )}

          {formError && (
            <p className="rcvh-field-error" role="alert">
              {formError}
            </p>
          )}

          <div className="rcvh-btn-row">
            <button type="submit" className="rcvh-btn">
              Build redacted summary
            </button>
            <button
              type="button"
              className="rcvh-btn rcvh-btn--secondary"
              onClick={handleClearNote}
            >
              Clear note
            </button>
          </div>
        </form>

        {draftSummary && (
          <div style={{ marginTop: '0.85rem' }}>
            <h4>Local redacted reminder (not submitted)</h4>
            <pre className="rcvh-pre">{draftSummary}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function OfficialSourcesPanel({
  jurisdictionCode,
  onChangeJurisdiction,
  referenceDate = HUB_META.referenceDate,
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const results = useMemo(
    () =>
      filterSources({
        sources: OFFICIAL_SOURCES,
        query,
        jurisdictionCode,
        statusFilter,
        categoryFilter,
        referenceDate,
      }),
    [query, jurisdictionCode, statusFilter, categoryFilter, referenceDate],
  );

  const clearFilters = () => {
    setQuery('');
    setStatusFilter('all');
    setCategoryFilter('all');
    onChangeJurisdiction('ALL');
  };

  return (
    <div className="rcvh-stack">
      <div className="rcvh-card">
        <h3>Official sources, freshness &amp; inaccessible-source transparency</h3>
        <p>
          Reference date: <strong>{referenceDate}</strong> (sources older than{' '}
          {HUB_META.staleAfterDays} days are automatically flagged <strong>Stale</strong>).
          Missing or inaccessible URLs are never invented and remain marked{' '}
          <strong>Source unavailable</strong>.
        </p>

        <div className="rcvh-filter-row" style={{ marginTop: '0.75rem' }}>
          <div className="rcvh-field">
            <label htmlFor="rcvh-src-search">Search official sources</label>
            <input
              id="rcvh-src-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., 112, eDAR, Maharashtra, stale, unavailable"
            />
          </div>
          <div className="rcvh-field">
            <label htmlFor="rcvh-src-status">Verification status</label>
            <select
              id="rcvh-src-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="verified">Verified</option>
              <option value="stale">Stale (&gt;180 days)</option>
              <option value="conflicting">Conflicting / evolving</option>
              <option value="unavailable">Source unavailable / inaccessible</option>
            </select>
          </div>
          <div className="rcvh-field">
            <label htmlFor="rcvh-src-category">Category</label>
            <select
              id="rcvh-src-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All categories</option>
              <option value="emergency">Emergency response</option>
              <option value="hospital">Public hospital / cashless desk</option>
              <option value="police">Police / eDAR / e-Courts</option>
              <option value="assistance">Victim assistance &amp; legal aid</option>
              <option value="statute">Statutes &amp; legal review</option>
              <option value="state_portal">State / UT portals</option>
              <option value="grievance">Grievance escalation</option>
            </select>
          </div>
          <div className="rcvh-field">
            <label htmlFor="rcvh-src-jurisdiction">Jurisdiction scope</label>
            <select
              id="rcvh-src-jurisdiction"
              value={jurisdictionCode}
              onChange={(e) => onChangeJurisdiction(e.target.value)}
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.code} value={j.code}>
                  {j.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          title="No matching official sources found"
          message="Try clearing your search or choosing All statuses and Pan-India scope."
          provenanceNote="No source records are fabricated when a filter returns zero results."
          actionLabel="Clear filters"
          onAction={clearFilters}
        />
      ) : (
        <div className="rcvh-grid">
          {results.map(({ source, assessment }) => (
            <article key={source.id} className={`rcvh-card rcvh-card--${assessment.status}`}>
              <div className="rcvh-card__head">
                <h4>{source.title}</h4>
                <StatusBadge assessment={assessment} />
              </div>
              <p>{source.note}</p>
              <SourceAttribution source={source} referenceDate={referenceDate} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
