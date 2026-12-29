/**
 * @file CrossStateEligibilityEngine.jsx
 * @description Reusable, responsive, accessible civic-service workflow for
 * evaluating cross-state eligibility rules, jurisdiction routing, provenance,
 * conflicts, evidence checklists, and follow-up steps (#7339).
 *
 * Can be mounted directly via /learn/cross-state-civic-service-eligibility-rules-engine
 * or embedded inside any other civic workspace with a custom `catalog`.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_CATALOG } from './catalog.js';
import {
  buildPlainTextSummary,
  createWorkspaceEngine,
} from './engine.js';
import { SAFEGUARD_NOTICES, detectSensitiveData } from './privacy.js';
import {
  ConflictAndGapPanel,
  EvidenceChecklistPanel,
  ExplanationTracePanel,
  FollowUpStepsPanel,
  LayerPrecedencePanel,
  OutcomeBanner,
  PolicyDetailGrid,
} from './CrossStateEligibilityPanels.jsx';
import './workspace.css';

export default function CrossStateEligibilityEngine({
  catalog = DEFAULT_CATALOG,
  initialServiceId,
  initialState = '',
  initialDistrict = '',
  initialMunicipality = '',
  initialCategory = 'general',
  initialAsOfDate,
  initialViewState = 'ready',
  onEvaluate,
}) {
  const engine = useMemo(() => createWorkspaceEngine(catalog), [catalog]);
  const services = engine.getServices();
  const categories = engine.getCategories();
  const directory = engine.getJurisdictionDirectory();
  const defaultDate = initialAsOfDate || catalog?.meta?.referenceDate || '2026-12-28';

  const [viewState, setViewState] = useState(initialViewState);
  const [serviceId, setServiceId] = useState(
    initialServiceId ?? (services[0]?.id || '')
  );
  const [selectedState, setSelectedState] = useState(initialState);
  const [selectedDistrict, setSelectedDistrict] = useState(initialDistrict);
  const [selectedMunicipality, setSelectedMunicipality] = useState(initialMunicipality);
  const [applicantCategory, setApplicantCategory] = useState(initialCategory);
  const [asOfDate, setAsOfDate] = useState(defaultDate);
  const [answers, setAnswers] = useState({});
  const [checkedDocs, setCheckedDocs] = useState({});
  const [evaluation, setEvaluation] = useState(null);
  const [formError, setFormError] = useState('');
  const [copyFeedback, setCopyFeedback] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [focusOutcomeSeq, setFocusOutcomeSeq] = useState(0);
  const outcomeHeadingRef = useRef(null);

  useEffect(() => {
    if (focusOutcomeSeq > 0 && evaluation && outcomeHeadingRef.current) {
      outcomeHeadingRef.current.focus();
    }
  }, [focusOutcomeSeq, evaluation]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === serviceId) || null,
    [services, serviceId]
  );

  const districtOptions = useMemo(() => {
    const entry = directory.find((item) => item.state === selectedState);
    return entry ? entry.districts : [];
  }, [directory, selectedState]);

  const municipalityOptions = useMemo(() => {
    const entry = districtOptions.find((item) => item.district === selectedDistrict);
    return entry ? entry.municipalities : [];
  }, [districtOptions, selectedDistrict]);

  const sensitiveLiveCheck = useMemo(
    () => detectSensitiveData(answers),
    [answers]
  );

  function handleStateChange(nextState) {
    setSelectedState(nextState);
    setSelectedDistrict('');
    setSelectedMunicipality('');
    setCopyFeedback('');
  }

  function handleDistrictChange(nextDistrict) {
    setSelectedDistrict(nextDistrict);
    setSelectedMunicipality('');
    setCopyFeedback('');
  }

  function handleServiceChange(nextServiceId) {
    setServiceId(nextServiceId);
    setAnswers({});
    setCheckedDocs({});
    setEvaluation(null);
    setFormError('');
    setCopyFeedback('');
    setAnnouncement('Service changed. Answer the questions below and run the eligibility check.');
  }

  function handleAnswerChange(field, value) {
    setAnswers((prev) => ({ ...prev, [field]: value }));
    setCopyFeedback('');
  }

  function handleToggleDoc(docId) {
    setCheckedDocs((prev) => ({ ...prev, [docId]: !prev[docId] }));
  }

  function handleReset() {
    setSelectedState('');
    setSelectedDistrict('');
    setSelectedMunicipality('');
    setApplicantCategory('general');
    setAsOfDate(defaultDate);
    setAnswers({});
    setCheckedDocs({});
    setEvaluation(null);
    setFormError('');
    setCopyFeedback('');
    setAnnouncement('Form cleared. All selections and local answers were reset.');
  }

  function handleRetry() {
    if (!catalog || !Array.isArray(catalog.services) || catalog.services.length === 0) {
      setViewState('empty');
      return;
    }
    setViewState('ready');
    setFormError('');
    setAnnouncement('Rule catalog reloaded.');
  }

  function handleSubmit(event) {
    event.preventDefault();
    setCopyFeedback('');
    if (!serviceId) {
      setFormError('Select a civic service before running the check.');
      setAnnouncement('Validation error: select a civic service.');
      return;
    }
    try {
      const result = engine.evaluate({
        serviceId,
        jurisdiction: {
          state: selectedState,
          district: selectedDistrict,
          municipality: selectedMunicipality,
        },
        applicantCategory,
        applicantInput: answers,
        asOfDate,
      });
      setEvaluation(result);
      setFormError(
        Object.keys(result.validationErrors || {}).length > 0
          ? 'Please review the highlighted input errors below.'
          : ''
      );
      setAnnouncement(
        `Check complete: ${result.outcomeMeta?.label || result.outcome}. ${result.conflicts?.length || 0} conflict warnings.`
      );
      if (typeof onEvaluate === 'function') onEvaluate(result);
      setFocusOutcomeSeq((n) => n + 1);
    } catch {
      setViewState('error');
      setAnnouncement('An unexpected error occurred while evaluating local rules.');
    }
  }

  async function handleCopySummary() {
    if (!evaluation) return;
    const text = buildPlainTextSummary(evaluation);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopyFeedback('Redacted summary copied to clipboard.');
        setAnnouncement('Redacted summary copied to clipboard.');
      } else {
        setCopyFeedback('Clipboard unavailable in this browser context.');
      }
    } catch {
      setCopyFeedback('Could not copy summary. Please check browser clipboard permissions.');
    }
  }

  const fieldErrors = evaluation?.validationErrors || {};

  return (
    <main className="csre-shell" id="main-content">
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <header className="csre-header">
        <p className="csre-eyebrow">Reusable Rules &amp; Jurisdiction Architecture</p>
        <h1>Cross-State Civic Service Eligibility Rules &amp; Jurisdiction Engine</h1>
        <p className="csre-lead">
          Evaluate how National, State/UT, District, Municipal, and Applicant-Category rules combine — with official source links, effective dates, last-verified dates, conflict warnings, document checklists, and plain-language follow-up steps.
        </p>
      </header>

      <div className="csre-safeguards" role="note" aria-label="Platform safeguards">
        <p><strong>Independent informational platform:</strong> {SAFEGUARD_NOTICES.independence}</p>
        <p><strong>No live integration:</strong> {SAFEGUARD_NOTICES.noLiveStatus}</p>
        <p><strong>Privacy:</strong> {SAFEGUARD_NOTICES.dataMinimization}</p>
      </div>

      {viewState === 'loading' && (
        <section className="csre-state-box" role="status" aria-live="polite">
          <h2>Loading eligibility rules catalog…</h2>
          <p>Preparing verified jurisdiction layers and official source references locally.</p>
        </section>
      )}

      {viewState === 'error' && (
        <section className="csre-state-box csre-state-box--error" role="alert">
          <h2>Unable to load or evaluate rules view</h2>
          <p>The local rule engine could not render this workspace. No data was sent anywhere.</p>
          <button type="button" className="csre-btn csre-btn--primary" onClick={handleRetry}>
            Retry loading catalog
          </button>
        </section>
      )}

      {(viewState === 'empty' || (viewState === 'ready' && services.length === 0)) && (
        <section className="csre-state-box" role="status">
          <h2>No civic service rule sets available</h2>
          <p>This workspace currently has no indexed service catalogs to evaluate.</p>
        </section>
      )}

      {viewState === 'ready' && services.length > 0 && (
        <>
          <form className="csre-form" onSubmit={handleSubmit} noValidate>
            <fieldset className="csre-fieldset">
              <legend>1. Select Service, Jurisdiction &amp; Effective Date</legend>
              <div className="csre-grid-2">
                <div className="csre-field">
                  <label htmlFor="csre-service">Civic service</label>
                  <select
                    id="csre-service"
                    value={serviceId}
                    onChange={(e) => handleServiceChange(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.serviceId)}
                    aria-describedby="csre-service-help"
                  >
                    {services.map((svc) => (
                      <option key={svc.id} value={svc.id}>
                        {svc.title}
                      </option>
                    ))}
                  </select>
                  <p id="csre-service-help" className="csre-help">
                    {selectedService?.summary || 'Choose a service to inspect its rules.'}
                  </p>
                </div>

                <div className="csre-field">
                  <label htmlFor="csre-category">Applicant category</label>
                  <select
                    id="csre-category"
                    value={applicantCategory}
                    onChange={(e) => setApplicantCategory(e.target.value)}
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                  <p className="csre-help">
                    Applies any category-specific checklist or follow-up overlays.
                  </p>
                </div>

                <div className="csre-field">
                  <label htmlFor="csre-state">State / Union Territory (optional)</label>
                  <select
                    id="csre-state"
                    value={selectedState}
                    onChange={(e) => handleStateChange(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.jurisdiction)}
                  >
                    <option value="">All-India / National baseline only</option>
                    {directory.map((item) => (
                      <option key={item.state} value={item.state}>
                        {item.state}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="csre-field">
                  <label htmlFor="csre-district">District (optional)</label>
                  <select
                    id="csre-district"
                    value={selectedDistrict}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    disabled={!selectedState}
                  >
                    <option value="">Select district (if applicable)</option>
                    {districtOptions.map((item) => (
                      <option key={item.district} value={item.district}>
                        {item.district}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="csre-field">
                  <label htmlFor="csre-municipality">Municipality / Local Body (optional)</label>
                  <select
                    id="csre-municipality"
                    value={selectedMunicipality}
                    onChange={(e) => setSelectedMunicipality(e.target.value)}
                    disabled={!selectedDistrict}
                  >
                    <option value="">Select municipality (if applicable)</option>
                    {municipalityOptions.map((mun) => (
                      <option key={mun} value={mun}>
                        {mun}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="csre-field">
                  <label htmlFor="csre-date">Effective date to check</label>
                  <input
                    id="csre-date"
                    type="date"
                    value={asOfDate}
                    onChange={(e) => setAsOfDate(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.asOfDate)}
                    aria-describedby={fieldErrors.asOfDate ? 'csre-date-error' : 'csre-date-help'}
                  />
                  {fieldErrors.asOfDate ? (
                    <p id="csre-date-error" className="csre-field-error" role="alert">
                      {fieldErrors.asOfDate}
                    </p>
                  ) : (
                    <p id="csre-date-help" className="csre-help">
                      Rules outside [effectiveFrom, effectiveTo) are excluded automatically.
                    </p>
                  )}
                </div>
              </div>
              {fieldErrors.jurisdiction && (
                <p className="csre-field-error" role="alert">
                  {fieldErrors.jurisdiction}
                </p>
              )}
            </fieldset>

            {selectedService?.fieldSpecs?.length > 0 && (
              <fieldset className="csre-fieldset">
                <legend>2. Advisory Screening Questions (Leave blank if unsure)</legend>
                <div className="csre-grid-2">
                  {selectedService.fieldSpecs.map((spec) => {
                    const inputId = `csre-q-${spec.field}`;
                    const helpId = `${inputId}-help`;
                    const errId = `${inputId}-error`;
                    const err = fieldErrors[spec.field];
                    const value = answers[spec.field] ?? '';

                    return (
                      <div key={spec.field} className="csre-field">
                        <label htmlFor={inputId}>{spec.label}</label>
                        {spec.kind === 'number' && (
                          <input
                            id={inputId}
                            type="number"
                            inputMode="numeric"
                            min={spec.min}
                            max={spec.max}
                            value={value}
                            onChange={(e) => handleAnswerChange(spec.field, e.target.value)}
                            aria-invalid={Boolean(err)}
                            aria-describedby={err ? errId : helpId}
                          />
                        )}
                        {spec.kind === 'boolean' && (
                          <select
                            id={inputId}
                            value={value}
                            onChange={(e) => handleAnswerChange(spec.field, e.target.value)}
                            aria-invalid={Boolean(err)}
                            aria-describedby={err ? errId : helpId}
                          >
                            <option value="">Not sure / leave unanswered</option>
                            <option value="true">Yes</option>
                            <option value="false">No</option>
                          </select>
                        )}
                        {spec.kind === 'choice' && (
                          <select
                            id={inputId}
                            value={value}
                            onChange={(e) => handleAnswerChange(spec.field, e.target.value)}
                            aria-invalid={Boolean(err)}
                            aria-describedby={err ? errId : helpId}
                          >
                            <option value="">Not sure / leave unanswered</option>
                            {(spec.options || []).map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}
                        {err ? (
                          <p id={errId} className="csre-field-error" role="alert">
                            {err}
                          </p>
                        ) : (
                          <p id={helpId} className="csre-help">
                            {spec.help}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {sensitiveLiveCheck.hasSensitive && (
              <div className="csre-callout csre-callout--danger" role="alert">
                <strong>Sensitive data detected locally:</strong> Remove personal identifiers (
                {sensitiveLiveCheck.findings.map((f) => f.label).join(', ')}) before continuing. This tool does not need or transmit personal IDs.
              </div>
            )}

            {formError && (
              <div className="csre-callout csre-callout--danger" role="alert">
                {formError}
              </div>
            )}

            <div className="csre-actions">
              <button type="submit" className="csre-btn csre-btn--primary">
                Evaluate Rules &amp; Jurisdiction
              </button>
              <button type="button" className="csre-btn csre-btn--secondary" onClick={handleReset}>
                Reset Form
              </button>
              {evaluation && (
                <button
                  type="button"
                  className="csre-btn csre-btn--secondary"
                  onClick={handleCopySummary}
                >
                  Copy Redacted Summary
                </button>
              )}
              {copyFeedback && (
                <span className="csre-copy-note" role="status" aria-live="polite">
                  {copyFeedback}
                </span>
              )}
            </div>
          </form>

          {!evaluation && (
            <section className="csre-state-box" aria-label="Ready state">
              <h2>Ready to evaluate</h2>
              <p>
                Select a service, jurisdiction, and applicant category above, then choose{' '}
                <strong>Evaluate Rules &amp; Jurisdiction</strong> to see matched criteria, official sources, conflicts, document checklists, and follow-up steps.
              </p>
            </section>
          )}

          {evaluation && (
            <div className="csre-results">
              <OutcomeBanner evaluation={evaluation} headingRef={outcomeHeadingRef} />
              <PolicyDetailGrid details={evaluation.details} />
              <ConflictAndGapPanel
                conflicts={evaluation.conflicts}
                dataGaps={evaluation.dataGaps}
                overrides={evaluation.overrides}
              />
              <ExplanationTracePanel criterionTrace={evaluation.criterionTrace} />
              <LayerPrecedencePanel layers={evaluation.layers} />
              <EvidenceChecklistPanel
                items={evaluation.evidenceChecklist}
                checkedMap={checkedDocs}
                onToggle={handleToggleDoc}
              />
              <FollowUpStepsPanel
                steps={evaluation.followUpSteps}
                appealPaths={evaluation.appealPaths}
              />
            </div>
          )}
        </>
      )}
    </main>
  );
}
