import { useEffect, useMemo, useState } from 'react';
import {
  ASSET_TYPE_LABELS,
  CONDITION_META,
  LOCATION_PRECISION_OPTIONS,
  OWNERSHIP_CERTAINTY_META,
  TRACKER_META,
  TRACKING_MILESTONE_LABELS,
} from './catalog.js';
import {
  buildRepairReportPacket,
  findPotentialDuplicatesForCandidate,
  formatPrintableReportMemo,
  resolveDepartmentMapping,
} from './engine.js';
import {
  coarsenCoordinates,
  detectSensitiveRedactions,
} from './privacy.js';
import {
  ALLOWED_TRACKING_MILESTONES,
  validateRepairReportDraft,
} from './schema.js';
import {
  clearReportDrafts,
  deleteReportDraft,
  isBrowserOnline,
  loadReportDrafts,
  saveReportDraft,
  updateDraftTrackingMilestone,
} from './storage.js';

const EMPTY_FORM = {
  assetMode: 'existing',
  assetId: '',
  assetName: '',
  assetType: 'handpump_mark_ii',
  stateId: 'uttar-pradesh',
  districtId: 'banda',
  gramPanchayat: '',
  blockName: '',
  condition: 'non_functional',
  observedDate: TRACKER_META.referenceDate,
  affectedHouseholdsBand: '10-25',
  locationPrecision: 'gp_approx_2dp',
  rawLat: '',
  rawLng: '',
  docketRef: '',
  evidenceUrl: '',
  summary: '',
  privacyConfirmed: false,
};

