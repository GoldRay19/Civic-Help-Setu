import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CHARGE_CATEGORIES,
  CHARGE_CATEGORY_META,
  CATALOG_DATA_DISCLOSURE,
  COMPLAINT_STATUSES,
  DISPUTE_CATEGORIES,
  FACILITY_CLASS_META,
  LOCAL_AUTHORITIES,
} from './catalog.js';
import {
  auditReceiptLineItems,
  buildExportSummary,
  createAuditCase,
  findApplicableSchedule,
  getAuthorityById,
  getChannelsForAuthority,
  getFacilitiesForAuthority,
  getFacilityById,
  recordComplaintResponse,
  todayIsoDate,
} from './auditEngine.js';
import { inspectPrivacyRisks, isSafeHttpUrl } from './privacy.js';
import { loadSavedAuditCases, saveAuditCases } from './storage.js';
import './audit.css';

function createEmptyLineItem(index = 1) {
  return {
    id: `line-${Date.now().toString(36)}-${index}`,
    label: '',
    billedAmount: '',
    chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
    scheduleItemCode: '',
    isBundled: false,
    bundleComponents: [],
    consentGiven: true,
    billedAsMandatory: false,
  };
}

function createInitialForm(defaultDate) {
  const defaultAuthority = LOCAL_AUTHORITIES[0].id;
  const defaultFacilities = getFacilitiesForAuthority(defaultAuthority);
  const defaultFacility = defaultFacilities[0]?.id || '';
  return {
    authorityId: defaultAuthority,
    facilityId: defaultFacility,
    facilityClass: defaultFacilities[0]?.facilityClass || '',
    serviceDate: defaultDate,
    receiptPresent: true,
    receiptReference: '',
    disputedChargeCategory: DISPUTE_CATEGORIES[0].id,
    applicantName: '',
    deceasedName: '',
    familyDetailSummary: '',
    notes: '',
    lineItems: [
      {
        id: 'line-initial-1',
        label: 'CNG furnace cremation (standard municipal slot)',
        billedAmount: '600',
        chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
        scheduleItemCode: 'STAT_CNG_CHAMBER',
        isBundled: false,
        bundleComponents: [],
        consentGiven: true,
        billedAsMandatory: false,
      },
    ],
  };
}

function downloadTextFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(href);
  return true;
}

