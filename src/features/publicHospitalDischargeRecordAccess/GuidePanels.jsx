/**
 * @file GuidePanels.jsx
 * @description Accessible workflow panels for the Public Hospital Patient Discharge Summary,
 * Referral and Record Access Guide (#6441).
 */

import {
  DEMOGRAPHIC_CORRECTION_FIELDS,
  DRAFT_STATUS_OPTIONS,
  SYNTHETIC_SAMPLE_SCENARIOS,
} from './catalog.js';
import {
  evaluateChecklistProgress,
  getDraftStatusLabel,
  getRequesterRoleById,
} from './engine.js';

function SourceCard({ source }) {
  const isFlagged = !source.isActionable;
  return (
    <article
      className={`dra-source-card${isFlagged ? ' dra-source-card--alert' : ''}`}
      data-health-state={source.health.state}
    >
      <div className="dra-badges">
        <span className={`dra-badge dra-badge--${source.health.state}`}>
          {source.health.label}
        </span>
        <span className="dra-badge dra-badge--neutral">
          {source.sourceType}
        </span>
        {source.isHealthStateDemo && (
          <span className="dra-badge dra-badge--info">
            Synthetic health-state demo
          </span>
        )}
      </div>
      <h4>{source.title}</h4>
      <div className="dra-source-meta">
        <span>
          <strong>Authority:</strong> {source.issuingAuthority || 'Not provided'}
        </span>
        <span>
          <strong>Jurisdiction:</strong> {source.jurisdiction || 'Missing'}
        </span>
        <span>
          <strong>Last verified:</strong> {source.lastVerifiedDate || 'Missing'}
        </span>
        {source.publicationDate && (
          <span>
            <strong>Published:</strong> {source.publicationDate}
          </span>
        )}
      </div>
      <p>{source.scopeNote}</p>
      {source.health.state === 'conflicting' && Array.isArray(source.conflicts) && (
        <div className="dra-callout dra-callout--warn" role="note">
          <strong>Conflicting disclosures (neither chosen automatically):</strong>
          <ul className="dra-list">
            {source.conflicts.map((c) => (
              <li key={c.sourceLabel}>
                <strong>{c.sourceLabel}:</strong> {c.claim}
              </li>
            ))}
          </ul>
        </div>
      )}
      {isFlagged && (
        <p className="dra-field-error">
          Action caution: {source.health.reason}
        </p>
      )}
      {source.urlVerified ? (
        <p className="dra-url">
          <strong>Official URL:</strong>{' '}
          <a
            href={source.canonicalUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {source.canonicalUrl}
          </a>
        </p>
      ) : (
        <p className="dra-field-error">
          Link suppressed: URL is missing, non-HTTPS, or not on an allowlisted official government/statutory domain ({source.canonicalUrl || 'empty'}).
        </p>
      )}
    </article>
  );
}

export function AuthorityStepsPanel({
  bundle,
  onCorrectionFieldChange,
  selectedCorrectionFieldId,
}) {
  const { service, state, district, facilityTier, department, requesterRole, authoritySummary, demographicClassification, staleOrUnavailableSources } = bundle;

  return (
    <section
      id="panel-guide"
      role="tabpanel"
      aria-labelledby="tab-guide"
      className="dra-panel"
    >
      <h2>{service.label}: Authority, Authorized Channels &amp; Steps</h2>
      <p>
        Showing guidance for <strong>{state.name}</strong> · <strong>{district.name}</strong> ·{' '}
        <strong>{facilityTier.label}</strong> · <strong>{department.label}</strong>.
      </p>

      {staleOrUnavailableSources.length > 0 && (
        <div className="dra-callout dra-callout--warn" role="status">
          <strong>Source freshness notice:</strong> {staleOrUnavailableSources.length} linked
          source(s) are stale, unavailable, conflicting, or missing full provenance. Confirm
          current details directly with the hospital or official portal before acting.
        </div>
      )}

      {authoritySummary.districtIsSyntheticSample && (
        <div className="dra-callout dra-callout--info" role="note">
          <strong>Illustrative district context:</strong> {authoritySummary.districtNote}
        </div>
      )}

      <div className="dra-grid-2" style={{ marginTop: '0.9rem' }}>
        <div className="dra-card">
          <h3>Primary Record Custodian</h3>
          <p>{authoritySummary.primaryCustodian}</p>
          <p className="dra-field-hint">
            <strong>Department note:</strong> {authoritySummary.departmentNote}
          </p>
          <p className="dra-field-hint">
            <strong>Facility tier:</strong> {authoritySummary.tierHint}
          </p>
        </div>
        <div className="dra-card">
          <h3>Jurisdiction &amp; Timeline Context</h3>
          <p>{service.turnaroundSummary}</p>
          <p className="dra-field-hint">
            <strong>State note:</strong> {authoritySummary.stateNote}
          </p>
          <p className="dra-field-hint">
            <strong>Clinical Establishments Act note:</strong> {authoritySummary.ceaNote}
          </p>
        </div>
      </div>

      {service.id === 'demographic_correction' && demographicClassification && (
        <div className="dra-card" style={{ marginTop: '1rem' }}>
          <h3>What Kind of Correction Is This?</h3>
          <div className="dra-field" style={{ maxWidth: 480 }}>
            <label htmlFor="dra-correction-field">Field needing correction</label>
            <select
              id="dra-correction-field"
              value={selectedCorrectionFieldId}
              onChange={(e) => onCorrectionFieldChange(e.target.value)}
            >
              {DEMOGRAPHIC_CORRECTION_FIELDS.map((field) => (
                <option key={field.id} value={field.id}>
                  {field.label}
                </option>
              ))}
            </select>
          </div>
          <div
            className={`dra-callout ${
              demographicClassification.isClerical ? 'dra-callout--info' : 'dra-callout--warn'
            }`}
            role="status"
          >
            <div className="dra-badges">
              <span
                className={`dra-badge ${
                  demographicClassification.isClerical
                    ? 'dra-badge--healthy'
                    : 'dra-badge--stale'
                }`}
              >
                {demographicClassification.isClerical
                  ? 'Clerical addendum / erratum'
                  : 'Clinical review required (not clerical)'}
              </span>
            </div>
            <p style={{ margin: '0.25rem 0 0' }}>{demographicClassification.explanation}</p>
            <p className="dra-field-hint" style={{ marginTop: '0.3rem' }}>
              {demographicClassification.field.note}
            </p>
          </div>
        </div>
      )}

      <div className="dra-card" style={{ marginTop: '1rem' }}>
        <h3>Authorized Channels (Verify Current Hours Directly)</h3>
        <div className="dra-grid-3" style={{ marginTop: '0.5rem' }}>
          {service.authorizedChannels.map((item) => (
            <div key={item.channel} className="dra-check-item" style={{ marginBottom: 0 }}>
              <h4>{item.channel}</h4>
              <p>{item.detail}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="dra-grid-2" style={{ marginTop: '1rem' }}>
        <div className="dra-card">
          <h3>Step-by-Step Process</h3>
          <ol className="dra-steps">
            {service.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
        <div className="dra-card">
          <h3>Prepare Offline (Do Not Upload Here)</h3>
          <ul className="dra-list">
            {service.documentsToPrepareOffline.map((doc) => (
              <li key={doc}>{doc}</li>
            ))}
          </ul>
          <hr style={{ border: 0, borderTop: '1px solid #cbd5e1', margin: '0.85rem 0' }} />
          <h4>Requester Role Guidance — {requesterRole.label}</h4>
          <p className="dra-field-hint">
            <strong>Authority is NOT verified here.</strong> {requesterRole.guidance}
          </p>
          <ul className="dra-list">
            {requesterRole.askFacility.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
          <p className="dra-field-hint" style={{ marginTop: '0.4rem' }}>
            {requesterRole.caution}
          </p>
        </div>
      </div>

      <div className="dra-callout dra-callout--warn" role="note" style={{ marginTop: '1rem' }}>
        <strong>Out-of-scope boundary:</strong> {service.doesNotCover}
      </div>

      <h3 style={{ marginTop: '1.2rem' }}>Dated Official Sources for This Selection</h3>
      <div className="dra-source-list">
        {bundle.relevantSources.map((source) => (
          <SourceCard key={source.id} source={source} />
        ))}
      </div>
    </section>
  );
}

export function DocumentFieldsPanel({
  bundle,
  checkedFieldIds,
  onToggleField,
  onClearChecks,
}) {
  const { service } = bundle;
  const progress = evaluateChecklistProgress(service.id, checkedFieldIds);

  return (
    <section
      id="panel-fields"
      role="tabpanel"
      aria-labelledby="tab-fields"
      className="dra-panel"
    >
      <h2>Expected Document Fields — {service.label}</h2>
      <p>
        Use this tick-list at the hospital counter to spot missing sections, dates, signatures,
        or pagination <strong>without typing or uploading any clinical values here</strong>.
      </p>

      <div className="dra-card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
          <strong>
            Checklist progress: {progress.checkedCount} of {progress.totalCount} checked (
            {progress.percent}%)
          </strong>
          <span className="dra-badge dra-badge--info">
            {progress.allRequiredChecked
              ? 'All required fields checked'
              : `${progress.requiredMissing.length} required field(s) remaining`}
          </span>
        </div>
        <div
          className="dra-progress-track"
          role="progressbar"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Expected document fields checked"
        >
          <div className="dra-progress-fill" style={{ width: `${progress.percent}%` }} />
        </div>
        <div className="dra-btn-row" style={{ marginTop: '0.45rem' }}>
          <button type="button" className="dra-btn dra-btn--small" onClick={onClearChecks}>
            Reset field ticks
          </button>
        </div>
      </div>

      <div style={{ marginTop: '0.9rem' }}>
        {service.expectedFields.map((item) => {
          const isChecked = checkedFieldIds.includes(item.id);
          return (
            <div key={item.id} className="dra-check-item">
              <label className="dra-check-row" htmlFor={`field-check-${item.id}`}>
                <input
                  id={`field-check-${item.id}`}
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleField(item.id)}
                />
                <span>
                  <strong>{item.field}</strong>{' '}
                  <span
                    className={`dra-badge ${
                      item.required ? 'dra-badge--review_due_soon' : 'dra-badge--neutral'
                    }`}
                  >
                    {item.required ? 'Expected' : 'Situational'}
                  </span>
                  <span className="dra-field-hint" style={{ display: 'block', marginTop: '0.2rem' }}>
                    {item.checkHint}
                  </span>
                </span>
              </label>
            </div>
          );
        })}
      </div>

      <div className="dra-callout dra-callout--privacy" role="note">
        <strong>Reminder:</strong> Tick marks only record whether a field was visibly present on
        the paper or official portal copy. Do not paste diagnoses, lab values, or medication doses
        into this guide.
      </div>
    </section>
  );
}

export function GrievanceEscalationPanel({ bundle }) {
  return (
    <section
      id="panel-grievance"
      role="tabpanel"
      aria-labelledby="tab-grievance"
      className="dra-panel"
    >
      <h2>Grievance &amp; Delay Escalation Options</h2>
      <p>
        Escalation path tailored to <strong>{bundle.state.name}</strong> and{' '}
        <strong>{bundle.facilityTier.label}</strong>. {bundle.authoritySummary.rtiHint}
      </p>

      <div className="dra-callout dra-callout--warn" role="note">
        <strong>No eligibility or filing claim:</strong> This ladder summarizes official public
        options and scope caveats. It does not file complaints, assess legal breach, or certify
        eligibility for RTI, Consumer Helpline, NMC, or NHRC review.
      </div>

      <div className="dra-source-list">
        {bundle.grievanceLadder.map((stage) => (
          <article key={stage.step} className="dra-card">
            <div className="dra-badges">
              <span className="dra-badge dra-badge--info">Step {stage.step}</span>
              <span className="dra-badge dra-badge--neutral">Administrative guidance</span>
            </div>
            <h3>{stage.authority}</h3>
            <p>
              <strong>When to use:</strong> {stage.whenToUse}
            </p>
            <p>
              <strong>Recommended action:</strong> {stage.action}
            </p>
            <p>
              <strong>What to keep ready offline:</strong> {stage.prepare}
            </p>
            <p className="dra-field-hint">
              <strong>Caveat:</strong> {stage.eligibilityCaveat}
            </p>
            {stage.sources.length > 0 && (
              <ul className="dra-list" style={{ marginTop: '0.5rem' }}>
                {stage.sources.map((src) => (
                  <li key={src.id}>
                    <strong>{src.title}</strong> ({src.jurisdiction}, last verified:{' '}
                    {src.lastVerifiedDate || 'missing'}) —{' '}
                    {src.urlVerified ? (
                      <a
                        href={src.canonicalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dra-url"
                      >
                        {src.canonicalUrl}
                      </a>
                    ) : (
                      <span>URL unavailable / unverified</span>
                    )}{' '}
                    <span className={`dra-badge dra-badge--${src.health.state}`}>
                      {src.health.label}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export function LocalChecklistPanel({
  form,
  validation,
  outlineText,
  savedDrafts,
  sessionOnly,
  storageWarnings,
  onFormChange,
  onToggleSessionOnly,
  onSaveDraft,
  onLoadSample,
  onLoadDraft,
  onDeleteDraft,
  onCopyOutline,
  onDownloadCsv,
  onPrint,
  onClearAll,
  copyFeedback,
}) {
  const errorText = validation.errors.join(' ');
  const aliasHasError = validation.errors.some((e) => e.toLowerCase().includes('label'));
  const noteHasError = validation.errors.some((e) => e.toLowerCase().includes('note'));
  const dateHasError = validation.errors.some((e) => e.toLowerCase().includes('date'));

  return (
    <section
      id="panel-checklist"
      role="tabpanel"
      aria-labelledby="tab-checklist"
      className="dra-panel"
    >
      <h2>Privacy-Safe Local Checklist &amp; Offline Outline</h2>
      <p>
        Create an offline reminder and printable outline for your hospital visit.{' '}
        <strong>Nothing is transmitted to any server or government portal.</strong>
      </p>

      <div className="dra-callout dra-callout--privacy" role="note">
        <label className="dra-toggle-label" htmlFor="dra-session-only">
          <input
            id="dra-session-only"
            type="checkbox"
            checked={sessionOnly}
            onChange={(e) => onToggleSessionOnly(e.target.checked)}
          />
          <span>Do not save to browser storage (keep in memory for this session only)</span>
        </label>
      </div>

      {storageWarnings.length > 0 && (
        <div className="dra-callout dra-callout--warn" role="status">
          <strong>Local storage notice:</strong> {storageWarnings.join(' ')}
        </div>
      )}

      <div className="dra-btn-row dra-no-print" style={{ marginBottom: '0.85rem' }}>
        <span className="dra-field-hint">
          <strong>Try a fictional sample (no real PII):</strong>
        </span>
        {SYNTHETIC_SAMPLE_SCENARIOS.map((sample) => (
          <button
            key={sample.id}
            type="button"
            className="dra-btn dra-btn--small"
            onClick={() => onLoadSample(sample)}
          >
            {sample.title.split('—')[0].trim()}
          </button>
        ))}
      </div>

      <div className="dra-grid-2">
        <div className="dra-card">
          <h3>Local Reminder Fields (Optional)</h3>
          <div className="dra-filter-grid">
            <div className="dra-field">
              <label htmlFor="dra-ref-alias">Local reminder label (not real UHID/Aadhaar)</label>
              <input
                id="dra-ref-alias"
                type="text"
                maxLength={60}
                placeholder="e.g. WARD-B-DEC"
                value={form.referenceAlias}
                aria-invalid={aliasHasError}
                aria-describedby="dra-ref-alias-hint"
                onChange={(e) => onFormChange('referenceAlias', e.target.value)}
              />
              <p id="dra-ref-alias-hint" className="dra-field-hint">
                Short non-sensitive alias only (max 48 chars). Identifiers are automatically masked.
              </p>
            </div>

            <div className="dra-field">
              <label htmlFor="dra-status">Local tracking status</label>
              <select
                id="dra-status"
                value={form.statusId}
                onChange={(e) => onFormChange('statusId', e.target.value)}
              >
                {DRAFT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dra-field">
              <label htmlFor="dra-facility-label">Hospital label (optional)</label>
              <input
                id="dra-facility-label"
                type="text"
                maxLength={120}
                placeholder="e.g. District Hospital (MRD Desk)"
                value={form.facilityLabel}
                onChange={(e) => onFormChange('facilityLabel', e.target.value)}
              />
            </div>

            <div className="dra-field">
              <label htmlFor="dra-event-date">Visit / Discharge / Referral date</label>
              <input
                id="dra-event-date"
                type="date"
                value={form.eventDate}
                aria-invalid={dateHasError}
                onChange={(e) => onFormChange('eventDate', e.target.value)}
              />
            </div>

            <div className="dra-field">
              <label htmlFor="dra-request-date">Request date</label>
              <input
                id="dra-request-date"
                type="date"
                value={form.requestDate}
                aria-invalid={dateHasError}
                onChange={(e) => onFormChange('requestDate', e.target.value)}
              />
            </div>
          </div>

          <div className="dra-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="dra-local-note">Non-clinical administrative note (optional)</label>
            <textarea
              id="dra-local-note"
              placeholder="e.g. Page 2 of 2 missing; ask MRD counter for updated stamp."
              value={form.localNote}
              aria-invalid={noteHasError}
              aria-describedby="dra-note-hint"
              onChange={(e) => onFormChange('localNote', e.target.value)}
            />
            <p id="dra-note-hint" className="dra-field-hint">
              Do NOT enter diagnoses, lab values, prescriptions, names, phones, OTPs, or UHIDs.
            </p>
          </div>

          {validation.errors.length > 0 && (
            <div className="dra-callout dra-callout--emergency" role="alert">
              <strong>Please fix before saving:</strong> {errorText}
            </div>
          )}

          {validation.warnings.length > 0 && (
            <div className="dra-callout dra-callout--warn" role="status">
              <strong>Privacy / date warning:</strong>
              <ul className="dra-list">
                {validation.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="dra-btn-row dra-no-print">
            <button type="button" className="dra-btn dra-btn--primary" onClick={onSaveDraft}>
              Save local checklist (this device only)
            </button>
            <button type="button" className="dra-btn" onClick={onCopyOutline}>
              Copy redacted outline
            </button>
            <button type="button" className="dra-btn" onClick={onPrint}>
              Print checklist
            </button>
          </div>
          {copyFeedback && (
            <p className="dra-field-hint" role="status" style={{ marginTop: '0.4rem' }}>
              {copyFeedback}
            </p>
          )}
        </div>

        <div className="dra-card">
          <h3>Offline Request Outline Preview (Redacted)</h3>
          <pre className="dra-pre" aria-label="Redacted offline request outline">
            {outlineText}
          </pre>
        </div>
      </div>

      <div className="dra-card" style={{ marginTop: '1rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
          <h3 style={{ margin: 0 }}>Saved Local Drafts ({savedDrafts.length})</h3>
          <div className="dra-btn-row dra-no-print" style={{ marginTop: 0 }}>
            <button
              type="button"
              className="dra-btn dra-btn--small"
              disabled={savedDrafts.length === 0}
              onClick={onDownloadCsv}
            >
              Download safe CSV
            </button>
            <button
              type="button"
              className="dra-btn dra-btn--danger dra-btn--small"
              disabled={savedDrafts.length === 0}
              onClick={onClearAll}
            >
              Clear all local data
            </button>
          </div>
        </div>

        {savedDrafts.length === 0 ? (
          <div className="dra-empty" style={{ marginTop: '0.75rem' }}>
            <p style={{ margin: 0 }}>
              No local checklists saved yet. Use the form above or load a fictional sample to
              practice preparing a request outline.
            </p>
          </div>
        ) : (
          <div className="dra-source-list">
            {savedDrafts.map((draft) => (
              <article key={draft.id} className="dra-check-item" style={{ marginBottom: 0 }}>
                <div className="dra-badges">
                  <span className="dra-badge dra-badge--neutral">Local draft (not submitted)</span>
                  <span className="dra-badge dra-badge--info">
                    {getDraftStatusLabel(draft.statusId)}
                  </span>
                </div>
                <p style={{ margin: '0.2rem 0' }}>
                  <strong>{draft.referenceAlias || draft.id}</strong> — {draft.serviceTypeId.replace(/_/g, ' ')} ·{' '}
                  {getRequesterRoleById(draft.requesterRoleId).label}
                </p>
                <p className="dra-field-hint">
                  Event: {draft.eventDate || 'not set'} · Request: {draft.requestDate || 'not set'} ·
                  Saved: {draft.updatedAt || 'local'}
                </p>
                <div className="dra-btn-row dra-no-print" style={{ marginTop: '0.45rem' }}>
                  <button
                    type="button"
                    className="dra-btn dra-btn--small"
                    onClick={() => onLoadDraft(draft)}
                  >
                    Open draft
                  </button>
                  <button
                    type="button"
                    className="dra-btn dra-btn--danger dra-btn--small"
                    onClick={() => onDeleteDraft(draft.id)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function SourcesAuditPanel({
  query,
  sourceType,
  healthState,
  includeDemos,
  filteredSources,
  onQueryChange,
  onSourceTypeChange,
  onHealthStateChange,
  onIncludeDemosChange,
  onResetFilters,
}) {
  return (
    <section
      id="panel-sources"
      role="tabpanel"
      aria-labelledby="tab-sources"
      className="dra-panel"
    >
      <h2>Official Sources &amp; Freshness Audit</h2>
      <p>
        Every time-sensitive rule, portal, form, contact, and status link cites its issuing
        authority, jurisdiction, HTTPS URL, and last-verified date. Demonstration snapshots are
        explicitly tagged so no live portal is misrepresented.
      </p>

      <div className="dra-filter-grid dra-card">
        <div className="dra-field">
          <label htmlFor="dra-source-search">Search sources</label>
          <input
            id="dra-source-search"
            type="search"
            placeholder="e.g. NMC, ABHA, RTI, ORS, Kerala"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </div>

        <div className="dra-field">
          <label htmlFor="dra-source-type">Source type</label>
          <select
            id="dra-source-type"
            value={sourceType}
            onChange={(e) => onSourceTypeChange(e.target.value)}
          >
            <option value="all">All types</option>
            <option value="rule">Rules / Regulations</option>
            <option value="portal">Official Portals</option>
            <option value="form">Forms / RTI</option>
            <option value="contact">Helplines / Contacts</option>
            <option value="status">Status / Grievance</option>
          </select>
        </div>

        <div className="dra-field">
          <label htmlFor="dra-source-health">Source-health state</label>
          <select
            id="dra-source-health"
            value={healthState}
            onChange={(e) => onHealthStateChange(e.target.value)}
          >
            <option value="all">All states</option>
            <option value="healthy">Fresh (≤60 days)</option>
            <option value="review_due_soon">Review due soon (61–90 days)</option>
            <option value="stale">Stale (&gt;90 days)</option>
            <option value="unavailable">Unavailable / Withdrawn</option>
            <option value="conflicting">Conflicting disclosures</option>
            <option value="missing_provenance">Missing provenance</option>
          </select>
        </div>

        <div className="dra-field" style={{ justifyContent: 'flex-end' }}>
          <label className="dra-toggle-label" htmlFor="dra-include-demos">
            <input
              id="dra-include-demos"
              type="checkbox"
              checked={includeDemos}
              onChange={(e) => onIncludeDemosChange(e.target.checked)}
            />
            <span>Include stale/unavailable demo records</span>
          </label>
        </div>
      </div>

      {filteredSources.length === 0 ? (
        <div className="dra-empty" style={{ marginTop: '0.9rem' }}>
          <p style={{ margin: '0 0 0.65rem' }}>
            No official sources match your current search and filters.
          </p>
          <button type="button" className="dra-btn" onClick={onResetFilters}>
            Reset source filters
          </button>
        </div>
      ) : (
        <div className="dra-source-list">
          {filteredSources.map((source) => (
            <SourceCard key={source.id} source={source} />
          ))}
        </div>
      )}
    </section>
  );
}
