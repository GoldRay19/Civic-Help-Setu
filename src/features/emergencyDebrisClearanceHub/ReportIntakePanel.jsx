/**
 * Accessible local report intake panel with approximate-location validation,
 * live multi-agency ownership preview, sensitive-route protection, unsafe
 * DIY clearance checks, and low-bandwidth evidence options (#8057).
 */

import { useMemo, useState } from 'react';
import {
  ACCESSIBLE_IMPACT_OPTIONS,
  ACTIVE_HAZARD_OPTIONS,
  ASSET_TYPES,
  EVIDENCE_MODALITIES,
  INCIDENT_TRIGGERS,
  ROAD_CLASSES,
  assessLocationDetail,
  validateReportDraft,
} from './schema.js';
import { HUB_REFERENCE_DATE, JURISDICTIONS, OFFICIAL_SOURCES } from './catalog.js';
import {
  buildLocalReportPacket,
  checkForUnsafeClearanceInstructions,
  resolveAuthorityRouting,
} from './engine.js';
import {
  detectSensitiveRedactions,
  maskReferenceId,
  safeOfficialUrl,
} from './privacy.js';

const SOURCE_BY_ID = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));
const KNOWN_STATES = [...new Set(JURISDICTIONS.map((j) => j.state))];

const INITIAL_FORM = {
  state: 'Odisha',
  district: 'Balasore',
  wardOrLocality: '',
  nearestLandmark: '',
  segmentNote: '',
  assetType: 'public_road',
  roadClass: 'municipal_street',
  incidentTrigger: 'storm_cyclone',
  severity: 'partial_blockage',
  spansMultipleAgencies: false,
  accessibleImpacts: [],
  activeHazards: [],
  title: '',
  summary: '',
  observedDate: HUB_REFERENCE_DATE,
  evidenceModality: 'text_description',
  evidenceDescription: '',
  evidenceUrl: '',
  evidenceFileMeta: null,
  exifWarningAccepted: false,
  agencyRef: '',
  safeDistanceConfirmed: false,
  allowIncompleteLocationDraft: false,
};

