import { useMemo, useState } from 'react';
import {
  NAVIGATOR_META,
  OFFICIAL_SOURCES,
} from './catalog.js';
import { buildIssueReportPacket } from './engine.js';
import {
  detectSensitiveRedactions,
  maskReferenceId,
  safeOfficialUrl,
} from './privacy.js';
import { validateReportDraft } from './schema.js';
import {
  deleteIssueReport,
  loadIssueReports,
  saveIssueReport,
} from './storage.js';

const ISSUE_TYPE_OPTIONS = [
  { value: 'closed_or_suspended', label: 'Location closed or temporarily suspended' },
  { value: 'inaccessible_entrance_or_toilet', label: 'Inaccessible entrance, ramp, or toilet' },
  { value: 'wrong_hours_or_location', label: 'Wrong hours, relocated, or notice mismatch' },
  { value: 'missing_water_food_or_sanitation', label: 'Water, food, or sanitation facility unavailable' },
  { value: 'duplicate_listing', label: 'Duplicate listing pointing to same physical hub' },
];

export default function IssueReportWorkflow({
  services = [],
  sources = OFFICIAL_SOURCES,
  selectedServiceId = '',
  onSelectServiceId,
}) {
  const [draft, setDraft] = useState({
    serviceId: selectedServiceId || services[0]?.id || '',
    issueType: 'inaccessible_entrance_or_toilet',
    observedDate: NAVIGATOR_META.referenceDate,
    referenceId: '',
    description: '',
    evidenceUrl: '',
    privacyConfirmed: false,
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [latestPacket, setLatestPacket] = useState(null);
  const [savedReports, setSavedReports] = useState(() => loadIssueReports());
  const [statusMessage, setStatusMessage] = useState('');

  const effectiveServiceId = selectedServiceId || draft.serviceId;
  const selectedService = useMemo(
    () => services.find((s) => s.id === effectiveServiceId) || null,
    [services, effectiveServiceId],
  );

  const redactionPreview = useMemo(
    () => detectSensitiveRedactions(draft.description, { max: 1200, multiline: true }),
    [draft.description],
  );
  const maskedRefPreview = useMemo(
    () => maskReferenceId(draft.referenceId),
    [draft.referenceId],
  );

  const handoffSources = useMemo(() => {
    const map = new Map(sources.map((s) => [s.id, s]));
    const ids = new Set(['cpgrams-main', 'sachet-ndma', 'india-gov-states', ...(selectedService?.sourceIds || [])]);
    return [...ids].map((id) => map.get(id)).filter(Boolean);
  }, [sources, selectedService]);

  function updateField(name, value) {
    setDraft((prev) => ({ ...prev, [name]: value }));
    if (name === 'serviceId' && typeof onSelectServiceId === 'function') {
      onSelectServiceId(value);
    }
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }

  function handleSubmit(e) {
    e.preventDefault();
    const candidate = { ...draft, serviceId: effectiveServiceId };
    const validation = validateReportDraft(candidate);
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setStatusMessage('Fix the highlighted fields before generating your local-only report draft.');
      return;
    }

    const packet = buildIssueReportPacket(candidate, selectedService, sources);
    const result = saveIssueReport({
      ...packet,
      id: `report-${packet.checksum}-${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
    });
    setLatestPacket(packet);
    setSavedReports(result.reports);
    setFieldErrors({});
    setStatusMessage(
      result.persistedToDisk
        ? 'Local-only redacted report saved on this device. It has NOT been submitted to any government server.'
        : 'Local-only redacted report kept in session memory (browser storage unavailable). It has NOT been submitted.',
    );
  }

  function handleCopyPacket() {
    if (!latestPacket) return;
    const text = JSON.stringify(latestPacket, null, 2);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => setStatusMessage('Redacted report draft copied to clipboard.'))
        .catch(() => setStatusMessage('Clipboard unavailable; select and copy from the preview box below.'));
    } else {
      setStatusMessage('Select and copy the redacted draft from the preview box below.');
    }
  }

  function handleDelete(id) {
    const next = deleteIssueReport(id);
    setSavedReports(next);
    setStatusMessage('Saved local report draft deleted.');
  }

  return (
    <section
      id="hdn-panel-report"
      role="tabpanel"
      aria-labelledby="hdn-tab-report"
      className="hdn-panel"
    >
      <h2 className="hdn-section-title">Safe Reporting for Closed or Inaccessible Locations</h2>
      <p className="hdn-lead">
        Prepare a privacy-redacted draft on your own device to hand off to an authorised government
        grievance or disaster-management portal. Personal details are automatically stripped out.
      </p>

      <div className="hdn-callout hdn-callout--warning" role="region" aria-label="Reporting safety notice">
        <p>
          <strong>Do not expose people at risk:</strong> Never enter resident names, informal
          sleeping locations, GPS coordinates, phone numbers, Aadhaar/PAN, ration card numbers, or
          medical details. <strong>Nothing is sent to a server by this page.</strong>
        </p>
      </div>

      <form className="hdn-form" onSubmit={handleSubmit} noValidate>
        <div className="hdn-form-grid">
          <div className="hdn-field">
            <label htmlFor="hdn-report-service">Listed location</label>
            <select
              id="hdn-report-service"
              value={effectiveServiceId}
              onChange={(e) => updateField('serviceId', e.target.value)}
              aria-invalid={Boolean(fieldErrors.serviceId)}
              aria-describedby={fieldErrors.serviceId ? 'hdn-err-service' : undefined}
            >
              <option value="">Select a listed location…</option>
              {services.map((svc) => (
                <option key={svc.id} value={svc.id}>
                  {svc.name} ({svc.districtId})
                </option>
              ))}
            </select>
            {fieldErrors.serviceId && (
              <p id="hdn-err-service" className="hdn-field-error">
                {fieldErrors.serviceId}
              </p>
            )}
          </div>

          <div className="hdn-field">
            <label htmlFor="hdn-report-type">Issue type</label>
            <select
              id="hdn-report-type"
              value={draft.issueType}
              onChange={(e) => updateField('issueType', e.target.value)}
              aria-invalid={Boolean(fieldErrors.issueType)}
              aria-describedby={fieldErrors.issueType ? 'hdn-err-type' : undefined}
            >
              {ISSUE_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {fieldErrors.issueType && (
              <p id="hdn-err-type" className="hdn-field-error">
                {fieldErrors.issueType}
              </p>
            )}
          </div>

          <div className="hdn-field">
            <label htmlFor="hdn-report-date">Date observed (YYYY-MM-DD)</label>
            <input
              id="hdn-report-date"
              type="text"
              inputMode="numeric"
              placeholder="2026-12-30"
              value={draft.observedDate}
              onChange={(e) => updateField('observedDate', e.target.value)}
              aria-invalid={Boolean(fieldErrors.observedDate)}
              aria-describedby={fieldErrors.observedDate ? 'hdn-err-date' : undefined}
            />
            {fieldErrors.observedDate && (
              <p id="hdn-err-date" className="hdn-field-error">
                {fieldErrors.observedDate}
              </p>
            )}
          </div>

          <div className="hdn-field">
            <label htmlFor="hdn-report-ref">Optional notice / memo reference (auto-masked)</label>
            <input
              id="hdn-report-ref"
              type="text"
              placeholder="e.g. DDMA-2026-1234"
              value={draft.referenceId}
              onChange={(e) => updateField('referenceId', e.target.value)}
            />
            {maskedRefPreview && (
              <p className="hdn-hint">
                Stored preview: <code>{maskedRefPreview}</code>
              </p>
            )}
          </div>
        </div>

        <div className="hdn-field">
          <label htmlFor="hdn-report-desc">What barrier, closure, or outage did you observe?</label>
          <textarea
            id="hdn-report-desc"
            rows={4}
            placeholder="Describe only the public facility condition (for example: main gate locked during listed night hours, ramp blocked by debris)."
            value={draft.description}
            onChange={(e) => updateField('description', e.target.value)}
            aria-invalid={Boolean(fieldErrors.description)}
            aria-describedby={fieldErrors.description ? 'hdn-err-desc' : 'hdn-desc-hint'}
          />
          <p id="hdn-desc-hint" className="hdn-hint">
            Minimum 12 characters. Phone numbers, emails, Aadhaar/PAN, coordinates, and reference
            codes are automatically masked before saving.
          </p>
          {fieldErrors.description && (
            <p id="hdn-err-desc" className="hdn-field-error">
              {fieldErrors.description}
            </p>
          )}
          {redactionPreview.changed && (
            <p className="hdn-redaction-preview" role="status" aria-live="polite">
              <strong>Privacy redaction active:</strong> {redactionPreview.redacted}
            </p>
          )}
        </div>

        <div className="hdn-field">
          <label htmlFor="hdn-report-url">Optional official notice URL (http/https only)</label>
          <input
            id="hdn-report-url"
            type="url"
            placeholder="https://www.osdma.org/..."
            value={draft.evidenceUrl}
            onChange={(e) => updateField('evidenceUrl', e.target.value)}
            aria-invalid={Boolean(fieldErrors.evidenceUrl)}
            aria-describedby={fieldErrors.evidenceUrl ? 'hdn-err-url' : undefined}
          />
          {fieldErrors.evidenceUrl && (
            <p id="hdn-err-url" className="hdn-field-error">
              {fieldErrors.evidenceUrl}
            </p>
          )}
        </div>

        <div>
          <label className="hdn-checkbox-row" htmlFor="hdn-report-confirm">
            <input
              id="hdn-report-confirm"
              type="checkbox"
              checked={draft.privacyConfirmed}
              onChange={(e) => updateField('privacyConfirmed', e.target.checked)}
              aria-invalid={Boolean(fieldErrors.privacyConfirmed)}
              aria-describedby={fieldErrors.privacyConfirmed ? 'hdn-err-confirm' : undefined}
            />
            <span>
              I confirm this draft contains no resident names, sleeping spots, personal phone
              numbers, Aadhaar, PAN, or medical details, and I understand Civic Help Setu does not
              transmit it automatically.
            </span>
          </label>
          {fieldErrors.privacyConfirmed && (
            <p id="hdn-err-confirm" className="hdn-field-error">
              {fieldErrors.privacyConfirmed}
            </p>
          )}
        </div>

        <div className="hdn-actions">
          <button type="submit" className="hdn-btn hdn-btn--primary">
            Generate redacted local draft
          </button>
          {latestPacket && (
            <button type="button" className="hdn-btn hdn-btn--secondary" onClick={handleCopyPacket}>
              Copy JSON draft
            </button>
          )}
        </div>

        {statusMessage && (
          <p className="hdn-feedback" role="status" aria-live="polite">
            {statusMessage}
          </p>
        )}
      </form>

      {latestPacket && (
        <div className="hdn-packet-card" aria-live="polite">
          <h3>Latest prepared draft (NOT SUBMITTED)</h3>
          <p className="hdn-small">
            Integrity checksum: <code>{latestPacket.checksum}</code> — State:{' '}
            <code>{latestPacket.submissionState}</code>
          </p>
          <pre className="hdn-code-block">{JSON.stringify(latestPacket, null, 2)}</pre>
        </div>
      )}

      <div className="hdn-official-handoff">
        <h3>Official channels for reporting or verification</h3>
        <p className="hdn-small">
          Submit real service closures or accessibility barriers directly through these official
          portals. Civic Help Setu does not collect or expose public submissions.
        </p>
        <ul className="hdn-source-list">
          {handoffSources.map((src) => {
            const href = safeOfficialUrl(src.url);
            return (
              <li key={src.id}>
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {src.title}
                  </a>
                ) : (
                  src.title
                )}{' '}
                — {src.jurisdiction} (verified {src.lastVerifiedAt})
              </li>
            );
          })}
        </ul>
      </div>

      <div className="hdn-saved-drafts">
        <h3>Saved local drafts ({savedReports.length})</h3>
        {savedReports.length === 0 ? (
          <p className="hdn-small">No local drafts saved on this device.</p>
        ) : (
          <ul className="hdn-draft-list">
            {savedReports.map((item) => (
              <li key={item.id} className="hdn-draft-item">
                <p className="hdn-small">
                  <strong>{item.serviceName}</strong> — {item.issueType} ({item.observedDate || 'undated'})
                  {item.referenceIdMasked ? ` · Ref ${item.referenceIdMasked}` : ''}
                </p>
                <p className="hdn-small">{item.description}</p>
                <p className="hdn-meta">
                  Local-only checksum <code>{item.checksum}</code> · {item.submissionState}
                </p>
                <button
                  type="button"
                  className="hdn-btn hdn-btn--ghost"
                  onClick={() => handleDelete(item.id)}
                >
                  Delete draft
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
