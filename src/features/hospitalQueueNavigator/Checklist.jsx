import { useRef } from 'react';
import { FileCheck2, RotateCcw, Save, ShieldAlert, Trash2, Upload } from 'lucide-react';
import {
  DEFAULT_CHECKLIST_ITEMS,
  EVIDENCE_POLICY,
  PRIVACY_AND_BOUNDARY_NOTICES,
} from '../../constants/hospitalQueueNavigator';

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
    <section className="hqn-stack" aria-labelledby="hqn-evidence-heading">
      <div className="hqn-card">
        <h2 id="hqn-evidence-heading">Private visit checklist &amp; evidence preparation</h2>
        <p className="hqn-muted">{PRIVACY_AND_BOUNDARY_NOTICES.evidenceRetention}</p>
        <p className="hqn-muted" role="status" aria-live="polite">
          Checklist progress: {completedCount} of {DEFAULT_CHECKLIST_ITEMS.length} verified by you
          (stored locally only when you click Save local draft).
        </p>

        <fieldset className="hqn-fieldset">
          <legend>Preparation items for {caseForm.state || 'your hospital visit'}</legend>
          <ul className="hqn-check-list">
            {DEFAULT_CHECKLIST_ITEMS.map((item) => {
              const inputId = `hqn-chk-${item.id}`;
              return (
                <li key={item.id}>
                  <label htmlFor={inputId} className="hqn-check-label">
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

      <div className="hqn-card">
        <h3>Local evidence check &amp; EXIF metadata stripping</h3>
        <p className="hqn-muted">
          Allowed files: {EVIDENCE_POLICY.allowedExtensions.join(', ')} up to 2 MB (max{' '}
          {EVIDENCE_POLICY.maxImageDimensionPx}×{EVIDENCE_POLICY.maxImageDimensionPx} px).
          Executables, HTML, and SVG files are rejected automatically.
        </p>

        <div className="hqn-banner hqn-banner-info" role="note">
          <ShieldAlert size={16} aria-hidden="true" />{' '}
          <div>
            <strong>Retention &amp; exposure disclosure before upload:</strong>{' '}
            {PRIVACY_AND_BOUNDARY_NOTICES.evidenceRetention} Raster images (JPG, PNG, WEBP) have
            EXIF/GPS and comment metadata stripped in-browser where feasible. Faces, bystander IDs,
            token slips showing patient names/MRNs, prescriptions, and PDF properties remain visible
            unless cropped, blurred, or redacted beforehand.
          </div>
        </div>

        <div className="hqn-upload-row">
          <label htmlFor="hqn-evidence-file">
            Add redacted noticeboard photo or reference PDF (browser only)
          </label>
          <input
            ref={fileInputRef}
            id="hqn-evidence-file"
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
          <p role="alert" className="hqn-banner hqn-banner-danger">
            {evidenceError}
          </p>
        )}

        {evidenceItems.length === 0 ? (
          <p className="hqn-muted">
            No local evidence files added yet. Adding files is optional; raw bytes never leave your
            browser or appear in public views.
          </p>
        ) : (
          <ul className="hqn-evidence-list">
            {evidenceItems.map((item) => (
              <li key={item.id} className="hqn-evidence-item">
                <div className="hqn-row-between">
                  <div>
                    <FileCheck2 size={16} aria-hidden="true" />{' '}
                    <strong>{item.fileName}</strong> ({item.mimeType} · {item.sizeLabel})
                    {item.width && item.height ? ` · ${item.width}×${item.height}px` : ''}
                  </div>
                  <button
                    type="button"
                    className="hqn-btn hqn-btn-ghost"
                    onClick={() => onRemoveEvidenceItem(item.id)}
                  >
                    <Trash2 size={14} aria-hidden="true" /> Remove
                  </button>
                </div>
                <p className="hqn-muted">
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
                    className="hqn-preview-img"
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="hqn-card">
        <h3>Local draft persistence &amp; backup (no account required)</h3>
        <p className="hqn-muted">
          Save a sanitized JSON draft on this device (isolated separately per signed-in user or
          guest) or download a JSON checklist backup with verified source context.
        </p>

        <div className="hqn-btn-row">
          <button type="button" className="hqn-btn hqn-btn-primary" onClick={onSaveDraft}>
            <Save size={15} aria-hidden="true" /> Save local draft
          </button>
          <button type="button" className="hqn-btn hqn-btn-secondary" onClick={onDownloadJson}>
            <Upload size={15} aria-hidden="true" /> Export JSON checklist
          </button>
          <button type="button" className="hqn-btn hqn-btn-ghost" onClick={onClearDraft}>
            <RotateCcw size={15} aria-hidden="true" /> Clear my draft
          </button>
        </div>

        <div className="hqn-upload-row">
          <label htmlFor="hqn-import-json">Restore saved JSON checklist</label>
          <input
            ref={importInputRef}
            id="hqn-import-json"
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) onImportJson(file);
            }}
          />
        </div>

        {statusNotice && <p className="hqn-muted">{statusNotice}</p>}
      </div>
    </section>
  );
}
