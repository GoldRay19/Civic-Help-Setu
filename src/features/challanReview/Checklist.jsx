import { useRef } from 'react';
import { FileCheck2, RotateCcw, Save, ShieldAlert, Trash2, Upload } from 'lucide-react';
import {
  DEFAULT_CHECKLIST_ITEMS,
  EVIDENCE_POLICY,
  PRIVACY_AND_BOUNDARY_NOTICES,
} from '../../constants/trafficChallanReview';

export default function Checklist({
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
    <section className="ecr-stack" aria-labelledby="ecr-evidence-heading">
      <div className="ecr-card">
        <h2 id="ecr-evidence-heading">Private checklist &amp; evidence preparation</h2>
        <p className="ecr-muted">{PRIVACY_AND_BOUNDARY_NOTICES.evidenceRetention}</p>
        <p className="ecr-muted" role="status" aria-live="polite">
          Checklist progress: {completedCount} of {DEFAULT_CHECKLIST_ITEMS.length} verified by you
          (stored locally only when you click Save local draft).
        </p>

        <fieldset className="ecr-fieldset">
          <legend>Preparation items for {caseForm.state || 'your state'}</legend>
          <ul className="ecr-check-list">
            {DEFAULT_CHECKLIST_ITEMS.map((item) => {
              const inputId = `ecr-chk-${item.id}`;
              return (
                <li key={item.id}>
                  <label htmlFor={inputId} className="ecr-check-label">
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

      <div className="ecr-card">
        <h3>Local evidence validation &amp; EXIF metadata stripping</h3>
        <p className="ecr-muted">
          Allowed formats: {EVIDENCE_POLICY.allowedExtensions.join(', ')} up to 5 MB (max{' '}
          {EVIDENCE_POLICY.maxImageDimensionPx}×{EVIDENCE_POLICY.maxImageDimensionPx} px).
          Executables, HTML, scripts, and SVG files are rejected automatically.
        </p>

        <div className="ecr-banner ecr-banner-info" role="note">
          <ShieldAlert size={16} aria-hidden="true" />{' '}
          <strong>Before sharing with an authority:</strong> Raster photos (JPG, PNG, WEBP) have
          EXIF/GPS and comment metadata stripped locally in your browser. Faces, vehicle plates,
          bank digits, QR codes, and PDF properties remain visible unless cropped or redacted
          beforehand.
        </div>

        <div className="ecr-upload-row">
          <label htmlFor="ecr-evidence-file">
            Add redacted photo or reference PDF (browser-local only)
          </label>
          <input
            ref={fileInputRef}
            id="ecr-evidence-file"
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
          <p role="alert" className="ecr-banner ecr-banner-danger">
            {evidenceError}
          </p>
        )}

        {evidenceItems.length === 0 ? (
          <p className="ecr-muted">
            No local evidence files added yet. Attaching files is optional; raw bytes never leave
            your device.
          </p>
        ) : (
          <ul className="ecr-evidence-list">
            {evidenceItems.map((item) => (
              <li key={item.id} className="ecr-evidence-item">
                <div className="ecr-row-between">
                  <div>
                    <FileCheck2 size={16} aria-hidden="true" />{' '}
                    <strong>{item.fileName}</strong> ({item.mimeType} · {item.sizeLabel})
                    {item.width && item.height ? ` · ${item.width}×${item.height}px` : ''}
                  </div>
                  <button
                    type="button"
                    className="ecr-btn ecr-btn-ghost"
                    onClick={() => onRemoveEvidenceItem(item.id)}
                  >
                    <Trash2 size={14} aria-hidden="true" /> Remove
                  </button>
                </div>
                <p className="ecr-muted">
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
                    className="ecr-preview-img"
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="ecr-card">
        <h3>Local draft persistence &amp; backup (no account required)</h3>
        <p className="ecr-muted">
          Save a sanitized JSON draft on this device (isolated per signed-in user or guest) or
          download a JSON checklist backup for offline restoration.
        </p>

        <div className="ecr-btn-row">
          <button type="button" className="ecr-btn ecr-btn-primary" onClick={onSaveDraft}>
            <Save size={15} aria-hidden="true" /> Save local draft
          </button>
          <button type="button" className="ecr-btn ecr-btn-secondary" onClick={onDownloadJson}>
            <Upload size={15} aria-hidden="true" /> Export JSON checklist
          </button>
          <button type="button" className="ecr-btn ecr-btn-ghost" onClick={onClearDraft}>
            <RotateCcw size={15} aria-hidden="true" /> Clear my draft
          </button>
        </div>

        <div className="ecr-upload-row">
          <label htmlFor="ecr-import-json">Restore saved JSON checklist</label>
          <input
            ref={importInputRef}
            id="ecr-import-json"
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) onImportJson(file);
            }}
          />
        </div>

        {statusNotice && <p className="ecr-muted">{statusNotice}</p>}
      </div>
    </section>
  );
}
