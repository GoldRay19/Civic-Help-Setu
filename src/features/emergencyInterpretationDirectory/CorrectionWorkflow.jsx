import { useMemo, useState } from 'react';
import {
  CORRECTION_FIELDS,
  DIRECTORY_META,
  LANGUAGE_CATALOG,
  OFFICIAL_SOURCES,
} from './catalog.js';
import { buildCorrectionPacket } from './engine.js';
import {
  detectSensitiveRedactions,
  maskReferenceId,
  safeOfficialUrl,
} from './privacy.js';
import { validateCorrectionDraft } from './schema.js';
import {
  clearCorrectionDrafts,
  deleteCorrectionDraft,
  loadCorrectionDrafts,
  saveCorrectionDraft,
} from './storage.js';

const INITIAL_DRAFT = {
  deskId: '',
  submitterRole: 'citizen_reviewer',
  section: 'interpretation',
  languageCode: 'und',
  observedDate: DIRECTORY_META.referenceDate,
  referenceId: '',
  currentIssue: '',
  proposedCorrection: '',
  evidenceUrl: '',
  privacyConfirmed: false,
};

export default function CorrectionWorkflow({
  desks = [],
  prefillDeskId = '',
  onSelectDesk = null,
}) {
  const [draft, setDraft] = useState(() => ({
    ...INITIAL_DRAFT,
    deskId: prefillDeskId || desks[0]?.id || '',
  }));
  const [activePrefill, setActivePrefill] = useState(prefillDeskId);
  const [fieldErrors, setFieldErrors] = useState({});
  const [savedDrafts, setSavedDrafts] = useState(() => loadCorrectionDrafts());
  const [feedback, setFeedback] = useState('');
  const [lastPacket, setLastPacket] = useState(null);
  const [copiedId, setCopiedId] = useState('');

  if (prefillDeskId && prefillDeskId !== activePrefill) {
    setActivePrefill(prefillDeskId);
    setDraft((prev) => ({ ...prev, deskId: prefillDeskId }));
  }

  const selectedDesk = useMemo(
    () => desks.find((d) => d.id === draft.deskId) || null,
    [desks, draft.deskId],
  );

  const issueRedaction = useMemo(
    () => detectSensitiveRedactions(draft.currentIssue),
    [draft.currentIssue],
  );
  const correctionRedaction = useMemo(
    () => detectSensitiveRedactions(draft.proposedCorrection),
    [draft.proposedCorrection],
  );
  const redactionTriggered = issueRedaction.changed || correctionRedaction.changed;
  const maskedRefPreview = useMemo(
    () => maskReferenceId(draft.referenceId),
    [draft.referenceId],
  );

  function updateField(name, value) {
    setDraft((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    if (feedback) setFeedback('');
    if (name === 'deskId' && typeof onSelectDesk === 'function') {
      onSelectDesk(value);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const validation = validateCorrectionDraft(draft);
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setFeedback('Please fix the highlighted fields before preparing the local draft.');
      return;
    }

    const packet = buildCorrectionPacket(draft, selectedDesk, OFFICIAL_SOURCES);
    const saved = saveCorrectionDraft({
      ...packet,
      id: `eid-corr-${Date.now()}`,
      createdAt: new Date().toISOString(),
    });
    setSavedDrafts(saved.drafts);
    setLastPacket(packet);
    setFieldErrors({});
    setFeedback(
      saved.persistedToDisk
        ? 'Redacted correction draft saved locally in your browser. It has NOT been submitted to any government portal.'
        : 'Redacted correction draft saved in session memory (browser storage unavailable). It has NOT been submitted.',
    );
  }

  function handleCopyJson(packet, id = 'latest') {
    const text = JSON.stringify(packet, null, 2);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => setCopiedId(id)).catch(() => setCopiedId(''));
    } else {
      setCopiedId(id);
    }
  }

  function handleDelete(id) {
    setSavedDrafts(deleteCorrectionDraft(id));
    setFeedback('Removed local correction draft.');
  }

  function handleClearAll() {
    clearCorrectionDrafts();
    setSavedDrafts([]);
    setLastPacket(null);
    setFeedback('Cleared all local correction drafts from this browser.');
  }

  return (
    <div className="eid-panel" aria-labelledby="eid-corr-heading">
      <div className="eid-callout eid-callout--info" role="note">
        <strong>Local-only correction workflow (not submitted):</strong>{' '}
        Prepare a privacy-redacted correction draft for outdated language coverage,
        missing text alternatives, or conflicting contact numbers. Civic Help Setu
        does <strong>not</strong> verify roles or transmit submissions to any
        government server. Hand off verified notes through official State EOC pages
        or{' '}
        <a
          href={safeOfficialUrl('https://pgportal.gov.in/')}
          target="_blank"
          rel="noopener noreferrer"
        >
          CPGRAMS (pgportal.gov.in)
        </a>
        .
      </div>

      <h2 id="eid-corr-heading" className="eid-section-title">
        Flag outdated or conflicting help desk details
      </h2>
      <p className="eid-lead">
        Personal phone numbers, emails, Aadhaar/PAN IDs, card IDs, OTPs, and ticket
        reference codes are automatically redacted before saving locally.
      </p>

      <form className="eid-form" onSubmit={handleSubmit} noValidate>
        <div className="eid-form-grid">
          <div className="eid-field">
            <label htmlFor="eid-corr-desk">Help desk or control room record</label>
            <select
              id="eid-corr-desk"
              value={draft.deskId}
              onChange={(e) => updateField('deskId', e.target.value)}
              aria-invalid={Boolean(fieldErrors.deskId)}
              aria-describedby={fieldErrors.deskId ? 'eid-err-desk' : undefined}
            >
              <option value="">Select a record</option>
              {desks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.noticeVersion})
                </option>
              ))}
            </select>
            {fieldErrors.deskId && (
              <p id="eid-err-desk" className="eid-field-error" role="alert">
                {fieldErrors.deskId}
              </p>
            )}
          </div>

          <div className="eid-field">
            <label htmlFor="eid-corr-role">Your role</label>
            <select
              id="eid-corr-role"
              value={draft.submitterRole}
              onChange={(e) => updateField('submitterRole', e.target.value)}
              aria-invalid={Boolean(fieldErrors.submitterRole)}
              aria-describedby={fieldErrors.submitterRole ? 'eid-err-role' : undefined}
            >
              <option value="citizen_reviewer">Citizen / community reviewer</option>
              <option value="interpreter_coordinator">Interpreter / accessibility coordinator</option>
              <option value="local_official">Authorized control-room / department official</option>
            </select>
            {fieldErrors.submitterRole && (
              <p id="eid-err-role" className="eid-field-error" role="alert">
                {fieldErrors.submitterRole}
              </p>
            )}
          </div>

          <div className="eid-field">
            <label htmlFor="eid-corr-section">What needs updating?</label>
            <select
              id="eid-corr-section"
              value={draft.section}
              onChange={(e) => updateField('section', e.target.value)}
              aria-invalid={Boolean(fieldErrors.section)}
              aria-describedby={fieldErrors.section ? 'eid-err-section' : undefined}
            >
              {CORRECTION_FIELDS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            {fieldErrors.section && (
              <p id="eid-err-section" className="eid-field-error" role="alert">
                {fieldErrors.section}
              </p>
            )}
          </div>

          <div className="eid-field">
            <label htmlFor="eid-corr-lang">Language affected (optional)</label>
            <select
              id="eid-corr-lang"
              value={draft.languageCode}
              onChange={(e) => updateField('languageCode', e.target.value)}
            >
              {LANGUAGE_CATALOG.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.nativeName})
                </option>
              ))}
            </select>
          </div>

          <div className="eid-field">
            <label htmlFor="eid-corr-date">Observation / notice date</label>
            <input
              id="eid-corr-date"
              type="text"
              placeholder="YYYY-MM-DD"
              value={draft.observedDate}
              onChange={(e) => updateField('observedDate', e.target.value)}
              aria-invalid={Boolean(fieldErrors.observedDate)}
              aria-describedby={fieldErrors.observedDate ? 'eid-err-date' : undefined}
            />
            {fieldErrors.observedDate && (
              <p id="eid-err-date" className="eid-field-error" role="alert">
                {fieldErrors.observedDate}
              </p>
            )}
          </div>

          <div className="eid-field">
            <label htmlFor="eid-corr-ref">Circular / notice reference (masked locally)</label>
            <input
              id="eid-corr-ref"
              type="text"
              placeholder="e.g. SEOC-2026-4412"
              value={draft.referenceId}
              onChange={(e) => updateField('referenceId', e.target.value)}
            />
            {maskedRefPreview && (
              <small className="eid-muted">Stored preview: {maskedRefPreview}</small>
            )}
          </div>
        </div>

        <div className="eid-field">
          <label htmlFor="eid-corr-issue">What is outdated, unconfirmed, or conflicting?</label>
          <textarea
            id="eid-corr-issue"
            rows={3}
            placeholder="Describe the discrepancy without naming callers or sharing private phone numbers."
            value={draft.currentIssue}
            onChange={(e) => updateField('currentIssue', e.target.value)}
            aria-invalid={Boolean(fieldErrors.currentIssue)}
            aria-describedby={fieldErrors.currentIssue ? 'eid-err-issue' : undefined}
          />
          {fieldErrors.currentIssue && (
            <p id="eid-err-issue" className="eid-field-error" role="alert">
              {fieldErrors.currentIssue}
            </p>
          )}
        </div>

        <div className="eid-field">
          <label htmlFor="eid-corr-proposed">Proposed correction or verification request</label>
          <textarea
            id="eid-corr-proposed"
            rows={3}
            placeholder="State the official detail to verify or link the updated government circular."
            value={draft.proposedCorrection}
            onChange={(e) => updateField('proposedCorrection', e.target.value)}
            aria-invalid={Boolean(fieldErrors.proposedCorrection)}
            aria-describedby={fieldErrors.proposedCorrection ? 'eid-err-proposed' : undefined}
          />
          {fieldErrors.proposedCorrection && (
            <p id="eid-err-proposed" className="eid-field-error" role="alert">
              {fieldErrors.proposedCorrection}
            </p>
          )}
        </div>

        <div className="eid-field">
          <label htmlFor="eid-corr-url">Official notice URL (optional, query params stripped)</label>
          <input
            id="eid-corr-url"
            type="url"
            placeholder="https://112.gov.in/"
            value={draft.evidenceUrl}
            onChange={(e) => updateField('evidenceUrl', e.target.value)}
            aria-invalid={Boolean(fieldErrors.evidenceUrl)}
            aria-describedby={fieldErrors.evidenceUrl ? 'eid-err-url' : undefined}
          />
          {fieldErrors.evidenceUrl && (
            <p id="eid-err-url" className="eid-field-error" role="alert">
              {fieldErrors.evidenceUrl}
            </p>
          )}
        </div>

        {redactionTriggered && (
          <div className="eid-callout eid-callout--warning" role="status" aria-live="polite">
            <strong>Sensitive data auto-redacted for preview:</strong>{' '}
            Personal contact details, IDs, OTPs, or reference codes were masked.
            {issueRedaction.changed && (
              <p className="eid-meta">Issue preview: {issueRedaction.redacted}</p>
            )}
            {correctionRedaction.changed && (
              <p className="eid-meta">Correction preview: {correctionRedaction.redacted}</p>
            )}
          </div>
        )}

        <div className="eid-check-group">
          <label className="eid-checkbox-label" htmlFor="eid-corr-privacy">
            <input
              id="eid-corr-privacy"
              type="checkbox"
              checked={draft.privacyConfirmed}
              onChange={(e) => updateField('privacyConfirmed', e.target.checked)}
              aria-invalid={Boolean(fieldErrors.privacyConfirmed)}
              aria-describedby={fieldErrors.privacyConfirmed ? 'eid-err-privacy' : undefined}
            />
            <span>
              I confirm this draft contains no caller names, personal phone numbers,
              Aadhaar/PAN IDs, medical details, or live emergency requests.
            </span>
          </label>
          {fieldErrors.privacyConfirmed && (
            <p id="eid-err-privacy" className="eid-field-error" role="alert">
              {fieldErrors.privacyConfirmed}
            </p>
          )}
        </div>

        <div className="eid-actions-row">
          <button type="submit" className="eid-btn eid-btn--primary">
            Prepare redacted local draft
          </button>
          {savedDrafts.length > 0 && (
            <button type="button" className="eid-btn" onClick={handleClearAll}>
              Clear all local drafts
            </button>
          )}
        </div>

        {feedback && (
          <p className="eid-callout eid-callout--info" role="status" aria-live="polite">
            {feedback}
          </p>
        )}
      </form>

      {lastPacket && (
        <div className="eid-packet-box">
          <h3>Latest redacted packet (checksum: {lastPacket.checksum})</h3>
          <pre className="eid-pre">{JSON.stringify(lastPacket, null, 2)}</pre>
          <button
            type="button"
            className="eid-btn"
            onClick={() => handleCopyJson(lastPacket, 'latest')}
          >
            {copiedId === 'latest' ? 'Copied JSON' : 'Copy packet JSON'}
          </button>
        </div>
      )}

      <div className="eid-saved-drafts">
        <h3>Saved local drafts ({savedDrafts.length})</h3>
        {savedDrafts.length === 0 ? (
          <p className="eid-muted">No correction drafts saved on this device.</p>
        ) : (
          <ul className="eid-draft-list">
            {savedDrafts.map((item) => (
              <li key={item.id} className="eid-draft-item">
                <div>
                  <strong>{item.deskName || item.deskId}</strong>
                  <p className="eid-meta">
                    Field: {item.section} · Status: {item.submissionState} · Checksum: {item.checksum}
                    {item.referenceIdMasked ? ` · Ref: ${item.referenceIdMasked}` : ''}
                  </p>
                  <p className="eid-draft-text">{item.currentIssue}</p>
                </div>
                <div className="eid-actions-row">
                  <button
                    type="button"
                    className="eid-link-btn"
                    onClick={() => handleCopyJson(item, item.id)}
                  >
                    {copiedId === item.id ? 'Copied' : 'Copy JSON'}
                  </button>
                  <button
                    type="button"
                    className="eid-link-btn"
                    onClick={() => handleDelete(item.id)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
