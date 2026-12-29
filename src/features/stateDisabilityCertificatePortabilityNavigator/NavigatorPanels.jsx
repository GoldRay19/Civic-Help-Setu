import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ACCESSIBILITY_NEED_OPTIONS,
  JURISDICTION_PROFILES,
  REASSESSMENT_TRIGGERS,
  RELATED_CIVIC_TOOLS,
  SERVICE_TRACKS,
  SOURCE_CATALOG,
  STATUS_MILESTONES,
} from './catalog.js';
import { evaluateSourceFreshness, filterSources } from './engine.js';
import { detectSensitiveContent, validateOfficialUrl } from './privacy.js';
import { validateMilestoneEntry } from './schemas.js';

function FreshnessBadge({ freshness }) {
  const glyph = {
    ok: '✓',
    warn: '⚠',
    danger: '✕',
    neutral: 'ℹ',
  }[freshness.badgeTone] || 'ℹ';

  return (
    <span className={`dc-badge dc-badge--${freshness.badgeTone}`}>
      <span aria-hidden="true">{glyph}</span> {freshness.label}
    </span>
  );
}

function SafeExternalLink({ url, label, className = 'dc-link' }) {
  const check = validateOfficialUrl(url);
  if (!check.safe || !check.href) {
    return <span className="dc-muted">Official link unavailable ({check.reason})</span>;
  }
  return (
    <a href={check.href} target="_blank" rel="noopener noreferrer" className={className}>
      {label} <span className="dc-sr-only">(opens in a new tab)</span>
      <span aria-hidden="true">↗</span>
    </a>
  );
}