export default function RepairReportWorkflow({
  assets = [],
  departments = [],
  channels = [],
  sources = [],
  states = [],
  selectedAssetId = '',
  assetToClusterId = new Map(),
}) {
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    assetId: selectedAssetId || assets[0]?.id || '',
  }));
  const [prevSelectedId, setPrevSelectedId] = useState(selectedAssetId);
  if (selectedAssetId !== prevSelectedId) {
    setPrevSelectedId(selectedAssetId);
    if (selectedAssetId) {
      setForm((prev) => ({
        ...prev,
        assetMode: 'existing',
        assetId: selectedAssetId,
      }));
    }
  }

  const [online, setOnline] = useState(() => isBrowserOnline());
  const [errors, setErrors] = useState({});
  const [packet, setPacket] = useState(null);
  const [drafts, setDrafts] = useState(() => loadReportDrafts());
  const [statusMessage, setStatusMessage] = useState('');
  const [milestoneEdits, setMilestoneEdits] = useState({});

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const selectedAsset = useMemo(
    () =>
      form.assetMode === 'existing'
        ? assets.find((a) => a.id === form.assetId) || null
        : null,
    [assets, form.assetId, form.assetMode],
  );

  const mapping = useMemo(
    () =>
      selectedAsset
        ? resolveDepartmentMapping(selectedAsset, { departments, channels, sources })
        : null,
    [selectedAsset, departments, channels, sources],
  );

  const existingClusterId = selectedAsset
    ? assetToClusterId.get(selectedAsset.id) || ''
    : '';

  const availableDistricts = useMemo(() => {
    const st = states.find((item) => item.id === form.stateId);
    return st?.districts || [];
  }, [states, form.stateId]);

  const unlistedDuplicateMatches = useMemo(() => {
    if (form.assetMode !== 'unlisted' || !form.assetName.trim()) return [];
    return findPotentialDuplicatesForCandidate(form, assets);
  }, [assets, form]);

  const summaryRedaction = useMemo(
    () => detectSensitiveRedactions(form.summary, { max: 1200, multiline: true }),
    [form.summary],
  );

  const locationPreview = useMemo(() => {
    const lat =
      form.rawLat !== ''
        ? form.rawLat
        : selectedAsset?.location?.approxLat;
    const lng =
      form.rawLng !== ''
        ? form.rawLng
        : selectedAsset?.location?.approxLng;
    return coarsenCoordinates({
      lat,
      lng,
      precision: form.locationPrecision,
    });
  }, [form.locationPrecision, form.rawLat, form.rawLng, selectedAsset]);

  function updateField(key, value) {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'stateId') {
        const st = states.find((item) => item.id === value);
        next.districtId = st?.districts?.[0]?.id || '';
      }
      return next;
    });
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function handleSubmit(event) {
    event.preventDefault();
    const validation = validateRepairReportDraft(form);
    if (!validation.valid) {
      setErrors(validation.fieldErrors);
      setPacket(null);
      setStatusMessage('Please fix the highlighted fields before saving your offline draft.');
      return;
    }

    const built = buildRepairReportPacket({
      draft: form,
      asset: selectedAsset,
      mapping,
      duplicateMatches: unlistedDuplicateMatches,
      existingClusterId,
    });
    const saveResult = saveReportDraft(built);
    setPacket(built);
    setDrafts(saveResult.drafts);
    setErrors({});
    setStatusMessage(
      saveResult.persistedToDisk
        ? 'Draft redacted, coarsened, and saved locally on this device (not submitted externally).'
        : 'Draft redacted and stored in temporary session memory because localStorage is unavailable (not submitted externally).',
    );
  }

  function handleCopyMemo(targetPacket) {
    const memoText = formatPrintableReportMemo(targetPacket);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(memoText)
        .then(() => setStatusMessage('Plain-text repair memo copied for offline filing.'))
        .catch(() => setStatusMessage('Clipboard blocked — copy the memo directly from the preview below.'));
    } else {
      setStatusMessage('Clipboard unavailable — copy the memo directly from the preview below.');
    }
  }

  function handleMilestoneSave(draftId) {
    const edit = milestoneEdits[draftId] || {};
    const targetDraft = drafts.find((d) => d.id === draftId);
    const nextMilestone = edit.milestone || targetDraft?.trackingMilestone || 'reported_locally';
    const result = updateDraftTrackingMilestone(draftId, {
      milestone: nextMilestone,
      docketRef: edit.docketRef,
    });
    setDrafts(result.drafts);
    setMilestoneEdits((prev) => ({
      ...prev,
      [draftId]: { milestone: nextMilestone, docketRef: '' },
    }));
    setStatusMessage('Local tracking milestone updated (saved offline only).');
  }

  function handleDeleteDraft(id) {
    const next = deleteReportDraft(id);
    setDrafts(next);
    setStatusMessage('Saved draft removed from this device.');
  }

  function handleClearAll() {
    clearReportDrafts();
    setDrafts([]);
    setPacket(null);
    setStatusMessage('All offline drafts cleared from this device.');
  }

  const activeConditionMeta = CONDITION_META[form.condition] || CONDITION_META.non_functional;

  return (
    <section className="rwrt-panel" aria-labelledby="rwrt-report-heading">
      <div className="rwrt-toolbar-row">
        <div>
          <h2 id="rwrt-report-heading" className="rwrt-section-title">
            Prepare Offline-First Repair Report
          </h2>
          <p className="rwrt-lead">
            Build a privacy-minimized repair memo for a broken, unsafe, or suspected contaminated
            drinking water asset. Drafts stay on your device until you file through an official
            channel.
          </p>
        </div>
        <span
          className={`rwrt-badge ${online ? 'rwrt-badge--success' : 'rwrt-badge--warning'}`}
          role="status"
          aria-live="polite"
        >
          {online ? 'Online — Local Draft Mode' : 'Offline — Saving Locally'}
        </span>
      </div>

      <div className="rwrt-callout rwrt-callout--warning" role="note">
        <strong>Safety &amp; submission notice:</strong> {activeConditionMeta.safetyNote} This tool
        does <strong>not</strong> transmit complaints to any government office automatically.
      </div>

      <form className="rwrt-form" onSubmit={handleSubmit} noValidate>
        <fieldset className="rwrt-check-group">
          <legend>Which water asset are you reporting?</legend>
          <label className="rwrt-chip-check">
            <input
              type="radio"
              name="assetMode"
              value="existing"
              checked={form.assetMode === 'existing'}
              onChange={() => updateField('assetMode', 'existing')}
            />
            Select from directory
          </label>
          <label className="rwrt-chip-check">
            <input
              type="radio"
              name="assetMode"
              value="unlisted"
              checked={form.assetMode === 'unlisted'}
              onChange={() => updateField('assetMode', 'unlisted')}
            />
            Unlisted rural water asset
          </label>
        </fieldset>

        {form.assetMode === 'existing' ? (
          <div className="rwrt-field">
            <label htmlFor="rwrt-asset-select">Directory asset</label>
            <select
              id="rwrt-asset-select"
              value={form.assetId}
              onChange={(e) => updateField('assetId', e.target.value)}
              aria-invalid={errors.assetId ? 'true' : undefined}
              aria-describedby={errors.assetId ? 'rwrt-err-assetId' : undefined}
            >
              <option value="">-- Choose an asset --</option>
              {assets.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.name} — {asset.gramPanchayat}, {asset.blockName} ({asset.dataKind})
                </option>
              ))}
            </select>
            {errors.assetId && (
              <p id="rwrt-err-assetId" className="rwrt-field-error" role="alert">
                {errors.assetId}
              </p>
            )}
          </div>
        ) : (
          <div className="rwrt-form-grid">
            <div className="rwrt-field">
              <label htmlFor="rwrt-unlisted-name">Public landmark / asset name</label>
              <input
                id="rwrt-unlisted-name"
                type="text"
                value={form.assetName}
                onChange={(e) => updateField('assetName', e.target.value)}
                placeholder="e.g., Panchayat Chowk Handpump"
                aria-invalid={errors.assetName ? 'true' : undefined}
                aria-describedby={errors.assetName ? 'rwrt-err-assetName' : undefined}
              />
              {errors.assetName && (
                <p id="rwrt-err-assetName" className="rwrt-field-error" role="alert">
                  {errors.assetName}
                </p>
              )}
            </div>
            <div className="rwrt-field">
              <label htmlFor="rwrt-unlisted-type">Asset type</label>
              <select
                id="rwrt-unlisted-type"
                value={form.assetType}
                onChange={(e) => updateField('assetType', e.target.value)}
              >
                {Object.entries(ASSET_TYPE_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="rwrt-field">
              <label htmlFor="rwrt-unlisted-state">State</label>
              <select
                id="rwrt-unlisted-state"
                value={form.stateId}
                onChange={(e) => updateField('stateId', e.target.value)}
              >
                {states.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="rwrt-field">
              <label htmlFor="rwrt-unlisted-district">District</label>
              <select
                id="rwrt-unlisted-district"
                value={form.districtId}
                onChange={(e) => updateField('districtId', e.target.value)}
              >
                {availableDistricts.map((dist) => (
                  <option key={dist.id} value={dist.id}>
                    {dist.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="rwrt-field">
              <label htmlFor="rwrt-unlisted-gp">Gram Panchayat</label>
              <input
                id="rwrt-unlisted-gp"
                type="text"
                value={form.gramPanchayat}
                onChange={(e) => updateField('gramPanchayat', e.target.value)}
                placeholder="e.g., Semri"
                aria-invalid={errors.gramPanchayat ? 'true' : undefined}
                aria-describedby={errors.gramPanchayat ? 'rwrt-err-gp' : undefined}
              />
              {errors.gramPanchayat && (
                <p id="rwrt-err-gp" className="rwrt-field-error" role="alert">
                  {errors.gramPanchayat}
                </p>
              )}
            </div>
            <div className="rwrt-field">
              <label htmlFor="rwrt-unlisted-block">Block / Vikas Khand</label>
              <input
                id="rwrt-unlisted-block"
                type="text"
                value={form.blockName}
                onChange={(e) => updateField('blockName', e.target.value)}
                placeholder="e.g., Tindwari"
                aria-invalid={errors.blockName ? 'true' : undefined}
                aria-describedby={errors.blockName ? 'rwrt-err-block' : undefined}
              />
              {errors.blockName && (
                <p id="rwrt-err-block" className="rwrt-field-error" role="alert">
                  {errors.blockName}
                </p>
              )}
            </div>
          </div>
        )}

        {existingClusterId && (
          <div className="rwrt-callout rwrt-callout--warning" role="note">
            <strong>Possible duplicate asset in directory ({existingClusterId}):</strong> Verify the
            painted handpump stencil code before filing to avoid splitting complaints across two
            entries.
          </div>
        )}

        {form.assetMode === 'unlisted' && unlistedDuplicateMatches.length > 0 && (
          <div className="rwrt-callout rwrt-callout--warning" role="note">
            <strong>Possible matching asset already listed:</strong>
            <ul>
              {unlistedDuplicateMatches.map((m) => (
                <li key={m.asset.id}>
                  {m.asset.name} ({m.asset.gramPanchayat}) — {m.reasonLabel}
                </li>
              ))}
            </ul>
          </div>
        )}

        {mapping?.isUncertain && (
          <div className="rwrt-callout rwrt-callout--danger" role="note">
            <strong>{mapping.certaintyMeta.label}:</strong> {mapping.ownershipWarning} Primary
            routing path: {mapping.primaryDepartment?.name || 'Joint GP + Block PHED/RWSS'}.
          </div>
        )}

        <div className="rwrt-form-grid">
          <div className="rwrt-field">
            <label htmlFor="rwrt-condition">Reported condition</label>
            <select
              id="rwrt-condition"
              value={form.condition}
              onChange={(e) => updateField('condition', e.target.value)}
              aria-invalid={errors.condition ? 'true' : undefined}
            >
              {Object.entries(CONDITION_META).map(([id, meta]) => (
                <option key={id} value={id}>
                  {meta.label}
                </option>
              ))}
            </select>
            {errors.condition && (
              <p className="rwrt-field-error" role="alert">
                {errors.condition}
              </p>
            )}
          </div>

          <div className="rwrt-field">
            <label htmlFor="rwrt-observed-date">Observed date (YYYY-MM-DD)</label>
            <input
              id="rwrt-observed-date"
              type="date"
              value={form.observedDate}
              onChange={(e) => updateField('observedDate', e.target.value)}
              aria-invalid={errors.observedDate ? 'true' : undefined}
            />
            {errors.observedDate && (
              <p className="rwrt-field-error" role="alert">
                {errors.observedDate}
              </p>
            )}
          </div>

          <div className="rwrt-field">
            <label htmlFor="rwrt-households">Affected households (estimate band)</label>
            <select
              id="rwrt-households"
              value={form.affectedHouseholdsBand}
              onChange={(e) => updateField('affectedHouseholdsBand', e.target.value)}
            >
              <option value="1-9">1–9 households</option>
              <option value="10-25">10–25 households</option>
              <option value="26-75">26–75 households</option>
              <option value="75+">75+ households / school / hamlet</option>
              <option value="unspecified">Unknown</option>
            </select>
          </div>

          <div className="rwrt-field">
            <label htmlFor="rwrt-docket">Existing docket reference (optional, masked)</label>
            <input
              id="rwrt-docket"
              type="text"
              value={form.docketRef}
              onChange={(e) => updateField('docketRef', e.target.value)}
              placeholder="Stored as last 4 chars only"
            />
          </div>
        </div>

        <div className="rwrt-detail-box">
          <h3>Safe Location Precision</h3>
          <div className="rwrt-form-grid">
            <div className="rwrt-field">
              <label htmlFor="rwrt-precision">Location precision saved in draft</label>
              <select
                id="rwrt-precision"
                value={form.locationPrecision}
                onChange={(e) => updateField('locationPrecision', e.target.value)}
              >
                {LOCATION_PRECISION_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="rwrt-field">
              <label htmlFor="rwrt-lat">Optional public-landmark latitude</label>
              <input
                id="rwrt-lat"
                type="text"
                inputMode="decimal"
                value={form.rawLat}
                onChange={(e) => updateField('rawLat', e.target.value)}
                placeholder="e.g., 25.62"
                aria-invalid={errors.coordinates ? 'true' : undefined}
              />
            </div>
            <div className="rwrt-field">
              <label htmlFor="rwrt-lng">Optional public-landmark longitude</label>
              <input
                id="rwrt-lng"
                type="text"
                inputMode="decimal"
                value={form.rawLng}
                onChange={(e) => updateField('rawLng', e.target.value)}
                placeholder="e.g., 80.42"
                aria-invalid={errors.coordinates ? 'true' : undefined}
              />
            </div>
          </div>
          {errors.coordinates && (
            <p className="rwrt-field-error" role="alert">
              {errors.coordinates}
            </p>
          )}
          <p className="rwrt-hint">
            <strong>Stored location preview:</strong> {locationPreview.label} —{' '}
            {locationPreview.radiusNote}
          </p>
        </div>

        <div className="rwrt-field">
          <label htmlFor="rwrt-summary">Issue description (no personal details)</label>
          <textarea
            id="rwrt-summary"
            rows={4}
            value={form.summary}
            onChange={(e) => updateField('summary', e.target.value)}
            placeholder="Describe handle breakage, dry column, cracked platform, drainage hazard, odour, or colour change."
            aria-invalid={errors.summary ? 'true' : undefined}
            aria-describedby={errors.summary ? 'rwrt-err-summary' : 'rwrt-summary-hint'}
          />
          <p id="rwrt-summary-hint" className="rwrt-hint">
            Phone numbers, Aadhaar, emails, docket IDs, and precise GPS pairs are automatically
            redacted before local storage.
          </p>
          {errors.summary && (
            <p id="rwrt-err-summary" className="rwrt-field-error" role="alert">
              {errors.summary}
            </p>
          )}
          {summaryRedaction.changed && (
            <p className="rwrt-redaction-preview" role="status">
              <strong>Privacy redaction preview:</strong> {summaryRedaction.redacted}
            </p>
          )}
        </div>

        <div className="rwrt-field">
          <label htmlFor="rwrt-evidence-url">Public notice / lab report URL (optional)</label>
          <input
            id="rwrt-evidence-url"
            type="url"
            value={form.evidenceUrl}
            onChange={(e) => updateField('evidenceUrl', e.target.value)}
            placeholder="https://..."
            aria-invalid={errors.evidenceUrl ? 'true' : undefined}
          />
          {errors.evidenceUrl && (
            <p className="rwrt-field-error" role="alert">
              {errors.evidenceUrl}
            </p>
          )}
        </div>

        <label className="rwrt-checkbox-row">
          <input
            type="checkbox"
            checked={form.privacyConfirmed}
            onChange={(e) => updateField('privacyConfirmed', e.target.checked)}
            aria-invalid={errors.privacyConfirmed ? 'true' : undefined}
          />
          <span>
            I confirm this offline draft excludes resident names, personal phone numbers, Aadhaar,
            and exact household addresses.
          </span>
        </label>
        {errors.privacyConfirmed && (
          <p className="rwrt-field-error" role="alert">
            {errors.privacyConfirmed}
          </p>
        )}

        <div className="rwrt-actions">
          <button type="submit" className="rwrt-btn rwrt-btn--primary">
            Save Offline Repair Draft
          </button>
          <button
            type="button"
            className="rwrt-btn rwrt-btn--secondary"
            onClick={() => {
              setForm({
                ...EMPTY_FORM,
                assetId: assets[0]?.id || '',
              });
              setErrors({});
              setPacket(null);
              setStatusMessage('');
            }}
          >
            Reset Form
          </button>
        </div>
      </form>

      {statusMessage && (
        <p className="rwrt-feedback" role="status" aria-live="polite">
          {statusMessage}
        </p>
      )}

      {packet && (
        <div className="rwrt-packet-card">
          <div className="rwrt-toolbar-row">
            <h3>Prepared Local Repair Memo</h3>
            <button
              type="button"
              className="rwrt-btn rwrt-btn--secondary"
              onClick={() => handleCopyMemo(packet)}
            >
              Copy Plain-Text Memo
            </button>
          </div>
          <p className="rwrt-meta">
            State: {packet.submissionState} | Checksum: {packet.checksum} | Location:{' '}
            {packet.location.label}
          </p>
          <pre className="rwrt-code-block">{formatPrintableReportMemo(packet)}</pre>
        </div>
      )}

      <div className="rwrt-saved-drafts">
        <div className="rwrt-toolbar-row">
          <h3>Saved Offline Drafts &amp; Local Tracking ({drafts.length})</h3>
          {drafts.length > 0 && (
            <button
              type="button"
              className="rwrt-btn rwrt-btn--ghost"
              onClick={handleClearAll}
            >
              Clear All Drafts
            </button>
          )}
        </div>
        {drafts.length === 0 ? (
          <p className="rwrt-meta">No offline drafts saved on this device yet.</p>
        ) : (
          <ul className="rwrt-draft-list">
            {drafts.map((draft) => {
              const edit = milestoneEdits[draft.id] || {};
              const milestoneValue = edit.milestone || draft.trackingMilestone;
              return (
                <li key={draft.id} className="rwrt-draft-item">
                  <div className="rwrt-card-header">
                    <div>
                      <div className="rwrt-badge-row">
                        <span className="rwrt-badge rwrt-badge--warning">
                          {CONDITION_META[draft.condition]?.label || draft.condition}
                        </span>
                        <span className="rwrt-badge rwrt-badge--neutral">
                          {TRACKING_MILESTONE_LABELS[draft.trackingMilestone] || draft.trackingMilestone}
                        </span>
                        {draft.docketRefMasked && (
                          <span className="rwrt-badge rwrt-badge--neutral">
                            Docket {draft.docketRefMasked}
                          </span>
                        )}
                      </div>
                      <strong>{draft.assetName}</strong>
                      <p className="rwrt-meta">
                        {draft.gramPanchayat}, Block {draft.blockName} • {draft.location?.label} •{' '}
                        {OWNERSHIP_CERTAINTY_META[draft.ownershipCertainty]?.label || 'Unverified'}
                      </p>
                    </div>
                    <div className="rwrt-actions">
                      <button
                        type="button"
                        className="rwrt-btn rwrt-btn--secondary"
                        onClick={() => handleCopyMemo(draft)}
                      >
                        Copy Memo
                      </button>
                      <button
                        type="button"
                        className="rwrt-btn rwrt-btn--ghost"
                        onClick={() => handleDeleteDraft(draft.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <p className="rwrt-small">{draft.summary}</p>
                  {draft.duplicateWarning && (
                    <p className="rwrt-gap-line rwrt-small">{draft.duplicateWarning}</p>
                  )}
                  <div className="rwrt-form-grid rwrt-milestone-row">
                    <div className="rwrt-field">
                      <label htmlFor={`rwrt-ms-${draft.id}`}>Update local status</label>
                      <select
                        id={`rwrt-ms-${draft.id}`}
                        value={milestoneValue}
                        onChange={(e) =>
                          setMilestoneEdits((prev) => ({
                            ...prev,
                            [draft.id]: { ...edit, milestone: e.target.value },
                          }))
                        }
                      >
                        {ALLOWED_TRACKING_MILESTONES.map((ms) => (
                          <option key={ms} value={ms}>
                            {TRACKING_MILESTONE_LABELS[ms]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="rwrt-field">
                      <label htmlFor={`rwrt-dk-${draft.id}`}>Docket ref (masked)</label>
                      <input
                        id={`rwrt-dk-${draft.id}`}
                        type="text"
                        value={edit.docketRef || ''}
                        onChange={(e) =>
                          setMilestoneEdits((prev) => ({
                            ...prev,
                            [draft.id]: { ...edit, docketRef: e.target.value },
                          }))
                        }
                        placeholder="Optional official receipt no."
                      />
                    </div>
                    <div className="rwrt-field rwrt-milestone-action">
                      <button
                        type="button"
                        className="rwrt-btn rwrt-btn--secondary"
                        onClick={() => handleMilestoneSave(draft.id)}
                      >
                        Save Status
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
