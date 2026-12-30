import { useMemo, useState } from 'react';
import {
  buildSourceReviewPacket,
} from './engine.js';
import {
  detectProhibitedPersonalData,
  maskReferenceCode,
  safeOfficialUrl,
} from './privacy.js';
import {
  deleteReviewDraft,
  loadReviewDrafts,
  saveReviewDraft,
} from './storage.js';
import { GUIDE_META } from './catalog.js';

const REVIEWER_ROLE_OPTIONS = [
  { value: '', label: 'Select your role…' },
  { value: 'district_education_officer', label: 'District / Block Education Officer' },
  { value: 'school_safety_coordinator', label: 'School Headmaster / Safety Coordinator' },
  { value: 'parent_committee_representative', label: 'SMC / PTA Representative' },
  { value: 'public_reviewer', label: 'Parent / Public Reviewer' },
];

const FINDING_OPTIONS = [
  { value: '', label: 'Select review finding…' },
  { value: 'verified_current', label: 'Verified current (re-dated source)' },
  { value: 'stale_contact', label: 'Stale contact channel (>60 days)' },
  { value: 'school_district_conflict', label: 'Conflicting school vs district procedure' },
  { value: 'missing_safeguarding', label: 'Missing guardian verification / child safeguarding' },
  { value: 'source_unavailable', label: 'Official circular link unavailable / withdrawn' },
];