export function GuidedNavigatorPanel({
  draft,
  onUpdateDraft,
  recommendation,
  renewalWindow,
  authorityInfo,
  onSelectTrack,
}) {
  return (
    <div className="dc-panel-stack">
      <section className="dc-card" aria-labelledby="dc-intake-heading">
        <h2 id="dc-intake-heading">1. Jurisdiction, Certificate Type & Scenario</h2>
        <p className="dc-muted">
          Choose your state/UT and situation to identify the correct authority, renewal window estimate, and recommended preparation track. All fields stay local in your browser.
        </p>

        <div className="dc-grid-2">
          <div className="dc-field">
            <label htmlFor="dc-case-alias">Local case alias (optional, non-PII)</label>
            <input
              id="dc-case-alias"
              type="text"
              value={draft.caseAlias}
              onChange={(e) => onUpdateDraft({ caseAlias: e.target.value })}
              placeholder="e.g. renewal-prep-01 (no full UDID or Aadhaar)"
              maxLength={64}
            />
          </div>

          <div className="dc-field">
            <label htmlFor="dc-state">Current / Issuing State or UT</label>
            <select
              id="dc-state"
              value={draft.stateCode}
              onChange={(e) => onUpdateDraft({ stateCode: e.target.value })}
            >
              {JURISDICTION_PROFILES.map((profile) => (
                <option key={profile.stateCode} value={profile.stateCode}>
                  {profile.stateName}
                </option>
              ))}
            </select>
          </div>

          <div className="dc-field">
            <label htmlFor="dc-district">District name (optional, general only)</label>
            <input
              id="dc-district"
              type="text"
              value={draft.districtName}
              onChange={(e) => onUpdateDraft({ districtName: e.target.value })}
              placeholder="Enter any district — not limited to examples"
              maxLength={100}
            />
          </div>

          <div className="dc-field">
            <label htmlFor="dc-cert-type">Certificate / UDID validity type</label>
            <select
              id="dc-cert-type"
              value={draft.certificateType}
              onChange={(e) => onUpdateDraft({ certificateType: e.target.value })}
            >
              <option value="temporary">Temporary (lists a Valid Upto expiry date)</option>
              <option value="permanent">Permanent (no periodic expiry date)</option>
              <option value="unknown">Unsure / legacy paper certificate</option>
            </select>
          </div>

          {draft.certificateType === 'temporary' && (
            <div className="dc-field">
              <label htmlFor="dc-expiry-date">
                Optional listed expiry date (Valid Upto)
              </label>
              <input
                id="dc-expiry-date"
                type="date"
                value={draft.expiryDate}
                onChange={(e) => onUpdateDraft({ expiryDate: e.target.value })}
              />
            </div>
          )}

          <div className="dc-field">
            <label htmlFor="dc-hospital-choice">Preferred Medical Authority / Hospital</label>
            <select
              id="dc-hospital-choice"
              value={draft.originHospitalChoice}
              onChange={(e) => onUpdateDraft({ originHospitalChoice: e.target.value })}
            >
              <option value="same">Same hospital that originally issued the certificate</option>
              <option value="different">Different hospital (relocated or active treatment elsewhere)</option>
            </select>
          </div>
        </div>

        <fieldset className="dc-fieldset">
          <legend>Which triggers apply to your situation? (Select any)</legend>
          <div className="dc-check-grid">
            <label className="dc-check">
              <input
                type="checkbox"
                checked={draft.relocating}
                onChange={(e) =>
                  onUpdateDraft({
                    relocating: e.target.checked,
                    needsAddressUpdate: e.target.checked ? true : draft.needsAddressUpdate,
                  })
                }
              />
              <span>Moving permanently to another State/UT or district (portability)</span>
            </label>
            <label className="dc-check">
              <input
                type="checkbox"
                checked={draft.medicalChange}
                onChange={(e) => onUpdateDraft({ medicalChange: e.target.checked })}
              />
              <span>Change in condition, disability type, or percentage (reassessment)</span>
            </label>
            <label className="dc-check">
              <input
                type="checkbox"
                checked={draft.guidelineReview}
                onChange={(e) => onUpdateDraft({ guidelineReview: e.target.checked })}
              />
              <span>Want to check revised assessment guidelines (e.g. S.O. 6289(E))</span>
            </label>
            <label className="dc-check">
              <input
                type="checkbox"
                checked={draft.needsNameCorrection}
                onChange={(e) => onUpdateDraft({ needsNameCorrection: e.target.checked })}
              />
              <span>Name, DOB, photo, or spelling correction on UDID record</span>
            </label>
            <label className="dc-check">
              <input
                type="checkbox"
                checked={draft.needsAddressUpdate}
                onChange={(e) => onUpdateDraft({ needsAddressUpdate: e.target.checked })}
              />
              <span>Address or mobile number update needed</span>
            </label>
            <label className="dc-check">
              <input
                type="checkbox"
                checked={draft.hasLegacyCert}
                onChange={(e) => onUpdateDraft({ hasLegacyCert: e.target.checked })}
              />
              <span>Holding a pre-UDID legacy paper certificate</span>
            </label>
            <label className="dc-check">
              <input
                type="checkbox"
                checked={draft.isMinor}
                onChange={(e) => onUpdateDraft({ isMinor: e.target.checked })}
              />
              <span>Minor / assisted by parent or legal guardian</span>
            </label>
            <label className="dc-check">
              <input
                type="checkbox"
                checked={draft.prefersNonAadhaar}
                onChange={(e) => onUpdateDraft({ prefersNonAadhaar: e.target.checked })}
              />
              <span>Prefer non-Aadhaar ID alternatives where accepted</span>
            </label>
          </div>
        </fieldset>

        {draft.relocating && (
          <div className="dc-grid-2 dc-subpanel">
            <div className="dc-field">
              <label htmlFor="dc-dest-state">Destination State or UT</label>
              <select
                id="dc-dest-state"
                value={draft.destinationStateCode}
                onChange={(e) => onUpdateDraft({ destinationStateCode: e.target.value })}
              >
                {JURISDICTION_PROFILES.map((profile) => (
                  <option key={profile.stateCode} value={profile.stateCode}>
                    {profile.stateName}
                  </option>
                ))}
              </select>
            </div>
            <div className="dc-field">
              <label htmlFor="dc-dest-district">Destination district (optional)</label>
              <input
                id="dc-dest-district"
                type="text"
                value={draft.destinationDistrictName}
                onChange={(e) => onUpdateDraft({ destinationDistrictName: e.target.value })}
                placeholder="e.g. New residential district"
                maxLength={100}
              />
            </div>
          </div>
        )}
      </section>

      <section className="dc-card dc-card--accent" aria-labelledby="dc-renewal-window-heading">
        <h2 id="dc-renewal-window-heading">2. Informational Renewal Window Check</h2>
        <p className="dc-strong">{renewalWindow.heading}</p>
        <p>{renewalWindow.detail}</p>
        <p className="dc-fine-print">
          Source basis: DEPwD 9-month advance renewal SOP on Swavlamban (last verified 2026-12-29). Estimate only — not an official portal determination.
        </p>
      </section>

      <section className="dc-card" aria-labelledby="dc-recommendation-heading">
        <h2 id="dc-recommendation-heading">3. Recommended Preparation Track & Official Steps</h2>
        <p className="dc-muted">{recommendation.advisoryNotice}</p>

        <div className="dc-track-pills" role="group" aria-label="Switch active service track">
          {SERVICE_TRACKS.map((track) => {
            const active = draft.selectedTrackId === track.id;
            const isRec = recommendation.primaryTrack.id === track.id;
            return (
              <button
                key={track.id}
                type="button"
                className={`dc-pill ${active ? 'dc-pill--active' : ''}`}
                aria-pressed={active}
                onClick={() => onSelectTrack(track.id)}
              >
                {track.shortLabel}
                {isRec ? ' (Recommended)' : ''}
              </button>
            );
          })}
        </div>

        <div className="dc-rec-box">
          <h3>
            Primary Recommendation: {recommendation.primaryTrack.label}
          </h3>
          <ul>
            {recommendation.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          {recommendation.secondaryTracks.length > 0 && (
            <p className="dc-muted">
              Also consider: {recommendation.secondaryTracks.map((t) => t.label).join(' • ')}
            </p>
          )}
        </div>

        {(() => {
          const activeTrack =
            SERVICE_TRACKS.find((t) => t.id === draft.selectedTrackId) ||
            recommendation.primaryTrack;
          return (
            <div className="dc-steps-box">
              <h3>Official Steps — {activeTrack.label}</h3>
              <p>{activeTrack.summary}</p>
              <ol className="dc-steps-list">
                {activeTrack.officialSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <p className="dc-fine-print">{activeTrack.feeNotice}</p>
            </div>
          );
        })()}
      </section>

      <section className="dc-card" aria-labelledby="dc-authority-summary-heading">
        <h2 id="dc-authority-summary-heading">4. Identified Authority & Reassessment Triggers</h2>
        {authorityInfo.stateWarnings.length > 0 && (
          <div className="dc-alert dc-alert--warn" role="alert">
            <strong>Source verification needed:</strong>{' '}
            {authorityInfo.stateWarnings.map((s) => `${s.title} (${s.freshness.label})`).join('; ')}. Use the central Swavlamban portal and confirm local circulars directly.
          </div>
        )}
        <div className="dc-grid-2">
          <div className="dc-subcard">
            <h3>{authorityInfo.isCrossState ? 'Origin Jurisdiction' : 'Responsible Authority'}</h3>
            <p><strong>State/UT:</strong> {authorityInfo.originProfile.stateName}</p>
            <p><strong>Department:</strong> {authorityInfo.originProfile.department}</p>
            <p><strong>Nodal Office:</strong> {authorityInfo.originProfile.nodalOfficeTitle}</p>
            <p><strong>Hospital Board:</strong> {authorityInfo.originProfile.hospitalLabel}</p>
            <p className="dc-muted">{authorityInfo.originProfile.portabilityNote}</p>
          </div>
          {authorityInfo.isCrossState ? (
            <div className="dc-subcard">
              <h3>Destination Jurisdiction (Portability Target)</h3>
              <p><strong>State/UT:</strong> {authorityInfo.destinationProfile.stateName}</p>
              <p><strong>Department:</strong> {authorityInfo.destinationProfile.department}</p>
              <p><strong>Nodal Office:</strong> {authorityInfo.destinationProfile.nodalOfficeTitle}</p>
              <p><strong>Hospital Board:</strong> {authorityInfo.destinationProfile.hospitalLabel}</p>
              <p className="dc-muted">{authorityInfo.destinationProfile.appealWindowNote}</p>
            </div>
          ) : (
            <div className="dc-subcard">
              <h3>Local Service Variations</h3>
              <ul>
                {authorityInfo.originProfile.serviceVariations.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
              <p className="dc-fine-print">{authorityInfo.originProfile.appealWindowNote}</p>
            </div>
          )}
        </div>

        <h3>Common Reassessment Triggers</h3>
        <div className="dc-trigger-grid">
          {REASSESSMENT_TRIGGERS.map((trigger) => (
            <div key={trigger.id} className="dc-subcard">
              <h4>{trigger.title}</h4>
              <p>{trigger.description}</p>
              <button
                type="button"
                className="dc-btn"
                onClick={() => onSelectTrack(trigger.recommendedTrack)}
              >
                Open matching track
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function DocumentsPanel({ draft, docChecklist, onToggleDoc, onUpdateDraft }) {
  const sourcesById = new Map(SOURCE_CATALOG.map((s) => [s.id, s]));

  return (
    <div className="dc-panel-stack">
      <section className="dc-card" aria-labelledby="dc-docs-heading">
        <div className="dc-section-head">
          <div>
            <h2 id="dc-docs-heading">Document Variants Checklist</h2>
            <p className="dc-muted">
              Tailored to your selected track and variant toggles below. Carry medical records physically — never upload or paste them here.
            </p>
          </div>
          <div className="dc-metric" aria-live="polite">
            <strong>
              {docChecklist.completedCount}/{docChecklist.totalCount}
            </strong>
            <span>ready ({docChecklist.completionPct}%)</span>
          </div>
        </div>

        <div className="dc-inline-toggles">
          <label className="dc-check">
            <input
              type="checkbox"
              checked={draft.originHospitalChoice === 'different'}
              onChange={(e) =>
                onUpdateDraft({ originHospitalChoice: e.target.checked ? 'different' : 'same' })
              }
            />
            <span>Switching hospital</span>
          </label>
          <label className="dc-check">
            <input
              type="checkbox"
              checked={draft.isMinor}
              onChange={(e) => onUpdateDraft({ isMinor: e.target.checked })}
            />
            <span>Minor / guardian</span>
          </label>
          <label className="dc-check">
            <input
              type="checkbox"
              checked={draft.prefersNonAadhaar}
              onChange={(e) => onUpdateDraft({ prefersNonAadhaar: e.target.checked })}
            />
            <span>Non-Aadhaar ID options</span>
          </label>
          <label className="dc-check">
            <input
              type="checkbox"
              checked={draft.needsNameCorrection}
              onChange={(e) => onUpdateDraft({ needsNameCorrection: e.target.checked })}
            />
            <span>Name / DOB correction</span>
          </label>
        </div>

        <div
          className="dc-progress"
          role="progressbar"
          aria-valuenow={docChecklist.completionPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Document checklist completion"
        >
          <div
            className="dc-progress__fill"
            style={{ width: `${docChecklist.completionPct}%` }}
          />
        </div>

        {docChecklist.groups.length === 0 ? (
          <div className="dc-empty">
            <p>No document items matched this configuration. Choose a service track in Guided Navigator.</p>
          </div>
        ) : (
          docChecklist.groups.map((group) => (
            <div key={group.category} className="dc-group">
              <h3>{group.category}</h3>
              <ul className="dc-checklist">
                {group.items.map((doc) => {
                  const checked = draft.checkedDocs.includes(doc.id);
                  const src = sourcesById.get(doc.sourceId);
                  return (
                    <li key={doc.id} className={`dc-checklist__item ${checked ? 'dc-checklist__item--done' : ''}`}>
                      <label className="dc-check dc-check--block">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleDoc(doc.id)}
                        />
                        <span>
                          <strong>{doc.title}</strong>
                          <span className="dc-meta-line">{doc.carryMode}</span>
                          <span className="dc-muted">{doc.plainLanguage}</span>
                          {src && (
                            <span className="dc-fine-print">
                              Source: {src.title} (verified {src.lastVerifiedAt || 'unverified'})
                            </span>
                          )}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

export function AppointmentPrepPanel({
  draft,
  accessChecklist,
  authorityInfo,
  onToggleNeed,
  onToggleAccessibilityItem,
}) {
  return (
    <div className="dc-panel-stack">
      <section className="dc-card" aria-labelledby="dc-access-heading">
        <div className="dc-section-head">
          <div>
            <h2 id="dc-access-heading">Accessible Appointment Preparation</h2>
            <p className="dc-muted">
              Select the access supports you want to plan for before visiting the Medical Board or District Welfare desk.
            </p>
          </div>
          <div className="dc-metric">
            <strong>
              {accessChecklist.completedCount}/{accessChecklist.totalCount}
            </strong>
            <span>prepared ({accessChecklist.completionPct}%)</span>
          </div>
        </div>

        <fieldset className="dc-fieldset">
          <legend>Accessibility & communication needs</legend>
          <div className="dc-check-grid">
            {ACCESSIBILITY_NEED_OPTIONS.map((option) => (
              <label key={option.id} className="dc-check">
                <input
                  type="checkbox"
                  checked={option.id === 'general' || draft.accessibilityNeeds.includes(option.id)}
                  disabled={option.id === 'general'}
                  onChange={() => onToggleNeed(option.id)}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="dc-subcard">
          <h3>Hospital / District Accessibility Reminder</h3>
          <p>{authorityInfo.activeProfile.accessibilityNote}</p>
        </div>

        <ul className="dc-checklist">
          {accessChecklist.items.map((item) => {
            const checked = draft.checkedAccessibility.includes(item.id);
            return (
              <li
                key={item.id}
                className={`dc-checklist__item ${checked ? 'dc-checklist__item--done' : ''}`}
              >
                <label className="dc-check dc-check--block">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleAccessibilityItem(item.id)}
                  />
                  <span>
                    <span className="dc-badge dc-badge--neutral">{item.phase}</span>{' '}
                    <strong>{item.label}</strong>
                    <span className="dc-muted">{item.tip}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export function StatusMilestonesPanel({
  draft,
  milestoneInfo,
  onToggleMilestone,
  onAddDiaryEntry,
  onRemoveDiaryEntry,
}) {
  const [entryDate, setEntryDate] = useState('2026-12-29');
  const [entryStage, setEntryStage] = useState('ms-2');
  const [entryRef, setEntryRef] = useState('');
  const [entryNote, setEntryNote] = useState('');
  const [formError, setFormError] = useState('');

  const sensitivePreview = detectSensitiveContent(`${entryRef} ${entryNote}`);

  const handleSubmit = (e) => {
    e.preventDefault();
    const candidate = {
      id: `d-${Date.now()}`,
      date: entryDate,
      stage: entryStage,
      referenceAlias: entryRef,
      note: entryNote,
    };
    const check = validateMilestoneEntry(candidate);
    if (!check.valid) {
      setFormError(check.errors.join(' '));
      return;
    }
    setFormError('');
    onAddDiaryEntry(candidate);
    setEntryRef('');
    setEntryNote('');
  };

  return (
    <div className="dc-panel-stack">
      <section className="dc-card" aria-labelledby="dc-milestones-heading">
        <div className="dc-section-head">
          <div>
            <h2 id="dc-milestones-heading">Status Milestones & Official Tracking</h2>
            <p className="dc-muted">
              Track your personal preparation progress. This page does not fetch live government status — always check{' '}
              <SafeExternalLink url="https://www.swavlambancard.gov.in/" label="Swavlamban Portal" />.
            </p>
          </div>
          <div className="dc-metric">
            <strong>
              {milestoneInfo.completedCount}/{milestoneInfo.totalCount}
            </strong>
            <span>milestones ({milestoneInfo.completionPct}%)</span>
          </div>
        </div>

        <ol className="dc-milestone-list">
          {STATUS_MILESTONES.map((milestone) => {
            const done = draft.milestoneChecks[milestone.id] === true;
            return (
              <li
                key={milestone.id}
                className={`dc-milestone ${done ? 'dc-milestone--done' : ''}`}
              >
                <label className="dc-check dc-check--block">
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() => onToggleMilestone(milestone.id)}
                  />
                  <span>
                    <strong>
                      Stage {milestone.order}: {milestone.title}
                    </strong>
                    <span>{milestone.plainMeaning}</span>
                    <span className="dc-fine-print">If stalled: {milestone.ifStalled}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="dc-card" aria-labelledby="dc-diary-heading">
        <h2 id="dc-diary-heading">Privacy-Safe Status Diary (Masked References Only)</h2>
        <p className="dc-muted">
          Log visit dates and short non-medical reminders (for example, <code>local-ref:visit-02</code>). Sensitive IDs or clinical terms are automatically redacted before storing.
        </p>

        {sensitivePreview.hasSensitive && (
          <div className="dc-alert dc-alert--warn" role="alert">
            <strong>Privacy guard detected sensitive text:</strong>{' '}
            {sensitivePreview.findings.map((f) => f.label).join(', ')}. Please remove it — any remaining matches will be redacted before saving.
          </div>
        )}

        <form onSubmit={handleSubmit} className="dc-form" noValidate>
          <div className="dc-grid-3">
            <div className="dc-field">
              <label htmlFor="dc-diary-date">Date</label>
              <input
                id="dc-diary-date"
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                required
              />
            </div>
            <div className="dc-field">
              <label htmlFor="dc-diary-stage">Milestone stage</label>
              <select
                id="dc-diary-stage"
                value={entryStage}
                onChange={(e) => setEntryStage(e.target.value)}
              >
                {STATUS_MILESTONES.map((ms) => (
                  <option key={ms.id} value={ms.id}>
                    Stage {ms.order}: {ms.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="dc-field">
              <label htmlFor="dc-diary-ref">Masked reference alias</label>
              <input
                id="dc-diary-ref"
                type="text"
                value={entryRef}
                onChange={(e) => setEntryRef(e.target.value)}
                placeholder="e.g. local-ref:visit-01"
                maxLength={64}
              />
            </div>
          </div>

          <div className="dc-field">
            <label htmlFor="dc-diary-note">Short non-sensitive note</label>
            <textarea
              id="dc-diary-note"
              rows={2}
              value={entryNote}
              onChange={(e) => setEntryNote(e.target.value)}
              placeholder="e.g. Collected stamped visit slip from CMO counter."
              maxLength={240}
              required
            />
          </div>

          {formError && (
            <p className="dc-alert dc-alert--danger" role="alert">
              {formError}
            </p>
          )}

          <button type="submit" className="dc-btn dc-btn--primary">
            Add Diary Entry
          </button>
        </form>

        {draft.diaryEntries.length === 0 ? (
          <div className="dc-empty">
            <p>No status diary entries yet. Add a date-stamped reminder above or load a synthetic sample case.</p>
          </div>
        ) : (
          <ul className="dc-diary-list">
            {draft.diaryEntries.map((entry) => (
              <li key={entry.id} className="dc-diary-item">
                <div>
                  <span className="dc-badge dc-badge--neutral">{entry.date}</span>{' '}
                  <strong>{entry.stage}</strong>{' '}
                  {entry.referenceAlias && <code>{entry.referenceAlias}</code>}
                  <p>{entry.note}</p>
                </div>
                <button
                  type="button"
                  className="dc-btn"
                  onClick={() => onRemoveDiaryEntry(entry.id)}
                  aria-label={`Remove diary entry from ${entry.date}`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function EscalationPanel({ authorityInfo, draft }) {
  return (
    <div className="dc-panel-stack">
      <section className="dc-card" aria-labelledby="dc-esc-heading">
        <h2 id="dc-esc-heading">Official Escalation Routes (L1 → L5)</h2>
        <p className="dc-muted">
          Follow levels in order and keep dated acknowledgement copies. Escalation memos should state procedural dates and delays — avoid attaching unnecessary sensitive medical records online.
        </p>

        {authorityInfo.originUsedFallback && (
          <div className="dc-alert dc-alert--warn" role="status">
            Showing national baseline escalation contacts because no state-specific profile matched code <code>{draft.stateCode}</code>.
          </div>
        )}

        <ol className="dc-escalation-list">
          {authorityInfo.escalationSteps.map((step) => (
            <li key={step.level} className="dc-subcard dc-esc-item">
              <div className="dc-esc-head">
                <span className="dc-badge dc-badge--ok">{step.level}</span>
                <h3>{step.resolvedAuthority}</h3>
                {step.freshness && <FreshnessBadge freshness={step.freshness} />}
              </div>
              <p>{step.role}</p>
              <p>
                <strong>Channel:</strong> {step.channelType} • <strong>Scope:</strong>{' '}
                {step.jurisdictionScope}
              </p>
              <p className="dc-muted">
                <strong>Bring / cite:</strong> {step.whatToBring}
              </p>
              <p>
                <SafeExternalLink url={step.resolvedUrl} label="Open official portal" />
                {step.source && (
                  <span className="dc-fine-print">
                    {' '}
                    • Source verified: {step.source.lastVerifiedAt || 'unverified'}
                  </span>
                )}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function SourcesPanel({
  asOfDate,
  freshnessSummary,
  onExportJson,
  onExportText,
  onExportCsv,
}) {
  const [stateCode, setStateCode] = useState('ALL');
  const [freshness, setFreshness] = useState('ALL');
  const [query, setQuery] = useState('');

  const filtered = filterSources(SOURCE_CATALOG, { stateCode, freshness, query }, asOfDate);

  const resetFilters = () => {
    setStateCode('ALL');
    setFreshness('ALL');
    setQuery('');
  };

  return (
    <div className="dc-panel-stack">
      <section className="dc-card" aria-labelledby="dc-sources-heading">
        <div className="dc-section-head">
          <div>
            <h2 id="dc-sources-heading">Official Sources, Jurisdictions & Verification Dates</h2>
            <p className="dc-muted">
              Snapshot date: <strong>{asOfDate}</strong>. Sources older than 180 days are automatically flagged <em>Stale</em>. Unavailable, conflicting, and unverified records stay visible so citizens know to verify directly.
            </p>
          </div>
          <div className="dc-metric">
            <strong>
              {freshnessSummary.current}/{freshnessSummary.total}
            </strong>
            <span>current</span>
          </div>
        </div>

        <div className="dc-grid-3">
          <div className="dc-field">
            <label htmlFor="dc-filter-state">Filter by jurisdiction</label>
            <select
              id="dc-filter-state"
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
            >
              <option value="ALL">All Jurisdictions</option>
              {JURISDICTION_PROFILES.map((p) => (
                <option key={p.stateCode} value={p.stateCode}>
                  {p.stateName}
                </option>
              ))}
            </select>
          </div>
          <div className="dc-field">
            <label htmlFor="dc-filter-freshness">Filter by freshness status</label>
            <select
              id="dc-filter-freshness"
              value={freshness}
              onChange={(e) => setFreshness(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="current">Current</option>
              <option value="stale">Stale (&gt;180 days)</option>
              <option value="unavailable">Unavailable</option>
              <option value="conflicting">Conflicting</option>
              <option value="unverified">Unverified</option>
            </select>
          </div>
          <div className="dc-field">
            <label htmlFor="dc-filter-query">Search department or title</label>
            <input
              id="dc-filter-query"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. CCPD, Maharashtra, e-Gazette"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="dc-empty" role="status">
            <p>No official sources matched your current filters.</p>
            <button type="button" className="dc-btn" onClick={resetFilters}>
              Reset Source Filters
            </button>
          </div>
        ) : (
          <ul className="dc-source-list">
            {filtered.map((src) => {
              const info = src.freshness || evaluateSourceFreshness(src, asOfDate);
              return (
                <li key={src.id} className="dc-subcard dc-source-item">
                  <div className="dc-esc-head">
                    <h3>{src.title}</h3>
                    <FreshnessBadge freshness={info} />
                  </div>
                  <p className="dc-meta-line">
                    <strong>Jurisdiction:</strong> {src.jurisdiction} •{' '}
                    <strong>Department:</strong> {src.department} •{' '}
                    <strong>Last verified:</strong> {src.lastVerifiedAt || 'Not verified'}
                    {src.effectiveDate ? ` • Effective: ${src.effectiveDate}` : ''}
                  </p>
                  <p>{src.summary}</p>
                  {info.warning && (
                    <p className="dc-alert dc-alert--warn">
                      <strong>Verification alert:</strong> {info.warning}
                    </p>
                  )}
                  <p className="dc-fine-print">{src.notes}</p>
                  <p>
                    <SafeExternalLink url={src.url} label={src.url} />
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="dc-card" aria-labelledby="dc-export-heading">
        <h2 id="dc-export-heading">Export Segregated Preparation Packet</h2>
        <p className="dc-muted">
          Downloads happen purely in your browser. Exports separate <code>official_source_references</code> from <code>user_entered_local_notes</code>, redact sensitive text, and neutralize CSV formulas.
        </p>
        <div className="dc-toolbar">
          <button type="button" className="dc-btn dc-btn--primary" onClick={onExportText}>
            Download Text Summary (.txt)
          </button>
          <button type="button" className="dc-btn" onClick={onExportJson}>
            Download JSON Packet (.json)
          </button>
          <button type="button" className="dc-btn" onClick={onExportCsv}>
            Download Checklist CSV (.csv)
          </button>
        </div>
      </section>

      <section className="dc-card" aria-labelledby="dc-related-heading">
        <h2 id="dc-related-heading">Related Civic Help Setu Tools (Read-Only Cross-Links)</h2>
        <ul className="dc-related-list">
          {RELATED_CIVIC_TOOLS.map((tool) => (
            <li key={tool.path}>
              <Link to={tool.path} className="dc-link">
                {tool.title}
              </Link>
              <span className="dc-muted"> — {tool.summary}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
