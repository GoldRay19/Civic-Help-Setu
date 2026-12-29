import { useState } from 'react';
import { CheckCircle2, ClipboardCopy, ShieldCheck } from 'lucide-react';
import { validateAdminDraftJson } from './engine.js';
import { DATA_STATUS_META } from './schema.js';

const SAMPLE_DRAFT = JSON.stringify(
  {
    id: 'src-sample-state-wcd',
    title: 'Sample State Child Protection Portal',
    authority: 'Dept. of Women & Child Development (Sample)',
    jurisdiction: 'Sample State',
    category: 'state_department',
    url: 'https://missionvatsalya.wcd.gov.in/',
    helpline: '1098',
    feeNote: 'Free statutory child protection service',
    effectiveDate: '2026-01-01',
    lastVerifiedDate: '2026-12-29',
    dataStatus: 'verified',
    sourceType: 'State Department Portal',
    summary: 'Verified HTTPS .gov.in portal example for PR-based catalog updates.',
    caveat: 'No live bench occupancy feed connected.',
  },
  null,
  2
);

/**
 * Local-only Administrator Maintenance Panel (#7290).
 * Inspects source freshness counts and validates PR-ready JSON source drafts
 * without mutating any backend or live dataset.
 */
export default function AdminMaintenancePanel({ audit }) {
  const [draftText, setDraftText] = useState(SAMPLE_DRAFT);
  const [validationResult, setValidationResult] = useState(null);
  const [copyStatus, setCopyStatus] = useState('');

  const { counts, referenceDate } = audit;

  const handleValidate = (event) => {
    event.preventDefault();
    setCopyStatus('');
    setValidationResult(validateAdminDraftJson(draftText));
  };

  const handleCopySanitized = async () => {
    if (!validationResult?.ok || !validationResult.sanitized) return;
    try {
      const json = JSON.stringify(validationResult.sanitized, null, 2);
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(json);
        setCopyStatus('Copied sanitized PR-ready JSON snippet.');
      } else {
        setCopyStatus('Clipboard unavailable; copy manually from the preview box below.');
      }
    } catch {
      setCopyStatus('Clipboard unavailable; copy manually from the preview box below.');
    }
  };

  return (
    <section aria-labelledby="cp-admin-heading">
      <div className="cp-admin-notice" role="note">
        <ShieldCheck size={18} aria-hidden="true" />
        <span>
          <strong>Local-only maintainer workspace:</strong> Validates proposed official source records right in your browser and outputs sanitized PR-ready JSON. It never writes to a server or modifies live records.
        </span>
      </div>

      <h2 id="cp-admin-heading" className="cp-section-title">
        Catalog freshness audit (reference date: {referenceDate})
      </h2>

      <div className="cp-metric-grid" aria-label="Source freshness metrics">
        <div className="cp-metric-card"><span>Total records</span><strong>{counts.total}</strong></div>
        <div className="cp-metric-card"><span>Verified</span><strong>{counts.verified}</strong></div>
        <div className="cp-metric-card"><span>Stale (&gt;180d)</span><strong>{counts.stale}</strong></div>
        <div className="cp-metric-card"><span>Auto-promoted stale</span><strong>{counts.autoPromotedStale}</strong></div>
        <div className="cp-metric-card"><span>Conflicting</span><strong>{counts.conflicting}</strong></div>
        <div className="cp-metric-card"><span>Expired / Merged</span><strong>{counts.expired}</strong></div>
        <div className="cp-metric-card"><span>Unavailable</span><strong>{counts.unavailable}</strong></div>
        <div className="cp-metric-card"><span>Missing / No live API</span><strong>{counts.missing}</strong></div>
        <div className="cp-metric-card"><span>Rejected URLs</span><strong>{counts.rejectedUrls}</strong></div>
      </div>

      <h3 className="cp-subheading">Validate a proposed official source record (PR draft)</h3>
      <form className="cp-admin-form" onSubmit={handleValidate} noValidate>
        <div className="cp-field">
          <label htmlFor="cp-admin-json">Source record JSON (child-identifying keys &amp; non-.gov.in/.nic.in URLs are blocked)</label>
          <textarea
            id="cp-admin-json"
            rows={14}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            spellCheck={false}
          />
        </div>
        <div className="cp-actions-row">
          <button type="submit" className="cp-btn cp-btn--primary">Validate &amp; Sanitize Draft</button>
          <button
            type="button"
            className="cp-btn cp-btn--secondary"
            onClick={() => {
              setDraftText(SAMPLE_DRAFT);
              setValidationResult(null);
              setCopyStatus('');
            }}
          >
            Load Sample Draft
          </button>
        </div>
      </form>

      {validationResult && !validationResult.ok && (
        <div className="cp-feedback cp-feedback--error" role="alert" aria-live="assertive">
          <div>
            <strong>Draft rejected ({validationResult.errors.length} issue{validationResult.errors.length === 1 ? '' : 's'}):</strong>
            <ul className="cp-bullet-list">
              {validationResult.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {validationResult?.ok && (
        <div className="cp-feedback cp-feedback--success" role="status" aria-live="polite">
          <div>
            <p className="cp-feedback__title">
              <CheckCircle2 size={16} aria-hidden="true" /> Valid PR-ready record — effective status:{' '}
              <strong>[{(DATA_STATUS_META[validationResult.effectiveStatus] || DATA_STATUS_META.missing).label}]</strong>
            </p>
            <pre className="cp-code-preview">{JSON.stringify(validationResult.sanitized, null, 2)}</pre>
            <div className="cp-actions-row">
              <button type="button" className="cp-btn cp-btn--secondary" onClick={handleCopySanitized}>
                <ClipboardCopy size={15} aria-hidden="true" /> Copy Sanitized JSON
              </button>
              {copyStatus && <span className="cp-muted">{copyStatus}</span>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
