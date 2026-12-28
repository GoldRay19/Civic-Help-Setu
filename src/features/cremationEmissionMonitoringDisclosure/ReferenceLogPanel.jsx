/**
 * @file ReferenceLogPanel.jsx
 * @description Local-only, privacy-safe reference log for tracking masked
 * complaint/RTI/disclosure checks (#6475). Strictly separates `user_entered`
 * (`officiallyConfirmed: false`) notes from `illustrative_sample` entries and
 * official government sources.
 */

import { useState } from 'react';
import {
  DEFAULT_REFERENCE_DATE,
  JURISDICTION_PROFILES,
  RECORD_CATEGORIES,
} from './catalog.js';
import {
  NON_VERDICT_NOTICE,
  buildCsvExport,
  buildJsonExport,
  buildTextSummary,
  validateReferenceEntry,
} from './engine.js';

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
  return true;
}

export default function ReferenceLogPanel({
  facilities = [],
  entries = [],
  sampleEntries = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
  copy,
  onAddEntry,
  onRemoveEntry,
  onClearEntries,
  onAnnounce,
}) {
  const [facilityId, setFacilityId] = useState(facilities[0]?.id || 'custom-local');
  const [customFacilityName, setCustomFacilityName] = useState('');
  const [stateId, setStateId] = useState(facilities[0]?.stateId || 'MH');
  const [maskedReference, setMaskedReference] = useState('');
  const [category, setCategory] = useState('monitoring_record');
  const [checkedDate, setCheckedDate] = useState(referenceDate);
  const [sourceUrl, setSourceUrl] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState([]);
  const [warnings, setWarnings] = useState([]);

  const selectedFacility = facilities.find((f) => f.id === facilityId) || null;
  const combinedForExport = [...sampleEntries, ...entries];

  function handleSubmit(event) {
    event.preventDefault();
    const resolvedName =
      facilityId === 'custom-local'
        ? customFacilityName
        : selectedFacility?.name || customFacilityName;

    const result = validateReferenceEntry(
      {
        facilityId,
        facilityName: resolvedName,
        stateId: selectedFacility?.stateId || stateId,
        maskedReference,
        category,
        checkedDate,
        sourceUrl,
        note,
      },
      entries,
      referenceDate
    );

    if (!result.valid) {
      setErrors(result.errors);
      setWarnings(result.warnings);
      onAnnounce?.(`Could not save reference: ${result.errors.join(' ')}`);
      return;
    }

    setErrors([]);
    setWarnings(result.warnings);
    onAddEntry?.(result.entry);
    setMaskedReference('');
    setSourceUrl('');
    setNote('');
    onAnnounce?.(
      result.warnings.length > 0
        ? 'Reference saved locally with automatic privacy redactions applied.'
        : 'Masked reference saved locally in your browser.'
    );
  }

  function handleExport(format) {
    if (format === 'json') {
      triggerDownload(
        'cremation-emission-disclosure-notes.json',
        buildJsonExport(combinedForExport, referenceDate),
        'application/json'
      );
      onAnnounce?.('Downloaded privacy-safe JSON summary.');
    } else if (format === 'csv') {
      triggerDownload(
        'cremation-emission-disclosure-notes.csv',
        buildCsvExport(combinedForExport),
        'text/csv;charset=utf-8'
      );
      onAnnounce?.('Downloaded formula-safe CSV summary.');
    } else {
      triggerDownload(
        'cremation-emission-disclosure-notes.txt',
        buildTextSummary(combinedForExport, referenceDate),
        'text/plain;charset=utf-8'
      );
      onAnnounce?.('Downloaded plain-text summary.');
    }
  }

  return (
    <section aria-labelledby="cemd-log-heading" className="cemd-panel">
      <div className="cemd-section-head">
        <h2 id="cemd-log-heading">Local Privacy-Safe Reference Log</h2>
        <p className="cemd-muted">
          Keep masked document, grievance, or RTI reference codes strictly inside your browser.
          Nothing is transmitted to any server or submitted to any government authority.
        </p>
      </div>

      <div className="cemd-callout cemd-callout--info" role="note">
        <strong>Privacy rule:</strong> Never enter names of deceased persons, grieving families,
        Aadhaar/PAN numbers, phone numbers, emails, OTPs, or unmasked official docket IDs.
        Use asterisks (for example <code>MPCB-****-402</code>). Any detected personal details
        in free text are automatically redacted before local save.
      </div>

      <form className="cemd-form" onSubmit={handleSubmit} noValidate>
        <div className="cemd-form-grid">
          <div className="cemd-field">
            <label htmlFor="cemd-log-facility">Facility (sample or custom label)</label>
            <select
              id="cemd-log-facility"
              value={facilityId}
              onChange={(e) => {
                const nextId = e.target.value;
                setFacilityId(nextId);
                const match = facilities.find((f) => f.id === nextId);
                if (match) setStateId(match.stateId);
              }}
            >
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.district})
                </option>
              ))}
              <option value="custom-local">Other / custom non-personal site label</option>
            </select>
          </div>

          {facilityId === 'custom-local' && (
            <>
              <div className="cemd-field">
                <label htmlFor="cemd-log-custom-name">Custom non-personal site label</label>
                <input
                  id="cemd-log-custom-name"
                  type="text"
                  value={customFacilityName}
                  onChange={(e) => setCustomFacilityName(e.target.value)}
                  placeholder="e.g., East Zone Municipal Ground"
                />
              </div>
              <div className="cemd-field">
                <label htmlFor="cemd-log-state">State / UT</label>
                <select
                  id="cemd-log-state"
                  value={stateId}
                  onChange={(e) => setStateId(e.target.value)}
                >
                  {JURISDICTION_PROFILES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.state}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div className="cemd-field">
            <label htmlFor="cemd-log-ref">Masked reference code *</label>
            <input
              id="cemd-log-ref"
              type="text"
              value={maskedReference}
              onChange={(e) => setMaskedReference(e.target.value)}
              placeholder="e.g., MPCB-****-402"
              aria-required="true"
            />
          </div>

          <div className="cemd-field">
            <label htmlFor="cemd-log-category">Disclosure category</label>
            <select
              id="cemd-log-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {RECORD_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {copy.categories[cat.id] || cat.id}
                </option>
              ))}
            </select>
          </div>

          <div className="cemd-field">
            <label htmlFor="cemd-log-date">Date checked (YYYY-MM-DD) *</label>
            <input
              id="cemd-log-date"
              type="date"
              value={checkedDate}
              max={referenceDate}
              onChange={(e) => setCheckedDate(e.target.value)}
              aria-required="true"
            />
          </div>

          <div className="cemd-field">
            <label htmlFor="cemd-log-url">Official HTTPS URL checked (optional)</label>
            <input
              id="cemd-log-url"
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://cpcb.gov.in/spcbs-pccs"
            />
          </div>
        </div>

        <div className="cemd-field">
          <label htmlFor="cemd-log-note">Neutral factual note (no personal details)</label>
          <textarea
            id="cemd-log-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Record what document was checked, missing, or dated — avoid alleging violations or listing personal names."
          />
        </div>

        {errors.length > 0 && (
          <div className="cemd-callout cemd-callout--error" role="alert">
            <strong>Please review the following:</strong>
            <ul>
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {warnings.length > 0 && (
          <div className="cemd-callout cemd-callout--warn" role="status" aria-live="polite">
            {warnings.map((w) => (
              <p key={w}>{w}</p>
            ))}
          </div>
        )}

        <div className="cemd-actions">
          <button type="submit" className="cemd-btn cemd-btn--primary">
            Save local reference
          </button>
          <button
            type="button"
            className="cemd-btn"
            onClick={() => handleExport('json')}
          >
            Export JSON
          </button>
          <button
            type="button"
            className="cemd-btn"
            onClick={() => handleExport('csv')}
          >
            Export CSV
          </button>
          <button
            type="button"
            className="cemd-btn"
            onClick={() => handleExport('txt')}
          >
            Export TXT
          </button>
          {entries.length > 0 && (
            <button
              type="button"
              className="cemd-btn cemd-btn--danger"
              onClick={() => {
                onClearEntries?.();
                onAnnounce?.('Cleared all local user-entered reference notes.');
              }}
            >
              Clear local entries
            </button>
          )}
        </div>
      </form>

      <div className="cemd-log-list-wrap">
        <h3>User-entered entries (local only, not officially confirmed)</h3>
        {entries.length === 0 ? (
          <p className="cemd-muted">
            No user-entered reference notes saved yet. Add a masked reference above to track
            your document checks locally.
          </p>
        ) : (
          <ul className="cemd-record-list">
            {entries.map((entry) => (
              <li key={entry.id} className="cemd-record-item">
                <div className="cemd-record-head">
                  <strong>{entry.facilityName}</strong>
                  <span className="cemd-badge cemd-badge--user">
                    User-entered · Not officially confirmed
                  </span>
                </div>
                <p className="cemd-meta">
                  Ref: <code>{entry.maskedReference}</code> · Category:{' '}
                  {copy.categories[entry.category] || entry.category} · Checked:{' '}
                  <time dateTime={entry.checkedDate}>{entry.checkedDate}</time>
                </p>
                {entry.note && <p>{entry.note}</p>}
                {entry.sourceUrl && (
                  <p className="cemd-meta">
                    Checked URL:{' '}
                    <a href={entry.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {entry.sourceUrl}
                    </a>
                  </p>
                )}
                <button
                  type="button"
                  className="cemd-btn cemd-btn--small"
                  onClick={() => {
                    onRemoveEntry?.(entry.id);
                    onAnnounce?.(`Removed reference ${entry.maskedReference}.`);
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <h3>Illustrative sample entry (demo fixture)</h3>
        <ul className="cemd-record-list">
          {sampleEntries.map((sample) => (
            <li key={sample.id} className="cemd-record-item cemd-record-item--sample">
              <div className="cemd-record-head">
                <strong>{sample.facilityName}</strong>
                <span className="cemd-badge cemd-badge--info">
                  Illustrative sample · Not official
                </span>
              </div>
              <p className="cemd-meta">
                Ref: <code>{sample.maskedReference}</code> · Checked:{' '}
                <time dateTime={sample.checkedDate}>{sample.checkedDate}</time>
              </p>
              <p>{sample.note}</p>
            </li>
          ))}
        </ul>
      </div>

      <p className="cemd-footnote">{NON_VERDICT_NOTICE}</p>
    </section>
  );
}
