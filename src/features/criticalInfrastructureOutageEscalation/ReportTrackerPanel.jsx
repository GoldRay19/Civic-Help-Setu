import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { REPORT_STATUS_META } from './catalog.js';
import {
  buildChecklistProgress,
  buildOutagePacket,
  buildPrintableBrief,
  detectDuplicateReports,
} from './engine.js';
import { detectSensitiveRedactions, maskReferenceId } from './privacy.js';
import { validateOutageDraft } from './schema.js';
import {
  clearOutageReports,
  deleteOutageReport,
  loadOutageReports,
  saveOutageReport,
  updateOutageReportStatus,
} from './storage.js';

export default function ReportTrackerPanel({
  routing,
  categories,
  jurisdictions,
  selectedCategoryId,
  selectedSubCauseId,
  selectedJurisdictionId,
  onSelectCategory,
  onSelectSubCause,
  onSelectJurisdiction,
  referenceDate,
  onReportsChange,
}) {
  const [reports, setReports] = useState(() => loadOutageReports());
  const [facilityLabel, setFacilityLabel] = useState('');
  const [observedDate, setObservedDate] = useState(referenceDate);
  const [outageHours, setOutageHours] = useState('24');
  const [referenceId, setReferenceId] = useState('');
  const [summary, setSummary] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [checkedEvidenceIds, setCheckedEvidenceIds] = useState([]);
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);
  const [linkedDuplicateOf, setLinkedDuplicateOf] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [feedback, setFeedback] = useState('');
  const [latestBrief, setLatestBrief] = useState('');

  const category = routing?.category || categories[0];
  const subCauses = category?.subCauses || [];
  const checklist = useMemo(
    () => category?.evidenceChecklist || [],
    [category],
  );
  const checklistProgress = useMemo(
    () => buildChecklistProgress(category, checkedEvidenceIds),
    [category, checkedEvidenceIds],
  );

  const summaryRedaction = useMemo(
    () => detectSensitiveRedactions(summary, { max: 1200, multiline: true }),
    [summary],
  );
  const facilityRedaction = useMemo(
    () => detectSensitiveRedactions(facilityLabel, { max: 160, multiline: false }),
    [facilityLabel],
  );
  const maskedRefPreview = useMemo(
    () => maskReferenceId(referenceId),
    [referenceId],
  );

  const duplicateCheck = useMemo(
    () =>
      detectDuplicateReports(
        {
          categoryId: selectedCategoryId,
          jurisdictionId: selectedJurisdictionId,
          facilityLabel,
          observedDate,
          referenceId,
        },
        reports,
      ),
    [selectedCategoryId, selectedJurisdictionId, facilityLabel, observedDate, referenceId, reports],
  );

  function syncReports(next) {
    setReports(next);
    if (typeof onReportsChange === 'function') onReportsChange(next);
  }

  function toggleEvidence(id) {
    setCheckedEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleSave(e) {
    e.preventDefault();
    const validation = validateOutageDraft(
      {
        categoryId: selectedCategoryId,
        subCauseId: selectedSubCauseId,
        jurisdictionId: selectedJurisdictionId,
        facilityLabel,
        observedDate,
        outageHours,
        summary,
        evidenceUrl,
        privacyConfirmed,
      },
      { referenceDate },
    );
    setFieldErrors(validation.fieldErrors);
    if (!validation.valid) {
      setFeedback('Fix the highlighted fields before saving your local tracking packet.');
      return;
    }

    const packet = buildOutagePacket(
      {
        categoryId: selectedCategoryId,
        subCauseId: selectedSubCauseId,
        jurisdictionId: selectedJurisdictionId,
        facilityLabel,
        observedDate,
        outageHours,
        referenceId,
        summary,
        evidenceUrl,
        checkedEvidenceIds,
      },
      routing,
      { linkedDuplicateOf },
    );
    const result = saveOutageReport(packet);
    syncReports(result.reports);
    setLatestBrief(buildPrintableBrief(result.report, routing));
    setFeedback(
      result.persistedToDisk
        ? `Saved locally with checksum ${result.report.checksum}. Not submitted to any government server.`
        : `Saved in session memory with checksum ${result.report.checksum} (browser storage unavailable).`,
    );
    setReferenceId('');
    setLinkedDuplicateOf('');
  }

  function handleStatusChange(id, nextStatus) {
    syncReports(updateOutageReportStatus(id, nextStatus));
    setFeedback('Updated local tracking status.');
  }

  function handleDelete(id) {
    syncReports(deleteOutageReport(id));
    setFeedback('Removed local report entry.');
  }

  function handleClearAll() {
    clearOutageReports();
    syncReports([]);
    setLatestBrief('');
    setFeedback('Cleared all local outage tracking entries from this browser.');
  }

  async function handleCopyBrief() {
    if (!latestBrief) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(latestBrief);
        setFeedback('Copied plain-text brief to clipboard.');
      } else {
        setFeedback('Select and copy the brief text manually in this browser.');
      }
    } catch {
      setFeedback('Clipboard access blocked. Select and copy the brief text manually.');
    }
  }

  return (
    <section
      id="panel-tracker"
      role="tabpanel"
      aria-labelledby="tab-tracker"
      className="cioe-panel"
    >
      <h2 className="cioe-section-title">Evidence Checklist &amp; Local Reference Tracker</h2>
      <p className="cioe-lead">
        Prepare a minimal-data outage record, check safe evidence items, spot possible duplicate
        reports, and track masked acknowledgement numbers locally. Nothing is uploaded or submitted
        by this tool.
      </p>

      <div className="cioe-checklist-box" aria-live="polite">
        <div className="cioe-toolbar-row">
          <h3>Safe Evidence Checklist — {category?.shortLabel}</h3>
          <span className="cioe-badge cioe-badge--neutral">
            Required: {checklistProgress.completedRequired}/{checklistProgress.requiredTotal} · Total:{' '}
            {checklistProgress.completedTotal}/{checklistProgress.total}
          </span>
        </div>
        <p className="cioe-hint">
          Do not photograph faces, ID cards, private homes, medical records, or live electrical hazards.
        </p>
        <ul className="cioe-checklist">
          {checklist.map((item) => (
            <li key={item.id}>
              <label className="cioe-checkbox-row">
                <input
                  type="checkbox"
                  checked={checkedEvidenceIds.includes(item.id)}
                  onChange={() => toggleEvidence(item.id)}
                />
                <span>
                  {item.label}{' '}
                  {item.required ? (
                    <span className="cioe-badge cioe-badge--warning">Required</span>
                  ) : (
                    <span className="cioe-badge cioe-badge--neutral">Optional</span>
                  )}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <form className="cioe-form" onSubmit={handleSave} noValidate>
        <div className="cioe-form-grid">
          <div className="cioe-field">
            <label htmlFor="cioe-form-category">Infrastructure category</label>
            <select
              id="cioe-form-category"
              value={selectedCategoryId}
              aria-invalid={Boolean(fieldErrors.categoryId)}
              aria-describedby={fieldErrors.categoryId ? 'err-category' : undefined}
              onChange={(e) => {
                onSelectCategory(e.target.value);
                setCheckedEvidenceIds([]);
              }}
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
            {fieldErrors.categoryId && (
              <p id="err-category" className="cioe-field-error">
                {fieldErrors.categoryId}
              </p>
            )}
          </div>

          <div className="cioe-field">
            <label htmlFor="cioe-form-subcause">Outage cause (cross-agency routing)</label>
            <select
              id="cioe-form-subcause"
              value={selectedSubCauseId}
              aria-invalid={Boolean(fieldErrors.subCauseId)}
              aria-describedby={fieldErrors.subCauseId ? 'err-subcause' : undefined}
              onChange={(e) => onSelectSubCause(e.target.value)}
            >
              {subCauses.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.label}
                </option>
              ))}
            </select>
            {fieldErrors.subCauseId && (
              <p id="err-subcause" className="cioe-field-error">
                {fieldErrors.subCauseId}
              </p>
            )}
          </div>

          <div className="cioe-field">
            <label htmlFor="cioe-form-jurisdiction">Jurisdiction record</label>
            <select
              id="cioe-form-jurisdiction"
              value={selectedJurisdictionId}
              aria-invalid={Boolean(fieldErrors.jurisdictionId)}
              aria-describedby={fieldErrors.jurisdictionId ? 'err-jurisdiction' : undefined}
              onChange={(e) => onSelectJurisdiction(e.target.value)}
            >
              {jurisdictions.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.label}
                </option>
              ))}
            </select>
            {fieldErrors.jurisdictionId && (
              <p id="err-jurisdiction" className="cioe-field-error">
                {fieldErrors.jurisdictionId}
              </p>
            )}
          </div>

          <div className="cioe-field">
            <label htmlFor="cioe-facility">Generic location or landmark</label>
            <input
              id="cioe-facility"
              type="text"
              value={facilityLabel}
              placeholder="e.g., Ward 4 Bus Stop evacuation corridor"
              aria-invalid={Boolean(fieldErrors.facilityLabel)}
              aria-describedby={fieldErrors.facilityLabel ? 'err-facility' : 'hint-facility'}
              onChange={(e) => setFacilityLabel(e.target.value)}
            />
            <p id="hint-facility" className="cioe-hint">
              Avoid home addresses, flat numbers, or resident names.
            </p>
            {facilityRedaction.changed && (
              <p className="cioe-redaction-preview">
                Redacted preview: <code>{facilityRedaction.redacted}</code>
              </p>
            )}
            {fieldErrors.facilityLabel && (
              <p id="err-facility" className="cioe-field-error">
                {fieldErrors.facilityLabel}
              </p>
            )}
          </div>

          <div className="cioe-field">
            <label htmlFor="cioe-observed-date">Date first observed</label>
            <input
              id="cioe-observed-date"
              type="date"
              value={observedDate}
              aria-invalid={Boolean(fieldErrors.observedDate)}
              aria-describedby={fieldErrors.observedDate ? 'err-observed' : undefined}
              onChange={(e) => setObservedDate(e.target.value)}
            />
            {fieldErrors.observedDate && (
              <p id="err-observed" className="cioe-field-error">
                {fieldErrors.observedDate}
              </p>
            )}
          </div>

          <div className="cioe-field">
            <label htmlFor="cioe-hours">Prolonged outage duration (hours)</label>
            <input
              id="cioe-hours"
              type="number"
              min="1"
              max="8760"
              value={outageHours}
              aria-invalid={Boolean(fieldErrors.outageHours)}
              aria-describedby={fieldErrors.outageHours ? 'err-hours' : undefined}
              onChange={(e) => setOutageHours(e.target.value)}
            />
            {fieldErrors.outageHours && (
              <p id="err-hours" className="cioe-field-error">
                {fieldErrors.outageHours}
              </p>
            )}
          </div>

          <div className="cioe-field">
            <label htmlFor="cioe-ref-id">Official portal reference code (optional)</label>
            <input
              id="cioe-ref-id"
              type="text"
              value={referenceId}
              placeholder="Stored masked as last 4 chars only"
              autoComplete="off"
              onChange={(e) => setReferenceId(e.target.value)}
            />
            {maskedRefPreview && (
              <p className="cioe-hint">
                Will be saved masked as: <strong>{maskedRefPreview}</strong>
              </p>
            )}
          </div>

          <div className="cioe-field">
            <label htmlFor="cioe-evidence-url">Public notice or portal URL (optional)</label>
            <input
              id="cioe-evidence-url"
              type="url"
              value={evidenceUrl}
              placeholder="https://"
              aria-invalid={Boolean(fieldErrors.evidenceUrl)}
              aria-describedby={fieldErrors.evidenceUrl ? 'err-url' : undefined}
              onChange={(e) => setEvidenceUrl(e.target.value)}
            />
            {fieldErrors.evidenceUrl && (
              <p id="err-url" className="cioe-field-error">
                {fieldErrors.evidenceUrl}
              </p>
            )}
          </div>
        </div>

        <div className="cioe-field">
          <label htmlFor="cioe-summary">Brief outage impact summary</label>
          <textarea
            id="cioe-summary"
            rows={3}
            value={summary}
            placeholder="Describe which critical service is out and whether alternate access or lighting exists."
            aria-invalid={Boolean(fieldErrors.summary)}
            aria-describedby={fieldErrors.summary ? 'err-summary' : 'hint-summary'}
            onChange={(e) => setSummary(e.target.value)}
          />
          <p id="hint-summary" className="cioe-hint">
            Personal data (phones, emails, UPI, Aadhaar/PAN, OTPs, coordinates, and reference codes) is automatically redacted before saving.
          </p>
          {summaryRedaction.changed && (
            <p className="cioe-redaction-preview" role="status">
              Auto-redacted preview: <code>{summaryRedaction.redacted}</code>
            </p>
          )}
          {fieldErrors.summary && (
            <p id="err-summary" className="cioe-field-error">
              {fieldErrors.summary}
            </p>
          )}
        </div>

        {duplicateCheck.isPotentialDuplicate && (
          <div className="cioe-callout cioe-callout--warning" role="alert">
            <strong>Possible duplicate report detected</strong>
            <p className="cioe-small">
              {duplicateCheck.matchReasons.join(' · ')}. To avoid duplicate tickets, link this
              follow-up to the existing local reference instead of filing blindly:
            </p>
            <ul className="cioe-source-list">
              {duplicateCheck.matches.map((m) => (
                <li key={m.id}>
                  <span>
                    {m.facilityLabel} ({m.observedDate}, ref {m.referenceIdMasked || 'none'})
                  </span>{' '}
                  <button
                    type="button"
                    className="cioe-link-btn"
                    onClick={() => setLinkedDuplicateOf(m.id)}
                  >
                    {linkedDuplicateOf === m.id ? 'Linked' : 'Link to this report'}
                  </button>
                </li>
              ))}
            </ul>
            {linkedDuplicateOf && (
              <p className="cioe-small">
                Linked follow-up ID: <code>{linkedDuplicateOf}</code>{' '}
                <button
                  type="button"
                  className="cioe-link-btn"
                  onClick={() => setLinkedDuplicateOf('')}
                >
                  Unlink
                </button>
              </p>
            )}
          </div>
        )}

        <label className="cioe-checkbox-row">
          <input
            type="checkbox"
            checked={privacyConfirmed}
            aria-invalid={Boolean(fieldErrors.privacyConfirmed)}
            aria-describedby={fieldErrors.privacyConfirmed ? 'err-privacy' : undefined}
            onChange={(e) => setPrivacyConfirmed(e.target.checked)}
          />
          <span>
            I confirm this local draft omits personal names, phone numbers, IDs, medical details,
            and private home addresses.
          </span>
        </label>
        {fieldErrors.privacyConfirmed && (
          <p id="err-privacy" className="cioe-field-error">
            {fieldErrors.privacyConfirmed}
          </p>
        )}

        <div className="cioe-actions">
          <button type="submit" className="cioe-btn cioe-btn--primary">
            Save local tracking packet
          </button>
          <button
            type="button"
            className="cioe-btn cioe-btn--secondary"
            onClick={() => {
              setFacilityLabel('');
              setSummary('');
              setReferenceId('');
              setEvidenceUrl('');
              setCheckedEvidenceIds([]);
              setPrivacyConfirmed(false);
              setLinkedDuplicateOf('');
              setFieldErrors({});
              setFeedback('Draft form cleared.');
            }}
          >
            Reset form
          </button>
        </div>

        {feedback && (
          <p className="cioe-feedback" role="status" aria-live="polite">
            {feedback}
          </p>
        )}
      </form>

      {latestBrief && (
        <div className="cioe-packet-card">
          <div className="cioe-toolbar-row">
            <h3>Latest Printable Brief (Local Only)</h3>
            <button type="button" className="cioe-btn cioe-btn--secondary" onClick={handleCopyBrief}>
              Copy plain-text brief
            </button>
          </div>
          <pre className="cioe-code-block">{latestBrief}</pre>
        </div>
      )}

      <div className="cioe-saved-drafts">
        <div className="cioe-toolbar-row">
          <h3>Saved Local Reference Log ({reports.length})</h3>
          {reports.length > 0 && (
            <button type="button" className="cioe-btn cioe-btn--ghost" onClick={handleClearAll}>
              Clear all local reports
            </button>
          )}
        </div>

        {reports.length === 0 ? (
          <EmptyState
            compact
            title="No local outage reports logged yet"
            message="Save a redacted draft above to track masked reference codes, cross-agency handoffs, and follow-up status offline."
          />
        ) : (
          <ul className="cioe-report-list">
            {reports.map((item) => (
              <li key={item.id} className="cioe-report-item">
                <div className="cioe-toolbar-row">
                  <div>
                    <strong>{item.facilityLabel}</strong>{' '}
                    <span className="cioe-badge cioe-badge--neutral">
                      {item.crossAgency ? 'Cross-agency' : item.routingStatus}
                    </span>
                  </div>
                  <span className="cioe-meta">
                    Observed {item.observedDate} · {item.outageHours}h · Ref:{' '}
                    {item.referenceIdMasked || 'None'}
                  </span>
                </div>
                <p className="cioe-small">
                  <strong>{item.categoryLabel}</strong> — {item.primaryAuthorityLabel}
                </p>
                <p className="cioe-small">{item.summary}</p>
                {item.linkedDuplicateOf && (
                  <p className="cioe-meta">
                    Linked follow-up to report <code>{item.linkedDuplicateOf}</code>
                  </p>
                )}
                <div className="cioe-toolbar-row cioe-actions">
                  <div className="cioe-inline-field">
                    <label htmlFor={`status-${item.id}`} className="cioe-meta">
                      Tracking status
                    </label>
                    <select
                      id={`status-${item.id}`}
                      value={item.status}
                      onChange={(e) => handleStatusChange(item.id, e.target.value)}
                    >
                      {REPORT_STATUS_META.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    className="cioe-btn cioe-btn--ghost"
                    onClick={() => handleDelete(item.id)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
