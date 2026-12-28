import { useRef } from 'react';
import { FileCheck2, RotateCcw, Save, ShieldAlert, Trash2, Upload } from 'lucide-react';
import {
  DEFAULT_CHECKLIST_ITEMS,
  EVIDENCE_POLICY,
  PRIVACY_AND_BOUNDARY_NOTICES,
} from '../../constants/trafficSignalSafety';

export default function JunctionSafetyChecklist({
  caseForm,
  checkedIds,
  onToggleCheck,
  evidenceItems,
  evidenceError,
  onSelectEvidenceFile,
  onRemoveEvidenceItem,
  onSaveDraft,
  onDownloadJson,
  onImportJson,
  onClearDraft,
  statusNotice,
  lowBandwidth = false,
}) {
  const fileInputRef = useRef(null);
  const importInputRef = useRef(null);

  const completedCount = DEFAULT_CHECKLIST_ITEMS.filter((item) => Boolean(checkedIds[item.id])).length;

  return (
    <section className="tsj-stack" aria-labelledby="tsj-evidence-heading">
      <div className="tsj-card">
        <h2 id="tsj-evidence-heading">Private checklist &amp; evidence preparation</h2>
        <p className="tsj-muted">{PRIVACY_AND_BOUNDARY_NOTICES.evidenceRetention}</p>
        <p className="tsj-muted" role="status" aria-live="polite">
          Checklist progress: {completedCount} of {DEFAULT_CHECKLIST_ITEMS.length} verified by you
          (stored locally only when you click Save local draft).
        </p>

        <fieldset className="tsj-fieldset">
          <legend>Preparation items for {caseForm.state || 'your location'}</legend>
          <ul className="tsj-check-list">
            {DEFAULT_CHECKLIST_ITEMS.map((item) => {
              const inputId = `tsj-chk-${item.id}`;
              return (
                <li key={item.id}>
                  <label htmlFor={inputId} className="tsj-check-label">
                    <input
                      id={inputId}
                      type="checkbox"
                      checked={Boolean(checkedIds[item.id])}
                      onChange={() => onToggleCheck(item.id)}
                    />
                    <span>{item.label}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      </div>

      <div className="tsj-card">
        <h3>Local evidence check &amp; EXIF metadata stripping</h3>
        <p className="tsj-muted">
          Allowed files: {EVIDENCE_POLICY.allowedExtensions.join(', ')} up to 2 MB (max{' '}
          {EVIDENCE_POLICY.maxImageDimensionPx}×{EVIDENCE_POLICY.maxImageDimensionPx} px).
          Executables, HTML, and SVG files are rejected automatically.
        </p>

        <div className="tsj-banner tsj-banner-info" role="note">
          <ShieldAlert size={16} aria-hidden="true" />{' '}
          <div>
            <strong>Before sharing externally:</strong> Raster images (JPG, PNG, WEBP) have EXIF/GPS
            and comment metadata stripped in your browser when supported. Vehicle number plates,
            faces, shop signs, street names, and PDF document metadata remain visible unless you
            crop or redact them manually.
          </div>
        </div>

        <div className="tsj-upload-row">
          <label htmlFor="tsj-evidence-file">Add redacted intersection photo or reference PDF (browser only)</label>
          <input
            ref={fileInputRef}
            id="tsj-evidence-file"
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) onSelectEvidenceFile(file);
            }}
          />
        </div>

        {evidenceError && (
          <p role="alert" className="tsj-banner tsj-banner-danger">
            {evidenceError}
          </p>
        )}

        {evidenceItems.length === 0 ? (
          <p className="tsj-muted">
            No local evidence files added yet. Adding files is optional; raw bytes never leave your
            device.
          </p>
        ) : (
          <ul className="tsj-evidence-list">
            {evidenceItems.map((item) => (
              <li key={item.id} className="tsj-evidence-item">
                <div className="tsj-row-between">
                  <div>
                    <FileCheck2 size={16} aria-hidden="true" />{' '}
                    <strong>{item.fileName}</strong> ({item.mimeType} · {item.sizeLabel})
                    {item.width && item.height ? ` · ${item.width}×${item.height}px` : ''}
                  </div>
                  <button
                    type="button"
                    className="tsj-btn tsj-btn-ghost"
                    onClick={() => onRemoveEvidenceItem(item.id)}
                  >
                    <Trash2 size={14} aria-hidden="true" /> Remove
                  </button>
                </div>
                <p className="tsj-muted">
                  Metadata status:{' '}
                  <strong>
                    {item.metadataStripped
                      ? `EXIF/GPS stripped (${item.strippedVia === 'canvas_redraw' ? 'canvas redraw' : 'binary removal'})`
                      : 'Metadata not stripped automatically (manual check required)'}
                  </strong>
                  . {item.remainingExposureNote}
                </p>
                {!lowBandwidth && item.previewUrl && (
                  <img
                    src={item.previewUrl}
                    alt={`Redacted local preview for ${item.fileName}`}
                    className="tsj-preview-img"
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="tsj-card">
        <h3>Local draft persistence &amp; backup (no account required)</h3>
        <p className="tsj-muted">
          Save a sanitized JSON draft on this device (isolated separately per signed-in user or
          guest) or download a JSON checklist backup for later restoration.
        </p>

        <div className="tsj-btn-row">
          <button type="button" className="tsj-btn tsj-btn-primary" onClick={onSaveDraft}>
            <Save size={15} aria-hidden="true" /> Save local draft
          </button>
          <button type="button" className="tsj-btn tsj-btn-secondary" onClick={onDownloadJson}>
            <Upload size={15} aria-hidden="true" /> Export JSON checklist
          </button>
          <button type="button" className="tsj-btn tsj-btn-ghost" onClick={onClearDraft}>
            <RotateCcw size={14} aria-hidden="true" /> Clear my draft
          </button>
        </div>

        <div className="tsj-upload-row">
          <label htmlFor="tsj-import-json">Restore saved JSON checklist</label>
          <input
            ref={importInputRef}
            id="tsj-import-json"
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) onImportJson(file);
            }}
          />
        </div>

        {statusNotice && <p className="tsj-muted">{statusNotice}</p>}
      </div>
    </section>
  );
}
