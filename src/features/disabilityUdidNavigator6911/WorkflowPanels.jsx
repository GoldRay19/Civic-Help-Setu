/**
 * @file WorkflowPanels.jsx
 * @description Accessible, responsive panel views for Issue #6911:
 * Decision Guide (with 4-step guided flow), Cross-Department Matrix, Docs & Statuses,
 * Official Sources & Correction Reporting, and Privacy & Storage Controls.
 */

import { useMemo, useState } from 'react';
import {
  CARD_STATUSES,
  CORRECTION_CATEGORIES,
  GEOGRAPHY_SETTINGS,
  PERCENTAGE_BANDS,
  SERVICE_TRACKS,
  STORAGE_KEY,
} from './schema.js';
import {
  CROSS_DEPARTMENT_MATRIX,
  DATA_GAPS_REGISTER,
  DOCUMENT_VARIANTS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  SYNTHETIC_SAMPLE_SCENARIO,
} from './sources.js';
import { detectSensitiveData, maskReferenceId, redactSensitiveText } from './privacy.js';
import {
  buildCorrectionDraft,
  buildPrivatePacket,
  buildPublicCatalogCsv,
  evaluateSourceFreshness,
  filterSources,
  filterStatuses,
  getSourceById,
} from './workflowEngine.js';

const GUIDE_STEPS = Object.freeze([
  Object.freeze({ id: 1, label: '1. Service & Status' }),
  Object.freeze({ id: 2, label: '2. Jurisdiction' }),
  Object.freeze({ id: 3, label: '3. Factors & Dates' }),
  Object.freeze({ id: 4, label: '4. Guided Plan' }),
]);

function triggerTextDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SourceBadgeRow({ source }) {
  const statusClass = `udid6911-badge udid6911-badge--${source.verificationStatus}`;
  const freshnessClass =
    source.freshness.state === 'stale' ||
    source.freshness.state === 'missing' ||
    source.freshness.state === 'future'
      ? 'udid6911-badge udid6911-badge--stale'
      : source.freshness.state === 'aging'
        ? 'udid6911-badge udid6911-badge--partial'
        : 'udid6911-badge udid6911-badge--verified';

  return (
    <div className="udid6911-badges">
      <span className={statusClass}>
        {source.statusMeta.marker} {source.statusMeta.label}
      </span>
      <span className={freshnessClass}>
        {source.freshness.marker} {source.freshness.label}
      </span>
      <span className="udid6911-badge">{source.jurisdictionLevel}</span>
    </div>
  );
}