function toggleArrayValue(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export default function ReportIntakePanel({ onSaveReport, lowBandwidth = false }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');
  const [lastSavedPacket, setLastSavedPacket] = useState(null);

  const districtSuggestions = useMemo(() => {
    const matches = JURISDICTIONS.filter((j) => j.state === form.state).map((j) => j.district);
    return [...new Set(matches)];
  }, [form.state]);

  const locationAssessment = useMemo(
    () =>
      assessLocationDetail({
        state: form.state,
        district: form.district,
        wardOrLocality: form.wardOrLocality,
        nearestLandmark: form.nearestLandmark,
        segmentNote: form.segmentNote,
      }),
    [form.state, form.district, form.wardOrLocality, form.nearestLandmark, form.segmentNote],
  );

  const liveRouting = useMemo(
    () =>
      resolveAuthorityRouting({
        state: form.state,
        district: form.district,
        wardOrLocality: form.wardOrLocality,
        nearestLandmark: form.nearestLandmark,
        segmentNote: form.segmentNote,
        assetType: form.assetType,
        roadClass: form.roadClass,
        incidentTrigger: form.incidentTrigger,
        severity: form.severity,
        activeHazards: form.activeHazards,
        accessibleImpacts: form.accessibleImpacts,
        spansMultipleAgencies: form.spansMultipleAgencies,
      }),
    [
      form.state,
      form.district,
      form.wardOrLocality,
      form.nearestLandmark,
      form.segmentNote,
      form.assetType,
      form.roadClass,
      form.incidentTrigger,
      form.severity,
      form.activeHazards,
      form.accessibleImpacts,
      form.spansMultipleAgencies,
    ],
  );

  const combinedText = `${form.title} ${form.wardOrLocality} ${form.nearestLandmark} ${form.summary} ${form.evidenceDescription}`;
  const privacyPreview = useMemo(
    () => detectSensitiveRedactions(combinedText, { max: 2000, multiline: true }),
    [combinedText],
  );
  const unsafeCheck = useMemo(
    () => checkForUnsafeClearanceInstructions(`${form.summary} ${form.evidenceDescription}`),
    [form.summary, form.evidenceDescription],
  );

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    setStatusMessage('');
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      updateField('evidenceFileMeta', null);
      return;
    }
    updateField('evidenceFileMeta', {
      name: file.name,
      type: file.type,
      size: file.size,
      storedBlob: false,
      exifWarningAccepted: form.exifWarningAccepted,
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validation = validateReportDraft({
      ...form,
      requireCompleteLocation: !form.allowIncompleteLocationDraft,
      evidenceFileMeta: form.evidenceFileMeta
        ? {
            mimeType: form.evidenceFileMeta.type,
            sizeBytes: form.evidenceFileMeta.size,
            exifWarningAccepted: form.exifWarningAccepted,
          }
        : null,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      setLastSavedPacket(null);
      setStatusMessage(
        'Please fix the highlighted fields before saving your local coordination report.',
      );
      return;
    }

    const packet = buildLocalReportPacket({
      ...form,
      evidenceFileMeta: form.evidenceFileMeta
        ? {
            ...form.evidenceFileMeta,
            exifWarningAccepted: form.exifWarningAccepted,
          }
        : null,
    });
    const saveResult = onSaveReport(packet);
    setErrors({});
    setLastSavedPacket(saveResult?.record || packet);
    setStatusMessage(
      saveResult?.persistedToDisk
        ? `Saved locally with tracking reference ${packet.trackingRef}. Not submitted to any government server.`
        : `Saved in session memory with tracking reference ${packet.trackingRef}. Not submitted to any government server.`,
    );
    setForm((prev) => ({
      ...INITIAL_FORM,
      state: prev.state,
      district: prev.district,
    }));
  };

  return (
    <section className="edch-panel" aria-labelledby="intake-heading">
      <h2 id="intake-heading">Prepare a blocked-access or debris report (local only)</h2>
      <p className="edch-muted">
        Use this low-bandwidth form to check priority, identify responsible authorities, protect
        sensitive operational routes, and save a redacted local tracking packet. Civic Help Setu
        does <strong>not</strong> transmit reports to government servers.
      </p>

      {liveRouting.triage.emergencyCallRecommended && (
        <div className="edch-callout edch-callout--danger" role="alert">
          <strong>Possible immediate emergency hazard:</strong> Call <strong>112 (ERSS)</strong>{' '}
          or contact your DDMA / SDMA from a safe distance right away. Do not wait for this form or
          approach downed power lines, active fire, moving water, or unstable debris.
        </div>
      )}

      {unsafeCheck.unsafe && (
        <div className="edch-callout edch-callout--danger" role="alert">
          <strong>Safety warning — unsafe DIY clearance wording detected:</strong>
          <ul className="edch-list">
            {unsafeCheck.hits.map((hit) => (
              <li key={hit.code}>{hit.reason}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="edch-intake-grid">
        <form className="edch-form" onSubmit={handleSubmit} noValidate>
          <fieldset className="edch-fieldset">
            <legend>1. Approximate public location (no GPS pin or house number)</legend>
            <div className="edch-field-row">
              <div className="edch-field">
                <label htmlFor="edch-state">State / UT</label>
                <input
                  id="edch-state"
                  list="edch-state-list"
                  value={form.state}
                  onChange={(e) => updateField('state', e.target.value)}
                  aria-invalid={Boolean(errors.state)}
                  aria-describedby={errors.state ? 'edch-state-err' : undefined}
                />
                <datalist id="edch-state-list">
                  {KNOWN_STATES.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
                {errors.state && (
                  <p id="edch-state-err" className="edch-error" role="alert">
                    {errors.state}
                  </p>
                )}
              </div>

              <div className="edch-field">
                <label htmlFor="edch-district">District / city</label>
                <input
                  id="edch-district"
                  list="edch-district-list"
                  value={form.district}
                  onChange={(e) => updateField('district', e.target.value)}
                  aria-invalid={Boolean(errors.district)}
                  aria-describedby={errors.district ? 'edch-district-err' : undefined}
                />
                <datalist id="edch-district-list">
                  {districtSuggestions.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
                {errors.district && (
                  <p id="edch-district-err" className="edch-error" role="alert">
                    {errors.district}
                  </p>
                )}
              </div>
            </div>

            <div className="edch-field">
              <label htmlFor="edch-ward">Ward / locality / panchayat</label>
              <input
                id="edch-ward"
                value={form.wardOrLocality}
                onChange={(e) => updateField('wardOrLocality', e.target.value)}
                placeholder="e.g., Ward 14, Station Bazaar area"
                aria-invalid={Boolean(errors.wardOrLocality)}
                aria-describedby="edch-ward-hint"
              />
              <p id="edch-ward-hint" className={errors.wardOrLocality ? 'edch-error' : 'edch-hint'}>
                {errors.wardOrLocality ||
                  'Give a public area name. Avoid flat/house numbers or exact coordinates.'}
              </p>
            </div>

            <div className="edch-field">
              <label htmlFor="edch-landmark">Nearest public landmark or junction</label>
              <input
                id="edch-landmark"
                value={form.nearestLandmark}
                onChange={(e) => updateField('nearestLandmark', e.target.value)}
                placeholder="e.g., Opposite government primary school bus stop"
                aria-invalid={Boolean(errors.nearestLandmark)}
                aria-describedby="edch-landmark-hint"
              />
              <p
                id="edch-landmark-hint"
                className={errors.nearestLandmark ? 'edch-error' : 'edch-hint'}
              >
                {errors.nearestLandmark ||
                  'Describe a public landmark or crossing so crews can locate the stretch safely.'}
              </p>
            </div>

            <div className="edch-field">
              <label htmlFor="edch-segment">Side / segment note (optional)</label>
              <input
                id="edch-segment"
                value={form.segmentNote}
                onChange={(e) => updateField('segmentNote', e.target.value)}
                placeholder="e.g., East culvert inlet, outer carriageway edge"
              />
            </div>

            <div
              className={`edch-callout edch-callout--${
                locationAssessment.quality === 'sufficient'
                  ? 'info'
                  : 'warning'
              }`}
              role="status"
            >
              <strong>Location detail quality:</strong> {locationAssessment.quality}
              {locationAssessment.prompts.length > 0 && (
                <ul className="edch-list">
                  {locationAssessment.prompts.map((prompt, idx) => (
                    <li key={idx}>{prompt}</li>
                  ))}
                </ul>
              )}
            </div>

            <label className="edch-check">
              <input
                type="checkbox"
                checked={form.allowIncompleteLocationDraft}
                onChange={(e) => updateField('allowIncompleteLocationDraft', e.target.checked)}
              />
              <span>
                Save as incomplete draft if I do not yet have full landmark details (flags status
                as &ldquo;Needs approximate location&rdquo;)
              </span>
            </label>
          </fieldset>

          <fieldset className="edch-fieldset">
            <legend>2. Blocked asset, incident trigger &amp; hazards</legend>
            <div className="edch-field-row">
              <div className="edch-field">
                <label htmlFor="edch-asset">Blocked public asset</label>
                <select
                  id="edch-asset"
                  value={form.assetType}
                  onChange={(e) => updateField('assetType', e.target.value)}
                >
                  {ASSET_TYPES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="edch-field">
                <label htmlFor="edch-road-class">Road / custodian class</label>
                <select
                  id="edch-road-class"
                  value={form.roadClass}
                  onChange={(e) => updateField('roadClass', e.target.value)}
                >
                  {ROAD_CLASSES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="edch-field-row">
              <div className="edch-field">
                <label htmlFor="edch-trigger">Incident trigger</label>
                <select
                  id="edch-trigger"
                  value={form.incidentTrigger}
                  onChange={(e) => updateField('incidentTrigger', e.target.value)}
                >
                  {INCIDENT_TRIGGERS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="edch-field">
                <label htmlFor="edch-severity">Blockage severity</label>
                <select
                  id="edch-severity"
                  value={form.severity}
                  onChange={(e) => updateField('severity', e.target.value)}
                >
                  <option value="full_blockage">Full blockage (impassable)</option>
                  <option value="partial_blockage">Partial blockage (narrow bypass exists)</option>
                  <option value="minor_obstruction">Minor obstruction (no route blockage)</option>
                </select>
              </div>
            </div>

            <div className="edch-field">
              <label htmlFor="edch-date">Date observed</label>
              <input
                id="edch-date"
                type="date"
                value={form.observedDate}
                onChange={(e) => updateField('observedDate', e.target.value)}
                aria-invalid={Boolean(errors.observedDate)}
              />
              {errors.observedDate && (
                <p className="edch-error" role="alert">
                  {errors.observedDate}
                </p>
              )}
            </div>

            <div className="edch-check-group">
              <p className="edch-label-strong">Emergency-service &amp; accessibility impact</p>
              {ACCESSIBLE_IMPACT_OPTIONS.map((opt) => (
                <label key={opt.id} className="edch-check">
                  <input
                    type="checkbox"
                    checked={form.accessibleImpacts.includes(opt.id)}
                    onChange={() =>
                      updateField(
                        'accessibleImpacts',
                        toggleArrayValue(form.accessibleImpacts, opt.id),
                      )
                    }
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>

            <div className="edch-check-group">
              <p className="edch-label-strong">Active safety hazards visible from a distance</p>
              {ACTIVE_HAZARD_OPTIONS.map((opt) => (
                <label key={opt.id} className="edch-check">
                  <input
                    type="checkbox"
                    checked={form.activeHazards.includes(opt.id)}
                    onChange={() =>
                      updateField('activeHazards', toggleArrayValue(form.activeHazards, opt.id))
                    }
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>

            <label className="edch-check">
              <input
                type="checkbox"
                checked={form.spansMultipleAgencies}
                onChange={(e) => updateField('spansMultipleAgencies', e.target.checked)}
              />
              <span>
                This barrier crosses agency boundaries (e.g., municipal drain meeting a state PWD
                road or NH junction)
              </span>
            </label>
          </fieldset>

          <fieldset className="edch-fieldset">
            <legend>3. Plain-language description &amp; accessible evidence</legend>
            <div className="edch-field">
              <label htmlFor="edch-title">Short title (optional)</label>
              <input
                id="edch-title"
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="e.g., Fallen tree blocking culvert access road"
              />
            </div>

            <div className="edch-field">
              <label htmlFor="edch-summary">What is blocked?</label>
              <textarea
                id="edch-summary"
                rows={lowBandwidth ? 3 : 4}
                value={form.summary}
                onChange={(e) => updateField('summary', e.target.value)}
                placeholder="Describe debris size, approximate width blocked, and safe bypass if any. Do not include names, phone numbers, or sensitive emergency staging routes."
                aria-invalid={Boolean(errors.summary)}
                aria-describedby={errors.summary ? 'edch-summary-err' : undefined}
              />
              {errors.summary && (
                <p id="edch-summary-err" className="edch-error" role="alert">
                  {errors.summary}
                </p>
              )}
            </div>

            <div className="edch-field">
              <label htmlFor="edch-evidence-mode">Accessible evidence method</label>
              <select
                id="edch-evidence-mode"
                value={form.evidenceModality}
                onChange={(e) => updateField('evidenceModality', e.target.value)}
              >
                {EVIDENCE_MODALITIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            {form.evidenceModality === 'photo_metadata_only' && (
              <div className="edch-subbox">
                <div className="edch-field">
                  <label htmlFor="edch-file">
                    Select photo to record metadata only (file is never uploaded or stored)
                  </label>
                  <input
                    id="edch-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                  />
                  {errors.evidenceFileMeta && (
                    <p className="edch-error" role="alert">
                      {errors.evidenceFileMeta}
                    </p>
                  )}
                  {form.evidenceFileMeta && (
                    <p className="edch-hint">
                      Metadata only: {form.evidenceFileMeta.type || 'unknown type'},{' '}
                      {Math.round((form.evidenceFileMeta.size || 0) / 1024)} KB — image bytes are
                      not stored.
                    </p>
                  )}
                </div>

                <label className="edch-check">
                  <input
                    type="checkbox"
                    checked={form.exifWarningAccepted}
                    onChange={(e) => updateField('exifWarningAccepted', e.target.checked)}
                  />
                  <span>
                    I understand I should strip GPS/EXIF metadata and avoid faces, children, or
                    licence plates before submitting any photo to an official portal.
                  </span>
                </label>
              </div>
            )}

            {form.evidenceModality === 'official_notice_url' && (
              <div className="edch-field">
                <label htmlFor="edch-evidence-url">HTTPS link to official public notice</label>
                <input
                  id="edch-evidence-url"
                  type="url"
                  value={form.evidenceUrl}
                  onChange={(e) => updateField('evidenceUrl', e.target.value)}
                  placeholder="https://..."
                  aria-invalid={Boolean(errors.evidenceUrl)}
                />
                {errors.evidenceUrl && (
                  <p className="edch-error" role="alert">
                    {errors.evidenceUrl}
                  </p>
                )}
              </div>
            )}

            {(form.evidenceModality === 'photo_metadata_only' ||
              form.evidenceModality === 'audio_transcript_note' ||
              form.evidenceModality === 'text_description') && (
              <div className="edch-field">
                <label htmlFor="edch-evidence-desc">
                  {form.evidenceModality === 'photo_metadata_only'
                    ? 'Alt-text description for screen readers & low-bandwidth review'
                    : form.evidenceModality === 'audio_transcript_note'
                      ? 'Spoken summary / transcript'
                      : 'Additional accessible observation notes (optional)'}
                </label>
                <textarea
                  id="edch-evidence-desc"
                  rows={2}
                  value={form.evidenceDescription}
                  onChange={(e) => updateField('evidenceDescription', e.target.value)}
                  aria-invalid={Boolean(errors.evidenceDescription)}
                />
                {errors.evidenceDescription && (
                  <p className="edch-error" role="alert">
                    {errors.evidenceDescription}
                  </p>
                )}
              </div>
            )}

            <div className="edch-field">
              <label htmlFor="edch-agency-ref">
                Official portal reference already issued (optional — masked before saving)
              </label>
              <input
                id="edch-agency-ref"
                value={form.agencyRef}
                onChange={(e) => updateField('agencyRef', e.target.value)}
                placeholder="e.g., GRV-2026-99412"
              />
              {form.agencyRef && (
                <p className="edch-hint">
                  Stored masked as: <strong>{maskReferenceId(form.agencyRef)}</strong>
                </p>
              )}
            </div>
          </fieldset>

          {privacyPreview.changed && (
            <div className="edch-callout edch-callout--warning" role="status">
              <strong>Automatic privacy &amp; route redaction active:</strong> Personal data,
              coordinates, house numbers, or reference IDs will be masked before saving.
              {privacyPreview.routeExposure.flagged && (
                <span>
                  {' '}
                  Sensitive operational route details detected (
                  {privacyPreview.routeExposure.reasons.join(', ')}) and will be withheld from
                  public summaries.
                </span>
              )}
            </div>
          )}

          <label className="edch-check edch-check--required">
            <input
              type="checkbox"
              checked={form.safeDistanceConfirmed}
              onChange={(e) => updateField('safeDistanceConfirmed', e.target.checked)}
              aria-invalid={Boolean(errors.safeDistanceConfirmed)}
            />
            <span>
              I observed this issue from a safe public distance and did not enter floodwater,
              active fire, downed wires, or unstable debris.
            </span>
          </label>
          {errors.safeDistanceConfirmed && (
            <p className="edch-error" role="alert">
              {errors.safeDistanceConfirmed}
            </p>
          )}

          <div className="edch-actions">
            <button type="submit" className="edch-btn edch-btn--primary">
              Save local coordination report
            </button>
          </div>

          {statusMessage && (
            <p className="edch-status-msg" role="status" aria-live="polite">
              {statusMessage}
            </p>
          )}

          {lastSavedPacket && (
            <div className="edch-callout edch-callout--info" role="status">
              <strong>Local packet ready:</strong> Tracking ref{' '}
              <code>{lastSavedPacket.trackingRef}</code> · Checksum{' '}
              <code>{lastSavedPacket.checksum}</code> · Status{' '}
              <strong>{lastSavedPacket.status.replace(/_/g, ' ')}</strong> ·{' '}
              <code>{lastSavedPacket.submissionState}</code>
            </div>
          )}
        </form>

        <aside className="edch-aside-card" aria-labelledby="routing-preview-heading">
          <h3 id="routing-preview-heading">Live routing &amp; priority preview</h3>
          <dl className="edch-dl">
            <dt>Triage class</dt>
            <dd>
              <span
                className={`edch-badge edch-badge--${
                  liveRouting.triage.triageClass === 'immediate_emergency_hazard'
                    ? 'danger'
                    : liveRouting.triage.triageClass === 'routine_maintenance'
                      ? 'info'
                      : 'warning'
                }`}
              >
                {liveRouting.triage.triageClass.replace(/_/g, ' ')}
              </span>
            </dd>
            <dt>Priority tier</dt>
            <dd>{liveRouting.triage.priorityTier.replace(/_/g, ' ')}</dd>
            <dt>Ownership mode</dt>
            <dd>{liveRouting.ownershipMode.replace(/_/g, ' ')}</dd>
            <dt>Lead authority</dt>
            <dd>{liveRouting.primaryAgency}</dd>
            {liveRouting.coordinatingAgencies.length > 0 && (
              <>
                <dt>Coordinating agencies</dt>
                <dd>
                  <ul className="edch-list">
                    {liveRouting.coordinatingAgencies.map((agency) => (
                      <li key={agency}>{agency}</li>
                    ))}
                  </ul>
                </dd>
              </>
            )}
            <dt>Emergency-access flag</dt>
            <dd>
              {liveRouting.triage.affectsEmergencyAccess
                ? 'Yes — operational route specifics withheld'
                : 'No emergency-service route impact selected'}
            </dd>
          </dl>

          <p className="edch-small">{liveRouting.routingReason}</p>
          {liveRouting.multiAgencyAdvisory && (
            <div className="edch-callout edch-callout--warning">
              {liveRouting.multiAgencyAdvisory}
            </div>
          )}

          {liveRouting.sourceIds.length > 0 && (
            <div>
              <h4>Official portals for this routing</h4>
              <ul className="edch-list">
                {liveRouting.sourceIds.map((sid) => {
                  const src = SOURCE_BY_ID.get(sid);
                  const href = safeOfficialUrl(src?.url || '');
                  if (!src || !href) return null;
                  return (
                    <li key={sid}>
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        {src.title}
                      </a>{' '}
                      <span className="edch-muted">
                        ({src.jurisdiction}, verified {src.lastVerifiedAt})
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
