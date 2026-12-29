/**
 * @file CitizenPanels.jsx
 * @description Tab panels and provenance helpers for the citizen experience
 * of the Social Security Pension Duplicate Beneficiary and Data Correction
 * Workflow (#7295).
 */

import { useState } from 'react';
import { GLOSSARY, OFFICIAL_SOURCES } from './catalog.js';
import { buildDuplicateReportDraft, validateNotesPrivacy } from './engine.js';
import { safeHttpUrl } from './privacy.js';
import { validateGapReport } from './schema.js';

export function TagBadge({ tag }) {
  const safeTag = tag || 'UNVERIFIED';
  return <span className={`ssp-tag ssp-tag--${safeTag}`}>[{safeTag}]</span>;
}

export function ProvenanceBox({ sources = [], asOfDate }) {
  if (!sources.length) return null;
  return (
    <section className="ssp-card" aria-label="Point-of-Use Provenance">
      <h3>Point-of-Use Provenance (as of {asOfDate})</h3>
      <p className="ssp-field-hint">
        Every rule, fee, deadline, and authority detail in this view maps to an official source below.
        Missing, conflicting, expired, or unavailable data is tagged transparently.
      </p>
      <ul className="ssp-list-plain">
        {sources.map((src) => {
          const url = safeHttpUrl(src.safeUrl || src.url);
          return (
            <li key={src.id}>
              <TagBadge tag={src.effectiveTag || src.tag} />{' '}
              <strong>{src.title}</strong> — {src.authority} ({src.jurisdiction}, last verified{' '}
              {src.lastVerified})
              {src.validUntil ? `, valid until ${src.validUntil}` : ''}.{' '}
              {url ? (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ssp-link"
                >
                  Open official source
                </a>
              ) : (
                <span>(Link unavailable)</span>
              )}
              {src.overridden && (
                <span className="ssp-field-hint"> [Local admin override active]</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function RoutingPanel({ plan }) {
  return (
    <div>
      {plan.warnings.map((w, idx) => (
        <div
          key={`${w.tag}-${idx}`}
          className={`ssp-banner ssp-banner--${w.level === 'alert' ? 'otp' : w.level === 'info' ? 'info' : 'warning'}`}
          role={w.level === 'alert' ? 'alert' : 'status'}
        >
          <TagBadge tag={w.tag} /> {w.text}
        </div>
      ))}

      <div className="ssp-grid-two">
        <section className="ssp-card">
          <h3>Recommended Jurisdiction Route</h3>
          <p>
            <strong>Jurisdiction:</strong> {plan.jurisdiction.name}{' '}
            <TagBadge tag={plan.jurisdiction.stateVariationTag} />
          </p>
          <p>
            <strong>Scheme:</strong> {plan.scheme.name}{' '}
            <TagBadge tag={plan.scheme.tag} />
          </p>
          <p>
            <strong>Administering Body:</strong> {plan.scheme.administeringBody}
          </p>
          <p>
            <strong>Primary Nodal Office:</strong> {plan.jurisdiction.nodalOffice}
          </p>
          <p>
            <strong>Rule Note:</strong> {plan.jurisdiction.stateVariationNote}
          </p>
          <p>
            <strong>SLA Transparency:</strong> {plan.jurisdiction.slaNote}
          </p>
          {plan.jurisdiction.safeLocalPortalUrl && (
            <p>
              Official Portal:{' '}
              <a
                href={plan.jurisdiction.safeLocalPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ssp-link"
              >
                {plan.jurisdiction.localPortalLabel}
              </a>
            </p>
          )}
        </section>

        <section className="ssp-card">
          <h3>Hold / Issue Diagnosis</h3>
          <p>
            <strong>Track:</strong> {plan.track.label}
          </p>
          <p>{plan.track.plainSummary}</p>
          <p>
            <strong>Hold Reason:</strong> {plan.holdReason.label}{' '}
            <TagBadge tag={plan.holdReason.tag} />
          </p>
          <p>{plan.holdReason.explanation}</p>
          <p>
            <strong>Next Safe Action:</strong> {plan.holdReason.nextAction}
          </p>
        </section>
      </div>

      <section className="ssp-card">
        <h3>Authoritative Routing & Escalation Ladder</h3>
        <div className="ssp-table-wrap">
          <table className="ssp-table">
            <thead>
              <tr>
                <th scope="col">Tier</th>
                <th scope="col">Authority</th>
                <th scope="col">Role</th>
                <th scope="col">Official Portal</th>
              </tr>
            </thead>
            <tbody>
              {plan.authorities.map((auth) => (
                <tr key={auth.id}>
                  <td>Tier {auth.tier}</td>
                  <td>{auth.name}</td>
                  <td>{auth.role}</td>
                  <td>
                    {auth.safePortalUrl ? (
                      <a
                        href={auth.safePortalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ssp-link"
                      >
                        Visit portal
                      </a>
                    ) : (
                      'Unavailable'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="ssp-grid-two">
        <section className="ssp-card">
          <h3>Eligibility & De-duplication Rules</h3>
          <ul className="ssp-list-plain">
            {plan.eligibility.map((rule) => (
              <li key={rule.id}>
                <TagBadge tag={rule.tag} /> <strong>{rule.label}</strong> ({rule.jurisdiction}):{' '}
                {rule.detail}
              </li>
            ))}
          </ul>
        </section>

        <section className="ssp-card">
          <h3>Official Fee Baseline</h3>
          <ul className="ssp-list-plain">
            {plan.fees.map((fee) => (
              <li key={fee.id}>
                <TagBadge tag={fee.effectiveTag} /> <strong>{fee.label}:</strong> {fee.amount}
                {fee.validUntil ? ` (valid until ${fee.validUntil})` : ''}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <ProvenanceBox sources={plan.activeSources} asOfDate={plan.asOfDate} />
    </div>
  );
}

export function ChecklistPanel({ plan, checkedDocIds, onToggleDoc }) {
  const doneCount = plan.checklist.filter((item) => checkedDocIds.includes(item.id)).length;
  return (
    <section className="ssp-card">
      <h3>
        Document & Evidence Checklist ({doneCount}/{plan.checklist.length} ready)
      </h3>
      <div className="ssp-banner ssp-banner--info" role="note">
        <strong>Privacy Safeguard:</strong> This tool has NO file upload feature. Never upload
        Aadhaar PDFs, passbook scans, PPO copies, or certificates here — use this checklist only
        to prepare masked copies for official offices or official portals.
      </div>
      <ul className="ssp-checklist">
        {plan.checklist.map((item) => {
          const checked = checkedDocIds.includes(item.id);
          return (
            <li key={item.id}>
              <label className="ssp-check-label">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleDoc(item.id)}
                />
                <span>{item.title}</span>
              </label>
              <p className="ssp-field-hint" style={{ margin: '0.35rem 0 0 1.85rem' }}>
                {item.privacyTip}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function FollowUpPanel({
  plan,
  checkedStepIds,
  onToggleStep,
  notes,
  onNotesChange,
  consentGiven,
  onConsentChange,
  onSaveDraft,
  onClearDraft,
  onExportText,
  onExportJson,
  copy,
}) {
  const privacyCheck = validateNotesPrivacy(notes);

  return (
    <div>
      <section className="ssp-card">
        <h3>Follow-Up Steps & Appeal Timelines</h3>
        <ul className="ssp-checklist">
          {plan.followUpSteps.map((step) => (
            <li key={step.id}>
              <label className="ssp-check-label">
                <input
                  type="checkbox"
                  checked={checkedStepIds.includes(step.id)}
                  onChange={() => onToggleStep(step.id)}
                />
                <span>
                  {step.label}{' '}
                  <small className="ssp-field-hint">({step.owner})</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="ssp-card">
        <h3>Reference Deadlines & SLAs</h3>
        <div className="ssp-table-wrap">
          <table className="ssp-table">
            <thead>
              <tr>
                <th scope="col">Rule</th>
                <th scope="col">Status</th>
                <th scope="col">Target Date</th>
                <th scope="col">Details</th>
              </tr>
            </thead>
            <tbody>
              {plan.deadlines.map((dl) => (
                <tr key={dl.id}>
                  <td>{dl.label}</td>
                  <td>
                    <TagBadge tag={dl.tag} />
                  </td>
                  <td>
                    {dl.targetDate ? (
                      <>
                        {dl.targetDate}
                        {dl.isPastDue && (
                          <div className="ssp-field-error">Past target window</div>
                        )}
                      </>
                    ) : (
                      'Enter submission date above'
                    )}
                  </td>
                  <td>{dl.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ssp-card">
        <h3>Privacy-Safe Personal Notes & Draft Controls</h3>
        <div className="ssp-field">
          <label htmlFor="ssp-citizen-notes">
            Optional follow-up notes (NO Aadhaar, PPO, bank account, mobile, name, or OTP)
          </label>
          <textarea
            id="ssp-citizen-notes"
            className="ssp-textarea"
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Example: Submitted masked request at BDO office; awaiting written memo."
          />
          {privacyCheck.hasSensitive && (
            <div className="ssp-banner ssp-banner--warning" role="alert">
              Sensitive pattern detected ({privacyCheck.categories.join(', ')}). It will be
              automatically redacted before saving or exporting.
            </div>
          )}
        </div>

        <label className="ssp-check-label" style={{ marginTop: '0.75rem' }}>
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => onConsentChange(e.target.checked)}
          />
          <span>{copy.saveConsentLabel}</span>
        </label>

        <div className="ssp-btn-row">
          <button type="button" className="ssp-btn" onClick={onSaveDraft}>
            {copy.saveDraftBtn}
          </button>
          <button
            type="button"
            className="ssp-btn ssp-btn--secondary"
            onClick={onExportText}
          >
            {copy.exportTextBtn}
          </button>
          <button
            type="button"
            className="ssp-btn ssp-btn--secondary"
            onClick={onExportJson}
          >
            {copy.exportJsonBtn}
          </button>
          <button
            type="button"
            className="ssp-btn ssp-btn--danger"
            onClick={onClearDraft}
          >
            {copy.clearDraftBtn}
          </button>
        </div>
      </section>
    </div>
  );
}

export function DuplicateReportPanel({ plan, duplicateNotes, onDuplicateNotesChange }) {
  const privacyCheck = validateNotesPrivacy(duplicateNotes);
  const draftText = buildDuplicateReportDraft(plan, duplicateNotes);

  return (
    <div>
      <section className="ssp-card">
        <h3>Duplicate Record Scenario Guidance</h3>
        <p>
          <strong>Selected Scenario:</strong> {plan.duplicateScenario.label}
        </p>
        <p>{plan.duplicateScenario.guidance}</p>
        <p className="ssp-field-hint">
          <strong>Evidence Tip:</strong> {plan.duplicateScenario.evidenceTip}
        </p>
      </section>

      <section className="ssp-card">
        <h3>Prepare Redacted Duplicate Review Request</h3>
        <div className="ssp-field">
          <label htmlFor="ssp-dup-notes">
            Describe the suspected duplicate (do NOT enter personal names, Aadhaar, PPO, bank, phone, or OTP)
          </label>
          <textarea
            id="ssp-dup-notes"
            className="ssp-textarea"
            value={duplicateNotes}
            onChange={(e) => onDuplicateNotesChange(e.target.value)}
            placeholder="Example: Hold message appeared after shifting ward; need written confirmation of which entry is active."
          />
          {privacyCheck.hasSensitive && (
            <div className="ssp-banner ssp-banner--warning" role="alert">
              Sensitive data detected ({privacyCheck.categories.join(', ')}). Redacted automatically
              in the preview below.
            </div>
          )}
        </div>
        <h4 style={{ marginBottom: '0.4rem' }}>Redacted Draft Preview</h4>
        <pre className="ssp-pre">{draftText}</pre>
      </section>
    </div>
  );
}

export function SafetyPanel({ plan }) {
  return (
    <div>
      <div className="ssp-banner ssp-banner--otp" role="alert">
        <strong>Emergency OTP / Fraud Response:</strong> Never share OTPs, UPI PINs, ATM PINs,
        CVVs, or netbanking passwords. If fraud occurred, call <strong>1930</strong> immediately
        and file a report at{' '}
        <a
          href="https://cybercrime.gov.in/"
          target="_blank"
          rel="noopener noreferrer"
          className="ssp-link"
        >
          cybercrime.gov.in
        </a>
        .
      </div>
      <div className="ssp-grid-two">
        {plan.safetyAdvisories.map((adv) => (
          <section className="ssp-card" key={adv.id}>
            <h3>{adv.title}</h3>
            <p>{adv.detail}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

export function SourcesPanel({ plan, onSubmitGapReport, copy }) {
  const [sourceId, setSourceId] = useState(OFFICIAL_SOURCES[0].id);
  const [issueKind, setIssueKind] = useState('outdated_fee_or_rule');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState([]);
  const [notice, setNotice] = useState('');

  function handleGapSubmit(e) {
    e.preventDefault();
    const check = validateGapReport(
      { sourceId, issueKind, summary },
      OFFICIAL_SOURCES.map((s) => s.id)
    );
    if (!check.valid) {
      setErrors(check.errors);
      setNotice('');
      return;
    }
    setErrors([]);
    onSubmitGapReport({ sourceId, issueKind, summary });
    setSummary('');
    setNotice('Data-gap report queued locally for review in the Admin Data Maintenance console.');
  }

  return (
    <div>
      <section className="ssp-card">
        <h3>Official Source Registry ({plan.evaluatedSources.length} sources)</h3>
        <div className="ssp-table-wrap">
          <table className="ssp-table">
            <thead>
              <tr>
                <th scope="col">Source & Authority</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Status</th>
                <th scope="col">Last Verified</th>
                <th scope="col">Link</th>
              </tr>
            </thead>
            <tbody>
              {plan.evaluatedSources.map((src) => (
                <tr key={src.id}>
                  <td>
                    <strong>{src.title}</strong>
                    <div className="ssp-field-hint">{src.authority}</div>
                    <div className="ssp-field-hint">{src.statusReason}</div>
                  </td>
                  <td>{src.jurisdiction}</td>
                  <td>
                    <TagBadge tag={src.effectiveTag} />
                    {src.overridden && (
                      <div className="ssp-field-hint">Admin override</div>
                    )}
                  </td>
                  <td>
                    {src.lastVerified}
                    {src.validUntil && (
                      <div className="ssp-field-hint">Valid until {src.validUntil}</div>
                    )}
                  </td>
                  <td>
                    {src.safeUrl ? (
                      <a
                        href={src.safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ssp-link"
                      >
                        Official site
                      </a>
                    ) : (
                      'Unavailable'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ssp-card">
        <h3>{copy.flagGapHeading}</h3>
        <form onSubmit={handleGapSubmit} noValidate>
          <div className="ssp-form-grid">
            <div className="ssp-field">
              <label htmlFor="ssp-gap-source">Official Source</label>
              <select
                id="ssp-gap-source"
                className="ssp-select"
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
              >
                {OFFICIAL_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="ssp-field">
              <label htmlFor="ssp-gap-kind">Issue Type</label>
              <select
                id="ssp-gap-kind"
                className="ssp-select"
                value={issueKind}
                onChange={(e) => setIssueKind(e.target.value)}
              >
                <option value="outdated_fee_or_rule">Outdated fee or rule</option>
                <option value="broken_link">Broken or redirected link</option>
                <option value="state_mismatch">State/UT mismatch</option>
                <option value="conflicting_guidance">Conflicting guidance</option>
                <option value="missing_detail">Missing detail</option>
              </select>
            </div>
          </div>
          <div className="ssp-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="ssp-gap-summary">Description (no personal data)</label>
            <textarea
              id="ssp-gap-summary"
              className="ssp-textarea"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Explain what appears outdated or unavailable..."
            />
          </div>
          {errors.length > 0 && (
            <div className="ssp-banner ssp-banner--otp" role="alert" style={{ marginTop: '0.75rem' }}>
              {errors.join(' ')}
            </div>
          )}
          {notice && (
            <div className="ssp-banner ssp-banner--success" role="status" style={{ marginTop: '0.75rem' }}>
              {notice}
            </div>
          )}
          <div className="ssp-btn-row">
            <button type="submit" className="ssp-btn">
              {copy.flagGapBtn}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function GlossaryPanel() {
  return (
    <section className="ssp-card">
      <h3>Plain-Language Glossary</h3>
      <dl style={{ margin: 0 }}>
        {GLOSSARY.map((item) => (
          <div key={item.term} style={{ marginBottom: '0.9rem' }}>
            <dt style={{ fontWeight: 700 }}>{item.term}</dt>
            <dd style={{ margin: '0.2rem 0 0', color: 'var(--text-secondary, #334155)' }}>
              {item.definition}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
