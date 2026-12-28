import MetrologyDirectory from '../features/metrologyDirectory/MetrologyDirectory';
import { useMemo, useRef, useState } from 'react';
import {
  CERTIFICATE_STATUS_OPTIONS,
  INSTRUMENT_SETTINGS,
  INSTRUMENT_VERIFICATION_CHECKS,
  OFFICIAL_METROLOGY_SOURCES,
  SAFE_OBSERVATION_CHECKLIST,
  WEIGHBRIDGE_GUIDE_PROVENANCE,
  buildNeutralComplaintSummary,
  buildSubmissionSteps,
  clearAllObservationDrafts,
  deleteObservationDraft,
  filterMetrologyChannels,
  getSettingById,
  getStateChannelByCode,
  loadObservationDrafts,
  saveObservationDraft,
} from '../services/weighbridgeMeasurementGuideService.js';

const DEFAULT_OBSERVATION_DATE = (referenceDate) => {
  const dt = referenceDate instanceof Date ? referenceDate : new Date();
  return dt.toISOString().slice(0, 10);
};

export default function WeighbridgeMeasurementGuidePage({
  initialStateCode = 'MH',
  initialSettingId = 'public_weighbridge',
  initialLoading = false,
  initialError = '',
  storage,
  referenceDate,
}) {
  const resolvedRefDate = useMemo(
    () => (referenceDate instanceof Date ? referenceDate : new Date()),
    [referenceDate]
  );

  // State/UT channel filter & selection
  const [channelSearch, setChannelSearch] = useState('');
  const [stateCode, setStateCode] = useState(initialStateCode);
  const [instrumentSetting, setInstrumentSetting] = useState(initialSettingId);

  // Safe observation checklist state
  const [checkedSafetyIds, setCheckedSafetyIds] = useState([]);

  // Observation & neutral complaint summary form state (minimised non-PII fields)
  const [editingDraftId, setEditingDraftId] = useState(null);
  const [observationDate, setObservationDate] = useState(() => DEFAULT_OBSERVATION_DATE(resolvedRefDate));
  const [facilityLocation, setFacilityLocation] = useState('');
  const [certificateStatus, setCertificateStatus] = useState('not_visible_unknown');
  const [observationDetails, setObservationDetails] = useState('');
  const [residentEstimate, setResidentEstimate] = useState('');

  // Validation, generated summary & feedback announcements
  const [fieldErrors, setFieldErrors] = useState({});
  const [formErrors, setFormErrors] = useState([]);
  const [generatedSummary, setGeneratedSummary] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  // Saved local drafts loading / error / list states
  const [initialLoad] = useState(() => {
    if (initialLoading) return { loading: true, error: '', drafts: [] };
    if (initialError) return { loading: false, error: initialError, drafts: [] };
    const res = loadObservationDrafts(storage);
    return res.ok
      ? { loading: false, error: '', drafts: res.drafts }
      : { loading: false, error: res.error || 'Could not load saved observation drafts.', drafts: [] };
  });
  const [isLoadingDrafts, setIsLoadingDrafts] = useState(initialLoad.loading);
  const [draftsError, setDraftsError] = useState(initialLoad.error);
  const [savedDrafts, setSavedDrafts] = useState(initialLoad.drafts);

  const errorSummaryRef = useRef(null);

  const filteredChannels = useMemo(
    () => filterMetrologyChannels(channelSearch),
    [channelSearch]
  );

  const selectedChannel = useMemo(
    () => getStateChannelByCode(stateCode),
    [stateCode]
  );

  const selectedSetting = useMemo(
    () => getSettingById(instrumentSetting),
    [instrumentSetting]
  );

  const relevantChecks = useMemo(
    () =>
      INSTRUMENT_VERIFICATION_CHECKS.filter((item) =>
        item.applicableSettings.includes(instrumentSetting)
      ),
    [instrumentSetting]
  );

  const submissionSteps = useMemo(
    () => buildSubmissionSteps(stateCode, instrumentSetting),
    [stateCode, instrumentSetting]
  );

  const safetyCompletedCount = checkedSafetyIds.length;
  const safetyTotalCount = SAFE_OBSERVATION_CHECKLIST.length;
  const allSafetyChecked = safetyCompletedCount === safetyTotalCount;

  const handleToggleSafetyItem = (id) => {
    setCheckedSafetyIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleRetryLoadDrafts = () => {
    setIsLoadingDrafts(true);
    setDraftsError('');
    const res = loadObservationDrafts(storage);
    if (res.ok) {
      setSavedDrafts(res.drafts);
      setStatusMessage('Saved observation drafts reloaded.');
    } else {
      setDraftsError(res.error || 'Unable to read saved observation drafts.');
    }
    setIsLoadingDrafts(false);
  };

  const buildCurrentPayload = () => ({
    id: editingDraftId || undefined,
    stateCode,
    instrumentSetting,
    observationDate,
    facilityLocation,
    certificateStatus,
    observationDetails,
    residentEstimate,
    checkedSafetyIds,
  });

  const handleGenerateSummary = (event) => {
    event.preventDefault();
    const res = buildNeutralComplaintSummary(buildCurrentPayload(), {
      referenceDate: resolvedRefDate,
    });
    if (!res.ok) {
      setFieldErrors(res.fieldErrors || {});
      setFormErrors(res.errors || ['Please check the highlighted fields.']);
      setGeneratedSummary(null);
      setStatusMessage('');
      errorSummaryRef.current?.focus();
      return;
    }
    setFieldErrors({});
    setFormErrors([]);
    setGeneratedSummary(res);
    setStatusMessage('Neutral observation summary generated. Review before submitting through official channels.');
  };

  const handleSaveDraft = () => {
    const res = saveObservationDraft(buildCurrentPayload(), {
      storage,
      referenceDate: resolvedRefDate,
    });
    if (!res.ok) {
      setFieldErrors(res.fieldErrors || {});
      setFormErrors(res.errors || ['Unable to save draft.']);
      errorSummaryRef.current?.focus();
      return;
    }
    setFieldErrors({});
    setFormErrors([]);
    setSavedDrafts(res.drafts);
    const wasCorrection = res.isCorrection;
    setEditingDraftId(null);
    setStatusMessage(
      wasCorrection
        ? 'Saved observation draft corrected locally.'
        : 'Privacy-minimised observation draft saved locally.'
    );
  };

  const handleEditDraft = (draft) => {
    setEditingDraftId(draft.id);
    setStateCode(draft.stateCode || 'OTHER');
    setInstrumentSetting(draft.instrumentSetting || 'public_weighbridge');
    setObservationDate(draft.observationDate || DEFAULT_OBSERVATION_DATE(resolvedRefDate));
    setFacilityLocation(draft.facilityLocation || '');
    setCertificateStatus(draft.certificateStatus || 'not_visible_unknown');
    setObservationDetails(draft.observationDetails || '');
    setResidentEstimate(draft.residentEstimate || '');
    setCheckedSafetyIds(Array.isArray(draft.checkedSafetyIds) ? draft.checkedSafetyIds : []);
    setFieldErrors({});
    setFormErrors([]);
    setStatusMessage('Loaded saved observation into the form for correction.');
  };

  const handleCancelEdit = () => {
    setEditingDraftId(null);
    setStatusMessage('Draft editing cancelled.');
  };

  const handleDeleteDraft = (id) => {
    const res = deleteObservationDraft(id, storage);
    if (!res.ok) {
      setDraftsError(res.errors?.[0] || 'Failed to delete draft.');
      return;
    }
    setSavedDrafts(res.drafts);
    if (editingDraftId === id) {
      setEditingDraftId(null);
    }
    setStatusMessage('Saved observation draft deleted.');
  };

  const handleClearAllDrafts = () => {
    const res = clearAllObservationDrafts(storage);
    if (!res.ok) {
      setDraftsError(res.errors?.[0] || 'Failed to clear saved drafts.');
      return;
    }
    setSavedDrafts([]);
    setEditingDraftId(null);
    setStatusMessage('All locally saved observation drafts deleted.');
  };

  const handleCopySummary = async () => {
    if (!generatedSummary?.summaryText) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(generatedSummary.summaryText);
        setStatusMessage('Neutral complaint summary copied to clipboard.');
      } else {
        setStatusMessage('Clipboard access is unavailable in this browser; select and copy the summary text.');
      }
    } catch {
      setStatusMessage('Unable to copy automatically; select and copy the summary text manually.');
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 text-slate-900 dark:text-slate-100 sm:px-6 lg:px-8">
      {/* Header & Provenance */}
      <header className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
          Legal Metrology &amp; Municipal Market Consumer Guide
        </p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
          {WEIGHBRIDGE_GUIDE_PROVENANCE.title}
        </h1>
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
          How to safely inspect public weighbridge and municipal market scale verification details,
          prepare a neutral observation summary, and route concerns through State Legal Metrology channels.
        </p>
        <dl className="mt-4 grid gap-3 border-t border-slate-200 pt-4 text-xs dark:border-slate-800 sm:grid-cols-3">
          <div>
            <dt className="font-semibold text-slate-600 dark:text-slate-400">Jurisdiction</dt>
            <dd className="mt-0.5 text-slate-900 dark:text-slate-100">
              {WEIGHBRIDGE_GUIDE_PROVENANCE.jurisdiction}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-600 dark:text-slate-400">Governing Statute</dt>
            <dd className="mt-0.5 text-slate-900 dark:text-slate-100">
              {WEIGHBRIDGE_GUIDE_PROVENANCE.statute}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-600 dark:text-slate-400">Verification Date</dt>
            <dd className="mt-0.5 text-slate-900 dark:text-slate-100">
              <time dateTime={WEIGHBRIDGE_GUIDE_PROVENANCE.lastVerified}>
                {WEIGHBRIDGE_GUIDE_PROVENANCE.lastVerified}
              </time>
            </dd>
          </div>
        </dl>
      </header>

      <MetrologyDirectory />

      {/* Safety, Non-Confrontation & Non-Inference Notice */}
      <div
        role="note"
        aria-label="Safety, non-confrontation, and privacy notice"
        className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100"
      >
        <p className="font-semibold">Safety, Non-Confrontation &amp; Non-Inference Notice</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs sm:text-sm">
          <li>
            <strong>Do not confront or tamper:</strong> Never touch, adjust, test-load, or disturb any scale,
            weighbridge deck, seal, or wiring, and avoid on-site disputes.
          </li>
          <li>
            <strong>Do not infer fraud from an estimate:</strong> A resident’s weight estimate is an unverified
            observation—never proof of defect, fraud, or tampering.
          </li>
          <li>
            <strong>Minimise personal data:</strong> Do not enter names, phone numbers, Aadhaar, PAN, OTPs, emails,
            or bank account details. Local drafts can be corrected or deleted at any time.
          </li>
        </ul>
      </div>

      {/* Live Status Region */}
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="mb-6 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-100"
        >
          {statusMessage}
        </div>
      )}

      {/* Section 1: Jurisdiction & Instrument Channel Selector */}
      <section
        aria-labelledby="channel-selector-heading"
        className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 id="channel-selector-heading" className="text-lg font-semibold">
          1. Select Jurisdiction &amp; Weighing Instrument Setting
        </h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Choose your State/UT and instrument type to view applicable verification checks and Legal Metrology channels.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="wm-channel-search" className="block text-xs font-semibold">
              Filter States / UTs
            </label>
            <input
              id="wm-channel-search"
              type="search"
              value={channelSearch}
              onChange={(e) => setChannelSearch(e.target.value)}
              placeholder="e.g. Maharashtra, Delhi"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label htmlFor="wm-state-select" className="block text-xs font-semibold">
              State / Union Territory Jurisdiction
            </label>
            <select
              id="wm-state-select"
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
            >
              {filteredChannels.length === 0 ? (
                <option value={stateCode}>No matching state found</option>
              ) : (
                filteredChannels.map((channel) => (
                  <option key={channel.stateCode} value={channel.stateCode}>
                    {channel.stateName}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="wm-setting-select" className="block text-xs font-semibold">
              Weighing Instrument Setting
            </label>
            <select
              id="wm-setting-select"
              value={instrumentSetting}
              onChange={(e) => setInstrumentSetting(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
            >
              {INSTRUMENT_SETTINGS.map((setting) => (
                <option key={setting.id} value={setting.id}>
                  {setting.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Empty state for channel search */}
        {filteredChannels.length === 0 && (
          <div
            role="status"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-700 dark:bg-slate-800/60"
          >
            <p>
              No State or UT matched &ldquo;{channelSearch}&rdquo;. Clear the filter or select &ldquo;Other State / Union Territory&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => setChannelSearch('')}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-600 dark:bg-slate-900 dark:hover:bg-slate-800"
            >
              Reset state filter
            </button>
          </div>
        )}

        {/* Selected Channel Details */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold">
              Channel Guidance: {selectedChannel.jurisdiction}
            </h3>
            <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-800 dark:bg-slate-700 dark:text-slate-200">
              Verified {selectedChannel.lastVerified}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Selected instrument: <strong>{selectedSetting.label}</strong> — {selectedSetting.description}
          </p>

          <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-slate-700 dark:text-slate-300">State Legal Metrology Authority</dt>
              <dd className="mt-0.5">{selectedChannel.stateAuthority}</dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-700 dark:text-slate-300">Municipal Market Coordination</dt>
              <dd className="mt-0.5">{selectedChannel.municipalBody}</dd>
            </div>
          </dl>

          {selectedChannel.verifiedStatePortal && (
            <p className="mt-3 text-xs">
              <strong>Verified State Grievance Portal:</strong>{' '}
              <a
                href={selectedChannel.verifiedStatePortal.url}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-blue-700 underline hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-blue-400"
              >
                {selectedChannel.verifiedStatePortal.name} ({selectedChannel.verifiedStatePortal.url})
              </a>{' '}
              <span className="text-slate-600 dark:text-slate-400">
                (verified {selectedChannel.verifiedStatePortal.lastVerified})
              </span>
            </p>
          )}

          {/* Unverified / Unknown Information Notice */}
          <div className="mt-4 rounded-lg border border-slate-300 bg-white p-3 text-xs dark:border-slate-600 dark:bg-slate-900">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              Unknown / Unverified Local Details (Never Assumed)
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700 dark:text-slate-300">
              <li>
                <strong>State Metrology Portal:</strong> {selectedChannel.dedicatedMetrologyPortalStatus}
              </li>
              <li>
                <strong>Fees:</strong> {selectedChannel.feeGuidance}
              </li>
              <li>
                <strong>Inspection / Response Deadlines:</strong> {selectedChannel.deadlineGuidance}
              </li>
              <li>
                <strong>Local Inspector Contact:</strong> {selectedChannel.localContactGuidance}
              </li>
            </ul>
          </div>

          <ol className="mt-4 list-decimal space-y-2 pl-5 text-xs sm:text-sm">
            {submissionSteps.map((s) => (
              <li key={s.step}>
                <strong>{s.title}:</strong> {s.detail}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Section 2: How to Identify Instrument Verification Details */}
      <section
        aria-labelledby="verification-details-heading"
        className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 id="verification-details-heading" className="text-lg font-semibold">
          2. How to Identify Instrument Verification Details Safely
        </h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Showing checks applicable to <strong>{selectedSetting.label}</strong> (verified {WEIGHBRIDGE_GUIDE_PROVENANCE.lastVerified}).
        </p>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {relevantChecks.map((check) => (
            <article
              key={check.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold">{check.title}</h3>
                <span className="shrink-0 rounded bg-blue-100 px-2 py-0.5 text-[11px] font-medium text-blue-900 dark:bg-blue-950 dark:text-blue-200">
                  Visual / Safe Check
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">
                <strong>What to look for:</strong> {check.whatToLookFor}
              </p>
              <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-300">
                <strong>Safety boundary:</strong> {check.safeObservationRule}
              </p>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                <strong>If unclear or missing:</strong> {check.ifUnclearOrMissing}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Section 3: Safe Observation Checklist */}
      <section
        aria-labelledby="safe-checklist-heading"
        className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="safe-checklist-heading" className="text-lg font-semibold">
            3. Safe Observation Checklist
          </h2>
          <span
            aria-live="polite"
            className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200"
          >
            {safetyCompletedCount} of {safetyTotalCount} safety checks confirmed
          </span>
        </div>

        <fieldset className="mt-4">
          <legend className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Confirm safe, non-confrontational observation practices before preparing a summary:
          </legend>
          <ul className="mt-3 space-y-2.5">
            {SAFE_OBSERVATION_CHECKLIST.map((item) => {
              const checked = checkedSafetyIds.includes(item.id);
              return (
                <li key={item.id}>
                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleSafetyItem(item.id)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-400 text-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    />
                    <span>{item.label}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>

        {!allSafetyChecked && (
          <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
            Recommended: confirm all {safetyTotalCount} safety reminders before submitting any concern externally.
          </p>
        )}
      </section>

      {/* Section 4: Neutral Complaint Summary Builder */}
      <section
        aria-labelledby="summary-builder-heading"
        className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="summary-builder-heading" className="text-lg font-semibold">
            4. Prepare Neutral Observation &amp; Complaint Summary
          </h2>
          {editingDraftId && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              Correcting saved draft
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Record only factual details. Personal identifiers and accusatory allegations are blocked so your summary stays neutral and privacy-safe.
        </p>

        {formErrors.length > 0 && (
          <div
            ref={errorSummaryRef}
            tabIndex={-1}
            role="alert"
            className="mt-4 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-100"
          >
            <p className="font-semibold">Please fix the following before continuing:</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
              {formErrors.map((err, index) => (
                <li key={`${err}-${index}`}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleGenerateSummary} noValidate className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="wm-obs-date" className="block text-xs font-semibold">
                Observation Date
              </label>
              <input
                id="wm-obs-date"
                type="date"
                value={observationDate}
                onChange={(e) => setObservationDate(e.target.value)}
                aria-invalid={Boolean(fieldErrors.observationDate)}
                aria-describedby={fieldErrors.observationDate ? 'wm-obs-date-error' : undefined}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
              />
              {fieldErrors.observationDate && (
                <p id="wm-obs-date-error" className="mt-1 text-xs text-rose-700 dark:text-rose-300">
                  {fieldErrors.observationDate}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="wm-cert-status" className="block text-xs font-semibold">
                Verification Certificate / Seal Observed
              </label>
              <select
                id="wm-cert-status"
                value={certificateStatus}
                onChange={(e) => setCertificateStatus(e.target.value)}
                aria-invalid={Boolean(fieldErrors.certificateStatus)}
                aria-describedby={fieldErrors.certificateStatus ? 'wm-cert-status-error' : undefined}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
              >
                {CERTIFICATE_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {fieldErrors.certificateStatus && (
                <p id="wm-cert-status-error" className="mt-1 text-xs text-rose-700 dark:text-rose-300">
                  {fieldErrors.certificateStatus}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="wm-facility-location" className="block text-xs font-semibold">
              Weighbridge or Municipal Market Location (General Area Only)
            </label>
            <input
              id="wm-facility-location"
              type="text"
              maxLength={140}
              value={facilityLocation}
              onChange={(e) => setFacilityLocation(e.target.value)}
              placeholder="e.g. Municipal Vegetable Market Sector 4, Stall Row B"
              aria-invalid={Boolean(fieldErrors.facilityLocation)}
              aria-describedby={
                fieldErrors.facilityLocation ? 'wm-facility-location-hint wm-facility-location-error' : 'wm-facility-location-hint'
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
            />
            <p id="wm-facility-location-hint" className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
              Do not enter individual names, phone numbers, or personal IDs.
            </p>
            {fieldErrors.facilityLocation && (
              <p id="wm-facility-location-error" className="mt-1 text-xs text-rose-700 dark:text-rose-300">
                {fieldErrors.facilityLocation}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="wm-obs-details" className="block text-xs font-semibold">
              Objective Observations (Factual Only)
            </label>
            <textarea
              id="wm-obs-details"
              rows={3}
              maxLength={600}
              value={observationDetails}
              onChange={(e) => setObservationDetails(e.target.value)}
              placeholder="e.g. Digital display faced away from counter; zero reading before loading was not visible; verification certificate date was illegible from public area."
              aria-invalid={Boolean(fieldErrors.observationDetails)}
              aria-describedby={
                fieldErrors.observationDetails ? 'wm-obs-details-hint wm-obs-details-error' : 'wm-obs-details-hint'
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
            />
            <p id="wm-obs-details-hint" className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
              Describe only what you saw. Avoid accusing anyone of fraud, cheating, or tampering.
            </p>
            {fieldErrors.observationDetails && (
              <p id="wm-obs-details-error" className="mt-1 text-xs text-rose-700 dark:text-rose-300">
                {fieldErrors.observationDetails}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="wm-resident-estimate" className="block text-xs font-semibold">
              Optional Resident Reference / Estimate (Clearly Marked Unverified)
            </label>
            <input
              id="wm-resident-estimate"
              type="text"
              maxLength={160}
              value={residentEstimate}
              onChange={(e) => setResidentEstimate(e.target.value)}
              placeholder="e.g. Personal kitchen scale read approx. 1.8 kg vs. 2.0 kg billed (unverified estimate)"
              aria-invalid={Boolean(fieldErrors.residentEstimate)}
              aria-describedby={
                fieldErrors.residentEstimate ? 'wm-resident-estimate-hint wm-resident-estimate-error' : 'wm-resident-estimate-hint'
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
            />
            <p id="wm-resident-estimate-hint" className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
              Any estimate is automatically labelled as unverified and does not imply fraud or defect.
            </p>
            {fieldErrors.residentEstimate && (
              <p id="wm-resident-estimate-error" className="mt-1 text-xs text-rose-700 dark:text-rose-300">
                {fieldErrors.residentEstimate}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Generate Neutral Summary
            </button>
            <button
              type="button"
              onClick={handleSaveDraft}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              {editingDraftId ? 'Save Corrected Draft' : 'Save Draft Locally'}
            </button>
            {editingDraftId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>

        {generatedSummary && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Neutral Complaint Summary Preview</h3>
              <button
                type="button"
                onClick={handleCopySummary}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-600 dark:bg-slate-900 dark:hover:bg-slate-800"
              >
                Copy Summary
              </button>
            </div>
            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg bg-white p-3 font-mono text-xs text-slate-800 dark:bg-slate-950 dark:text-slate-200">
              {generatedSummary.summaryText}
            </pre>
          </div>
        )}
      </section>

      {/* Section 5: Saved Local Observation Drafts (Loading / Error / Empty / Correction & Deletion) */}
      <section
        aria-labelledby="saved-drafts-heading"
        className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="saved-drafts-heading" className="text-lg font-semibold">
              5. Saved Local Observation Drafts (Privacy-Minimised)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Stored only in your browser without personal identifiers. You can correct or delete any saved record.
            </p>
          </div>
          {savedDrafts.length > 0 && (
            <button
              type="button"
              onClick={handleClearAllDrafts}
              className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-200"
            >
              Delete All Saved Data
            </button>
          )}
        </div>

        {isLoadingDrafts ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300"
          >
            Loading saved observation drafts…
          </div>
        ) : draftsError ? (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-950 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-100"
          >
            <span>{draftsError}</span>
            <button
              type="button"
              onClick={handleRetryLoadDrafts}
              className="rounded-lg border border-rose-400 bg-white px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 dark:bg-slate-900 dark:text-rose-200"
            >
              Retry
            </button>
          </div>
        ) : savedDrafts.length === 0 ? (
          <div
            role="status"
            className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400"
          >
            No local observation drafts saved yet. Fill out the form above and choose &ldquo;Save Draft Locally&rdquo; if you want to keep a privacy-minimised record on this device.
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {savedDrafts.map((draft) => {
              const ch = getStateChannelByCode(draft.stateCode);
              const st = getSettingById(draft.instrumentSetting);
              return (
                <li
                  key={draft.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">
                        {draft.facilityLocation} ({ch.stateName})
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {st.label} · Observed: {draft.observationDate}
                        {draft.correctedCount > 0 ? ` · Corrected ${draft.correctedCount}×` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditDraft(draft)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-600 dark:bg-slate-900 dark:hover:bg-slate-800"
                      >
                        Edit / Correct
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDraft(draft.id)}
                        className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 dark:border-rose-700 dark:bg-slate-900 dark:text-rose-300"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">
                    {draft.observationDetails}
                  </p>
                  {draft.residentEstimate && (
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      <strong>Unverified estimate:</strong> {draft.residentEstimate}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Section 6: Official Sources & Disclaimer */}
      <section
        aria-labelledby="official-sources-heading"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 id="official-sources-heading" className="text-lg font-semibold">
          6. Official Sources &amp; Verification Provenance
        </h2>
        <ul className="mt-3 space-y-3 text-xs sm:text-sm">
          {OFFICIAL_METROLOGY_SOURCES.map((source) => (
            <li
              key={source.id}
              className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-blue-700 underline hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-blue-400"
                >
                  {source.name} ({source.url})
                </a>
                <span className="text-xs text-slate-600 dark:text-slate-400">
                  {source.jurisdiction} · Verified {source.lastVerified}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                {source.covers}
                {source.helpline ? ` Helpline: ${source.helpline}.` : ''}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">
          {WEIGHBRIDGE_GUIDE_PROVENANCE.disclaimer}
        </p>
      </section>
    </main>
  );
}
