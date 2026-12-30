import { useMemo, useState } from 'react';
import {
  BARRIER_CATEGORIES,
  CLAIM_TYPES,
  LOCATION_PRECISION_OPTIONS,
  OFFICIAL_SOURCES,
  SEVERITY_LEVELS,
  WORKFLOW_META,
} from './catalog.js';
import { buildAuditPacket, previewDraftConflicts } from './engine.js';
import {
  applyApproximateLocation,
  detectRedactions,
  maskReferenceId,
  safeOfficialUrl,
} from './privacy.js';
import { validateAuditDraft } from './schema.js';
import { saveLocalReport } from './storage.js';

const INITIAL_FORM = {
  shelterId: '',
  barrierCategory: 'entrance_access',
  claimType: 'barrier_present',
  severity: 'high_exclusion',
  reporterRole: 'Community observer',
  observedDate: WORKFLOW_META.referenceDate,
  locationPrecision: 'ward_zone',
  approximateArea: '',
  summary: '',
  evidenceNote: '',
  evidenceUrl: '',
  externalReference: '',
  noFacesOrIds: false,
  metadataStripped: false,
  privacyConfirmed: false,
};

export default function AuditReportForm({
  shelters = [],
  allReports = [],
  prefillShelterId = '',
  onSavedReport = null,
}) {
  const [form, setForm] = useState(() => ({
    ...INITIAL_FORM,
    shelterId: prefillShelterId || shelters[0]?.id || '',
    approximateArea:
      shelters.find((s) => s.id === (prefillShelterId || shelters[0]?.id))?.approximateZone || '',
  }));
  const [activePrefill, setActivePrefill] = useState(prefillShelterId);
  const [fieldErrors, setFieldErrors] = useState({});
  const [feedback, setFeedback] = useState('');
  const [latestPacket, setLatestPacket] = useState(null);
  const [copied, setCopied] = useState(false);

  if (prefillShelterId && prefillShelterId !== activePrefill) {
    setActivePrefill(prefillShelterId);
    const match = shelters.find((s) => s.id === prefillShelterId);
    setForm((prev) => ({
      ...prev,
      shelterId: prefillShelterId,
      approximateArea: match?.approximateZone || prev.approximateArea,
    }));
  }

  const selectedShelter = useMemo(
    () => shelters.find((s) => s.id === form.shelterId) || null,
    [shelters, form.shelterId],
  );

  const summaryRedaction = useMemo(() => detectRedactions(form.summary), [form.summary]);
  const evidenceRedaction = useMemo(
    () => detectRedactions(form.evidenceNote, { max: 500 }),
    [form.evidenceNote],
  );
  const locationPreview = useMemo(
    () => applyApproximateLocation(form.approximateArea, form.locationPrecision),
    [form.approximateArea, form.locationPrecision],
  );
  const maskedExtRef = useMemo(
    () => maskReferenceId(form.externalReference),
    [form.externalReference],
  );
  const redactionActive =
    summaryRedaction.changed || evidenceRedaction.changed || locationPreview.wasCoarsened;

  const liveConflicts = useMemo(
    () => previewDraftConflicts(form, allReports),
    [form, allReports],
  );

  function updateField(name, value) {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'shelterId') {
        const match = shelters.find((s) => s.id === value);
        if (match && !prev.approximateArea.trim()) {
          next.approximateArea = match.approximateZone;
        }
      }
      return next;
    });
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    if (feedback) setFeedback('');
    if (copied) setCopied(false);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const validation = validateAuditDraft(form);
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setFeedback('Fix the highlighted fields before creating your local audit packet.');
      return;
    }

    const packet = buildAuditPacket(
      {
        ...form,
        id: `rep-local-${Date.now()}`,
        evidenceNote: [
          form.evidenceNote.trim(),
          form.noFacesOrIds ? 'Checklist: no faces, minors, or personal IDs.' : '',
          form.metadataStripped ? 'Checklist: photo/audio EXIF metadata stripped before external share.' : '',
        ]
          .filter(Boolean)
          .join(' '),
      },
      selectedShelter,
      OFFICIAL_SOURCES,
      allReports,
    );

    const saved = saveLocalReport(packet);
    setLatestPacket(packet);
    setFieldErrors({});
    setFeedback(
      saved.persistedToDisk
        ? `Saved locally with tracking ref ${packet.referenceCode}. This has NOT been submitted to any government portal.`
        : `Saved in memory for this session (${packet.referenceCode}). Local browser storage is unavailable.`,
    );
    if (typeof onSavedReport === 'function') {
      onSavedReport(saved.reports, saved.report);
    }
  }

  async function handleCopyPacket() {
    if (!latestPacket?.plainTextBrief) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(latestPacket.plainTextBrief);
        setCopied(true);
        setFeedback('Copied redacted audit packet to clipboard.');
        return;
      }
    } catch {
      // Fallback message below.
    }
    setFeedback('Clipboard access unavailable — select and copy the text box below.');
  }

  return (
    <section aria-labelledby="esab-form-heading">
      <h2 id="esab-form-heading" className="esab-section-title">
        Document accessibility barrier (local-only draft)
      </h2>
      <p className="esab-lead">
        Create a privacy-safe audit record and authority escalation packet on this device.
        Nothing is sent to government servers or stored with personal contacts, exact GPS
        coordinates, or home addresses. All entries remain <strong>unverified reports</strong>{' '}
        and never certify a shelter as accessible.
      </p>

      <div className="esab-callout esab-callout--warning" role="note">
        <strong>Evidence privacy reminder:</strong> Do not record faces of evacuees, minors,
        medical documents, Aadhaar/UDID numbers, or exact house/flat numbers. This tool stores
        redacted text notes only — no files are uploaded.
      </div>

      <form onSubmit={handleSubmit} noValidate className="esab-form">
        <div className="esab-form-grid">
          <div className="esab-field">
            <label htmlFor="esab-shelter">Designated shelter *</label>
            <select
              id="esab-shelter"
              value={form.shelterId}
              onChange={(e) => updateField('shelterId', e.target.value)}
              aria-invalid={Boolean(fieldErrors.shelterId)}
              aria-describedby={fieldErrors.shelterId ? 'esab-err-shelter' : undefined}
            >
              <option value="">Choose a shelter</option>
              {shelters.map((sh) => (
                <option key={sh.id} value={sh.id}>
                  {sh.name} ({sh.approximateZone})
                </option>
              ))}
            </select>
            {fieldErrors.shelterId && (
              <p id="esab-err-shelter" className="esab-field-error">
                {fieldErrors.shelterId}
              </p>
            )}
          </div>

          <div className="esab-field">
            <label htmlFor="esab-category">Barrier category *</label>
            <select
              id="esab-category"
              value={form.barrierCategory}
              onChange={(e) => updateField('barrierCategory', e.target.value)}
              aria-invalid={Boolean(fieldErrors.barrierCategory)}
              aria-describedby={fieldErrors.barrierCategory ? 'esab-err-category' : undefined}
            >
              {BARRIER_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
            {fieldErrors.barrierCategory && (
              <p id="esab-err-category" className="esab-field-error">
                {fieldErrors.barrierCategory}
              </p>
            )}
          </div>

          <div className="esab-field">
            <label htmlFor="esab-claim">Observation type *</label>
            <select
              id="esab-claim"
              value={form.claimType}
              onChange={(e) => updateField('claimType', e.target.value)}
              aria-invalid={Boolean(fieldErrors.claimType)}
              aria-describedby="esab-claim-hint"
            >
              {CLAIM_TYPES.map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {ct.label}
                </option>
              ))}
            </select>
            <small id="esab-claim-hint" className="esab-help-text">
              {CLAIM_TYPES.find((c) => c.id === form.claimType)?.note}
            </small>
          </div>

          <div className="esab-field">
            <label htmlFor="esab-severity">Impact level *</label>
            <select
              id="esab-severity"
              value={form.severity}
              onChange={(e) => updateField('severity', e.target.value)}
            >
              {SEVERITY_LEVELS.map((sev) => (
                <option key={sev.id} value={sev.id}>
                  {sev.label}
                </option>
              ))}
            </select>
          </div>

          <div className="esab-field">
            <label htmlFor="esab-date">Observation date (YYYY-MM-DD) *</label>
            <input
              id="esab-date"
              type="date"
              value={form.observedDate}
              onChange={(e) => updateField('observedDate', e.target.value)}
              aria-invalid={Boolean(fieldErrors.observedDate)}
              aria-describedby={fieldErrors.observedDate ? 'esab-err-date' : undefined}
            />
            {fieldErrors.observedDate && (
              <p id="esab-err-date" className="esab-field-error">
                {fieldErrors.observedDate}
              </p>
            )}
          </div>

          <div className="esab-field">
            <label htmlFor="esab-role">Observer role (no personal names)</label>
            <select
              id="esab-role"
              value={form.reporterRole}
              onChange={(e) => updateField('reporterRole', e.target.value)}
            >
              <option value="Community observer">Community observer</option>
              <option value="Volunteer accessibility auditor">Volunteer accessibility auditor</option>
              <option value="Caregiver / family member">Caregiver / family member</option>
              <option value="Shelter desk volunteer">Shelter desk volunteer</option>
            </select>
          </div>
        </div>

        <fieldset className="esab-fieldset">
          <legend>Approximate-location controls (privacy protection)</legend>
          <div className="esab-form-grid">
            <div className="esab-field">
              <label htmlFor="esab-precision">Location precision *</label>
              <select
                id="esab-precision"
                value={form.locationPrecision}
                onChange={(e) => updateField('locationPrecision', e.target.value)}
              >
                {LOCATION_PRECISION_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <small className="esab-help-text">
                {LOCATION_PRECISION_OPTIONS.find((o) => o.id === form.locationPrecision)?.guidance}
              </small>
            </div>

            <div className="esab-field">
              <label htmlFor="esab-area">Approximate public area *</label>
              <input
                id="esab-area"
                type="text"
                value={form.approximateArea}
                onChange={(e) => updateField('approximateArea', e.target.value)}
                placeholder="e.g., West entrance ramp side, Ward 4 shelter"
                aria-invalid={Boolean(fieldErrors.approximateArea)}
                aria-describedby={fieldErrors.approximateArea ? 'esab-err-area' : undefined}
              />
              {fieldErrors.approximateArea && (
                <p id="esab-err-area" className="esab-field-error">
                  {fieldErrors.approximateArea}
                </p>
              )}
              {locationPreview.wasCoarsened && (
                <p className="esab-redaction-note" role="status">
                  <strong>Location coarsened:</strong> Stored preview:{' '}
                  <code>{locationPreview.approximateArea}</code>
                </p>
              )}
            </div>
          </div>
        </fieldset>

        <div className="esab-field">
          <label htmlFor="esab-summary">Barrier observation summary (plain language) *</label>
          <textarea
            id="esab-summary"
            rows={4}
            value={form.summary}
            onChange={(e) => updateField('summary', e.target.value)}
            placeholder="Describe the physical, communication, or sanitation barrier without naming people or giving phone numbers."
            aria-invalid={Boolean(fieldErrors.summary)}
            aria-describedby={fieldErrors.summary ? 'esab-err-summary' : 'esab-summary-hint'}
          />
          <small id="esab-summary-hint" className="esab-help-text">
            Phone numbers, emails, Aadhaar/UDID IDs, exact GPS coordinates, and flat/house
            numbers are automatically redacted before local save or export.
          </small>
          {fieldErrors.summary && (
            <p id="esab-err-summary" className="esab-field-error">
              {fieldErrors.summary}
            </p>
          )}
        </div>

        <div className="esab-form-grid">
          <div className="esab-field">
            <label htmlFor="esab-evidence-note">Evidence note (optional, text only)</label>
            <textarea
              id="esab-evidence-note"
              rows={2}
              value={form.evidenceNote}
              onChange={(e) => updateField('evidenceNote', e.target.value)}
              placeholder="e.g., 2 non-identifying photos kept offline with EXIF removed"
            />
          </div>

          <div className="esab-field">
            <label htmlFor="esab-evidence-url">Public official notice URL (optional)</label>
            <input
              id="esab-evidence-url"
              type="url"
              value={form.evidenceUrl}
              onChange={(e) => updateField('evidenceUrl', e.target.value)}
              placeholder="https://www.osdma.org/shelter-locations/"
              aria-invalid={Boolean(fieldErrors.evidenceUrl)}
              aria-describedby={fieldErrors.evidenceUrl ? 'esab-err-url' : undefined}
            />
            {fieldErrors.evidenceUrl && (
              <p id="esab-err-url" className="esab-field-error">
                {fieldErrors.evidenceUrl}
              </p>
            )}
          </div>

          <div className="esab-field">
            <label htmlFor="esab-ext-ref">External portal ref, if already filed (optional)</label>
            <input
              id="esab-ext-ref"
              type="text"
              value={form.externalReference}
              onChange={(e) => updateField('externalReference', e.target.value)}
              placeholder="Only last 4 characters are shown"
            />
            {maskedExtRef && (
              <small className="esab-help-text">
                Masked preview: <code>{maskedExtRef}</code>
              </small>
            )}
          </div>
        </div>

        {redactionActive && (
          <div className="esab-callout esab-callout--info" role="status" aria-live="polite">
            <strong>Privacy redaction active:</strong> Sensitive details, coordinates, or IDs were
            masked in the local save preview.
            {summaryRedaction.changed && (
              <p className="esab-small-margin">
                Redacted summary: <code>{summaryRedaction.redacted}</code>
              </p>
            )}
          </div>
        )}

        {liveConflicts.duplicateMatches.length > 0 && (
          <div className="esab-callout esab-callout--warning" role="status">
            <strong>Possible duplicate detected:</strong> Your draft closely matches{' '}
            {liveConflicts.duplicateMatches.length} existing report(s) for this shelter and
            barrier (e.g., <code>{liveConflicts.duplicateMatches[0].referenceCode}</code>). If
            saved, it will be grouped into a duplicate cluster rather than double-counted.
          </div>
        )}

        {liveConflicts.contradictionMatches.length > 0 && (
          <div className="esab-callout esab-callout--danger" role="status">
            <strong>Contradictory report detected:</strong> Existing report(s) for this shelter
            and barrier make an opposing claim (e.g.,{' '}
            <code>{liveConflicts.contradictionMatches[0].referenceCode}</code>:{' '}
            {liveConflicts.contradictionMatches[0].claimType}). Both claims will remain visible
            for authority verification.
          </div>
        )}

        <fieldset className="esab-fieldset">
          <legend>Evidence privacy checklist</legend>
          <label className="esab-checkbox">
            <input
              type="checkbox"
              checked={form.noFacesOrIds}
              onChange={(e) => updateField('noFacesOrIds', e.target.checked)}
            />
            <span>Any offline photos/videos I keep exclude faces, minors, and personal IDs.</span>
          </label>
          <label className="esab-checkbox">
            <input
              type="checkbox"
              checked={form.metadataStripped}
              onChange={(e) => updateField('metadataStripped', e.target.checked)}
            />
            <span>I will strip GPS/EXIF metadata before uploading evidence to an official portal.</span>
          </label>
          <label className="esab-checkbox">
            <input
              type="checkbox"
              checked={form.privacyConfirmed}
              onChange={(e) => updateField('privacyConfirmed', e.target.checked)}
              aria-invalid={Boolean(fieldErrors.privacyConfirmed)}
              aria-describedby={fieldErrors.privacyConfirmed ? 'esab-err-privacy' : undefined}
            />
            <span>
              <strong>
                I confirm this draft contains no resident names, personal phones, Aadhaar/UDID,
                medical records, exact GPS, or home addresses. *
              </strong>
            </span>
          </label>
          {fieldErrors.privacyConfirmed && (
            <p id="esab-err-privacy" className="esab-field-error">
              {fieldErrors.privacyConfirmed}
            </p>
          )}
        </fieldset>

        <div className="esab-actions-row">
          <button type="submit" className="esab-btn esab-btn--primary">
            Generate redacted audit packet &amp; save locally
          </button>
          <button
            type="button"
            className="esab-btn"
            onClick={() => {
              setForm({
                ...INITIAL_FORM,
                shelterId: selectedShelter?.id || shelters[0]?.id || '',
                approximateArea: selectedShelter?.approximateZone || '',
              });
              setFieldErrors({});
              setFeedback('Draft form cleared.');
            }}
          >
            Clear form
          </button>
        </div>

        {feedback && (
          <p className="esab-status-banner" role="status" aria-live="polite">
            {feedback}
          </p>
        )}
      </form>

      {latestPacket && (
        <div className="esab-card esab-card--highlight" aria-live="polite">
          <h3>
            Latest prepared packet — <code>{latestPacket.referenceCode}</code> (NOT SUBMITTED)
          </h3>
          <p className="esab-meta-line">
            Status: <strong>Local draft only</strong> · Integrity checksum:{' '}
            <code>{latestPacket.checksum}</code> · Accessibility certified:{' '}
            <strong>No (single self-reports never certify)</strong>
          </p>
          <textarea
            readOnly
            rows={10}
            className="esab-packet-box"
            aria-label="Generated redacted audit packet text"
            value={latestPacket.plainTextBrief}
          />
          <div className="esab-actions-row">
            <button type="button" className="esab-btn esab-btn--primary" onClick={handleCopyPacket}>
              {copied ? 'Copied packet' : 'Copy plain-text packet'}
            </button>
            {latestPacket.routing?.steps?.map((step) =>
              step.portalUrl ? (
                <a
                  key={step.tier}
                  className="esab-link-btn"
                  href={safeOfficialUrl(step.portalUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open {step.portalLabel}
                </a>
              ) : null,
            )}
          </div>
        </div>
      )}
    </section>
  );
}
