import { useMemo, useState } from 'react';
import {
  CORRECTION_FIELDS,
  DIRECTORY_META,
  OFFICIAL_SOURCES,
} from './catalog.js';
import { buildCorrectionPacket, resolveAuthority } from './engine.js';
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
  submitterRole: 'citizen',
  section: 'supported_languages',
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

  const authority = useMemo(
    () =>
      resolveAuthority({
        stateId: selectedDesk?.stateId || 'national',
        sources: OFFICIAL_SOURCES,
      }),
    [selectedDesk],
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

    const packet = buildCorrectionPacket(draft, selectedDesk);
    const saved = saveCorrectionDraft({
      ...packet,
      id: `ehmd-${Date.now()}`,
      createdAt: new Date().toISOString(),
    });
    setSavedDrafts(saved.drafts);
    setLastPacket(packet);
    setFieldErrors({});
    setFeedback(
      saved.persistedToDisk
        ? 'Redacted correction draft saved locally in your browser. It has NOT been submitted to any government portal.'
        : 'Redacted correction draft kept in memory for this session only. It has NOT been submitted to any government portal.',
    );
  }

  async function handleCopyJson(packet, id = 'latest') {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(JSON.stringify(packet, null, 2));
        setCopiedId(id);
        setTimeout(() => setCopiedId(''), 2500);
      }
    } catch {
      setFeedback('Copy unavailable in this browser context. Select the JSON text manually.');
    }
  }

  function handleDelete(id) {
    setSavedDrafts(deleteCorrectionDraft(id));
  }

  function handleClearAll() {
    clearCorrectionDrafts();
    setSavedDrafts([]);
    setLastPacket(null);
    setFeedback('All local correction drafts were cleared from this browser.');
  }

  return (
    <div className="ehmd-panel">
      <h2 className="ehmd-section-title">Privacy-safe correction workflow (local only)</h2>
      <p className="ehmd-lead">
        Flag outdated language coverage, unconfirmed interpretation claims, missing text
        alternatives, or conflicting contact details. This tool masks personal data before
        saving locally — it does <strong>not</strong> transmit submissions to any server.
      </p>

      <div className="ehmd-callout ehmd-callout--warning" role="note">
        <strong>Do not enter personal details.</strong> Never type caller names, private mobile
        numbers, Aadhaar/PAN/UDID numbers, OTPs, or emergency case descriptions. Automatic
        redaction masks common phone, email, ID, and reference-code patterns before local storage.
      </div>

      <form className="ehmd-form" onSubmit={handleSubmit} noValidate>
        <div className="ehmd-form-grid">
          <div className="ehmd-field">
            <label htmlFor="ehmd-corr-desk">Help desk or control room record</label>
            <select
              id="ehmd-corr-desk"
              value={draft.deskId}
              aria-invalid={fieldErrors.deskId ? 'true' : undefined}
              aria-describedby={fieldErrors.deskId ? 'ehmd-err-desk' : undefined}
              onChange={(e) => updateField('deskId', e.target.value)}
            >
              <option value="">Select a record...</option>
              {desks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            {fieldErrors.deskId && (
              <p id="ehmd-err-desk" className="ehmd-field-error">
                {fieldErrors.deskId}
              </p>
            )}
          </div>

          <div className="ehmd-field">
            <label htmlFor="ehmd-corr-role">Your role</label>
            <select
              id="ehmd-corr-role"
              value={draft.submitterRole}
              aria-invalid={fieldErrors.submitterRole ? 'true' : undefined}
              aria-describedby={fieldErrors.submitterRole ? 'ehmd-err-role' : undefined}
              onChange={(e) => updateField('submitterRole', e.target.value)}
            >
              <option value="citizen">Citizen / service user</option>
              <option value="community_volunteer">Community volunteer / interpreter</option>
              <option value="accessibility_advocate">Accessibility advocate</option>
              <option value="local_official">Government / control room official</option>
            </select>
            {fieldErrors.submitterRole && (
              <p id="ehmd-err-role" className="ehmd-field-error">
                {fieldErrors.submitterRole}
              </p>
            )}
          </div>

          <div className="ehmd-field">
            <label htmlFor="ehmd-corr-section">What needs correction</label>
            <select
              id="ehmd-corr-section"
              value={draft.section}
              aria-invalid={fieldErrors.section ? 'true' : undefined}
              aria-describedby={fieldErrors.section ? 'ehmd-err-section' : undefined}
              onChange={(e) => updateField('section', e.target.value)}
            >
              {CORRECTION_FIELDS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            {fieldErrors.section && (
              <p id="ehmd-err-section" className="ehmd-field-error">
                {fieldErrors.section}
              </p>
            )}
          </div>

          <div className="ehmd-field">
            <label htmlFor="ehmd-corr-date">Observed date (YYYY-MM-DD)</label>
            <input
              id="ehmd-corr-date"
              type="date"
              value={draft.observedDate}
              aria-invalid={fieldErrors.observedDate ? 'true' : undefined}
              aria-describedby={fieldErrors.observedDate ? 'ehmd-err-date' : undefined}
              onChange={(e) => updateField('observedDate', e.target.value)}
            />
            {fieldErrors.observedDate && (
              <p id="ehmd-err-date" className="ehmd-field-error">
                {fieldErrors.observedDate}
              </p>
            )}
          </div>
        </div>

        <div className="ehmd-form-grid">
          <div className="ehmd-field">
            <label htmlFor="ehmd-corr-ref">
              Local notice / circular reference (optional, masked)
            </label>
            <input
              id="ehmd-corr-ref"
              type="text"
              value={draft.referenceId}
              placeholder="e.g. DEOC-2026-4412"
              onChange={(e) => updateField('referenceId', e.target.value)}
            />
            {maskedRefPreview && (
              <p className="ehmd-hint">
                Stored masked preview: <code>{maskedRefPreview}</code>
              </p>
            )}
          </div>

          <div className="ehmd-field">
            <label htmlFor="ehmd-corr-url">Official source URL (optional)</label>
            <input
              id="ehmd-corr-url"
              type="url"
              value={draft.evidenceUrl}
              placeholder="https://112.gov.in/"
              aria-invalid={fieldErrors.evidenceUrl ? 'true' : undefined}
              aria-describedby={fieldErrors.evidenceUrl ? 'ehmd-err-url' : undefined}
              onChange={(e) => updateField('evidenceUrl', e.target.value)}
            />
            {fieldErrors.evidenceUrl && (
              <p id="ehmd-err-url" className="ehmd-field-error">
                {fieldErrors.evidenceUrl}
              </p>
            )}
          </div>
        </div>

        <div className="ehmd-field">
          <label htmlFor="ehmd-corr-issue">What is outdated, unconfirmed, or conflicting?</label>
          <textarea
            id="ehmd-corr-issue"
            rows={3}
            value={draft.currentIssue}
            placeholder="Describe which language, text alternative, shift window, or source link is outdated or conflicting..."
            aria-invalid={fieldErrors.currentIssue ? 'true' : undefined}
            aria-describedby={fieldErrors.currentIssue ? 'ehmd-err-issue' : undefined}
            onChange={(e) => updateField('currentIssue', e.target.value)}
          />
          {fieldErrors.currentIssue && (
            <p id="ehmd-err-issue" className="ehmd-field-error">
              {fieldErrors.currentIssue}
            </p>
          )}
        </div>

        <div className="ehmd-field">
          <label htmlFor="ehmd-corr-proposed">Proposed correction or verification note</label>
          <textarea
            id="ehmd-corr-proposed"
            rows={3}
            value={draft.proposedCorrection}
            placeholder="State the verified update and what official notice supports it (without personal contacts)..."
            aria-invalid={fieldErrors.proposedCorrection ? 'true' : undefined}
            aria-describedby={fieldErrors.proposedCorrection ? 'ehmd-err-proposed' : undefined}
            onChange={(e) => updateField('proposedCorrection', e.target.value)}
          />
          {fieldErrors.proposedCorrection && (
            <p id="ehmd-err-proposed" className="ehmd-field-error">
              {fieldErrors.proposedCorrection}
            </p>
          )}
        </div>

        {redactionTriggered && (
          <div className="ehmd-callout ehmd-callout--info" role="status" aria-live="polite">
            <strong>Privacy redaction active:</strong> Sensitive text was masked before preview or
            local saving.
            {issueRedaction.changed && (
              <p className="ehmd-redaction-preview">
                Issue preview: <code>{issueRedaction.redacted}</code>
              </p>
            )}
            {correctionRedaction.changed && (
              <p className="ehmd-redaction-preview">
                Correction preview: <code>{correctionRedaction.redacted}</code>
              </p>
            )}
          </div>
        )}

        <label className="ehmd-checkbox-row" htmlFor="ehmd-corr-privacy">
          <input
            id="ehmd-corr-privacy"
            type="checkbox"
            checked={draft.privacyConfirmed}
            aria-invalid={fieldErrors.privacyConfirmed ? 'true' : undefined}
            aria-describedby={fieldErrors.privacyConfirmed ? 'ehmd-err-privacy' : undefined}
            onChange={(e) => updateField('privacyConfirmed', e.target.checked)}
          />
          <span>
            I confirm this draft contains no caller names, personal phone numbers, Aadhaar/PAN/UDID
            numbers, or private emergency case notes.
          </span>
        </label>
        {fieldErrors.privacyConfirmed && (
          <p id="ehmd-err-privacy" className="ehmd-field-error">
            {fieldErrors.privacyConfirmed}
          </p>
        )}

        <div className="ehmd-actions">
          <button type="submit" className="ehmd-btn ehmd-btn--primary">
            Generate redacted local draft
          </button>
          <button
            type="button"
            className="ehmd-btn ehmd-btn--secondary"
            onClick={() => {
              setDraft({ ...INITIAL_DRAFT, deskId: selectedDesk?.id || desks[0]?.id || '' });
              setFieldErrors({});
              setFeedback('');
            }}
          >
            Reset form
          </button>
        </div>

        {feedback && (
          <p className="ehmd-feedback" role="status" aria-live="polite">
            {feedback}
          </p>
        )}
      </form>

      {lastPacket && (
        <section className="ehmd-packet-card" aria-label="Latest prepared correction draft">
          <h3>Latest prepared draft (NOT SUBMITTED)</h3>
          <p className="ehmd-small">
            Checksum: <code>{lastPacket.checksum}</code> · State:{' '}
            <code>{lastPacket.submissionState}</code>
          </p>
          <pre className="ehmd-code-block">{JSON.stringify(lastPacket, null, 2)}</pre>
          <div className="ehmd-actions">
            <button
              type="button"
              className="ehmd-btn ehmd-btn--secondary"
              onClick={() => handleCopyJson(lastPacket, 'latest')}
            >
              {copiedId === 'latest' ? 'Copied JSON' : 'Copy redacted JSON'}
            </button>
          </div>
        </section>
      )}

      <section className="ehmd-authority-card" aria-label="Official handoff portals">
        <h3>Where to verify or submit officially ({authority.name})</h3>
        <p className="ehmd-small">
          Update owner: <strong>{authority.updateOwner}</strong>
        </p>
        <ul>
          {authority.primaryPortal && (
            <li>
              Primary portal:{' '}
              <a
                href={safeOfficialUrl(authority.primaryPortal.url)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {authority.primaryPortal.title}
              </a>
            </li>
          )}
          {authority.grievancePortal && (
            <li>
              Written non-emergency grievance / directory correction:{' '}
              <a
                href={safeOfficialUrl(authority.grievancePortal.url)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {authority.grievancePortal.title}
              </a>
            </li>
          )}
        </ul>
      </section>

      <section className="ehmd-saved-drafts" aria-label="Saved local drafts">
        <div className="ehmd-toolbar-row">
          <h3>Saved local drafts ({savedDrafts.length})</h3>
          {savedDrafts.length > 0 && (
            <button
              type="button"
              className="ehmd-btn ehmd-btn--ghost"
              onClick={handleClearAll}
            >
              Clear all drafts
            </button>
          )}
        </div>
        {savedDrafts.length === 0 ? (
          <p className="ehmd-small">No local correction drafts saved in this browser yet.</p>
        ) : (
          <ul className="ehmd-draft-list">
            {savedDrafts.map((item) => (
              <li key={item.id} className="ehmd-draft-item">
                <p className="ehmd-small">
                  <strong>{item.deskName || item.deskId}</strong> · {item.section} ·{' '}
                  {item.observedDate} · Checksum <code>{item.checksum}</code>
                </p>
                <p className="ehmd-small">{item.currentIssue}</p>
                <p className="ehmd-meta">
                  Status: {item.submissionState}
                  {item.referenceIdMasked ? ` · Ref: ${item.referenceIdMasked}` : ''}
                </p>
                <div className="ehmd-actions">
                  <button
                    type="button"
                    className="ehmd-btn ehmd-btn--secondary"
                    onClick={() => handleCopyJson(item, item.id)}
                  >
                    {copiedId === item.id ? 'Copied' : 'Copy JSON'}
                  </button>
                  <button
                    type="button"
                    className="ehmd-btn ehmd-btn--ghost"
                    onClick={() => handleDelete(item.id)}
                  >
                    Delete draft
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
