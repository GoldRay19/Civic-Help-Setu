/**
 * @file ChecklistExport.jsx
 * @description Editable structured summary, mandatory user review gate, source-context
 * preservation, account-less consent-gated draft saving/export/restore, and explicit
 * external submission warning for Government School Building Safety (#4290).
 */

import { useState } from 'react';
import { Copy, Download, Printer, Lock, Trash2, Upload, ExternalLink } from 'lucide-react';
import {
  buildEditableAuditSummary,
  detectSchoolSafetyPii,
  EXTERNAL_DESTINATION_NOTICE,
} from '../../../services/governmentSchoolBuildingSafetyService.js';
import { exportRedactedDraftJson } from '../../../services/governmentSchoolBuildingSafetyStorage.js';
import { safeHttpUrl } from '../../../utils/safeContent.js';

export default function ChecklistExport({
  draft,
  selectedSources = [],
  consentGranted = false,
  lastSavedAt = null,
  storageWarning = '',
  onToggleConsent,
  onSaveDraft,
  onClearDraft,
  onWithdrawConsent,
  onImportDraft,
  referenceDate = new Date(),
  onCopySummary,
  onDownloadChecklist,
  onShare,
}) {
  const generated = buildEditableAuditSummary({
    schoolAlias: draft?.schoolAlias,
    udiseCode: draft?.udiseCode,
    stateCode: draft?.stateCode,
    districtOrWard: draft?.districtOrWard,
    schoolType: draft?.schoolType,
    dimensions: draft?.dimensions,
    observations: draft?.observations,
    evidenceInventory: draft?.evidenceInventory,
    status: draft?.status,
    statusHistory: draft?.statusHistory,
    selectedSources,
    appeals: draft?.appeals,
    referenceDate,
  });

  const [draftOverride, setDraftOverride] = useState(null);
  const [reviewState, setReviewState] = useState({ base: generated.text, confirmed: false });
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');

  const editableText = draftOverride?.base === generated.text ? draftOverride.value : generated.text;
  const reviewConfirmed = reviewState.base === generated.text && reviewState.confirmed;

  const piiCheck = detectSchoolSafetyPii(editableText);
  const canExport = reviewConfirmed && !piiCheck.hasSensitiveData && editableText.trim().length > 0;

  const ensureReady = () => {
    setActionError('');
    setActionMessage('');
    if (!reviewConfirmed) {
      setActionError('Please review the editable summary and check the review confirmation box first.');
      return false;
    }
    if (piiCheck.hasSensitiveData) {
      setActionError(
        `Summary contains sensitive details (${piiCheck.matches.map((m) => m.label).join(', ')}). Edit them out before copying or sharing.`
      );
      return false;
    }
    return true;
  };

  const handleCopy = async () => {
    if (!ensureReady()) return;
    if (onCopySummary) {
      onCopySummary(editableText);
      setActionMessage('Reviewed summary copied via callback.');
      return;
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(editableText);
      }
      setActionMessage('Reviewed summary copied to clipboard.');
    } catch {
      setActionError('Clipboard unavailable; select and copy from the editable summary box directly.');
    }
  };

  const handleDownloadText = () => {
    if (!ensureReady()) return;
    if (onDownloadChecklist) {
      onDownloadChecklist({ summary: editableText, generatedAt: generated.generatedAt });
      setActionMessage('Reviewed summary prepared for download.');
      return;
    }
    try {
      const blob = new Blob([editableText], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'school-building-safety-audit-summary.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setActionMessage('Summary downloaded (.txt) with full source context.');
    } catch {
      setActionError('Download failed in this browser. Copy the reviewed text directly.');
    }
  };

  const handleShareText = async () => {
    if (!ensureReady()) return;
    if (onShare) {
      onShare(editableText);
      setActionMessage('Reviewed summary handed off.');
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Government School Building Safety Audit Summary',
          text: editableText,
        });
        setActionMessage('Reviewed summary shared.');
        return;
      } catch {
        // Fallback to copy notice
      }
    }
    setActionMessage('Native share unavailable; use Copy Summary or Download (.txt) and paste into the official portal.');
  };

  const handleDownloadJson = () => {
    const json = exportRedactedDraftJson(draft);
    try {
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'school-safety-draft-backup.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setActionMessage('Redacted JSON checklist backup downloaded.');
    } catch {
      setActionError('Unable to download JSON backup in this environment.');
    }
  };

  const handleImportJson = async (event) => {
    const file = event.target?.files?.[0];
    if (!file) return;
    setActionError('');
    setActionMessage('');
    try {
      const text = await file.text();
      onImportDraft?.(text);
      setActionMessage('Checklist draft restored from JSON backup.');
    } catch (err) {
      setActionError(err?.message || 'Unable to import JSON backup.');
    } finally {
      event.target.value = '';
    }
  };

  return (
    <div className="gsbs-grid--wide">
      {/* Editable Summary + Review Gate */}
      <div className="gsbs-card">
        <h3 style={{ marginTop: 0 }}>Editable Structured Audit Summary</h3>
        <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
          Includes issue categories, dates, sanitized evidence inventory, user-entered chronology, and preserved official source references. You must review and edit out any personal details before copying, downloading, or sharing.
        </p>

        <div className="gsbs-field">
          <label className="gsbs-label" htmlFor="gsbs-editable-summary">
            Review &amp; edit summary before export
          </label>
          <textarea
            id="gsbs-editable-summary"
            rows={14}
            className="gsbs-textarea gsbs-textarea--mono"
            value={editableText}
            onChange={(e) => {
              setDraftOverride({ base: generated.text, value: e.target.value });
              setReviewState({ base: generated.text, confirmed: false });
            }}
          />
        </div>

        <button
          type="button"
          className="gsbs-btn"
          style={{ marginTop: '0.5rem' }}
          onClick={() => {
            setDraftOverride(null);
            setReviewState({ base: generated.text, confirmed: false });
          }}
        >
          Regenerate from current checklist
        </button>

        {piiCheck.hasSensitiveData && (
          <p className="gsbs-banner gsbs-banner--danger" role="alert" style={{ marginTop: '0.6rem' }}>
            Sensitive details detected ({piiCheck.matches.map((m) => m.label).join(', ')}). Remove them before exporting.
          </p>
        )}

        <label className="gsbs-check-row" htmlFor="gsbs-review-confirm" style={{ marginTop: '0.65rem' }}>
          <input
            id="gsbs-review-confirm"
            type="checkbox"
            checked={reviewConfirmed}
            onChange={(e) => setReviewState({ base: generated.text, confirmed: e.target.checked })}
          />
          <span>
            I have reviewed and edited this summary and confirmed it contains no personal details, student names, or unverified accusations.
          </span>
        </label>

        <div className="gsbs-actions" style={{ marginTop: '0.75rem' }}>
          <button
            type="button"
            className="gsbs-btn gsbs-btn--primary"
            disabled={!canExport}
            onClick={handleCopy}
          >
            <Copy size={14} aria-hidden="true" /> Copy reviewed summary
          </button>
          <button
            type="button"
            className="gsbs-btn"
            disabled={!canExport}
            onClick={handleDownloadText}
          >
            <Download size={14} aria-hidden="true" /> Download summary (.txt)
          </button>
          <button
            type="button"
            className="gsbs-btn"
            disabled={!canExport}
            onClick={handleShareText}
          >
            Share reviewed text
          </button>
          <button
            type="button"
            className="gsbs-btn gsbs-no-print"
            onClick={() => typeof window !== 'undefined' && window.print?.()}
          >
            <Printer size={14} aria-hidden="true" /> Print checklist
          </button>
        </div>

        {actionError && (
          <p className="gsbs-banner gsbs-banner--danger" role="alert" style={{ marginTop: '0.65rem' }}>
            {actionError}
          </p>
        )}
        {actionMessage && (
          <p className="gsbs-banner gsbs-banner--info" role="status" style={{ marginTop: '0.65rem' }}>
            {actionMessage}
          </p>
        )}
      </div>

      {/* Account-less Save / Backup & External Destination */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div className="gsbs-card">
          <h3 style={{ marginTop: 0 }}>
            <Lock size={16} aria-hidden="true" /> Save &amp; Export Without an Account
          </h3>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 0 }}>
            No account is required. Drafts stay strictly on this device under your current user scope (never raw files or personal IDs).
          </p>

          <label className="gsbs-check-row" htmlFor="gsbs-storage-consent">
            <input
              id="gsbs-storage-consent"
              type="checkbox"
              checked={consentGranted}
              onChange={(e) => onToggleConsent?.(e.target.checked)}
            />
            <span>Allow consent-gated local draft saving in this browser</span>
          </label>

          {lastSavedAt && (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Last saved locally: {lastSavedAt}
            </p>
          )}
          {storageWarning && (
            <p className="gsbs-banner gsbs-banner--warn" role="alert">
              {storageWarning}
            </p>
          )}

          <div className="gsbs-actions" style={{ marginTop: '0.5rem' }}>
            <button type="button" className="gsbs-btn gsbs-btn--primary" onClick={onSaveDraft} disabled={!consentGranted}>
              Save draft locally
            </button>
            <button type="button" className="gsbs-btn" onClick={handleDownloadJson}>
              <Download size={14} aria-hidden="true" /> Export JSON backup
            </button>
            <label className="gsbs-btn" htmlFor="gsbs-import-json">
              <Upload size={14} aria-hidden="true" /> Restore JSON
              <input
                id="gsbs-import-json"
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
              />
            </label>
            <button type="button" className="gsbs-btn" onClick={onClearDraft}>
              <Trash2 size={14} aria-hidden="true" /> Clear draft
            </button>
            <button type="button" className="gsbs-btn gsbs-btn--danger" onClick={onWithdrawConsent}>
              Withdraw consent &amp; purge
            </button>
          </div>
        </div>

        <div className="gsbs-card">
          <h3 style={{ marginTop: 0 }}>Official Submission Destinations</h3>
          <div className="gsbs-banner gsbs-banner--warn">
            <span>{EXTERNAL_DESTINATION_NOTICE}</span>
          </div>
          <ul style={{ paddingLeft: '1.1rem', margin: 0 }}>
            {selectedSources
              .filter((src) => safeHttpUrl(src.url) && src.availabilityState !== 'unavailable')
              .slice(0, 6)
              .map((src) => (
                <li key={src.id} style={{ marginBottom: '0.45rem' }}>
                  <a href={safeHttpUrl(src.url)} target="_blank" rel="noopener noreferrer">
                    {src.title} <ExternalLink size={12} aria-hidden="true" />
                  </a>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    {src.issuingAuthority || src.authorityName} · Leaves Civic Help Setu
                  </div>
                </li>
              ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
