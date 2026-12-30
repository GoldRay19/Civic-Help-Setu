import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BARRIER_TYPES,
  EVIDENCE_OPTIONS,
  GUIDE_META,
  OPERATOR_TYPES,
  PLAIN_LANGUAGE_STEPS,
  SOURCE_STATUS_OPTIONS,
  STATES_AND_UTS,
} from './data.js';
import {
  INITIAL_DRAFT,
  analyzeTextPrivacy,
  buildComplaintDraft,
  clearDraft,
  evaluateSourceFreshness,
  getTodayIsoDate,
  loadDraft,
  mapComplaintAuthorities,
  safeOfficialUrl,
  saveDraft,
  validateCustomSource,
  validateStep,
} from './engine.js';
import './workspace.css';

const FIELD_ORDER = {
  0: ['barrierType', 'operatorType', 'state', 'districtOrCity', 'buildingLabel', 'approximateArea'],
  1: [
    'observedDate',
    'description',
    'customSourceTitle',
    'customSourceAuthority',
    'customSourceUrl',
    'customSourceDate',
    'customSourceStatus',
  ],
};

const FIELD_ELEMENT_ID = {
  barrierType: 'pbac-barrier-entrance',
  operatorType: 'pbac-operator-municipal',
  state: 'pbac-state',
  districtOrCity: 'pbac-city',
  buildingLabel: 'pbac-building',
  approximateArea: 'pbac-area',
  observedDate: 'pbac-observed-date',
  description: 'pbac-description',
  customSourceTitle: 'pbac-custom-title',
  customSourceAuthority: 'pbac-custom-authority',
  customSourceUrl: 'pbac-custom-url',
  customSourceDate: 'pbac-custom-date',
  customSourceStatus: 'pbac-custom-status',
};

function createInitialDraft() {
  return {
    ...INITIAL_DRAFT,
    evidenceChecked: [],
    customSource: { ...INITIAL_DRAFT.customSource },
  };
}

