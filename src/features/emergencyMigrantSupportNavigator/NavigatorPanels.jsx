/**
 * @file NavigatorPanels.jsx
 * @description Accessible panel components for the Emergency Migrant-Worker
 * Shelter, Wage Support & Return-Travel Navigator (#8099).
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DISRUPTION_TYPES,
  DOCUMENT_AVAILABILITY_OPTIONS,
  ESTABLISHMENT_SPHERES,
  SERVICE_CATEGORIES,
} from './schema.js';
import { STATE_PROFILES } from './catalog.js';
import { screenUnverifiedSubmission } from './engine.js';
import { detectRiskyContent } from './privacy.js';

function StatusBadge({ status, copy }) {
  const label = copy.statusBadges[status] || copy.statusBadges.verify_locally;
  return (
    <span className={`emwn-badge emwn-badge--${status}`} data-status={status}>
      {label}
    </span>
  );
}

export function JurisdictionPanel({ plan, copy, onPatch, errors }) {
  const { input, stateProfile, jurisdictionTiers, priorityActions, wageRouting } = plan;

  return (
    <section
      id="emwn-panel-jurisdiction"
      role="tabpanel"
      aria-labelledby="emwn-tab-jurisdiction"
      className="emwn-panel"
    >
      {errors.length > 0 && (
        <div className="emwn-banner emwn-banner--danger" role="alert">
          <ul>
            {errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="emwn-card">
        <h2>{copy.tabs.jurisdiction}</h2>
        <div className="emwn-grid emwn-grid--2">
          <div className="emwn-field">
            <label htmlFor="emwn-state-select">{copy.fields.state}</label>
            <select
              id="emwn-state-select"
              className="emwn-select"
              value={input.stateId}
              onChange={(e) => onPatch({ stateId: e.target.value })}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="emwn-field">
            <label htmlFor="emwn-district-input">{copy.fields.district}</label>
            <input
              id="emwn-district-input"
              type="text"
              className="emwn-input"
              maxLength={60}
              placeholder={copy.fields.districtPlaceholder}
              value={input.districtHint}
              onChange={(e) => onPatch({ districtHint: e.target.value })}
            />
          </div>

          <div className="emwn-field">
            <label htmlFor="emwn-sphere-select">{copy.fields.sphere}</label>
            <select
              id="emwn-sphere-select"
              className="emwn-select"
              value={input.establishmentSphere}
              onChange={(e) => onPatch({ establishmentSphere: e.target.value })}
            >
              {ESTABLISHMENT_SPHERES.map((s) => (
                <option key={s.id} value={s.id}>
                  {copy.fields[s.labelKey]}
                </option>
              ))}
            </select>
          </div>

          <div className="emwn-field">
            <label htmlFor="emwn-disruption-select">{copy.fields.disruption}</label>
            <select
              id="emwn-disruption-select"
              className="emwn-select"
              value={input.disruptionType}
              onChange={(e) => onPatch({ disruptionType: e.target.value })}
            >
              {DISRUPTION_TYPES.map((d) => (
                <option key={d.id} value={d.id}>
                  {copy.fields[d.labelKey]}
                </option>
              ))}
            </select>
          </div>

          <div className="emwn-field">
            <label htmlFor="emwn-doc-select">{copy.fields.docAvailability}</label>
            <select
              id="emwn-doc-select"
              className="emwn-select"
              value={input.docAvailability}
              onChange={(e) => onPatch({ docAvailability: e.target.value })}
            >
              {DOCUMENT_AVAILABILITY_OPTIONS.map((d) => (
                <option key={d.id} value={d.id}>
                  {copy.fields[d.labelKey]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="emwn-fieldset">
          <legend>Urgent Situation Flags</legend>
          <div className="emwn-checkgrid">
            <label className="emwn-check">
              <input
                type="checkbox"
                checked={input.immediateDanger}
                onChange={(e) => onPatch({ immediateDanger: e.target.checked })}
              />
              <span>{copy.fields.immediateDanger}</span>
            </label>
            <label className="emwn-check">
              <input
                type="checkbox"
                checked={input.medicalEmergency}
                onChange={(e) => onPatch({ medicalEmergency: e.target.checked })}
              />
              <span>{copy.fields.medicalEmergency}</span>
            </label>
            <label className="emwn-check">
              <input
                type="checkbox"
                checked={input.needShelterTonight}
                onChange={(e) => onPatch({ needShelterTonight: e.target.checked })}
              />
              <span>{copy.fields.needShelterTonight}</span>
            </label>
          </div>
        </fieldset>
      </div>

      {priorityActions.length > 0 && (
        <div className="emwn-card">
          <h2>{copy.headings.priorityActions}</h2>
          <div className="emwn-stack">
            {priorityActions.map((action) => (
              <div
                key={action.id}
                className={`emwn-action emwn-action--${action.severity}`}
                role={action.severity === 'critical' ? 'alert' : undefined}
              >
                <div>
                  <h3>{action.title}</h3>
                  <p>{action.detail}</p>
                </div>
                {action.telHref && (
                  <a className="emwn-btn emwn-btn--call" href={action.telHref}>
                    Call {action.helpline}
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="emwn-card">
        <h2>{copy.headings.wageRouting}</h2>
        <p className="emwn-strong">{wageRouting.primaryChannel}</p>
        <p>{wageRouting.explanation}</p>
        <p className="emwn-meta">Secondary / backup: {wageRouting.secondaryChannel}</p>
        {wageRouting.primaryUrl && (
          <div>
            <a
              className="emwn-link"
              href={wageRouting.primaryUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open verified official portal
            </a>
          </div>
        )}
      </div>

      <div className="emwn-card">
        <h2>
          {copy.headings.jurisdictionTiers} — {stateProfile.name}
        </h2>
        <div className="emwn-grid emwn-grid--2">
          {jurisdictionTiers.map((tier) => (
            <article key={tier.tier} className="emwn-subcard">
              <h3>{tier.title}</h3>
              <p className="emwn-strong">{tier.authority}</p>
              <p>{tier.note}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ConfirmedServicesPanel({ plan, copy, onPatch, onExportCsv }) {
  const { input, confirmedServices } = plan;

  return (
    <section
      id="emwn-panel-confirmed"
      role="tabpanel"
      aria-labelledby="emwn-tab-confirmed"
      className="emwn-panel"
    >
      <div className="emwn-panel__head">
        <div>
          <h2>{copy.headings.confirmedList}</h2>
          <p className="emwn-lead">
            Strictly confirmed official government portals and helplines only. Unverified submissions are excluded from this list and shown separately in Tab 3.
          </p>
        </div>
        <button type="button" className="emwn-btn" onClick={onExportCsv}>
          {copy.exportCsv}
        </button>
      </div>

      <div className="emwn-filter-row" role="group" aria-label="Filter confirmed services by category">
        {SERVICE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`emwn-chip${input.serviceFilter === cat ? ' emwn-chip--active' : ''}`}
            aria-pressed={input.serviceFilter === cat}
            onClick={() => onPatch({ serviceFilter: cat })}
          >
            {copy.categories[cat]}
          </button>
        ))}
      </div>

      {confirmedServices.length === 0 ? (
        <EmptyState
          title={copy.states.emptyConfirmedTitle}
          message={copy.states.emptyConfirmedMessage}
          actionLabel="Show all categories"
          onAction={() => onPatch({ serviceFilter: 'all' })}
        />
      ) : (
        <div className="emwn-stack">
          {confirmedServices.map((svc) => (
            <article key={svc.id} className="emwn-card emwn-card--confirmed">
              <div className="emwn-card__top">
                <div>
                  <span className="emwn-meta">
                    {copy.categories[svc.category]} · {svc.authorityTier}
                  </span>
                  <h3>{svc.title}</h3>
                  <p className="emwn-meta">{svc.authority}</p>
                </div>
                <StatusBadge status={svc.freshness.status} copy={copy} />
              </div>

              <p>{svc.summary}</p>
              <p className="emwn-meta">
                <strong>District routing:</strong> {svc.districtRoutingNote}
              </p>
              <p className="emwn-meta">
                <strong>Hours / Cost:</strong> {svc.hours} · {svc.costNote}
              </p>
              <p className="emwn-meta">
                <strong>Last verified:</strong> {svc.lastVerifiedDate || 'Verify locally'} · {svc.caveat}
              </p>

              <div className="emwn-inline-actions">
                {svc.telHref && (
                  <a className="emwn-btn emwn-btn--call" href={svc.telHref}>
                    Call {svc.helpline}
                  </a>
                )}
                {svc.secondaryTelHref && (
                  <a className="emwn-btn" href={svc.secondaryTelHref}>
                    Call {svc.secondaryHelpline}
                  </a>
                )}
                {svc.safeUrl && (
                  <a
                    className="emwn-btn emwn-btn--primary"
                    href={svc.safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Official HTTPS Portal
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function UnverifiedSubmissionsPanel({ plan, copy, onPatch }) {
  const { input, unverifiedSubmissions } = plan;
  const [noticeText, setNoticeText] = useState('');
  const [claimedUrl, setClaimedUrl] = useState('');
  const [noticeCategory, setNoticeCategory] = useState('transport');
  const [checkResult, setCheckResult] = useState(null);

  function handleCheck(e) {
    e.preventDefault();
    const screened = screenUnverifiedSubmission(noticeText, {
      category: noticeCategory,
      claimedSourceUrl: claimedUrl,
    });
    setCheckResult(screened);
    if (screened.risk.hasRisk) {
      setNoticeText('');
    }
  }

  return (
    <section
      id="emwn-panel-unverified"
      role="tabpanel"
      aria-labelledby="emwn-tab-unverified"
      className="emwn-panel"
    >
      <div className="emwn-banner emwn-banner--unverified" role="note">
        <strong>{copy.headings.unverifiedList}:</strong> {copy.headings.unverifiedBanner}
      </div>

      <div className="emwn-filter-row" role="group" aria-label="Filter unverified examples by category">
        {SERVICE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`emwn-chip${input.serviceFilter === cat ? ' emwn-chip--active' : ''}`}
            aria-pressed={input.serviceFilter === cat}
            onClick={() => onPatch({ serviceFilter: cat })}
          >
            {copy.categories[cat]}
          </button>
        ))}
      </div>

      {unverifiedSubmissions.length === 0 ? (
        <EmptyState
          title={copy.states.emptyUnverifiedTitle}
          message={copy.states.emptyUnverifiedMessage}
          actionLabel="Show all categories"
          onAction={() => onPatch({ serviceFilter: 'all' })}
        />
      ) : (
        <div className="emwn-stack">
          {unverifiedSubmissions.map((item) => (
            <article key={item.id} className="emwn-card emwn-card--unverified">
              <div className="emwn-card__top">
                <div>
                  <span className="emwn-meta">
                    {item.submittedLabel} · {copy.categories[item.category]}
                  </span>
                  <h3>{item.title}</h3>
                </div>
                <StatusBadge status={item.freshness.status} copy={copy} />
              </div>
              <p>{item.summary}</p>
              <ul className="emwn-redflags">
                {item.redFlags.map((flag) => (
                  <li key={flag}>{flag}</li>
                ))}
              </ul>
              <p className="emwn-meta">
                <strong>How to verify safely:</strong> {item.verificationAction}
              </p>
              <p className="emwn-meta">Outbound link intentionally blocked for unverified submissions.</p>
            </article>
          ))}
        </div>
      )}

      <div className="emwn-card">
        <h2>{copy.headings.screenerHeading}</h2>
        <p className="emwn-lead">{copy.headings.screenerLead}</p>
        <form className="emwn-stack" onSubmit={handleCheck}>
          <div className="emwn-field">
            <label htmlFor="emwn-screen-cat">{copy.screener.categoryLabel}</label>
            <select
              id="emwn-screen-cat"
              className="emwn-select"
              value={noticeCategory}
              onChange={(e) => setNoticeCategory(e.target.value)}
            >
              {SERVICE_CATEGORIES.filter((c) => c !== 'all').map((cat) => (
                <option key={cat} value={cat}>
                  {copy.categories[cat]}
                </option>
              ))}
            </select>
          </div>
          <div className="emwn-field">
            <label htmlFor="emwn-screen-url">{copy.screener.urlLabel}</label>
            <input
              id="emwn-screen-url"
              type="text"
              className="emwn-input"
              placeholder="https://example.gov.in/..."
              value={claimedUrl}
              onChange={(e) => setClaimedUrl(e.target.value)}
            />
          </div>
          <div className="emwn-field">
            <label htmlFor="emwn-screen-text">{copy.screener.messageLabel}</label>
            <textarea
              id="emwn-screen-text"
              className="emwn-textarea"
              value={noticeText}
              onChange={(e) => setNoticeText(e.target.value)}
              placeholder="Paste a notice message (sensitive IDs, phone numbers, and worker names are automatically redacted)."
            />
          </div>
          <div className="emwn-inline-actions">
            <button type="submit" className="emwn-btn emwn-btn--primary">
              {copy.screener.checkBtn}
            </button>
            <button
              type="button"
              className="emwn-btn"
              onClick={() => {
                setNoticeText('');
                setClaimedUrl('');
                setCheckResult(null);
              }}
            >
              Clear
            </button>
          </div>
        </form>

        {checkResult && (
          <div className="emwn-subcard emwn-subcard--warn" role="status" aria-live="polite">
            <div className="emwn-card__top">
              <h3>{copy.screener.resultHeading}</h3>
              <StatusBadge status={checkResult.verificationStatus} copy={copy} />
            </div>
            <p className="emwn-meta">
              Official allowlist check:{' '}
              <strong>
                {checkResult.urlCheck.isAllowlistedOfficial
                  ? `Official HTTPS domain (${checkResult.urlCheck.hostname}) — still verify the notice content directly.`
                  : checkResult.urlCheck.provided
                    ? 'NOT an allowlisted official HTTPS domain.'
                    : 'No source URL provided.'}
              </strong>
            </p>
            {checkResult.warnings.length > 0 && (
              <ul>
                {checkResult.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
            <p>
              <strong>Redacted excerpt:</strong> {checkResult.redactedExcerpt || '(empty)'}
            </p>
            <p className="emwn-meta">{checkResult.nextStep}</p>
          </div>
        )}
      </div>
    </section>
  );
}

export function DocumentsPanel({ plan, copy, onToggleAlternative }) {
  const { input, documentGuidance } = plan;
  const checkedSet = new Set(input.checkedAlternativeIds || []);

  const availabilityHighlight =
    input.docAvailability === 'withheld_by_employer'
      ? 'Employer/contractor withholding originals is highlighted: call DLSA 15100 and use the alternatives below — never pay ransom/fees to recover your own ID.'
      : input.docAvailability === 'lost_damaged'
        ? 'Lost/damaged documents selected: prioritize DigiLocker recovery and humanitarian/no-document intake alternatives below.'
        : input.docAvailability === 'none_available'
          ? 'No documents currently available: follow emergency humanitarian intake, oral DLSA briefing, and indirect work-proof alternatives below.'
          : 'Keep digital or paper copies only — never surrender originals to contractors, brokers, or shelter desks.';

  return (
    <section
      id="emwn-panel-documents"
      role="tabpanel"
      aria-labelledby="emwn-tab-documents"
      className="emwn-panel"
    >
      <div className="emwn-card">
        <h2>{copy.headings.docsHeading}</h2>
        <div className="emwn-banner emwn-banner--privacy" role="status">
          {availabilityHighlight}
        </div>
        <p className="emwn-meta">
          This navigator NEVER collects or uploads identity documents. Check off preparation steps locally (no document numbers stored).
        </p>
      </div>

      <div className="emwn-stack">
        {documentGuidance.map((guide) => (
          <article key={guide.id} className="emwn-card">
            <h3>{guide.pathwayTitle}</h3>
            <div className="emwn-grid emwn-grid--2">
              <div className="emwn-subcard">
                <h4>Helpful documents (copies only)</h4>
                <ul>
                  {guide.helpfulDocs.map((doc) => (
                    <li key={doc}>{doc}</li>
                  ))}
                </ul>
              </div>
              <div className="emwn-subcard emwn-subcard--alt">
                <h4>Alternatives when unavailable</h4>
                <div className="emwn-stack">
                  {guide.alternativesWhenUnavailable.map((alt) => (
                    <label key={alt.id} className="emwn-check">
                      <input
                        type="checkbox"
                        checked={checkedSet.has(alt.id)}
                        onChange={() => onToggleAlternative(alt.id)}
                      />
                      <span>{alt.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <p className="emwn-warning-text">
              <strong>Safety rule:</strong> {guide.safetyWarning}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function WagesTravelPanel({
  plan,
  copy,
  privateNotes,
  onNotesChange,
  onExportTxt,
  onExportJson,
}) {
  const {
    wageRouting,
    wageGrievanceSteps,
    confirmedTransportNotices,
    unverifiedTransportNotices,
  } = plan;
  const noteRisk = detectRiskyContent(privateNotes);

  return (
    <section
      id="emwn-panel-wagesTravel"
      role="tabpanel"
      aria-labelledby="emwn-tab-wagesTravel"
      className="emwn-panel"
    >
      <div className="emwn-card">
        <h2>{copy.headings.wagesHeading}</h2>
        <p className="emwn-strong">Recommended first route: {wageRouting.primaryChannel}</p>
        <p>{wageRouting.explanation}</p>
        <ol className="emwn-steps">
          {wageGrievanceSteps.map((step) => (
            <li key={step.step} className="emwn-step">
              <h3>
                Step {step.step}: {step.title}
              </h3>
              <p>{step.detail}</p>
              <p className="emwn-meta">
                <strong>Channel:</strong> {step.channel}
              </p>
            </li>
          ))}
        </ol>
      </div>

      <div className="emwn-card">
        <h2>{copy.headings.transportHeading}</h2>
        <div className="emwn-grid emwn-grid--2">
          <div className="emwn-subcard emwn-card--confirmed">
            <h3>{copy.headings.confirmedTransport}</h3>
            <div className="emwn-stack">
              {confirmedTransportNotices.map((item) => (
                <div key={item.id}>
                  <StatusBadge status={item.freshness.status} copy={copy} />
                  <h4>{item.title}</h4>
                  <p>{item.summary}</p>
                  <div className="emwn-inline-actions">
                    {item.telHref && (
                      <a className="emwn-btn emwn-btn--call" href={item.telHref}>
                        Call {item.helpline}
                      </a>
                    )}
                    {item.safeUrl && (
                      <a
                        className="emwn-link"
                        href={item.safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Official HTTPS Portal
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="emwn-subcard emwn-card--unverified">
            <h3>{copy.headings.unverifiedTransport}</h3>
            <div className="emwn-stack">
              {unverifiedTransportNotices.map((item) => (
                <div key={item.id}>
                  <StatusBadge status={item.freshness.status} copy={copy} />
                  <h4>{item.title}</h4>
                  <p>{item.summary}</p>
                  <p className="emwn-meta">{item.verificationAction}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="emwn-card">
        <div className="emwn-field">
          <label htmlFor="emwn-private-notes">{copy.fields.privateNotes}</label>
          <textarea
            id="emwn-private-notes"
            className="emwn-textarea"
            value={privateNotes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Write a personal reminder (do NOT paste Aadhaar, passport, visa, bank numbers, OTP, or worker lists)."
          />
        </div>
        {noteRisk.hasRisk && (
          <div className="emwn-banner emwn-banner--danger" role="alert">
            Sensitive content detected ({noteRisk.categories.join(', ')}). It will be automatically redacted in any exported summary and is NEVER stored in browser storage.
          </div>
        )}
        <div className="emwn-inline-actions">
          <button type="button" className="emwn-btn emwn-btn--primary" onClick={onExportTxt}>
            {copy.exportTxt}
          </button>
          <button type="button" className="emwn-btn" onClick={onExportJson}>
            {copy.exportJson}
          </button>
        </div>
      </div>
    </section>
  );
}