export default function CremationBurialFeeAudit({
  initialCases,
  referenceDate: refDateProp,
}) {
  const defaultDate = refDateProp || todayIsoDate();
  const [form, setForm] = useState(() => createInitialForm(defaultDate));
  const [savedCases, setSavedCases] = useState(() =>
    Array.isArray(initialCases) ? initialCases : loadSavedAuditCases(),
  );
  const [activeCaseId, setActiveCaseId] = useState(null);
  const [redactExport, setRedactExport] = useState(true);
  const [formErrors, setFormErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');
  const [responseDraft, setResponseDraft] = useState({
    responseDate: defaultDate,
    channel: 'Municipal grievance desk',
    referenceId: '',
    status: 'acknowledged',
    officerOrDesk: '',
    summaryNote: '',
  });
  const [responseError, setResponseError] = useState('');

  useEffect(() => {
    if (!Array.isArray(initialCases)) {
      saveAuditCases(savedCases);
    }
  }, [savedCases, initialCases]);

  const facilities = useMemo(
    () => getFacilitiesForAuthority(form.authorityId),
    [form.authorityId],
  );

  const selectedAuthority = useMemo(
    () => getAuthorityById(form.authorityId),
    [form.authorityId],
  );

  const selectedFacility = useMemo(
    () => getFacilityById(form.facilityId) || facilities[0] || null,
    [form.facilityId, facilities],
  );

  const scheduleResolution = useMemo(
    () =>
      findApplicableSchedule({
        authorityId: form.authorityId,
        facilityId: selectedFacility?.id || form.facilityId,
        facilityClass: selectedFacility?.facilityClass || form.facilityClass,
        serviceDate: form.serviceDate,
      }),
    [form.authorityId, form.facilityId, form.facilityClass, form.serviceDate, selectedFacility],
  );

  const auditResult = useMemo(
    () =>
      auditReceiptLineItems({
        lineItems: form.lineItems,
        schedule: scheduleResolution.schedule,
        receiptPresent: form.receiptPresent,
      }),
    [form.lineItems, scheduleResolution.schedule, form.receiptPresent],
  );

  const channels = useMemo(
    () => getChannelsForAuthority(form.authorityId),
    [form.authorityId],
  );

  const privacyCheck = useMemo(
    () =>
      inspectPrivacyRisks(
        `${form.applicantName} ${form.deceasedName} ${form.familyDetailSummary} ${form.notes}`,
      ),
    [form.applicantName, form.deceasedName, form.familyDetailSummary, form.notes],
  );

  const activeSavedCase = useMemo(
    () => savedCases.find((c) => c.caseId === activeCaseId) || null,
    [savedCases, activeCaseId],
  );

  const previewCase = useMemo(
    () =>
      activeSavedCase || {
        caseId: 'PREVIEW-DRAFT',
        authorityId: form.authorityId,
        facilityId: selectedFacility?.id || form.facilityId,
        facilityClass: selectedFacility?.facilityClass || form.facilityClass,
        serviceDate: form.serviceDate,
        receiptPresent: form.receiptPresent,
        receiptReference: form.receiptReference,
        disputedChargeCategory: form.disputedChargeCategory,
        applicantName: form.applicantName,
        deceasedName: form.deceasedName,
        familyDetailSummary: form.familyDetailSummary,
        notes: form.notes,
        lineItems: form.lineItems,
        complaintResponses: [],
      },
    [activeSavedCase, form, selectedFacility],
  );

  const exportSummary = useMemo(
    () =>
      buildExportSummary(previewCase, scheduleResolution, auditResult, {
        redactNamesAndFamily: redactExport,
      }),
    [previewCase, scheduleResolution, auditResult, redactExport],
  );

  function handleAuthorityChange(nextAuthorityId) {
    const nextFacilities = getFacilitiesForAuthority(nextAuthorityId);
    const firstFacility = nextFacilities[0] || null;
    setForm((prev) => ({
      ...prev,
      authorityId: nextAuthorityId,
      facilityId: firstFacility?.id || '',
      facilityClass: firstFacility?.facilityClass || '',
    }));
    setStatusMessage(`Switched authority to ${getAuthorityById(nextAuthorityId)?.name || nextAuthorityId}.`);
  }

  function handleFacilityChange(nextFacilityId) {
    const fac = getFacilityById(nextFacilityId);
    setForm((prev) => ({
      ...prev,
      facilityId: nextFacilityId,
      facilityClass: fac?.facilityClass || prev.facilityClass,
    }));
  }

  function updateLineItem(id, patch) {
    setForm((prev) => ({
      ...prev,
      lineItems: prev.lineItems.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }

  function addLineItem() {
    setForm((prev) => ({
      ...prev,
      lineItems: [...prev.lineItems, createEmptyLineItem(prev.lineItems.length + 1)],
    }));
  }

  function removeLineItem(id) {
    setForm((prev) => ({
      ...prev,
      lineItems:
        prev.lineItems.length > 1 ? prev.lineItems.filter((item) => item.id !== id) : prev.lineItems,
    }));
  }

  function handleSaveCase(event) {
    event.preventDefault();
    const res = createAuditCase({
      ...form,
      facilityId: selectedFacility?.id || form.facilityId,
      facilityClass: selectedFacility?.facilityClass || form.facilityClass,
    });
    if (!res.ok) {
      setFormErrors(res.errors);
      setStatusMessage('Please review the highlighted fields before saving the organizer case.');
      return;
    }
    setFormErrors([]);
    setSavedCases((prev) => [res.auditCase, ...prev]);
    setActiveCaseId(res.auditCase.caseId);
    setStatusMessage(`Saved receipt audit case ${res.auditCase.caseId} locally.`);
  }

  function handleAddComplaintResponse(event) {
    event.preventDefault();
    if (!activeSavedCase) {
      setResponseError('Save the audit case first before logging an official response.');
      return;
    }
    const updated = recordComplaintResponse(activeSavedCase, responseDraft);
    if (!updated.ok) {
      setResponseError(updated.errors.join(' '));
      return;
    }
    setResponseError('');
    setSavedCases((prev) =>
      prev.map((c) => (c.caseId === activeSavedCase.caseId ? updated.auditCase : c)),
    );
    setResponseDraft((prev) => ({ ...prev, referenceId: '', summaryNote: '' }));
    setStatusMessage(`Recorded complaint response for case ${activeSavedCase.caseId}.`);
  }

  function handlePrintSummary() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  const activeSchedule = scheduleResolution.schedule;

  return (
    <div className="cba-page">
      <a className="cba-skip-link cba-no-print" href="#cba-audit-workspace">
        Skip to receipt audit form
      </a>

      <header className="cba-panel cba-hero">
        <p className="cba-kicker">Municipal fee transparency &amp; family receipt organizer</p>
        <h1>Public Cremation and Burial Fee Receipt Audit &amp; Refund Organizer</h1>
        <p className="cba-subtitle">
          Organize a receipt comparison by authority, facility class, and service date, then prepare
          a privacy-redacted clarification or refund request offline. Confirm real charges against a
          current official schedule; the built-in fee examples are not verified tariffs.
        </p>

        <div className="cba-callout cba-callout--warn" role="note" aria-label="Catalog verification notice">
          <strong>Demonstration catalog — fee and contact details are unverified.</strong>{' '}
          {CATALOG_DATA_DISCLOSURE}
        </div>

        <div className="cba-callout" role="note">
          <strong>Important fairness &amp; accuracy notice:</strong> Published rate schedules vary
          across local authorities and may be partial. A charge is{' '}
          <strong>never treated as illegal solely because it is absent from an incomplete schedule</strong>
          . Unmatched or bundled items are flagged for written clarification.
        </div>

        <div className="cba-callout cba-callout--privacy" role="note">
          <strong>Privacy by default:</strong> Exported and printed summaries redact names and family
          details automatically unless you explicitly choose to include them.
        </div>

        <div className="cba-actions cba-no-print">
          <Link className="cba-btn cba-btn--secondary" to="/learn">
            Back to learning tools
          </Link>
          <button
            type="button"
            className="cba-btn cba-btn--secondary"
            onClick={handlePrintSummary}
          >
            Print offline summary
          </button>
        </div>
      </header>

      <section className="cba-panel" aria-labelledby="cba-schedule-heading">
        <h2 id="cba-schedule-heading">1. Example Fee Schedule and Source Fields</h2>

        <div className="cba-grid-3">
          <div className="cba-field">
            <label htmlFor="cba-authority">Local authority</label>
            <select
              id="cba-authority"
              value={form.authorityId}
              onChange={(e) => handleAuthorityChange(e.target.value)}
            >
              {LOCAL_AUTHORITIES.map((auth) => (
                <option key={auth.id} value={auth.id}>
                  {auth.name} ({auth.city})
                </option>
              ))}
            </select>
          </div>

          <div className="cba-field">
            <label htmlFor="cba-facility">Facility &amp; class</label>
            <select
              id="cba-facility"
              value={selectedFacility?.id || ''}
              onChange={(e) => handleFacilityChange(e.target.value)}
            >
              {facilities.map((fac) => (
                <option key={fac.id} value={fac.id}>
                  {fac.name} — {FACILITY_CLASS_META[fac.facilityClass]?.label || fac.facilityClass}
                </option>
              ))}
            </select>
          </div>

          <div className="cba-field">
            <label htmlFor="cba-service-date">Service date</label>
            <input
              id="cba-service-date"
              type="date"
              value={form.serviceDate}
              onChange={(e) => setForm((prev) => ({ ...prev, serviceDate: e.target.value }))}
            />
          </div>
        </div>

        {activeSchedule ? (
          <div className="cba-provenance-box" data-testid="source-provenance-card">
            <strong>Example Source Fields — Not Verified</strong>
            {scheduleResolution.revisionNote && (
              <p className="cba-callout cba-callout--warn" data-testid="schedule-revision-note">
                {scheduleResolution.revisionNote}
              </p>
            )}
            <div className="cba-provenance-meta">
              <div>
                <strong>Authority:</strong> {selectedAuthority?.name}
              </div>
              <div>
                <strong>Facility class:</strong>{' '}
                {FACILITY_CLASS_META[activeSchedule.facilityClass]?.label}
              </div>
              <div>
                <strong>Schedule version:</strong> {activeSchedule.scheduleVersion}
              </div>
              <div>
                <strong>Valid period:</strong> {activeSchedule.effectiveFrom} to{' '}
                {activeSchedule.effectiveTo}
              </div>
              <div>
                <strong>Circular / Ref:</strong> {activeSchedule.provenance.sourceRef}
              </div>
              <div>
                <strong>Example dates (unverified):</strong> {activeSchedule.provenance.publishedDate} /{' '}
                {activeSchedule.provenance.verifiedDate}
              </div>
              <div>
                <strong>Schedule completeness:</strong>{' '}
                {activeSchedule.scheduleCompleteness === 'complete'
                  ? 'Complete for listed municipal services'
                  : 'Partial / incomplete schedule'}
              </div>
              <div>
                <strong>Example authority page (not a schedule citation):</strong>{' '}
                {isSafeHttpUrl(activeSchedule.provenance.sourceUrl) ? (
                  <a
                    href={activeSchedule.provenance.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open authority homepage (not the cited schedule)
                  </a>
                ) : (
                  <>Authority homepage unavailable; {activeSchedule.provenance.sourceTitle} is an example label.</>
                )}
              </div>
            </div>
            <p className="cba-subtitle" style={{ marginTop: '0.6rem', marginBottom: 0 }}>
              {activeSchedule.completenessNote}
            </p>

            <div className="cba-table-wrap">
              <table className="cba-table" aria-label="Published fee schedule items">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Charge Category</th>
                    <th>Example Rate (INR)</th>
                    <th>Unit</th>
                  </tr>
                </thead>
                <tbody>
                  {activeSchedule.items.map((item) => (
                    <tr key={item.code}>
                      <td>{item.serviceName}</td>
                      <td>
                        <span className={`cba-badge cba-badge--${item.chargeCategory}`}>
                          {CHARGE_CATEGORY_META[item.chargeCategory]?.label}
                        </span>
                      </td>
                      <td>
                        {typeof item.approvedAmountInr === 'number'
                          ? `INR ${item.approvedAmountInr}`
                          : 'Voluntary / No fixed fee'}
                      </td>
                      <td>{item.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="cba-callout cba-callout--warn" data-testid="no-schedule-note">
            {scheduleResolution.revisionNote}
          </div>
        )}
      </section>

      <main id="cba-audit-workspace" className="cba-panel" aria-labelledby="cba-audit-heading">
        <h2 id="cba-audit-heading">2. Receipt Comparison &amp; Dispute Case Details</h2>

        {formErrors.length > 0 && (
          <div className="cba-error-list" role="alert">
            <strong>Please check the following:</strong>
            <ul>
              {formErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSaveCase}>
          <div className="cba-grid-2">
            <div className="cba-field">
              <div className="cba-checkbox-row">
                <input
                  id="cba-missing-receipt"
                  type="checkbox"
                  checked={!form.receiptPresent}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      receiptPresent: !e.target.checked,
                      receiptReference: e.target.checked ? '' : prev.receiptReference,
                    }))
                  }
                />
                <label htmlFor="cba-missing-receipt">
                  No printed receipt was issued (missing receipt / cash paid without slip)
                </label>
              </div>
              <label htmlFor="cba-receipt-ref">Receipt reference number</label>
              <input
                id="cba-receipt-ref"
                type="text"
                disabled={!form.receiptPresent}
                placeholder={
                  form.receiptPresent ? 'e.g. MCD/NG/2026/00481' : 'Marked as missing receipt'
                }
                value={form.receiptReference}
                onChange={(e) => setForm((prev) => ({ ...prev, receiptReference: e.target.value }))}
              />
            </div>

            <div className="cba-field">
              <label htmlFor="cba-dispute-cat">Primary disputed charge category</label>
              <select
                id="cba-dispute-cat"
                value={form.disputedChargeCategory}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, disputedChargeCategory: e.target.value }))
                }
              >
                {DISPUTE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="cba-grid-3">
            <div className="cba-field">
              <label htmlFor="cba-applicant-name">
                Applicant name (optional; redacted in exports by default)
              </label>
              <input
                id="cba-applicant-name"
                type="text"
                value={form.applicantName}
                onChange={(e) => setForm((prev) => ({ ...prev, applicantName: e.target.value }))}
              />
            </div>
            <div className="cba-field">
              <label htmlFor="cba-deceased-name">
                Deceased person name (optional; redacted in exports by default)
              </label>
              <input
                id="cba-deceased-name"
                type="text"
                value={form.deceasedName}
                onChange={(e) => setForm((prev) => ({ ...prev, deceasedName: e.target.value }))}
              />
            </div>
            <div className="cba-field">
              <label htmlFor="cba-family-details">
                Family relationship / contact note (redacted by default)
              </label>
              <input
                id="cba-family-details"
                type="text"
                value={form.familyDetailSummary}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, familyDetailSummary: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="cba-field">
            <label htmlFor="cba-notes">Circumstances or desk remarks</label>
            <textarea
              id="cba-notes"
              placeholder="Note what was explained at the counter, payment mode, or whether an itemized breakdown was requested."
              value={form.notes}
              onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
            />
          </div>

          {(privacyCheck.hasSensitiveIdentifiers || privacyCheck.hasNamesOrFamilyDetails) && (
            <div className="cba-callout cba-callout--privacy" data-testid="privacy-redaction-alert">
              Names, family details, or personal identifiers detected in your draft notes will be
              automatically redacted in exported summaries by default.
            </div>
          )}

          <h3>Receipt or Payment Line Items</h3>
          {form.lineItems.map((item, idx) => (
            <div className="cba-line-card" key={item.id} data-testid={`line-item-row-${idx}`}>
              <div className="cba-grid-3">
                <div className="cba-field">
                  <label htmlFor={`cba-item-label-${item.id}`}>Line item description</label>
                  <input
                    id={`cba-item-label-${item.id}`}
                    type="text"
                    placeholder="e.g. CNG cremation slot or Extra wood bundle"
                    value={item.label}
                    onChange={(e) => updateLineItem(item.id, { label: e.target.value })}
                  />
                </div>

                <div className="cba-field">
                  <label htmlFor={`cba-item-match-${item.id}`}>
                    Match to example schedule item (optional)
                  </label>
                  <select
                    id={`cba-item-match-${item.id}`}
                    value={item.scheduleItemCode}
                    onChange={(e) => {
                      const code = e.target.value;
                      const matched = activeSchedule?.items.find((s) => s.code === code);
                      updateLineItem(item.id, {
                        scheduleItemCode: code,
                        chargeCategory: matched ? matched.chargeCategory : item.chargeCategory,
                        label: item.label || matched?.serviceName || '',
                      });
                    }}
                  >
                    <option value="">Unmatched / Not on schedule</option>
                    {(activeSchedule?.items || []).map((sItem) => (
                      <option key={sItem.code} value={sItem.code}>
                        {sItem.serviceName} (
                        {typeof sItem.approvedAmountInr === 'number'
                          ? `INR ${sItem.approvedAmountInr}`
                          : 'Voluntary'}
                        )
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cba-field">
                  <label htmlFor={`cba-item-cat-${item.id}`}>Charge category</label>
                  <select
                    id={`cba-item-cat-${item.id}`}
                    value={item.chargeCategory}
                    onChange={(e) => updateLineItem(item.id, { chargeCategory: e.target.value })}
                  >
                    {Object.values(CHARGE_CATEGORY_META).map((meta) => (
                      <option key={meta.id} value={meta.id}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="cba-grid-3">
                <div className="cba-field">
                  <label htmlFor={`cba-item-amt-${item.id}`}>Amount billed (INR)</label>
                  <input
                    id={`cba-item-amt-${item.id}`}
                    type="number"
                    min="0"
                    step="1"
                    value={item.billedAmount}
                    onChange={(e) => updateLineItem(item.id, { billedAmount: e.target.value })}
                  />
                </div>

                <div className="cba-checkbox-row">
                  <input
                    id={`cba-item-bundled-${item.id}`}
                    type="checkbox"
                    checked={item.isBundled}
                    onChange={(e) => updateLineItem(item.id, { isBundled: e.target.checked })}
                  />
                  <label htmlFor={`cba-item-bundled-${item.id}`}>
                    Bundled / combined charge (no split)
                  </label>
                </div>

                <div className="cba-checkbox-row">
                  <input
                    id={`cba-item-consent-${item.id}`}
                    type="checkbox"
                    checked={!item.consentGiven || item.billedAsMandatory}
                    onChange={(e) =>
                      updateLineItem(item.id, {
                        consentGiven: !e.target.checked,
                        billedAsMandatory: e.target.checked,
                      })
                    }
                  />
                  <label htmlFor={`cba-item-consent-${item.id}`}>
                    Disputed optional / presented as mandatory
                  </label>
                </div>
              </div>

              {form.lineItems.length > 1 && (
                <button
                  type="button"
                  className="cba-btn cba-btn--danger cba-no-print"
                  onClick={() => removeLineItem(item.id)}
                >
                  Remove line item
                </button>
              )}
            </div>
          ))}

          <div className="cba-actions cba-no-print">
            <button
              type="button"
              className="cba-btn cba-btn--secondary"
              onClick={addLineItem}
            >
              Add another line item
            </button>
            <button type="submit" className="cba-btn">
              Save audit case locally
            </button>
          </div>
        </form>

        <div className="cba-sr-status" role="status" aria-live="polite">
          {statusMessage}
        </div>

        <h3 style={{ marginTop: '1.25rem' }}>Live Audit Breakdown</h3>
        <p className="cba-subtitle">{auditResult.receiptGuidance}</p>

        <div className="cba-metrics">
          <div className="cba-metric-card">
            <span>Total Billed</span>
            <strong data-testid="metric-total-billed">INR {auditResult.summary.totalBilledInr}</strong>
          </div>
          <div className="cba-metric-card">
            <span>Statutory Fees</span>
            <strong data-testid="metric-statutory">INR {auditResult.summary.statutoryBilledInr}</strong>
          </div>
          <div className="cba-metric-card">
            <span>Optional Services</span>
            <strong data-testid="metric-optional">INR {auditResult.summary.optionalBilledInr}</strong>
          </div>
          <div className="cba-metric-card">
            <span>Voluntary Donations</span>
            <strong data-testid="metric-donation">INR {auditResult.summary.donationBilledInr}</strong>
          </div>
          <div className="cba-metric-card">
            <span>Unverified / Bundled</span>
            <strong data-testid="metric-unverified">INR {auditResult.summary.unverifiedBilledInr}</strong>
          </div>
          <div className="cba-metric-card">
            <span>Example Schedule Difference</span>
            <strong data-testid="metric-overcharge">
              INR {auditResult.summary.verifiableOverchargeInr}
            </strong>
          </div>
        </div>

        <div className="cba-table-wrap">
          <table className="cba-table" aria-label="Receipt audit comparison results">
            <thead>
              <tr>
                <th>Item</th>
                <th>Category</th>
                <th>Billed</th>
                <th>Example Rate</th>
                <th>Audit Finding</th>
              </tr>
            </thead>
            <tbody>
              {auditResult.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.label}</td>
                  <td>
                    <span className={`cba-badge cba-badge--${item.effectiveCategory}`}>
                      {item.categoryLabel}
                    </span>
                  </td>
                  <td>INR {item.billedAmount}</td>
                  <td>
                    {item.approvedAmountInr !== null
                      ? `INR ${item.approvedAmountInr}`
                      : 'Not matched'}
                  </td>
                  <td>{item.explanation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      <section className="cba-panel" aria-labelledby="cba-responses-heading">
        <h2 id="cba-responses-heading">3. Saved Cases &amp; Complaint Response Log</h2>

        {savedCases.length === 0 ? (
          <p className="cba-subtitle">
            No saved cases yet. Save your receipt audit above to log municipal responses or refund
            updates.
          </p>
        ) : (
          <>
            <div className="cba-field cba-no-print">
              <label htmlFor="cba-saved-select">Active saved audit case</label>
              <select
                id="cba-saved-select"
                value={activeSavedCase?.caseId || ''}
                onChange={(e) => setActiveCaseId(e.target.value || null)}
              >
                <option value="">Use current draft form</option>
                {savedCases.map((c) => (
                  <option key={c.caseId} value={c.caseId}>
                    {c.caseId} — {c.serviceDate} ({c.receiptReference})
                  </option>
                ))}
              </select>
            </div>

            {activeSavedCase && (
              <div className="cba-provenance-box">
                <strong>
                  Case {activeSavedCase.caseId} ({activeSavedCase.serviceDate})
                </strong>
                <p className="cba-subtitle">
                  Receipt: {activeSavedCase.receiptReference} | Recorded responses:{' '}
                  {activeSavedCase.complaintResponses.length}
                </p>

                {activeSavedCase.complaintResponses.length > 0 && (
                  <ul>
                    {activeSavedCase.complaintResponses.map((resp) => (
                      <li key={resp.id}>
                        <strong>{resp.responseDate}</strong> — {resp.channel} ({resp.status})
                        {resp.referenceId ? ` [Ref: ${resp.referenceId}]` : ''}: {resp.summaryNote}
                      </li>
                    ))}
                  </ul>
                )}

                <form className="cba-no-print" onSubmit={handleAddComplaintResponse}>
                  {responseError && (
                    <div className="cba-error-list" role="alert">
                      {responseError}
                    </div>
                  )}
                  <div className="cba-grid-3">
                    <div className="cba-field">
                      <label htmlFor="cba-resp-date">Response date</label>
                      <input
                        id="cba-resp-date"
                        type="date"
                        value={responseDraft.responseDate}
                        onChange={(e) =>
                          setResponseDraft((prev) => ({ ...prev, responseDate: e.target.value }))
                        }
                      />
                    </div>
                    <div className="cba-field">
                      <label htmlFor="cba-resp-status">Complaint status</label>
                      <select
                        id="cba-resp-status"
                        value={responseDraft.status}
                        onChange={(e) =>
                          setResponseDraft((prev) => ({ ...prev, status: e.target.value }))
                        }
                      >
                        {COMPLAINT_STATUSES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="cba-field">
                      <label htmlFor="cba-resp-ref">Grievance / acknowledgement ref</label>
                      <input
                        id="cba-resp-ref"
                        type="text"
                        value={responseDraft.referenceId}
                        onChange={(e) =>
                          setResponseDraft((prev) => ({ ...prev, referenceId: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                  <div className="cba-field">
                    <label htmlFor="cba-resp-note">Official response summary</label>
                    <textarea
                      id="cba-resp-note"
                      value={responseDraft.summaryNote}
                      onChange={(e) =>
                        setResponseDraft((prev) => ({ ...prev, summaryNote: e.target.value }))
                      }
                    />
                  </div>
                  <button type="submit" className="cba-btn">
                    Record complaint response
                  </button>
                </form>
              </div>
            )}
          </>
        )}
      </section>

      <section className="cba-panel" aria-labelledby="cba-channels-heading">
        <h2 id="cba-channels-heading">4. Municipal Grievance &amp; Audit / Oversight Channels</h2>
        <div className="cba-table-wrap">
          <table className="cba-table" aria-label="Municipal grievance and audit channel references">
            <thead>
              <tr>
                <th>Office / Channel</th>
                <th>Verification</th>
                <th>Helpline</th>
                <th>Portal / Source</th>
              </tr>
            </thead>
            <tbody>
              {channels.map((ch) => (
                <tr key={ch.id}>
                  <td>{ch.officeName}</td>
                  <td>
                    <span
                      className={`cba-badge ${
                        ch.verified ? 'cba-badge--verified' : 'cba-badge--unverified'
                      }`}
                    >
                      {ch.verified ? `Verified (${ch.verifiedDate})` : 'Unverified link'}
                    </span>
                  </td>
                  <td>{ch.helpline}</td>
                  <td>
                    {ch.hasSafeLink ? (
                      <a href={ch.portalUrl} target="_blank" rel="noreferrer">
                        {ch.sourceTitle}
                      </a>
                    ) : (
                      <span>{ch.sourceTitle} (confirm locally)</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="cba-panel" aria-labelledby="cba-export-heading">
        <h2 id="cba-export-heading">5. Privacy-Redacted Summary &amp; Offline Printable Output</h2>

        <div className="cba-checkbox-row cba-no-print">
          <input
            id="cba-redact-export"
            type="checkbox"
            checked={redactExport}
            onChange={(e) => setRedactExport(e.target.checked)}
          />
          <label htmlFor="cba-redact-export">
            Redact names and family details in exported summary (recommended default)
          </label>
        </div>

        <pre className="cba-pre" data-testid="export-summary-preview">
          {exportSummary.text}
        </pre>

        <div className="cba-actions cba-no-print">
          <button
            type="button"
            className="cba-btn"
            onClick={() =>
              downloadTextFile(
                `cremation-fee-audit-${previewCase.caseId}.txt`,
                exportSummary.text,
                'text/plain;charset=utf-8',
              )
            }
          >
            Download redacted summary (.txt)
          </button>
          <button
            type="button"
            className="cba-btn cba-btn--secondary"
            onClick={() =>
              downloadTextFile(
                `cremation-fee-audit-${previewCase.caseId}.json`,
                JSON.stringify(exportSummary.redactedCase, null, 2),
                'application/json;charset=utf-8',
              )
            }
          >
            Download redacted case (.json)
          </button>
          <button
            type="button"
            className="cba-btn cba-btn--secondary"
            onClick={handlePrintSummary}
          >
            Print / Save PDF offline
          </button>
        </div>
      </section>
    </div>
  );
}