export default function PublicBuildingAccessibilityComplaintGuide({
  referenceDate,
} = {}) {
  const effectiveDate = referenceDate || getTodayIsoDate();
  const [activeStep, setActiveStep] = useState(0);
  const [draft, setDraft] = useState(createInitialDraft);
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');
  const [storageWarning, setStorageWarning] = useState('');
  const [actionError, setActionError] = useState('');
  const [hasSavedCopy, setHasSavedCopy] = useState(false);

  const tabRefs = useRef([]);
  const errorSummaryRef = useRef(null);
  const panelHeadingRef = useRef(null);
  const focusHeadingRef = useRef(false);

  useEffect(() => {
    const result = loadDraft();
    if (!result.ok && result.error) {
      setStorageWarning(result.error);
    } else if (result.ok && result.draft) {
      setDraft(result.draft);
      setHasSavedCopy(true);
      setStatusMessage('Loaded your previously saved local draft from this browser.');
    }
  }, []);

  useEffect(() => {
    if (!focusHeadingRef.current) return;
    focusHeadingRef.current = false;
    if (panelHeadingRef.current) {
      panelHeadingRef.current.focus();
    }
  }, [activeStep]);

  const mapping = useMemo(
    () =>
      mapComplaintAuthorities({
        barrierType: draft.barrierType,
        operatorType: draft.operatorType,
        state: draft.state,
      }),
    [draft.barrierType, draft.operatorType, draft.state],
  );

  const descriptionPrivacy = useMemo(
    () => analyzeTextPrivacy(draft.description, { max: 1000, multiline: true }),
    [draft.description],
  );

  const customSourceValid = useMemo(() => {
    const cs = draft.customSource;
    if (!cs || !String(cs.title || '').trim()) return false;
    return Object.keys(validateCustomSource(cs, effectiveDate)).length === 0;
  }, [draft.customSource, effectiveDate]);

  const generatedDraftText = useMemo(
    () => buildComplaintDraft(draft, mapping, effectiveDate),
    [draft, mapping, effectiveDate],
  );

  const selectedBarrier = mapping.barrier;
  const activeStepMeta = PLAIN_LANGUAGE_STEPS[activeStep];
  const errorEntries = useMemo(() => {
    const orderedKeys = FIELD_ORDER[activeStep] || Object.keys(errors);
    return orderedKeys
      .filter((key) => errors[key])
      .map((key) => ({ key, message: errors[key] }));
  }, [activeStep, errors]);

  function updateField(name, value) {
    setDraft((prev) => ({
      ...prev,
      reviewedForPrivacy: false,
      [name]: value,
    }));
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
    setActionError('');
  }

  function updateCustomSource(name, value) {
    const errorKeyMap = {
      title: 'customSourceTitle',
      authority: 'customSourceAuthority',
      url: 'customSourceUrl',
      lastVerified: 'customSourceDate',
      status: 'customSourceStatus',
    };
    setDraft((prev) => ({
      ...prev,
      reviewedForPrivacy: false,
      customSource: { ...prev.customSource, [name]: value },
    }));
    const errorKey = errorKeyMap[name];
    setErrors((prev) => {
      if (!prev[errorKey]) return prev;
      const next = { ...prev };
      delete next[errorKey];
      return next;
    });
    setActionError('');
  }

  function toggleEvidence(id) {
    setDraft((prev) => {
      const exists = prev.evidenceChecked.includes(id);
      return {
        ...prev,
        reviewedForPrivacy: false,
        evidenceChecked: exists
          ? prev.evidenceChecked.filter((item) => item !== id)
          : [...prev.evidenceChecked, id],
      };
    });
  }

  function goToStep(nextIndex, { validateCurrent = false, focusHeading = true } = {}) {
    if (nextIndex < 0 || nextIndex >= PLAIN_LANGUAGE_STEPS.length) return;
    if (validateCurrent) {
      const stepErrors = validateStep(activeStep, draft, effectiveDate);
      if (Object.keys(stepErrors).length > 0) {
        setErrors(stepErrors);
        setStatusMessage(
          `Please fix ${Object.keys(stepErrors).length} item${Object.keys(stepErrors).length === 1 ? '' : 's'} before continuing.`,
        );
        requestAnimationFrame(() => {
          errorSummaryRef.current?.focus();
        });
        return;
      }
    }
    setErrors({});
    setActionError('');
    focusHeadingRef.current = focusHeading;
    setActiveStep(nextIndex);
    setStatusMessage(`Moved to step ${nextIndex + 1} of 4: ${PLAIN_LANGUAGE_STEPS[nextIndex].title}.`);
  }

  function handleTabKeyDown(event, index) {
    let targetIndex = null;
    if (event.key === 'ArrowRight') {
      targetIndex = (index + 1) % PLAIN_LANGUAGE_STEPS.length;
    } else if (event.key === 'ArrowLeft') {
      targetIndex = (index - 1 + PLAIN_LANGUAGE_STEPS.length) % PLAIN_LANGUAGE_STEPS.length;
    } else if (event.key === 'Home') {
      targetIndex = 0;
    } else if (event.key === 'End') {
      targetIndex = PLAIN_LANGUAGE_STEPS.length - 1;
    }
    if (targetIndex !== null) {
      event.preventDefault();
      goToStep(targetIndex, { focusHeading: false });
      tabRefs.current[targetIndex]?.focus();
    }
  }

  function focusField(fieldKey) {
    const id = FIELD_ELEMENT_ID[fieldKey];
    const element = id ? document.getElementById(id) : null;
    if (element) element.focus();
  }

  function handleRedactDescription() {
    if (!descriptionPrivacy.changed) return;
    updateField('description', descriptionPrivacy.redacted);
    setStatusMessage('Flagged sensitive details in the description were replaced with redaction placeholders.');
  }

  async function handleCopyDraft() {
    if (!draft.reviewedForPrivacy) {
      setActionError('Confirm the privacy review checkbox before copying or downloading your draft.');
      return;
    }
    setActionError('');
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(generatedDraftText);
      setStatusMessage('Complaint draft copied to clipboard.');
    } catch {
      setActionError(
        'Could not copy automatically. Select the text inside the preview box below and copy it manually.',
      );
      setStatusMessage('');
    }
  }

  function handleDownloadDraft() {
    if (!draft.reviewedForPrivacy) {
      setActionError('Confirm the privacy review checkbox before copying or downloading your draft.');
      return;
    }
    setActionError('');
    try {
      if (typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
        throw new Error('Download API unavailable');
      }
      const blob = new Blob([generatedDraftText], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'accessibility-barrier-complaint-draft.txt';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      if (typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(url);
      }
      setStatusMessage('Complaint draft download started.');
    } catch {
      setActionError(
        'Could not start the file download in this browser. Copy the text from the preview box below instead.',
      );
      setStatusMessage('');
    }
  }

  function handleSaveBrowserDraft() {
    setActionError('');
    const result = saveDraft(draft);
    if (!result.ok) {
      setStorageWarning(result.error);
      setActionError(result.error);
      setStatusMessage('');
      return;
    }
    setDraft(result.draft);
    setHasSavedCopy(true);
    setStorageWarning('');
    setStatusMessage('Draft saved locally in this browser. Remember to clear it on a shared device.');
  }

  function handleClearSavedDraft() {
    const result = clearDraft();
    setHasSavedCopy(false);
    if (!result.ok) {
      setStorageWarning(result.error);
      setActionError(result.error);
      return;
    }
    setStorageWarning('');
    setActionError('');
    setStatusMessage('Saved draft cleared from this browser.');
  }

  function handleResetWorkspace() {
    setDraft(createInitialDraft());
    setErrors({});
    setActionError('');
    setActiveStep(0);
    setStatusMessage('Workspace reset to a blank draft.');
  }

  function renderSourceCard(source, { userEntered = false } = {}) {
    const freshness = evaluateSourceFreshness(source, effectiveDate);
    const verifiedUrl = safeOfficialUrl(source.url);
    const badgeClass = `pbac-badge pbac-badge--${freshness.tone}`;

    return (
      <li key={source.id} className="pbac-card">
        <div className="pbac-card-head">
          <strong>{source.title}</strong>
          <span className={badgeClass}>{freshness.badge}</span>
        </div>
        <p className="pbac-source-meta">
          <strong>Authority:</strong> {source.authority}
        </p>
        <p className="pbac-source-meta">
          <strong>Jurisdiction:</strong> {source.jurisdiction}
          {userEntered ? ' · User-entered (not independently verified)' : ''}
        </p>
        <p className="pbac-source-meta">
          <strong>Published / effective date:</strong>{' '}
          {source.publishedAt || 'Not listed — confirm on official page'} /{' '}
          {source.effectiveAt || 'Not listed — confirm on official page'}
        </p>
        <p className="pbac-source-meta">
          <strong>Last verified:</strong> {source.lastVerified || 'Unknown'} — {freshness.detail}
        </p>
        {source.scopeNote && <p className="pbac-source-meta">{source.scopeNote}</p>}
        {verifiedUrl && freshness.status !== 'unavailable' ? (
          <a
            href={verifiedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="pbac-source-link"
          >
            {verifiedUrl}
            <span className="pbac-sr-only"> (opens in a new tab)</span>
          </a>
        ) : (
          <p className="pbac-field-error">
            Link unavailable or unverified — do not rely on unconfirmed third-party copies.
          </p>
        )}
      </li>
    );
  }

  return (
    <main className="pbac-root" aria-labelledby="pbac-page-title">
      <div className="pbac-container">
        <header className="pbac-header">
          <p className="pbac-eyebrow">Civic Rights &amp; Accessibility · Preparation Tool</p>
          <h1 id="pbac-page-title">Public Building Accessibility Barrier Complaint Guide</h1>
          <p className="pbac-lead">
            Prepare a clear, factual complaint draft for inaccessible public buildings, entrances,
            toilets, or service counters. This guide maps likely public authorities and links to
            official government sources with verification dates.
          </p>
        </header>

        <div className="pbac-callout pbac-callout--info" role="note">
          <strong>Plain-language notice</strong>
          <p>{GUIDE_META.disclaimer}</p>
        </div>

        <div className="pbac-callout pbac-callout--warning" role="note">
          <strong>Privacy &amp; safety reminder</strong>
          <p>
            Do not enter Aadhaar numbers, phone numbers, emails, medical records, disability
            certificate IDs, or exact residential addresses. This guide has no file uploads and never
            asks for photos of people’s faces.
          </p>
        </div>

        {storageWarning && (
          <div className="pbac-callout pbac-callout--danger" role="alert">
            <strong>Browser storage notice</strong>
            <p>{storageWarning}</p>
            <div className="pbac-actions">
              <button type="button" className="pbac-btn" onClick={handleClearSavedDraft}>
                Clear saved browser copy
              </button>
            </div>
          </div>
        )}

        <div className="pbac-sr-only" role="status" aria-live="polite">
          {statusMessage}
        </div>

        <div
          className="pbac-tablist"
          role="tablist"
          aria-label="Complaint preparation steps"
        >
          {PLAIN_LANGUAGE_STEPS.map((step, index) => (
            <button
              key={step.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`pbac-tab-${step.id}`}
              type="button"
              role="tab"
              aria-selected={activeStep === index}
              aria-controls={`pbac-panel-${step.id}`}
              tabIndex={activeStep === index ? 0 : -1}
              className="pbac-tab"
              onClick={() => goToStep(index)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              <span>{step.shortLabel}</span>
              <span className="pbac-muted">{step.title}</span>
            </button>
          ))}
        </div>

        {errorEntries.length > 0 && (
          <div
            ref={errorSummaryRef}
            className="pbac-callout pbac-callout--danger"
            role="alert"
            tabIndex={-1}
            aria-labelledby="pbac-error-summary-title"
          >
            <strong id="pbac-error-summary-title">
              Fix these details before moving to the next step:
            </strong>
            <ul>
              {errorEntries.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    className="pbac-error-link"
                    onClick={() => focusField(item.key)}
                  >
                    {item.message}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <section
          id={`pbac-panel-${activeStepMeta.id}`}
          role="tabpanel"
          aria-labelledby={`pbac-tab-${activeStepMeta.id}`}
          className="pbac-panel"
        >
          <h2 ref={panelHeadingRef} tabIndex={-1}>
            Step {activeStepMeta.step} of 4: {activeStepMeta.title}
          </h2>
          <p className="pbac-muted">{activeStepMeta.description}</p>

          {activeStep === 0 && (
            <div>
              <fieldset className="pbac-fieldset">
                <legend>What kind of accessibility barrier did you encounter?</legend>
                <div className="pbac-choice-grid">
                  {BARRIER_TYPES.map((item) => (
                    <label
                      key={item.id}
                      className="pbac-choice"
                      htmlFor={`pbac-barrier-${item.id}`}
                    >
                      <input
                        id={`pbac-barrier-${item.id}`}
                        type="radio"
                        name="barrierType"
                        value={item.id}
                        checked={draft.barrierType === item.id}
                        onChange={() => updateField('barrierType', item.id)}
                      />
                      <span>
                        <span className="pbac-choice-title">{item.label}</span>
                        <span className="pbac-choice-desc">{item.examples}</span>
                      </span>
                    </label>
                  ))}
                </div>
                {errors.barrierType && (
                  <p className="pbac-field-error" role="alert">
                    {errors.barrierType}
                  </p>
                )}
              </fieldset>

              <fieldset className="pbac-fieldset">
                <legend>Who operates or manages this public building?</legend>
                <div className="pbac-choice-grid">
                  {OPERATOR_TYPES.map((item) => (
                    <label
                      key={item.id}
                      className="pbac-choice"
                      htmlFor={`pbac-operator-${item.id}`}
                    >
                      <input
                        id={`pbac-operator-${item.id}`}
                        type="radio"
                        name="operatorType"
                        value={item.id}
                        checked={draft.operatorType === item.id}
                        onChange={() => updateField('operatorType', item.id)}
                      />
                      <span>
                        <span className="pbac-choice-title">{item.label}</span>
                        <span className="pbac-choice-desc">{item.description}</span>
                      </span>
                    </label>
                  ))}
                </div>
                {errors.operatorType && (
                  <p className="pbac-field-error" role="alert">
                    {errors.operatorType}
                  </p>
                )}
              </fieldset>

              <div className="pbac-grid">
                <div className="pbac-field">
                  <label htmlFor="pbac-state">State or Union Territory (required)</label>
                  <select
                    id="pbac-state"
                    className="pbac-select"
                    value={draft.state}
                    aria-invalid={Boolean(errors.state)}
                    aria-describedby={errors.state ? 'pbac-state-error' : 'pbac-state-hint'}
                    onChange={(event) => updateField('state', event.target.value)}
                  >
                    <option value="">Select a State or UT</option>
                    {STATES_AND_UTS.map((stateName) => (
                      <option key={stateName} value={stateName}>
                        {stateName}
                      </option>
                    ))}
                  </select>
                  <p id="pbac-state-hint" className="pbac-hint">
                    Used only to show accurate jurisdiction notes. Unlisted state portals are never
                    invented.
                  </p>
                  {errors.state && (
                    <p id="pbac-state-error" className="pbac-field-error" role="alert">
                      {errors.state}
                    </p>
                  )}
                </div>

                <div className="pbac-field">
                  <label htmlFor="pbac-city">District, city, or town (required)</label>
                  <input
                    id="pbac-city"
                    type="text"
                    className="pbac-input"
                    value={draft.districtOrCity}
                    maxLength={80}
                    placeholder="e.g., Pune"
                    aria-invalid={Boolean(errors.districtOrCity)}
                    aria-describedby={errors.districtOrCity ? 'pbac-city-error' : undefined}
                    onChange={(event) => updateField('districtOrCity', event.target.value)}
                  />
                  {errors.districtOrCity && (
                    <p id="pbac-city-error" className="pbac-field-error" role="alert">
                      {errors.districtOrCity}
                    </p>
                  )}
                </div>
              </div>

              <div className="pbac-grid">
                <div className="pbac-field">
                  <label htmlFor="pbac-building">Public building name or type (required)</label>
                  <input
                    id="pbac-building"
                    type="text"
                    className="pbac-input"
                    value={draft.buildingLabel}
                    maxLength={120}
                    placeholder="e.g., District Library main branch"
                    aria-invalid={Boolean(errors.buildingLabel)}
                    aria-describedby={errors.buildingLabel ? 'pbac-building-error' : undefined}
                    onChange={(event) => updateField('buildingLabel', event.target.value)}
                  />
                  {errors.buildingLabel && (
                    <p id="pbac-building-error" className="pbac-field-error" role="alert">
                      {errors.buildingLabel}
                    </p>
                  )}
                </div>

                <div className="pbac-field">
                  <label htmlFor="pbac-area">Approximate ward or public landmark (optional)</label>
                  <input
                    id="pbac-area"
                    type="text"
                    className="pbac-input"
                    value={draft.approximateArea}
                    maxLength={120}
                    placeholder="e.g., Near Central Bus Stand, Ward 12"
                    aria-invalid={Boolean(errors.approximateArea)}
                    aria-describedby={
                      errors.approximateArea ? 'pbac-area-error' : 'pbac-area-hint'
                    }
                    onChange={(event) => updateField('approximateArea', event.target.value)}
                  />
                  <p id="pbac-area-hint" className="pbac-hint">
                    Public landmarks only — do not enter GPS coordinates or a home address.
                  </p>
                  {errors.approximateArea && (
                    <p id="pbac-area-error" className="pbac-field-error" role="alert">
                      {errors.approximateArea}
                    </p>
                  )}
                </div>
              </div>

              <div className="pbac-actions">
                <button
                  type="button"
                  className="pbac-btn pbac-btn--primary"
                  onClick={() => goToStep(1, { validateCurrent: true })}
                >
                  Continue to facts &amp; evidence
                </button>
              </div>
            </div>
          )}

          {activeStep === 1 && (
            <div>
              <div className="pbac-callout pbac-callout--info" role="note">
                <strong>Safety tip for {selectedBarrier.shortLabel}:</strong>
                <p>{selectedBarrier.safetyNote}</p>
              </div>

              <div className="pbac-grid">
                <div className="pbac-field">
                  <label htmlFor="pbac-observed-date">Date barrier was observed (required)</label>
                  <input
                    id="pbac-observed-date"
                    type="date"
                    className="pbac-input"
                    max={effectiveDate}
                    value={draft.observedDate}
                    aria-invalid={Boolean(errors.observedDate)}
                    aria-describedby={errors.observedDate ? 'pbac-date-error' : undefined}
                    onChange={(event) => updateField('observedDate', event.target.value)}
                  />
                  {errors.observedDate && (
                    <p id="pbac-date-error" className="pbac-field-error" role="alert">
                      {errors.observedDate}
                    </p>
                  )}
                </div>

                <fieldset className="pbac-fieldset" style={{ marginTop: '0.85rem' }}>
                  <legend>Did you already alert the building’s front desk?</legend>
                  <div className="pbac-actions" style={{ marginTop: '0.25rem' }}>
                    <label className="pbac-choice" htmlFor="pbac-reported-no">
                      <input
                        id="pbac-reported-no"
                        type="radio"
                        name="alreadyReported"
                        checked={draft.alreadyReported === 'no'}
                        onChange={() => updateField('alreadyReported', 'no')}
                      />
                      <span>No / not yet</span>
                    </label>
                    <label className="pbac-choice" htmlFor="pbac-reported-yes">
                      <input
                        id="pbac-reported-yes"
                        type="radio"
                        name="alreadyReported"
                        checked={draft.alreadyReported === 'yes'}
                        onChange={() => updateField('alreadyReported', 'yes')}
                      />
                      <span>Yes</span>
                    </label>
                  </div>
                </fieldset>
              </div>

              <div className="pbac-field">
                <label htmlFor="pbac-description">
                  Factual description of the barrier (required, min 15 characters)
                </label>
                <textarea
                  id="pbac-description"
                  className="pbac-textarea"
                  value={draft.description}
                  maxLength={1000}
                  placeholder="Example: Main entrance has 4 concrete steps with no ramp or handrail, blocking wheelchair users."
                  aria-invalid={Boolean(errors.description) || descriptionPrivacy.changed}
                  aria-describedby={
                    errors.description ? 'pbac-description-error' : 'pbac-description-hint'
                  }
                  onChange={(event) => updateField('description', event.target.value)}
                />
                <p id="pbac-description-hint" className="pbac-hint">
                  Describe only the physical barrier and public access impact. Avoid personal IDs,
                  phone numbers, emails, or diagnoses.
                </p>
                {errors.description && (
                  <p id="pbac-description-error" className="pbac-field-error" role="alert">
                    {errors.description}
                  </p>
                )}
                {descriptionPrivacy.changed && (
                  <div className="pbac-callout pbac-callout--warning" role="alert">
                    <strong>Possible sensitive details spotted:</strong>{' '}
                    {descriptionPrivacy.flags.join(', ')}.
                    <div className="pbac-actions" style={{ marginTop: '0.5rem' }}>
                      <button
                        type="button"
                        className="pbac-btn"
                        onClick={handleRedactDescription}
                      >
                        Redact flagged details
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <fieldset className="pbac-fieldset">
                <legend>Optional evidence checklist (no uploads required)</legend>
                <p className="pbac-hint">
                  Keep any photos or notes safely on your own device until you file on an official
                  government portal. You can submit a complaint draft even with none selected.
                </p>
                <div className="pbac-choice-grid">
                  {EVIDENCE_OPTIONS.map((item) => (
                    <label
                      key={item.id}
                      className="pbac-choice"
                      htmlFor={`pbac-evidence-${item.id}`}
                    >
                      <input
                        id={`pbac-evidence-${item.id}`}
                        type="checkbox"
                        checked={draft.evidenceChecked.includes(item.id)}
                        onChange={() => toggleEvidence(item.id)}
                      />
                      <span>
                        <span className="pbac-choice-title">{item.label}</span>
                        <span className="pbac-choice-desc">{item.detail}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <details className="pbac-details-toggle">
                <summary>Optional: Attach an official notice or local portal reference</summary>
                <p className="pbac-hint" style={{ marginTop: '0.45rem' }}>
                  Accepts only HTTPS <code>gov.in</code> or <code>nic.in</code> URLs without query
                  parameters. User-entered links stay labelled unverified.
                </p>
                <div className="pbac-grid">
                  <div className="pbac-field">
                    <label htmlFor="pbac-custom-title">Notice or portal title</label>
                    <input
                      id="pbac-custom-title"
                      type="text"
                      className="pbac-input"
                      value={draft.customSource.title}
                      maxLength={140}
                      aria-invalid={Boolean(errors.customSourceTitle)}
                      onChange={(event) => updateCustomSource('title', event.target.value)}
                    />
                    {errors.customSourceTitle && (
                      <p className="pbac-field-error" role="alert">
                        {errors.customSourceTitle}
                      </p>
                    )}
                  </div>
                  <div className="pbac-field">
                    <label htmlFor="pbac-custom-authority">Issuing department or authority</label>
                    <input
                      id="pbac-custom-authority"
                      type="text"
                      className="pbac-input"
                      value={draft.customSource.authority}
                      maxLength={120}
                      aria-invalid={Boolean(errors.customSourceAuthority)}
                      onChange={(event) => updateCustomSource('authority', event.target.value)}
                    />
                    {errors.customSourceAuthority && (
                      <p className="pbac-field-error" role="alert">
                        {errors.customSourceAuthority}
                      </p>
                    )}
                  </div>
                </div>
                <div className="pbac-grid">
                  <div className="pbac-field">
                    <label htmlFor="pbac-custom-url">Official HTTPS URL</label>
                    <input
                      id="pbac-custom-url"
                      type="url"
                      className="pbac-input"
                      placeholder="https://example.gov.in/"
                      value={draft.customSource.url}
                      aria-invalid={Boolean(errors.customSourceUrl)}
                      onChange={(event) => updateCustomSource('url', event.target.value)}
                    />
                    {errors.customSourceUrl && (
                      <p className="pbac-field-error" role="alert">
                        {errors.customSourceUrl}
                      </p>
                    )}
                  </div>
                  <div className="pbac-field">
                    <label htmlFor="pbac-custom-date">Date you checked this source</label>
                    <input
                      id="pbac-custom-date"
                      type="date"
                      className="pbac-input"
                      max={effectiveDate}
                      value={draft.customSource.lastVerified}
                      aria-invalid={Boolean(errors.customSourceDate)}
                      onChange={(event) => updateCustomSource('lastVerified', event.target.value)}
                    />
                    {errors.customSourceDate && (
                      <p className="pbac-field-error" role="alert">
                        {errors.customSourceDate}
                      </p>
                    )}
                  </div>
                </div>
                <div className="pbac-field">
                  <label htmlFor="pbac-custom-status">Source status when checked</label>
                  <select
                    id="pbac-custom-status"
                    className="pbac-select"
                    value={draft.customSource.status}
                    aria-invalid={Boolean(errors.customSourceStatus)}
                    onChange={(event) => updateCustomSource('status', event.target.value)}
                  >
                    {SOURCE_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {errors.customSourceStatus && (
                    <p className="pbac-field-error" role="alert">
                      {errors.customSourceStatus}
                    </p>
                  )}
                </div>
              </details>

              <div className="pbac-actions">
                <button type="button" className="pbac-btn" onClick={() => goToStep(0)}>
                  Back
                </button>
                <button
                  type="button"
                  className="pbac-btn pbac-btn--primary"
                  onClick={() => goToStep(2, { validateCurrent: true })}
                >
                  Continue to authority &amp; links
                </button>
              </div>
            </div>
          )}

          {activeStep === 2 && (
            <div>
              <div
                className={`pbac-callout ${mapping.hasVerifiedStateLinks ? 'pbac-callout--success' : 'pbac-callout--warning'}`}
                role="note"
              >
                <strong>Jurisdiction check · {mapping.state}</strong>
                <p>{mapping.jurisdictionNote}</p>
              </div>

              <h3>Recommended first authority</h3>
              <div className="pbac-card">
                <div className="pbac-card-head">
                  <strong>{mapping.primaryAuthority.role}</strong>
                  <span className="pbac-badge pbac-badge--info">
                    {mapping.primaryAuthority.level}
                  </span>
                </div>
                <p className="pbac-source-meta">
                  <strong>Why here first:</strong> {mapping.primaryAuthority.why}
                </p>
                <p className="pbac-source-meta">
                  <strong>Suggested request:</strong> {mapping.primaryAuthority.nextAction}
                </p>
              </div>

              <h3>Escalation &amp; statutory oversight path</h3>
              <ul className="pbac-escalation-list">
                {mapping.escalationPath.map((item) => (
                  <li key={item.level} className="pbac-card">
                    <div className="pbac-card-head">
                      <strong>{item.role}</strong>
                      <span className="pbac-badge pbac-badge--info">{item.level}</span>
                    </div>
                    <p className="pbac-source-meta">{item.note}</p>
                  </li>
                ))}
              </ul>

              <div className="pbac-callout pbac-callout--info" role="note">
                <strong>No unsupported guarantees</strong>
                <p>{mapping.nonGuaranteeNotice}</p>
              </div>

              <h3>Official discovery sources &amp; verification dates</h3>
              <p className="pbac-hint">
                Reference date for freshness checks: <strong>{effectiveDate}</strong>. Sources older
                than {GUIDE_META.staleAfterDays} days show a recheck warning; older than{' '}
                {GUIDE_META.outdatedAfterDays} days show an outdated warning.
              </p>
              <ul className="pbac-source-list">
                {mapping.sources.map((source) => renderSourceCard(source))}
                {customSourceValid &&
                  renderSourceCard(
                    {
                      id: 'user-custom-source',
                      title: draft.customSource.title,
                      authority: draft.customSource.authority,
                      jurisdiction: `${mapping.state} (user-provided reference)`,
                      url: draft.customSource.url,
                      publishedAt: '',
                      effectiveAt: '',
                      lastVerified: draft.customSource.lastVerified,
                      availability: draft.customSource.status,
                      scopeNote:
                        'Entered by you during this session. Verify directly on the official portal.',
                    },
                    { userEntered: true },
                  )}
              </ul>

              <div className="pbac-actions">
                <button type="button" className="pbac-btn" onClick={() => goToStep(1)}>
                  Back
                </button>
                <button
                  type="button"
                  className="pbac-btn pbac-btn--primary"
                  onClick={() => goToStep(3)}
                >
                  Continue to review &amp; export
                </button>
              </div>
            </div>
          )}

          {activeStep === 3 && (
            <div>
              <p className="pbac-muted">
                Review the prepared plain-language draft below. Any flagged sensitive patterns are
                redacted automatically in the exported text. Submit it yourself on the appropriate
                official government portal or at the public office desk.
              </p>

              <div className="pbac-field">
                <label htmlFor="pbac-draft-preview">Prepared complaint draft (read-only)</label>
                <textarea
                  id="pbac-draft-preview"
                  readOnly
                  className="pbac-draft-preview"
                  value={generatedDraftText}
                />
              </div>

              <label className="pbac-choice" htmlFor="pbac-review-confirm" style={{ marginTop: '0.85rem' }}>
                <input
                  id="pbac-review-confirm"
                  type="checkbox"
                  checked={draft.reviewedForPrivacy}
                  onChange={(event) => updateField('reviewedForPrivacy', event.target.checked)}
                />
                <span>
                  <span className="pbac-choice-title">
                    I reviewed this draft and removed sensitive personal details
                  </span>
                  <span className="pbac-choice-desc">
                    Required before copying or downloading. Check names, IDs, phone numbers, and
                    addresses manually before sharing.
                  </span>
                </span>
              </label>

              {actionError && (
                <div className="pbac-callout pbac-callout--danger" role="alert">
                  <strong>Action could not be completed</strong>
                  <p>{actionError}</p>
                </div>
              )}

              <div className="pbac-actions">
                <button
                  type="button"
                  className="pbac-btn pbac-btn--primary"
                  disabled={!draft.reviewedForPrivacy}
                  onClick={handleCopyDraft}
                >
                  Copy draft text
                </button>
                <button
                  type="button"
                  className="pbac-btn"
                  disabled={!draft.reviewedForPrivacy}
                  onClick={handleDownloadDraft}
                >
                  Download .txt draft
                </button>
                <button type="button" className="pbac-btn" onClick={handleSaveBrowserDraft}>
                  Save draft in this browser
                </button>
                {hasSavedCopy && (
                  <button
                    type="button"
                    className="pbac-btn pbac-btn--danger"
                    onClick={handleClearSavedDraft}
                  >
                    Clear saved browser copy
                  </button>
                )}
              </div>

              <p className="pbac-hint" style={{ marginTop: '0.65rem' }}>
                Local browser saving is optional and stores your draft only on this device. Anyone
                with access to this browser profile can read it.
              </p>

              <div className="pbac-actions">
                <button type="button" className="pbac-btn" onClick={() => goToStep(2)}>
                  Back to authority &amp; links
                </button>
                <button type="button" className="pbac-btn" onClick={handleResetWorkspace}>
                  Start a new blank draft
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