export default function SourceReviewWorkflow({
  procedures = [],
  sources = [],
  selectedProcedureId = '',
}) {
  const [draft, setDraft] = useState({
    procedureId: selectedProcedureId || procedures[0]?.id || '',
    reviewerRole: '',
    finding: '',
    observedDate: GUIDE_META.referenceDate,
    referenceCode: '',
    evidenceUrl: '',
    summary: '',
    proposedAction: '',
    privacyConfirmed: false,
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [latestPacket, setLatestPacket] = useState(null);
  const [savedDrafts, setSavedDrafts] = useState(() => loadReviewDrafts());
  const [saveNotice, setSaveNotice] = useState('');

  const summaryRedaction = useMemo(
    () => detectProhibitedPersonalData(draft.summary, { max: 1200, multiline: true }),
    [draft.summary],
  );
  const actionRedaction = useMemo(
    () => detectProhibitedPersonalData(draft.proposedAction, { max: 1200, multiline: true }),
    [draft.proposedAction],
  );
  const maskedRefPreview = useMemo(
    () => maskReferenceCode(draft.referenceCode),
    [draft.referenceCode],
  );

  const authorityHandOffSources = useMemo(
    () =>
      sources.filter((s) =>
        ['ndma-school-safety-policy', 'moe-dsel', 'ncpcr-home', 'mission-vatsalya'].includes(s.id),
      ),
    [sources],
  );

  function updateField(field, value) {
    setDraft((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    setSaveNotice('');
  }

  function handleSubmit(event) {
    event.preventDefault();
    const result = buildSourceReviewPacket(draft, procedures);
    if (!result.ok) {
      setFieldErrors(result.fieldErrors);
      setLatestPacket(null);
      setSaveNotice('');
      return;
    }
    setFieldErrors({});
    const saved = saveReviewDraft(result.packet);
    setLatestPacket(result.packet);
    setSavedDrafts(saved.drafts);
    setSaveNotice(
      saved.persistedToDisk
        ? 'Local review packet saved on this device only (NOT submitted to any government office).'
        : 'Local review packet created in memory only (browser storage unavailable; NOT submitted).',
    );
  }

  function handleDelete(id) {
    setSavedDrafts(deleteReviewDraft(id));
    if (latestPacket?.id === id) {
      setLatestPacket(null);
    }
  }

  const detectedCategories = Array.from(
    new Set([...summaryRedaction.categories, ...actionRedaction.categories]),
  );

  return (
    <section className="serg-panel" aria-labelledby="serg-review-heading">
      <h2 id="serg-review-heading" className="serg-section-title">
        Education-Authority Source Review Workflow
      </h2>
      <p className="serg-lead">
        Prepare a structured, redacted review packet to flag stale reunification contacts,
        conflicting school vs district procedures, missing safeguarding rules, or withdrawn
        circulars. Drafts stay strictly inside your browser and are{' '}
        <strong>never transmitted or submitted automatically</strong>.
      </p>

      <div className="serg-callout serg-callout--warning" role="note">
        <strong>Strict privacy rule:</strong> Do not enter child names, school/student IDs,
        roll numbers, APAAR/UDISE child records, Aadhaar, or guardian phone numbers. Detected
        personal data is automatically redacted before saving locally.
      </div>

      <form className="serg-form" onSubmit={handleSubmit} noValidate>
        <div className="serg-form-grid">
          <div className="serg-field">
            <label htmlFor="serg-rev-procedure">Procedure record being reviewed</label>
            <select
              id="serg-rev-procedure"
              value={draft.procedureId}
              onChange={(e) => updateField('procedureId', e.target.value)}
              aria-invalid={Boolean(fieldErrors.procedureId)}
              aria-describedby={fieldErrors.procedureId ? 'serg-rev-procedure-err' : undefined}
            >
              <option value="">Select a procedure…</option>
              {procedures.map((proc) => (
                <option key={proc.id} value={proc.id}>
                  {proc.title}
                </option>
              ))}
            </select>
            {fieldErrors.procedureId && (
              <p id="serg-rev-procedure-err" className="serg-field-error" role="alert">
                {fieldErrors.procedureId}
              </p>
            )}
          </div>

          <div className="serg-field">
            <label htmlFor="serg-rev-role">Reviewer role</label>
            <select
              id="serg-rev-role"
              value={draft.reviewerRole}
              onChange={(e) => updateField('reviewerRole', e.target.value)}
              aria-invalid={Boolean(fieldErrors.reviewerRole)}
              aria-describedby={fieldErrors.reviewerRole ? 'serg-rev-role-err' : undefined}
            >
              {REVIEWER_ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {fieldErrors.reviewerRole && (
              <p id="serg-rev-role-err" className="serg-field-error" role="alert">
                {fieldErrors.reviewerRole}
              </p>
            )}
          </div>

          <div className="serg-field">
            <label htmlFor="serg-rev-finding">Review finding</label>
            <select
              id="serg-rev-finding"
              value={draft.finding}
              onChange={(e) => updateField('finding', e.target.value)}
              aria-invalid={Boolean(fieldErrors.finding)}
              aria-describedby={fieldErrors.finding ? 'serg-rev-finding-err' : undefined}
            >
              {FINDING_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {fieldErrors.finding && (
              <p id="serg-rev-finding-err" className="serg-field-error" role="alert">
                {fieldErrors.finding}
              </p>
            )}
          </div>

          <div className="serg-field">
            <label htmlFor="serg-rev-date">Observation / verification date (YYYY-MM-DD)</label>
            <input
              id="serg-rev-date"
              type="text"
              placeholder="2026-12-30"
              value={draft.observedDate}
              onChange={(e) => updateField('observedDate', e.target.value)}
              aria-invalid={Boolean(fieldErrors.observedDate)}
              aria-describedby={fieldErrors.observedDate ? 'serg-rev-date-err' : undefined}
            />
            {fieldErrors.observedDate && (
              <p id="serg-rev-date-err" className="serg-field-error" role="alert">
                {fieldErrors.observedDate}
              </p>
            )}
          </div>

          <div className="serg-field">
            <label htmlFor="serg-rev-ref">Official circular / memo reference (optional, masked)</label>
            <input
              id="serg-rev-ref"
              type="text"
              placeholder="e.g. DEO-2026-0412"
              value={draft.referenceCode}
              onChange={(e) => updateField('referenceCode', e.target.value)}
            />
            {maskedRefPreview && (
              <p className="serg-hint">
                Stored masked preview: <code>{maskedRefPreview}</code>
              </p>
            )}
          </div>

          <div className="serg-field">
            <label htmlFor="serg-rev-url">Official notice URL (optional, https://)</label>
            <input
              id="serg-rev-url"
              type="url"
              placeholder="https://www.ndma.gov.in/"
              value={draft.evidenceUrl}
              onChange={(e) => updateField('evidenceUrl', e.target.value)}
              aria-invalid={Boolean(fieldErrors.evidenceUrl)}
              aria-describedby={fieldErrors.evidenceUrl ? 'serg-rev-url-err' : undefined}
            />
            {fieldErrors.evidenceUrl && (
              <p id="serg-rev-url-err" className="serg-field-error" role="alert">
                {fieldErrors.evidenceUrl}
              </p>
            )}
          </div>
        </div>

        <div className="serg-field">
          <label htmlFor="serg-rev-summary">
            Review summary (stale contact, conflict, missing rule, or check result)
          </label>
          <textarea
            id="serg-rev-summary"
            rows={3}
            value={draft.summary}
            onChange={(e) => updateField('summary', e.target.value)}
            aria-invalid={Boolean(fieldErrors.summary)}
            aria-describedby={fieldErrors.summary ? 'serg-rev-summary-err' : undefined}
            placeholder="Describe the discrepancy or verification finding without personal child or guardian data…"
          />
          {fieldErrors.summary && (
            <p id="serg-rev-summary-err" className="serg-field-error" role="alert">
              {fieldErrors.summary}
            </p>
          )}
        </div>

        <div className="serg-field">
          <label htmlFor="serg-rev-action">Recommended education-authority update</label>
          <textarea
            id="serg-rev-action"
            rows={3}
            value={draft.proposedAction}
            onChange={(e) => updateField('proposedAction', e.target.value)}
            aria-invalid={Boolean(fieldErrors.proposedAction)}
            aria-describedby={fieldErrors.proposedAction ? 'serg-rev-action-err' : undefined}
            placeholder="State what circular, contact channel, or safeguarding step should be published or reconciled…"
          />
          {fieldErrors.proposedAction && (
            <p id="serg-rev-action-err" className="serg-field-error" role="alert">
              {fieldErrors.proposedAction}
            </p>
          )}
        </div>

        {detectedCategories.length > 0 && (
          <div className="serg-callout serg-callout--danger" role="status" aria-live="polite">
            <strong>Privacy redaction active:</strong> Removed detected{' '}
            {detectedCategories.join(', ')} before storage.
            {summaryRedaction.changed && (
              <p className="serg-redacted-preview">
                Sanitised summary preview: {summaryRedaction.redacted}
              </p>
            )}
            {actionRedaction.changed && (
              <p className="serg-redacted-preview">
                Sanitised action preview: {actionRedaction.redacted}
              </p>
            )}
          </div>
        )}

        <label className="serg-checkbox-row" htmlFor="serg-rev-confirm">
          <input
            id="serg-rev-confirm"
            type="checkbox"
            checked={draft.privacyConfirmed}
            onChange={(e) => updateField('privacyConfirmed', e.target.checked)}
            aria-invalid={Boolean(fieldErrors.privacyConfirmed)}
          />
          <span>
            I confirm this review contains no child names, school IDs, or guardian phone numbers,
            and I understand it creates a local draft only (not submitted to authorities).
          </span>
        </label>
        {fieldErrors.privacyConfirmed && (
          <p className="serg-field-error" role="alert">
            {fieldErrors.privacyConfirmed}
          </p>
        )}

        <div className="serg-actions-row">
          <button type="submit" className="serg-btn serg-btn--primary">
            Generate redacted local review draft
          </button>
        </div>

        {saveNotice && (
          <p className="serg-callout serg-callout--info" role="status" aria-live="polite">
            {saveNotice}
          </p>
        )}
      </form>

      {latestPacket && (
        <article className="serg-card serg-card--highlight" aria-label="Latest local review packet">
          <h3>Latest prepared review draft (NOT SUBMITTED)</h3>
          <p className="serg-meta-line">
            <span>State: {latestPacket.reviewState}</span>
            <span>Checksum: {latestPacket.checksum}</span>
            <span>Observed: {latestPacket.observedDate}</span>
            {latestPacket.referenceCodeMasked && (
              <span>Ref: {latestPacket.referenceCodeMasked}</span>
            )}
          </p>
          <p>
            <strong>Procedure:</strong> {latestPacket.procedureTitle} ({latestPacket.jurisdiction})
          </p>
          <p>
            <strong>Redacted summary:</strong> {latestPacket.summary}
          </p>
          <p>
            <strong>Recommended update:</strong> {latestPacket.proposedAction}
          </p>
        </article>
      )}

      <div className="serg-saved-list">
        <h3>Saved local review drafts ({savedDrafts.length})</h3>
        {savedDrafts.length === 0 ? (
          <p className="serg-muted">No local review drafts saved on this device.</p>
        ) : (
          <ul className="serg-list">
            {savedDrafts.map((item) => (
              <li key={item.id} className="serg-card">
                <div className="serg-card-head">
                  <strong>{item.procedureTitle}</strong>
                  <span className="serg-badge serg-badge--neutral">NOT SUBMITTED</span>
                </div>
                <p className="serg-meta-line">
                  <span>Role: {item.reviewerRole.replaceAll('_', ' ')}</span>
                  <span>Finding: {item.finding.replaceAll('_', ' ')}</span>
                  <span>Observed: {item.observedDate}</span>
                  <span>Checksum: {item.checksum}</span>
                </p>
                <p>{item.summary}</p>
                <div className="serg-actions-row">
                  <button
                    type="button"
                    className="serg-btn serg-btn--danger"
                    onClick={() => handleDelete(item.id)}
                  >
                    Delete draft
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="serg-callout serg-callout--info">
        <strong>Official authority hand-off (external sites):</strong> Verify or escalate directly
        through official portals rather than relying on local drafts:
        <ul className="serg-link-list">
          {authorityHandOffSources.map((src) => {
            const href = safeOfficialUrl(src.url);
            return href ? (
              <li key={src.id}>
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {src.title}
                </a>{' '}
                — {src.jurisdiction}
              </li>
            ) : null;
          })}
        </ul>
      </div>
    </section>
  );
}