function SourceCard({ source, isOnline, onReportSource }) {
  return (
    <article className="udid6911-card" aria-labelledby={`src-title-${source.id}`}>
      <SourceBadgeRow source={source} />
      <h3 id={`src-title-${source.id}`}>{source.title}</h3>
      <p>{source.summary}</p>

      <dl className="udid6911-meta-list">
        <div>
          <dt>Authority</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Rule / Notice Version</dt>
          <dd>{source.ruleOrNoticeVersion}</dd>
        </div>
        <div>
          <dt>Last Verified</dt>
          <dd>{source.lastVerifiedDate || 'Not yet verified'}</dd>
        </div>
      </dl>

      {source.feeNote && (
        <p className="udid6911-muted">
          <strong>Fee note:</strong> {source.feeNote}
        </p>
      )}
      {source.slaNote && (
        <p className="udid6911-muted">
          <strong>Timeline / SLA note:</strong> {source.slaNote}
        </p>
      )}
      {source.conflictOrGapNote && (
        <div className="udid6911-callout udid6911-callout--warn">
          <strong>Transparency note:</strong> {source.conflictOrGapNote}
        </div>
      )}

      <div className="udid6911-actions">
        {source.safeUrl ? (
          <a
            href={source.safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="udid6911-btn udid6911-btn--primary"
          >
            {isOnline ? 'Open official portal' : 'Official URL (needs internet)'}
          </a>
        ) : (
          <span className="udid6911-badge udid6911-badge--unavailable">
            [NO VERIFIED HTTPS LINK] Do not use unvetted sites
          </span>
        )}
        <button
          type="button"
          className="udid6911-btn"
          onClick={() => onReportSource(source.id)}
        >
          Report incorrect info
        </button>
      </div>
    </article>
  );
}

export function DecisionGuidePanel({
  form,
  validationErrors,
  routing,
  isOnline,
  onFieldChange,
  onApplyRouting,
  onLoadSample,
  onReportSource,
}) {
  const [step, setStep] = useState(1);
  const errorEntries = Object.entries(validationErrors || {});

  const handleNextStep = () => setStep((current) => Math.min(4, current + 1));
  const handlePrevStep = () => setStep((current) => Math.max(1, current - 1));

  return (
    <div className="udid6911-grid">
      <section className="udid6911-card" aria-labelledby="udid6911-guide-heading">
        <h2 id="udid6911-guide-heading">Guided Service &amp; Jurisdiction Flow</h2>
        <p className="udid6911-muted">
          Move through the 4 decision steps below or jump directly to any step. No account is required, and no personal identifiers are sent to any server.
        </p>

        <ol className="udid6911-stepper" aria-label="Decision guide steps">
          {GUIDE_STEPS.map((item) => {
            const active = step === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={`udid6911-step-btn${active ? ' udid6911-step-btn--active' : ''}`}
                  aria-current={active ? 'step' : undefined}
                  onClick={() => setStep(item.id)}
                >
                  {item.label}
                </button>
              </li>
            );
          })}
        </ol>

        {errorEntries.length > 0 && (
          <div className="udid6911-callout udid6911-callout--error" role="alert">
            <strong>Please review highlighted fields:</strong>
            <ul>
              {errorEntries.map(([field, msg]) => (
                <li key={field}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={onApplyRouting} noValidate>
          {step === 1 && (
            <fieldset className="udid6911-card">
              <legend><strong>Step 1: What service are you navigating?</strong></legend>
              <div className="udid6911-grid--2">
                <div className="udid6911-field">
                  <label htmlFor="udid6911-track">Service track</label>
                  <select
                    id="udid6911-track"
                    value={form.track}
                    aria-invalid={Boolean(validationErrors.track)}
                    aria-describedby={validationErrors.track ? 'udid6911-track-err' : 'udid6911-track-hint'}
                    onChange={(e) => onFieldChange('track', e.target.value)}
                  >
                    {SERVICE_TRACKS.map((track) => (
                      <option key={track.id} value={track.id}>
                        {track.label}
                      </option>
                    ))}
                  </select>
                  <span id="udid6911-track-hint" className="udid6911-muted">
                    {SERVICE_TRACKS.find((t) => t.id === form.track)?.description}
                  </span>
                  {validationErrors.track && (
                    <p id="udid6911-track-err" className="udid6911-field-error">
                      {validationErrors.track}
                    </p>
                  )}
                </div>

                <div className="udid6911-field">
                  <label htmlFor="udid6911-card-status">Current certificate / UDID status</label>
                  <select
                    id="udid6911-card-status"
                    value={form.cardStatus}
                    aria-invalid={Boolean(validationErrors.cardStatus)}
                    aria-describedby={validationErrors.cardStatus ? 'udid6911-status-err' : undefined}
                    onChange={(e) => onFieldChange('cardStatus', e.target.value)}
                  >
                    {CARD_STATUSES.map((status) => (
                      <option key={status.id} value={status.id}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                  {validationErrors.cardStatus && (
                    <p id="udid6911-status-err" className="udid6911-field-error">
                      {validationErrors.cardStatus}
                    </p>
                  )}
                </div>
              </div>
            </fieldset>
          )}

          {step === 2 && (
            <fieldset className="udid6911-card">
              <legend><strong>Step 2: Select State/UT and local geography</strong></legend>
              <div className="udid6911-grid--2">
                <div className="udid6911-field">
                  <label htmlFor="udid6911-state">State / Union Territory</label>
                  <select
                    id="udid6911-state"
                    value={form.stateCode}
                    aria-invalid={Boolean(validationErrors.stateCode)}
                    aria-describedby={validationErrors.stateCode ? 'udid6911-state-err' : undefined}
                    onChange={(e) => onFieldChange('stateCode', e.target.value)}
                  >
                    {STATE_PROFILES.map((state) => (
                      <option key={state.code} value={state.code}>
                        {state.name}
                      </option>
                    ))}
                  </select>
                  {validationErrors.stateCode && (
                    <p id="udid6911-state-err" className="udid6911-field-error">
                      {validationErrors.stateCode}
                    </p>
                  )}
                </div>

                <div className="udid6911-field">
                  <label htmlFor="udid6911-geography">Local body setting</label>
                  <select
                    id="udid6911-geography"
                    value={form.geography}
                    aria-invalid={Boolean(validationErrors.geography)}
                    aria-describedby={validationErrors.geography ? 'udid6911-geo-err' : undefined}
                    onChange={(e) => onFieldChange('geography', e.target.value)}
                  >
                    {GEOGRAPHY_SETTINGS.map((geo) => (
                      <option key={geo.id} value={geo.id}>
                        {geo.label}
                      </option>
                    ))}
                  </select>
                  {validationErrors.geography && (
                    <p id="udid6911-geo-err" className="udid6911-field-error">
                      {validationErrors.geography}
                    </p>
                  )}
                </div>
              </div>

              <label className="udid6911-checkbox-row" htmlFor="udid6911-move">
                <input
                  id="udid6911-move"
                  type="checkbox"
                  checked={Boolean(form.moveToDifferentState)}
                  onChange={(e) => onFieldChange('moveToDifferentState', e.target.checked)}
                />
                <span>Planning or completed a cross-state move (check Section 58(3) portability &amp; state benefit re-mapping)</span>
              </label>

              {form.moveToDifferentState && (
                <div className="udid6911-field">
                  <label htmlFor="udid6911-dest-state">Destination State / UT</label>
                  <select
                    id="udid6911-dest-state"
                    value={form.destinationStateCode}
                    aria-invalid={Boolean(validationErrors.destinationStateCode)}
                    aria-describedby={validationErrors.destinationStateCode ? 'udid6911-dest-err' : undefined}
                    onChange={(e) => onFieldChange('destinationStateCode', e.target.value)}
                  >
                    {STATE_PROFILES.map((state) => (
                      <option key={state.code} value={state.code}>
                        {state.name}
                      </option>
                    ))}
                  </select>
                  {validationErrors.destinationStateCode && (
                    <p id="udid6911-dest-err" className="udid6911-field-error">
                      {validationErrors.destinationStateCode}
                    </p>
                  )}
                </div>
              )}
            </fieldset>
          )}

          {step === 3 && (
            <fieldset className="udid6911-card">
              <legend><strong>Step 3: Additional factors &amp; Form-VIII appeal date</strong></legend>
              <div className="udid6911-grid--2">
                <div className="udid6911-field">
                  <label htmlFor="udid6911-band">Disability percentage band (optional)</label>
                  <select
                    id="udid6911-band"
                    value={form.percentageBand}
                    onChange={(e) => onFieldChange('percentageBand', e.target.value)}
                  >
                    {PERCENTAGE_BANDS.map((band) => (
                      <option key={band.id} value={band.id}>
                        {band.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="udid6911-field">
                  <label htmlFor="udid6911-rejection-date">
                    Form-VIII rejection date (YYYY-MM-DD, optional)
                  </label>
                  <input
                    id="udid6911-rejection-date"
                    type="text"
                    inputMode="numeric"
                    placeholder="e.g. 2026-11-15"
                    value={form.rejectionDate}
                    aria-invalid={Boolean(validationErrors.rejectionDate)}
                    aria-describedby={validationErrors.rejectionDate ? 'udid6911-rej-err' : 'udid6911-rej-hint'}
                    onChange={(e) => onFieldChange('rejectionDate', e.target.value)}
                  />
                  <span id="udid6911-rej-hint" className="udid6911-muted">
                    Used only locally to estimate the 90-day Section 59(1) appeal window.
                  </span>
                  {validationErrors.rejectionDate && (
                    <p id="udid6911-rej-err" className="udid6911-field-error">
                      {validationErrors.rejectionDate}
                    </p>
                  )}
                </div>
              </div>

              <label className="udid6911-checkbox-row" htmlFor="udid6911-minor">
                <input
                  id="udid6911-minor"
                  type="checkbox"
                  checked={Boolean(form.isMinor)}
                  onChange={(e) => onFieldChange('isMinor', e.target.checked)}
                />
                <span>Applicant is a minor (under 18) — include guardian document checklist item</span>
              </label>
            </fieldset>
          )}

          {step === 4 && (
            <div className="udid6911-callout udid6911-callout--ok">
              <strong>Step 4: Your jurisdiction-aware plan is shown below.</strong>
              <p>
                Review the 4-tier authority chain, conflict/freshness warnings, escalation order, and point-of-use official links. Verify fees, camp dates, and SLAs directly with the notified authority.
              </p>
            </div>
          )}

          <div className="udid6911-actions">
            {step > 1 && (
              <button type="button" className="udid6911-btn" onClick={handlePrevStep}>
                Previous step
              </button>
            )}
            {step < 4 && (
              <button type="button" className="udid6911-btn udid6911-btn--primary" onClick={handleNextStep}>
                Next step
              </button>
            )}
            <button type="submit" className="udid6911-btn udid6911-btn--primary">
              Update guidance
            </button>
            <button type="button" className="udid6911-btn" onClick={onLoadSample}>
              {SYNTHETIC_SAMPLE_SCENARIO.label}
            </button>
          </div>
        </form>
      </section>

      {routing.advisories.length > 0 && (
        <section className="udid6911-card" aria-labelledby="udid6911-advisories-heading">
          <h2 id="udid6911-advisories-heading">Key Decision Points &amp; Advisories</h2>
          {routing.advisories.map((adv) => (
            <div
              key={adv.title}
              className={`udid6911-callout ${
                adv.severity === 'error'
                  ? 'udid6911-callout--error'
                  : adv.severity === 'warn'
                    ? 'udid6911-callout--warn'
                    : ''
              }`}
            >
              <strong>{adv.title}</strong>
              <p>{adv.body}</p>
            </div>
          ))}
        </section>
      )}

      {routing.staleOrRiskySources.length > 0 && (
        <div className="udid6911-callout udid6911-callout--warn" role="status">
          <strong>Data freshness &amp; conflict alert:</strong>{' '}
          {routing.staleOrRiskySources.length} source(s) in this route are marked stale, conflicting, outdated, unverified, or unavailable. Check the badges on each source card below before acting.
        </div>
      )}

      <section className="udid6911-card" aria-labelledby="udid6911-tiers-heading">
        <h2 id="udid6911-tiers-heading">
          4-Tier Authority Matrix — {routing.originProfile.name}
        </h2>
        <p className="udid6911-muted">{routing.originProfile.localNote}</p>
        <div className="udid6911-table-wrap">
          <table className="udid6911-table">
            <caption>Central, State/UT, District, and Local-Body responsibilities</caption>
            <thead>
              <tr>
                <th scope="col">Tier</th>
                <th scope="col">Authority</th>
                <th scope="col">Role</th>
                <th scope="col">Geography</th>
              </tr>
            </thead>
            <tbody>
              {routing.authorityChain.map((row) => (
                <tr key={row.tier}>
                  <td><strong>{row.tier}</strong></td>
                  <td>{row.authority}</td>
                  <td>{row.role}</td>
                  <td>{row.geography}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="udid6911-card" aria-labelledby="udid6911-escalation-heading">
        <h2 id="udid6911-escalation-heading">Safe Escalation Order</h2>
        <ol>
          {routing.escalationLadder.map((item) => (
            <li key={item.step} style={{ marginBottom: '0.65rem' }}>
              <strong>{item.level}: {item.authority}</strong> — {item.action}
            </li>
          ))}
        </ol>
        {routing.section59.status !== 'missing' && (
          <div
            className={`udid6911-callout ${
              routing.section59.status === 'expired' ||
              routing.section59.status === 'urgent' ||
              routing.section59.status === 'invalid'
                ? 'udid6911-callout--error'
                : 'udid6911-callout--warn'
            }`}
          >
            <strong>Section 59(1) 90-day appeal window (advisory estimate):</strong>{' '}
            {routing.section59.message}
          </div>
        )}
      </section>

      <section aria-labelledby="udid6911-route-sources-heading">
        <h2 id="udid6911-route-sources-heading">Point-of-Use Official Sources</h2>
        {routing.sources.map((source) => (
          <SourceCard
            key={source.id}
            source={source}
            isOnline={isOnline}
            onReportSource={onReportSource}
          />
        ))}
      </section>
    </div>
  );
}

export function CrossDepartmentPanel({ asOfDate, isOnline, onReportSource }) {
  return (
    <div className="udid6911-grid">
      <section className="udid6911-card" aria-labelledby="udid6911-cross-heading">
        <h2 id="udid6911-cross-heading">Cross-Department Handoff Matrix</h2>
        <p>
          Having a Disability Certificate or UDID card does <strong>not</strong> automatically enroll you in every government service. Use this matrix to spot extra departmental steps and jurisdiction splits.
        </p>

        <div className="udid6911-table-wrap">
          <table className="udid6911-table">
            <caption>How UDID interacts with Central, State, PSU, and Local-Body departments</caption>
            <thead>
              <tr>
                <th scope="col">Department / Authority</th>
                <th scope="col">Service</th>
                <th scope="col">Role of UDID</th>
                <th scope="col">Extra Step Required</th>
                <th scope="col">Jurisdiction Split</th>
                <th scope="col">Sources</th>
              </tr>
            </thead>
            <tbody>
              {CROSS_DEPARTMENT_MATRIX.map((row) => (
                <tr key={row.id}>
                  <td><strong>{row.department}</strong></td>
                  <td>{row.service}</td>
                  <td>{row.udidRole}</td>
                  <td>{row.extraStepRequired}</td>
                  <td>{row.jurisdictionSplit}</td>
                  <td>
                    {row.sourceIds.map((srcId) => {
                      const raw = getSourceById(srcId);
                      if (!raw) return null;
                      const freshness = evaluateSourceFreshness(raw, asOfDate);
                      return (
                        <div key={srcId} style={{ marginBottom: '0.45rem' }}>
                          <div className="udid6911-muted">
                            {raw.title} ({raw.lastVerifiedDate}, {freshness.marker})
                          </div>
                          <div className="udid6911-actions" style={{ marginTop: '0.25rem' }}>
                            {raw.url ? (
                              <a
                                href={raw.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="udid6911-muted"
                              >
                                {isOnline ? 'Official link' : 'Official URL (offline)'}
                              </a>
                            ) : (
                              <span className="udid6911-muted">[No verified HTTPS URL]</span>
                            )}
                            <button
                              type="button"
                              className="udid6911-btn"
                              style={{ minHeight: '36px', padding: '0.2rem 0.55rem', fontSize: '0.8rem' }}
                              onClick={() => onReportSource(srcId)}
                            >
                              Report
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function PreparationAndStatusPanel({
  sessionState,
  routing,
  onToggleCheck,
  onFieldChange,
  onAnnounce,
}) {
  const [statusQuery, setStatusQuery] = useState('');
  const [trackFilter, setTrackFilter] = useState('all');

  const completedCount = routing.checklist.filter((item) =>
    Boolean(sessionState.checkedItems[item.id])
  ).length;
  const totalCount = routing.checklist.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const matchedStatuses = useMemo(
    () => filterStatuses({ query: statusQuery, track: trackFilter }),
    [statusQuery, trackFilter]
  );

  const noteSensitivity = detectSensitiveData(sessionState.form.privateNotes);
  const maskedPreview = maskReferenceId(sessionState.form.maskedReference);

  const groupedChecklist = useMemo(() => {
    const map = new Map();
    for (const item of routing.checklist) {
      if (!map.has(item.group)) map.set(item.group, []);
      map.get(item.group).push(item);
    }
    return Array.from(map.entries());
  }, [routing.checklist]);

  return (
    <div className="udid6911-grid">
      <section className="udid6911-card" aria-labelledby="udid6911-checklist-heading">
        <h2 id="udid6911-checklist-heading">Document Preparation Checklist</h2>
        <p className="udid6911-muted">
          Progress: <strong>{completedCount}</strong> of <strong>{totalCount}</strong> items ready ({progressPct}%). Do not upload identity or medical files here.
        </p>
        <div
          className="udid6911-progress-track"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Checklist completion progress"
        >
          <div className="udid6911-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>

        {groupedChecklist.map(([group, items]) => (
          <div key={group} style={{ marginTop: '0.85rem' }}>
            <h3>{group}</h3>
            {items.map((item) => (
              <label key={item.id} className="udid6911-checkbox-row" htmlFor={item.id}>
                <input
                  id={item.id}
                  type="checkbox"
                  checked={Boolean(sessionState.checkedItems[item.id])}
                  onChange={() => onToggleCheck(item.id)}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        ))}
      </section>

      <section className="udid6911-card" aria-labelledby="udid6911-forms-heading">
        <h2 id="udid6911-forms-heading">Forms IV–VIII &amp; Color-Coded UDID Bands</h2>
        <div className="udid6911-table-wrap">
          <table className="udid6911-table">
            <caption>RPwD (Amendment) Rules, 2024 forms and card bands</caption>
            <thead>
              <tr>
                <th scope="col">Form</th>
                <th scope="col">Title</th>
                <th scope="col">Band</th>
                <th scope="col">When Used</th>
              </tr>
            </thead>
            <tbody>
              {DOCUMENT_VARIANTS.map((variant) => (
                <tr key={variant.form}>
                  <td><strong>{variant.form}</strong></td>
                  <td>{variant.title}</td>
                  <td>{variant.band}</td>
                  <td>{variant.whenUsed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="udid6911-card" aria-labelledby="udid6911-notes-heading">
        <h2 id="udid6911-notes-heading">Optional Memory-Only Tracking Scratchpad</h2>
        <p className="udid6911-muted">
          Tracking references are masked to the last 4 characters. Free-text notes are redacted on export and are <strong>never</strong> written to browser localStorage even if opt-in storage is enabled.
        </p>

        <div className="udid6911-grid--2">
          <div className="udid6911-field">
            <label htmlFor="udid6911-ref">Optional tracking reference (masked)</label>
            <input
              id="udid6911-ref"
              type="text"
              placeholder="e.g. DEMO-2026-4321"
              value={sessionState.form.maskedReference}
              onChange={(e) => onFieldChange('maskedReference', e.target.value)}
            />
            {maskedPreview && (
              <span className="udid6911-muted">Masked preview: <strong>{maskedPreview}</strong></span>
            )}
          </div>

          <div className="udid6911-field">
            <label htmlFor="udid6911-notes">Personal prep notes (memory-only)</label>
            <textarea
              id="udid6911-notes"
              placeholder="Reminder questions for the hospital desk — avoid Aadhaar, UDID numbers, phone numbers, or diagnoses."
              value={sessionState.form.privateNotes}
              onChange={(e) => onFieldChange('privateNotes', e.target.value)}
            />
          </div>
        </div>

        {noteSensitivity.hasSensitiveData && (
          <div className="udid6911-callout udid6911-callout--warn" role="alert">
            <strong>Sensitive pattern detected:</strong> Found {noteSensitivity.findings.join(', ')}. Consider removing it; exports will redact it automatically.
            <div className="udid6911-actions">
              <button
                type="button"
                className="udid6911-btn"
                onClick={() => {
                  onFieldChange('privateNotes', redactSensitiveText(sessionState.form.privateNotes, 600));
                  onAnnounce('Sensitive patterns redacted from session notes.');
                }}
              >
                Redact notes now
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="udid6911-card" aria-labelledby="udid6911-status-heading">
        <h2 id="udid6911-status-heading">Portal Status Explanations</h2>
        <div className="udid6911-grid--2">
          <div className="udid6911-field">
            <label htmlFor="udid6911-status-search">Search status text</label>
            <input
              id="udid6911-status-search"
              type="search"
              placeholder="e.g. Form-VIII, specialist, railway, mismatch"
              value={statusQuery}
              onChange={(e) => setStatusQuery(e.target.value)}
            />
          </div>
          <div className="udid6911-field">
            <label htmlFor="udid6911-status-track">Filter by service track</label>
            <select
              id="udid6911-status-track"
              value={trackFilter}
              onChange={(e) => setTrackFilter(e.target.value)}
            >
              <option value="all">All tracks</option>
              {SERVICE_TRACKS.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.shortLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        {matchedStatuses.length === 0 ? (
          <div className="udid6911-state-panel" role="status">
            <p><strong>No status explanations match your search.</strong></p>
            <button
              type="button"
              className="udid6911-btn"
              onClick={() => {
                setStatusQuery('');
                setTrackFilter('all');
              }}
            >
              Reset status filters
            </button>
          </div>
        ) : (
          matchedStatuses.map((item) => (
            <article key={item.id} className="udid6911-card">
              <span className="udid6911-badge">{item.stage}</span>
              <h3>{item.code}</h3>
              <p><strong>Meaning:</strong> {item.meaning}</p>
              <p><strong>Suggested next step:</strong> {item.nextStep}</p>
              <p className="udid6911-muted"><strong>Caution:</strong> {item.caution}</p>
            </article>
          ))
        )}
      </section>
    </div>
  );
}

export function SourcesAndCorrectionPanel({
  asOfDate,
  isOnline,
  preselectedSourceId,
  onClearPreselectedSource,
  onAnnounce,
}) {
  const [query, setQuery] = useState('');
  const [jurisdictionLevel, setJurisdictionLevel] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [category, setCategory] = useState('outdated_info');
  const [proposedUrl, setProposedUrl] = useState('');
  const [description, setDescription] = useState('');
  const [reportResult, setReportResult] = useState(null);

  const effectiveSourceId = selectedSourceId || preselectedSourceId || OFFICIAL_SOURCES[0].id;

  const filteredSources = useMemo(
    () => filterSources({ query, jurisdictionLevel, status: statusFilter }, asOfDate),
    [query, jurisdictionLevel, statusFilter, asOfDate]
  );

  const handleReportSubmit = (event) => {
    event.preventDefault();
    const res = buildCorrectionDraft(
      { sourceId: effectiveSourceId, category, proposedUrl, description },
      asOfDate
    );
    setReportResult(res);
    if (res.valid) {
      onAnnounce('Redacted correction report draft generated.');
    } else {
      onAnnounce('Please correct highlighted fields in the correction report form.');
    }
  };

  const handleExportPublicCsv = () => {
    const csv = buildPublicCatalogCsv(asOfDate);
    triggerTextDownload('disability-udid-6911-public-sources.csv', csv, 'text/csv;charset=utf-8');
    onAnnounce('Public source catalog CSV prepared (CWE-1236 formula-safe).');
  };

  return (
    <div className="udid6911-grid">
      <section className="udid6911-card" aria-labelledby="udid6911-gaps-heading">
        <h2 id="udid6911-gaps-heading">Known Conflicts, Outdated Rules &amp; Data Gaps</h2>
        <ul>
          {DATA_GAPS_REGISTER.map((gap) => (
            <li key={gap.id} style={{ marginBottom: '0.5rem' }}>
              <span className={`udid6911-badge udid6911-badge--${gap.severity}`}>
                {gap.severity.toUpperCase()}
              </span>{' '}
              <strong>{gap.topic}:</strong> {gap.detail}
            </li>
          ))}
        </ul>
      </section>

      <section className="udid6911-card" aria-labelledby="udid6911-registry-heading">
        <h2 id="udid6911-registry-heading">Official Source Register</h2>
        <div className="udid6911-grid--2">
          <div className="udid6911-field">
            <label htmlFor="udid6911-src-search">Search sources</label>
            <input
              id="udid6911-src-search"
              type="search"
              placeholder="e.g. Railways, Bihar, S.O. 6289, NSAP"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="udid6911-grid--2">
            <div className="udid6911-field">
              <label htmlFor="udid6911-src-level">Jurisdiction level</label>
              <select
                id="udid6911-src-level"
                value={jurisdictionLevel}
                onChange={(e) => setJurisdictionLevel(e.target.value)}
              >
                <option value="all">All tiers</option>
                <option value="Central">Central</option>
                <option value="State">State / UT</option>
              </select>
            </div>
            <div className="udid6911-field">
              <label htmlFor="udid6911-src-status">Status / Freshness</label>
              <select
                id="udid6911-src-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="verified">Verified</option>
                <option value="partial">Partial</option>
                <option value="conflicting">Conflicting</option>
                <option value="outdated">Outdated</option>
                <option value="unavailable">Unavailable / HTTPS gap</option>
                <option value="unverified">Unverified</option>
                <option value="stale">Stale (&gt; threshold)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="udid6911-actions" style={{ marginBottom: '0.85rem' }}>
          <button type="button" className="udid6911-btn" onClick={handleExportPublicCsv}>
            Export public catalog CSV (formula-safe)
          </button>
          <span className="udid6911-muted">
            Showing {filteredSources.length} of {OFFICIAL_SOURCES.length} sources.
          </span>
        </div>

        {filteredSources.length === 0 ? (
          <div className="udid6911-state-panel" role="status">
            <p><strong>No official sources matched your filters.</strong></p>
            <button
              type="button"
              className="udid6911-btn"
              onClick={() => {
                setQuery('');
                setJurisdictionLevel('all');
                setStatusFilter('all');
              }}
            >
              Reset source filters
            </button>
          </div>
        ) : (
          filteredSources.map((source) => (
            <SourceCard
              key={source.id}
              source={source}
              isOnline={isOnline}
              onReportSource={(id) => {
                setSelectedSourceId(id);
                onClearPreselectedSource();
                onAnnounce(`Selected ${id} in the correction report form below.`);
              }}
            />
          ))
        )}
      </section>

      <section className="udid6911-card" aria-labelledby="udid6911-report-heading">
        <h2 id="udid6911-report-heading">Report Incorrect, Outdated, or Conflicting Info</h2>
        <p className="udid6911-muted">
          Generates a redacted, private draft (<code>isPublicView: false</code>) for maintainer review via{' '}
          <code>.github/ISSUE_TEMPLATE/incorrect_information.md</code>. Never include personal or medical identifiers.
        </p>

        <form onSubmit={handleReportSubmit} noValidate>
          <div className="udid6911-grid--2">
            <div className="udid6911-field">
              <label htmlFor="udid6911-rep-source">Affected source</label>
              <select
                id="udid6911-rep-source"
                value={effectiveSourceId}
                onChange={(e) => {
                  setSelectedSourceId(e.target.value);
                  onClearPreselectedSource();
                }}
              >
                {OFFICIAL_SOURCES.map((source) => (
                  <option key={source.id} value={source.id}>
                    {source.title} ({source.id})
                  </option>
                ))}
              </select>
            </div>

            <div className="udid6911-field">
              <label htmlFor="udid6911-rep-cat">Issue category</label>
              <select
                id="udid6911-rep-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CORRECTION_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="udid6911-field">
            <label htmlFor="udid6911-rep-url">Proposed official HTTPS URL (optional, allowlisted hosts only)</label>
            <input
              id="udid6911-rep-url"
              type="url"
              placeholder="https://www.swavlambancard.gov.in/"
              value={proposedUrl}
              aria-invalid={Boolean(reportResult?.errors?.proposedUrl)}
              aria-describedby={reportResult?.errors?.proposedUrl ? 'udid6911-rep-url-err' : undefined}
              onChange={(e) => setProposedUrl(e.target.value)}
            />
            {reportResult?.errors?.proposedUrl && (
              <p id="udid6911-rep-url-err" className="udid6911-field-error">
                {reportResult.errors.proposedUrl}
              </p>
            )}
          </div>

          <div className="udid6911-field">
            <label htmlFor="udid6911-rep-desc">What changed or looks wrong? (no personal data)</label>
            <textarea
              id="udid6911-rep-desc"
              value={description}
              placeholder="Example: Circular updated on state portal; hospital now uses revised form."
              aria-invalid={Boolean(reportResult?.errors?.description)}
              aria-describedby={reportResult?.errors?.description ? 'udid6911-rep-desc-err' : undefined}
              onChange={(e) => setDescription(e.target.value)}
            />
            {reportResult?.errors?.description && (
              <p id="udid6911-rep-desc-err" className="udid6911-field-error">
                {reportResult.errors.description}
              </p>
            )}
          </div>

          <div className="udid6911-actions">
            <button type="submit" className="udid6911-btn udid6911-btn--primary">
              Generate redacted draft
            </button>
          </div>
        </form>

        {reportResult?.valid && reportResult.draft && (
          <div style={{ marginTop: '1rem' }}>
            {reportResult.detectedFindings.length > 0 && (
              <div className="udid6911-callout udid6911-callout--warn" role="status">
                <strong>Sensitive data redacted automatically:</strong>{' '}
                {reportResult.detectedFindings.join(', ')} removed before generating the draft.
              </div>
            )}
            <pre className="udid6911-pre" aria-label="Redacted correction draft preview">
              {reportResult.draft.markdown}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function PrivacyAndStoragePanel({
  sessionState,
  storageMessage,
  routing,
  asOfDate,
  onToggleConsent,
  onClearAll,
}) {
  const privatePacket = useMemo(
    () => buildPrivatePacket(sessionState, routing, asOfDate),
    [sessionState, routing, asOfDate]
  );

  return (
    <div className="udid6911-grid">
      <section className="udid6911-card" aria-labelledby="udid6911-privacy-heading">
        <h2 id="udid6911-privacy-heading">Privacy &amp; Local Storage Controls</h2>
        <ul>
          <li><strong>Zero server transmission:</strong> Routing, freshness checks, checklists, status filters, exports, and drafts execute locally in your browser.</li>
          <li><strong>Memory-only by default:</strong> Nothing is saved to <code>localStorage</code> unless you explicitly opt in below.</li>
          <li><strong>Strict minimization:</strong> Free-text notes are never persisted to <code>localStorage</code>, and tracking references are masked to the last 4 characters.</li>
          <li><strong>Public/private separation:</strong> Private packets and correction drafts always carry <code>isPublicView: false</code>.</li>
        </ul>

        <label className="udid6911-checkbox-row" htmlFor="udid6911-consent">
          <input
            id="udid6911-consent"
            type="checkbox"
            checked={Boolean(sessionState.consentToStoreLocally)}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>
            Opt in to save non-sensitive selections and checklist toggles in browser storage (key: <code>{STORAGE_KEY}</code>). Free-text notes stay in memory only.
          </span>
        </label>

        {storageMessage && (
          <div className="udid6911-callout udid6911-callout--warn" role="status">
            {storageMessage}
          </div>
        )}

        <div className="udid6911-actions">
          <button
            type="button"
            className="udid6911-btn"
            onClick={() =>
              triggerTextDownload(
                'disability-udid-6911-private-packet.json',
                JSON.stringify(privatePacket, null, 2),
                'application/json'
              )
            }
          >
            Download private JSON packet
          </button>
          <button type="button" className="udid6911-btn udid6911-btn--danger" onClick={onClearAll}>
            Clear all local data
          </button>
        </div>
      </section>

      <section className="udid6911-card" aria-labelledby="udid6911-packet-heading">
        <h2 id="udid6911-packet-heading">Private Session Packet Preview (<code>isPublicView: false</code>)</h2>
        <pre className="udid6911-pre" aria-label="Private JSON summary packet">
          {JSON.stringify(privatePacket, null, 2)}
        </pre>
      </section>
    </div>
  );
}
