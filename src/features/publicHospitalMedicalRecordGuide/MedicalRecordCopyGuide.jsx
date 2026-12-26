import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  EMERGENCY_CARE_DISCLAIMER,
  PRIVACY_FIRST_NOTICE,
  PUBLIC_FACILITIES,
  RECORD_CATEGORIES,
  REDACTION_GUIDANCE_ITEMS,
  REQUESTER_SCENARIOS,
  RESPONSE_STATUSES,
} from './catalog.js';
import {
  buildDefaultChecklist,
  buildExportSummary,
  buildPlainLanguageRequestOutline,
  computeDelayAndEscalationStatus,
  createRecordRequestCase,
  evaluateAuthorizationScenario,
  evaluateChecklistCompleteness,
  getFacilityById,
  getPolicyDistinction,
  getResponseStatusLabel,
  getScenarioById,
  getVerifiedProceduresForFacility,
  getSourceFreshness,
  recordFollowUpEvent,
  todayIsoDate,
} from './guideEngine.js';
import { inspectPrivacyRisks, isVerifiedProcedureUrl } from './privacy.js';
import { loadSavedRequestCases, saveRequestCases } from './storage.js';
import './guide.css';

const TABS = [
  { key: 'checklist', label: '1. Categories & Checklist' },
  { key: 'authorization', label: '2. Authorization & Channels' },
  { key: 'tracker', label: '3. Delay & Follow-Up Tracker' },
  { key: 'outline', label: '4. Request Outline & Redaction' },
];

function createInitialForm(defaultDate) {
  const defaultFacility = PUBLIC_FACILITIES[0];
  return {
    facilityId: defaultFacility.id,
    facilityNameNote: '',
    scenarioId: REQUESTER_SCENARIOS[0].id,
    requestDate: defaultDate,
    acknowledgementDate: '',
    acknowledgementNumber: '',
    submissionChannel: defaultFacility.requestChannels[0]?.name || 'Not yet selected',
    facilityResponse: 'draft',
    missingPages: '0',
    missingPagesSummary: '',
    patientLabel: '',
    requesterLabel: '',
    guardianOrHeirLabel: '',
    hospitalRecordRef: '',
    notes: '',
    evidenceState: {
      hasPatientId: false,
      hasRecordReference: false,
      hasGuardianId: false,
      hasParentageOrGuardianshipProof: false,
      isAccompanyingNonGuardian: false,
      hasSignedAuthorization: false,
      hasPatientIdCopy: false,
      hasRepresentativeId: false,
      patientIncapacitated: false,
      hasIncapacityAttestation: false,
      hasDeathCertificate: false,
      hasApplicantId: false,
      hasLegalHeirOrRelationProof: false,
      isMedicoLegalCase: false,
      hasTransferSlip: false,
      hasAuthorizationOrSelfProof: false,
    },
    transferDetails: {
      fromFacility: '',
      toFacility: '',
      transferDate: '',
      transferSummaryReceived: false,
    },
    checklistItems: buildDefaultChecklist(false),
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

export default function MedicalRecordCopyGuide({
  initialCases,
  referenceDate: refDateProp,
}) {
  const defaultDate = refDateProp || todayIsoDate();
  const [activeTab, setActiveTab] = useState('checklist');
  const [form, setForm] = useState(() => createInitialForm(defaultDate));
  const [savedCases, setSavedCases] = useState(() =>
    Array.isArray(initialCases) ? initialCases : loadSavedRequestCases(),
  );
  const [activeCaseId, setActiveCaseId] = useState(() =>
    Array.isArray(initialCases) && initialCases[0] ? initialCases[0].caseId : null,
  );
  const [redactExport, setRedactExport] = useState(true);
  const [formErrors, setFormErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');
  const [followUpDraft, setFollowUpDraft] = useState({
    date: defaultDate,
    channel: '',
    referenceId: '',
    officialOrDesk: '',
    responseStatus: 'acknowledged',
    missingPagesReported: '0',
    missingPagesNote: '',
    responseSummary: '',
  });
  const [followUpErrors, setFollowUpErrors] = useState([]);
  const tabRefs = useRef([]);

  useEffect(() => {
    if (!Array.isArray(initialCases)) {
      saveRequestCases(savedCases);
    }
  }, [savedCases, initialCases]);

  const activeSavedCase = useMemo(
    () => savedCases.find((c) => c.caseId === activeCaseId) || null,
    [savedCases, activeCaseId],
  );

  const liveDraftResult = useMemo(
    () =>
      createRecordRequestCase({
        ...form,
        caseId: activeSavedCase?.caseId || 'MRG-PREVIEW',
        followUpHistory: activeSavedCase?.followUpHistory || [],
      }),
    [form, activeSavedCase],
  );

  const activeCaseForPreview = useMemo(
    () =>
      activeSavedCase ||
      liveDraftResult.requestCase || {
        ...form,
        caseId: 'MRG-PREVIEW',
        missingPages: Number(form.missingPages) || 0,
        followUpHistory: [],
      },
    [activeSavedCase, liveDraftResult.requestCase, form],
  );

  const facility = useMemo(() => getFacilityById(form.facilityId), [form.facilityId]);
  const scenario = useMemo(() => getScenarioById(form.scenarioId), [form.scenarioId]);

  const policyDistinction = useMemo(
    () => getPolicyDistinction(form.facilityId, form.scenarioId),
    [form.facilityId, form.scenarioId],
  );

  const verifiedProcedures = useMemo(
    () => getVerifiedProceduresForFacility(form.facilityId),
    [form.facilityId],
  );

  const authEvaluation = useMemo(
    () => evaluateAuthorizationScenario(form.scenarioId, form.evidenceState),
    [form.scenarioId, form.evidenceState],
  );

  const checklistSummary = useMemo(
    () => evaluateChecklistCompleteness(form.checklistItems),
    [form.checklistItems],
  );

  const delayStatus = useMemo(
    () => computeDelayAndEscalationStatus(activeCaseForPreview, defaultDate),
    [activeCaseForPreview, defaultDate],
  );

  const outlinePreview = useMemo(
    () =>
      buildPlainLanguageRequestOutline(activeCaseForPreview, {
        redactSensitive: redactExport,
        referenceDate: defaultDate,
      }),
    [activeCaseForPreview, redactExport, defaultDate],
  );

  const exportPreview = useMemo(
    () =>
      buildExportSummary(activeCaseForPreview, {
        redactNamesAndIdentifiers: redactExport,
        referenceDate: defaultDate,
      }),
    [activeCaseForPreview, redactExport, defaultDate],
  );

  const privacyScan = useMemo(() => {
    const combined = [
      form.patientLabel,
      form.requesterLabel,
      form.guardianOrHeirLabel,
      form.hospitalRecordRef,
      form.notes,
      form.missingPagesSummary,
    ]
      .filter(Boolean)
      .join(' | ');
    return inspectPrivacyRisks(combined);
  }, [
    form.patientLabel,
    form.requesterLabel,
    form.guardianOrHeirLabel,
    form.hospitalRecordRef,
    form.notes,
    form.missingPagesSummary,
  ]);

  function handleTabKeyDown(event, index) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const nextIndex =
      event.key === 'ArrowRight'
        ? (index + 1) % TABS.length
        : (index - 1 + TABS.length) % TABS.length;
    setActiveTab(TABS[nextIndex].key);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleScenarioChange(nextScenarioId) {
    setForm((prev) => ({
      ...prev,
      scenarioId: nextScenarioId,
      checklistItems: prev.checklistItems.map((item) =>
        item.categoryId === 'transfer_referral_notes' && nextScenarioId === 'facility_transfer'
          ? { ...item, selected: true }
          : item,
      ),
    }));
  }

  function handleChecklistUpdate(categoryId, patch) {
    setForm((prev) => ({
      ...prev,
      checklistItems: prev.checklistItems.map((item) =>
        item.categoryId === categoryId ? { ...item, ...patch } : item,
      ),
    }));
  }

  function handleSaveCase(event) {
    event.preventDefault();
    const result = createRecordRequestCase({
      ...form,
      caseId: activeSavedCase?.caseId,
      followUpHistory: activeSavedCase?.followUpHistory || [],
    });
    if (!result.ok) {
      setFormErrors(result.errors);
      setStatusMessage('');
      return;
    }
    setFormErrors([]);
    setSavedCases((prev) => {
      const exists = prev.some((c) => c.caseId === result.requestCase.caseId);
      return exists
        ? prev.map((c) => (c.caseId === result.requestCase.caseId ? result.requestCase : c))
        : [result.requestCase, ...prev];
    });
    setActiveCaseId(result.requestCase.caseId);
    setStatusMessage(`Saved medical record request tracker (${result.requestCase.caseId}) locally in your browser.`);
  }

  function handleLogFollowUp(event) {
    event.preventDefault();
    const targetCase = activeSavedCase || liveDraftResult.requestCase;
    if (!targetCase) {
      setFollowUpErrors(['Fix request form errors before logging a follow-up entry.']);
      return;
    }
    const result = recordFollowUpEvent(targetCase, followUpDraft);
    if (!result.ok) {
      setFollowUpErrors(result.errors);
      return;
    }
    setFollowUpErrors([]);
    setSavedCases((prev) => {
      const exists = prev.some((c) => c.caseId === result.requestCase.caseId);
      return exists
        ? prev.map((c) => (c.caseId === result.requestCase.caseId ? result.requestCase : c))
        : [result.requestCase, ...prev];
    });
    setActiveCaseId(result.requestCase.caseId);
    setForm((prev) => ({
      ...prev,
      facilityResponse: result.requestCase.facilityResponse,
      missingPages: String(result.requestCase.missingPages),
      missingPagesSummary: result.requestCase.missingPagesSummary,
      acknowledgementNumber: result.requestCase.acknowledgementNumber,
    }));
    setFollowUpDraft((prev) => ({
      ...prev,
      responseSummary: '',
      missingPagesNote: '',
    }));
    setStatusMessage(`Logged follow-up entry on ${result.requestCase.caseId}.`);
  }

  function handleLoadCase(saved) {
    setActiveCaseId(saved.caseId);
    setForm({
      ...createInitialForm(defaultDate),
      ...saved,
      missingPages: String(saved.missingPages ?? 0),
    });
    setStatusMessage(`Loaded saved request case ${saved.caseId}.`);
  }

  function handleDeleteCase(caseId) {
    setSavedCases((prev) => prev.filter((c) => c.caseId !== caseId));
    if (activeCaseId === caseId) {
      setActiveCaseId(null);
      setForm(createInitialForm(defaultDate));
    }
    setStatusMessage(`Removed saved case ${caseId} from local browser storage.`);
  }

  return (
    <div className="mrg-page">
      <a className="mrg-skip-link" href="#mrg-main-content">
        Skip to guide workspace
      </a>

      <header className="mrg-panel mrg-hero">
        <p className="mrg-kicker">Issue #5493 · Public Health Records &amp; Citizen Escalation</p>
        <h1>Public Hospital Medical Record Copy Request &amp; Delay Escalation Guide</h1>
        <p className="mrg-subtitle">
          A privacy-first guide for patients, parents/guardians, authorized representatives, and legal heirs
          requesting copies of public hospital records, tracking missing pages, and preparing escalation notes.
        </p>

        <div
          className="mrg-callout mrg-callout--emergency"
          role="alert"
          data-testid="emergency-care-disclaimer"
        >
          {EMERGENCY_CARE_DISCLAIMER}
        </div>

        <div
          className="mrg-callout mrg-callout--privacy"
          data-testid="privacy-first-notice"
        >
          {PRIVACY_FIRST_NOTICE}
        </div>

        <div className="mrg-btn-row">
          <Link className="mrg-btn" to="/learn">
            Back to all civic guides
          </Link>
        </div>
      </header>

      <div
        className="mrg-callout mrg-callout--warn"
        aria-live="polite"
        role="status"
        data-testid="status-banner"
      >
        {statusMessage || `Active scenario: ${scenario.label} · Delay check: ${delayStatus.headline}`}
      </div>

      {privacyScan.hasSensitiveIdentifiers || privacyScan.hasNamesOrFamilyDetails || privacyScan.hasCredentials ? (
        <div
          className="mrg-callout mrg-callout--warn"
          data-testid="privacy-redaction-alert"
        >
          Privacy check: detected personal identifiers or names ({privacyScan.categories.join(', ') || 'names/family cues'}).
          Exported summaries and request outlines redact personal identifiers by default—never enter OTPs, passwords,
          or complete medical files here.
        </div>
      ) : null}

      <section className="mrg-panel" data-testid="policy-distinction-panel">
        <h2>General guidance, local policy status, and official sources</h2>
        <p className="mrg-muted">
          The facility categories below are routing hints, not verified hospital listings. National sources are shown
          with their scope; local procedures and a person’s authority to request records must be confirmed for the case.
        </p>
        <div className="mrg-grid-3">
          <article className="mrg-card" data-testid="distinction-general">
            <span className="mrg-badge mrg-badge--info">General Guidance</span>
            <h3>{policyDistinction.generalGuidance.categoryLabel}</h3>
            <ul className="mrg-list">
              {policyDistinction.generalGuidance.items.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </article>

          <article className="mrg-card" data-testid="distinction-facility">
            <span className="mrg-badge mrg-badge--caution">Local policy not verified</span>
            <h3>{policyDistinction.facilitySpecificPolicy.categoryLabel}</h3>
            <ul className="mrg-list">
              <li>
                <strong>MRD Desk:</strong> {policyDistinction.facilitySpecificPolicy.mrdDeskWindow}
              </li>
              <li>
                <strong>Copy Fee Rule:</strong> {policyDistinction.facilitySpecificPolicy.copyFeeRule}
              </li>
              <li>
                <strong>Turnaround Norm:</strong> {policyDistinction.facilitySpecificPolicy.turnaroundNorm}
              </li>
              <li>
                <strong>Authorization Rule:</strong> {policyDistinction.facilitySpecificPolicy.authorizationNote}
              </li>
            </ul>
          </article>

          <article className="mrg-card" data-testid="distinction-rights">
            <span className="mrg-badge mrg-badge--info">Official source text</span>
            <h3>{policyDistinction.applicableLegalRights.categoryLabel}</h3>
            <ul className="mrg-list">
              {policyDistinction.applicableLegalRights.rights.map((right, idx) => (
                <li key={idx}>
                  <strong>{right.citation}</strong> ({right.bindingNature}): {right.ruleSummary}
                </li>
              ))}
            </ul>
          </article>
        </div>
        <div className="mrg-card" data-testid="source-provenance" style={{ marginTop: '1rem' }}>
          <h3>Source provenance and review status</h3>
          <ul className="mrg-list">
            {policyDistinction.sources.map((source) => {
              const freshness = getSourceFreshness(source);
              return (
                <li key={source.id} data-source-state={freshness.state}>
                  {freshness.state === 'stale' || freshness.state === 'unknown' ? (
                    <p className="mrg-callout mrg-callout--warn" role="status">
                      {freshness.label}. Confirm this source before relying on it.
                    </p>
                  ) : null}
                  <strong>{source.title}</strong>
                  <div>Issuing authority: {source.issuingAuthority}</div>
                  <div>Jurisdiction: {source.jurisdiction}</div>
                  <div>Publication date: {source.publicationDate || 'Not stated'} · Effective date: {source.effectiveDate || 'Not stated'}</div>
                  <div>Last verified: {source.lastVerifiedDate} · Review state: {freshness.label} · Source status: {source.status}</div>
                  <p>{source.scopeNote}</p>
                  <a href={source.canonicalUrl} target="_blank" rel="noopener noreferrer">
                    Open official source
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <nav className="mrg-tablist" role="tablist" aria-label="Guide sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.key}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            id={`mrg-tab-${tab.key}`}
            aria-selected={activeTab === tab.key}
            aria-controls={`mrg-tabpanel-${tab.key}`}
            className="mrg-tab"
            onClick={() => setActiveTab(tab.key)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main id="mrg-main-content">
        <section
          id="mrg-tabpanel-checklist"
          role="tabpanel"
          aria-labelledby="mrg-tab-checklist"
          hidden={activeTab !== 'checklist'}
          className="mrg-panel"
        >
          <h2>Facility, Scenario &amp; Record Request Checklist</h2>
          <p className="mrg-muted">
            Select a broad facility category only to organize your notes. It is not an individual facility listing, and
            the guide does not decide who is authorized to receive records.
          </p>

          <form onSubmit={handleSaveCase}>
            <div className="mrg-grid-2">
              <div className="mrg-field">
                <label htmlFor="mrg-facility">Public health facility category</label>
                <select
                  id="mrg-facility"
                  value={form.facilityId}
                  onChange={(e) => setForm((prev) => ({ ...prev, facilityId: e.target.value }))}
                >
                  {PUBLIC_FACILITIES.map((fac) => (
                    <option key={fac.id} value={fac.id}>
                      {fac.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mrg-field">
                <label htmlFor="mrg-scenario">Requester / authorization scenario</label>
                <select
                  id="mrg-scenario"
                  value={form.scenarioId}
                  onChange={(e) => handleScenarioChange(e.target.value)}
                >
                  {REQUESTER_SCENARIOS.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mrg-field">
                <label htmlFor="mrg-facility-note">Hospital / ward note (optional, no full medical files)</label>
                <input
                  id="mrg-facility-note"
                  type="text"
                  placeholder="e.g., District Hospital Medical Ward"
                  value={form.facilityNameNote}
                  onChange={(e) => setForm((prev) => ({ ...prev, facilityNameNote: e.target.value }))}
                />
              </div>

              <div className="mrg-field">
                <label htmlFor="mrg-request-date">Request date (planned while draft)</label>
                <input
                  id="mrg-request-date"
                  type="date"
                  value={form.requestDate}
                  onChange={(e) => setForm((prev) => ({ ...prev, requestDate: e.target.value }))}
                />
              </div>
            </div>

            {form.scenarioId === 'facility_transfer' ? (
              <div className="mrg-card" data-testid="facility-transfer-fields">
                <h3>Facility Transfer Details</h3>
                <div className="mrg-grid-3">
                  <div className="mrg-field">
                    <label htmlFor="mrg-from-facility">Sending public facility</label>
                    <input
                      id="mrg-from-facility"
                      type="text"
                      placeholder="Sending hospital name"
                      value={form.transferDetails.fromFacility}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          transferDetails: { ...prev.transferDetails, fromFacility: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="mrg-field">
                    <label htmlFor="mrg-to-facility">Receiving public facility</label>
                    <input
                      id="mrg-to-facility"
                      type="text"
                      placeholder="Receiving hospital name"
                      value={form.transferDetails.toFacility}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          transferDetails: { ...prev.transferDetails, toFacility: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="mrg-field">
                    <label htmlFor="mrg-transfer-date">Transfer date</label>
                    <input
                      id="mrg-transfer-date"
                      type="date"
                      value={form.transferDetails.transferDate}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          transferDetails: { ...prev.transferDetails, transferDate: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>
                <label className="mrg-checkbox-row">
                  <input
                    type="checkbox"
                    checked={form.transferDetails.transferSummaryReceived}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        transferDetails: {
                          ...prev.transferDetails,
                          transferSummaryReceived: e.target.checked,
                        },
                      }))
                    }
                  />
                  <span>Immediate clinical handover/referral slip received at transfer (separate from full MRD archive)</span>
                </label>
              </div>
            ) : null}

            <h3>Record Categories Request Checklist</h3>
            <p className="mrg-muted">
              Core checklist items ({checklistSummary.selectedCoreCount}/4 selected) — total missing pages detected:{' '}
              <strong>{checklistSummary.totalMissingPages}</strong>
            </p>

            {RECORD_CATEGORIES.map((cat) => {
              const item = checklistSummary.items.find((i) => i.categoryId === cat.id);
              return (
                <div
                  key={cat.id}
                  className="mrg-checklist-item"
                  data-testid={`checklist-item-${cat.id}`}
                >
                  <label className="mrg-checkbox-row">
                    <input
                      type="checkbox"
                      checked={Boolean(item?.selected)}
                      onChange={(e) => handleChecklistUpdate(cat.id, { selected: e.target.checked })}
                    />
                    <span>
                      <strong>{cat.label}</strong> — <span className="mrg-muted">Possible office to ask (confirm locally): {cat.departmentSource}</span>
                    </span>
                  </label>
                  <p className="mrg-muted">{cat.explanation}</p>
                  <p className="mrg-muted">
                    <strong>Review prompt:</strong> {cat.partialCopyRisk}
                  </p>

                  {item?.selected ? (
                    <div className="mrg-grid-3">
                      <div className="mrg-field">
                        <label htmlFor={`mrg-cat-status-${cat.id}`}>Copy status</label>
                        <select
                          id={`mrg-cat-status-${cat.id}`}
                          value={item.status}
                          onChange={(e) => handleChecklistUpdate(cat.id, { status: e.target.value })}
                        >
                          <option value="requested">Requested</option>
                          <option value="received_complete">Received complete</option>
                          <option value="partial_copy_issued">Partial copy — missing pages</option>
                          <option value="not_available_recorded">Marked unavailable in writing</option>
                        </select>
                      </div>
                      <div className="mrg-field">
                        <label htmlFor={`mrg-cat-expected-${cat.id}`}>Expected pages</label>
                        <input
                          id={`mrg-cat-expected-${cat.id}`}
                          type="number"
                          min="0"
                          value={item.expectedPages}
                          onChange={(e) =>
                            handleChecklistUpdate(cat.id, { expectedPages: Number(e.target.value) || 0 })
                          }
                        />
                      </div>
                      <div className="mrg-field">
                        <label htmlFor={`mrg-cat-received-${cat.id}`}>Received pages</label>
                        <input
                          id={`mrg-cat-received-${cat.id}`}
                          type="number"
                          min="0"
                          value={item.receivedPages}
                          onChange={(e) =>
                            handleChecklistUpdate(cat.id, { receivedPages: Number(e.target.value) || 0 })
                          }
                        />
                      </div>
                      <div className="mrg-field">
                        <label htmlFor={`mrg-cat-missing-note-${cat.id}`}>Missing pages / notes</label>
                        <input
                          id={`mrg-cat-missing-note-${cat.id}`}
                          type="text"
                          placeholder="e.g., Page 2 continuation & lab report missing"
                          value={item.missingPageDetails}
                          onChange={(e) =>
                            handleChecklistUpdate(cat.id, { missingPageDetails: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}

            {formErrors.length > 0 ? (
              <div className="mrg-callout mrg-callout--emergency" role="alert">
                {formErrors.map((err, i) => (
                  <div key={i}>{err}</div>
                ))}
              </div>
            ) : null}

            <div className="mrg-btn-row">
              <button type="submit" className="mrg-btn mrg-btn--primary">
                Save request tracker locally
              </button>
            </div>
          </form>
        </section>

        <section
          id="mrg-tabpanel-authorization"
          role="tabpanel"
          aria-labelledby="mrg-tab-authorization"
          hidden={activeTab !== 'authorization'}
          className="mrg-panel"
        >
          <h2>Authority questions and facility confirmation</h2>
          <div className="mrg-callout mrg-callout--warn" data-testid="no-assumed-authority-notice">
            <strong>Authority is never assumed:</strong> {scenario.authorityRule}
          </div>

          <div className="mrg-card" style={{ marginTop: '1rem' }} data-testid="authorization-evaluator">
            <h3>{scenario.label} — Preparation questions</h3>
            <p className="mrg-muted">{scenario.summary}</p>
            <p className="mrg-muted">These prompts help you prepare questions for the facility. They are not document requirements or an authorization decision.</p>
            {authEvaluation.checks.map((chk) => (
              <label key={chk.key} className="mrg-checkbox-row">
                <input
                  type="checkbox"
                  checked={Boolean(form.evidenceState[chk.key])}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      evidenceState: { ...prev.evidenceState, [chk.key]: e.target.checked },
                    }))
                  }
                />
                <span>{chk.label}</span>
              </label>
            ))}

            {form.scenarioId === 'minor_parent_guardian' ? (
              <label className="mrg-checkbox-row">
                <input
                  type="checkbox"
                  checked={Boolean(form.evidenceState.isAccompanyingNonGuardian)}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      evidenceState: {
                        ...prev.evidenceState,
                        isAccompanyingNonGuardian: e.target.checked,
                      },
                    }))
                  }
                />
                <span>Applicant is an accompanying adult whose authority the facility has not confirmed</span>
              </label>
            ) : null}

            {form.scenarioId === 'authorized_representative' ? (
              <>
                <label className="mrg-checkbox-row">
                  <input
                    type="checkbox"
                    checked={Boolean(form.evidenceState.patientIncapacitated)}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        evidenceState: {
                          ...prev.evidenceState,
                          patientIncapacitated: e.target.checked,
                        },
                      }))
                    }
                  />
                  <span>Patient is incapacitated / unable to sign</span>
                </label>
                {form.evidenceState.patientIncapacitated ? (
                  <label className="mrg-checkbox-row">
                    <input
                      type="checkbox"
                      checked={Boolean(form.evidenceState.hasIncapacityAttestation)}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          evidenceState: {
                            ...prev.evidenceState,
                            hasIncapacityAttestation: e.target.checked,
                          },
                        }))
                      }
                    />
                  <span>Asked the facility what process applies if the patient cannot provide consent</span>
                  </label>
                ) : null}
              </>
            ) : null}

            {form.scenarioId === 'deceased_legal_heir' ? (
              <label className="mrg-checkbox-row">
                <input
                  type="checkbox"
                  checked={Boolean(form.evidenceState.isMedicoLegalCase)}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      evidenceState: {
                        ...prev.evidenceState,
                        isMedicoLegalCase: e.target.checked,
                      },
                    }))
                  }
                />
                <span>Case involves Medico-Legal (MLC) or post-mortem records</span>
              </label>
            ) : null}

            <div className="mrg-callout">
              <strong>Preparation status:</strong>{' '}
              {authEvaluation.questionsRecorded
                ? 'Preparation questions recorded. The facility must confirm authority and accepted evidence.'
                : `Questions remaining (${authEvaluation.missingEvidence.join('; ')})`}
            </div>
          </div>

          <h3 style={{ marginTop: '1.25rem' }}>Facility-specific request channel</h3>
          <p className="mrg-muted">
            No request channel for an individual hospital is verified here. Use the selected facility’s own current
            official page or ask its records/administration office; do not send credentials or complete records to this guide.
          </p>
          <div className="mrg-grid-2" data-testid="verified-channels-list">
            {verifiedProcedures.channels.map((ch) => (
              <article key={ch.id} className="mrg-card">
                <span className="mrg-badge mrg-badge--verified">Verified procedure ({ch.verifiedAt})</span>
                <h4>{ch.name}</h4>
                <p className="mrg-muted">{ch.channelType} · {ch.authority}</p>
                <p>{ch.procedureNote}</p>
                {isVerifiedProcedureUrl(ch.url) ? (
                  <a href={ch.url} target="_blank" rel="noopener noreferrer">
                    Open verified official procedure
                  </a>
                ) : null}
              </article>
            ))}
            {verifiedProcedures.channels.length === 0 ? (
              <p className="mrg-muted" role="status">Facility-specific channel unavailable in this guide. Confirm it with the facility or responsible health authority.</p>
            ) : null}
          </div>

          <h3 style={{ marginTop: '1.25rem' }}>Follow-up preparation (no default deadline)</h3>
          <p className="mrg-muted">Stages are prompts only. This guide does not infer when to escalate or identify a competent local authority without a verified local source.</p>
          <div className="mrg-grid-2" data-testid="escalation-ladder">
            {facility.escalationLadder.map((step) => (
              <article key={step.step} className="mrg-card">
                <span className="mrg-badge mrg-badge--info">Preparation stage {step.step} · {step.triggerLabel}</span>
                <h4>{step.title}</h4>
                <p>{step.action}</p>
                <p className="mrg-muted">Authority: {step.authority}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          id="mrg-tabpanel-tracker"
          role="tabpanel"
          aria-labelledby="mrg-tab-tracker"
          hidden={activeTab !== 'tracker'}
          className="mrg-panel"
        >
          <h2>Acknowledgement, Missing Pages &amp; Follow-Up History</h2>

          <div className="mrg-callout" data-testid="delay-assessment-box">
            <strong>Delay &amp; Partial-Copy Assessment:</strong> {delayStatus.headline}
          </div>

          <form onSubmit={handleSaveCase} style={{ marginTop: '1rem' }}>
            <div className="mrg-grid-3">
              <div className="mrg-field">
                <label htmlFor="mrg-ack-num">Acknowledgement / diary number</label>
                <input
                  id="mrg-ack-num"
                  type="text"
                  placeholder="e.g., MRD/2026/104"
                  value={form.acknowledgementNumber}
                  onChange={(e) => setForm((prev) => ({ ...prev, acknowledgementNumber: e.target.value }))}
                />
              </div>

              <div className="mrg-field">
                <label htmlFor="mrg-ack-date">Acknowledgement date</label>
                <input
                  id="mrg-ack-date"
                  type="date"
                  value={form.acknowledgementDate}
                  onChange={(e) => setForm((prev) => ({ ...prev, acknowledgementDate: e.target.value }))}
                />
              </div>

              <div className="mrg-field">
                <label htmlFor="mrg-facility-response">Facility response status</label>
                <select
                  id="mrg-facility-response"
                  value={form.facilityResponse}
                  onChange={(e) => setForm((prev) => ({ ...prev, facilityResponse: e.target.value }))}
                >
                  {RESPONSE_STATUSES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mrg-field">
                <label htmlFor="mrg-missing-pages">Total missing pages noted</label>
                <input
                  id="mrg-missing-pages"
                  type="number"
                  min="0"
                  value={form.missingPages}
                  onChange={(e) => setForm((prev) => ({ ...prev, missingPages: e.target.value }))}
                />
              </div>

              <div className="mrg-field">
                <label htmlFor="mrg-missing-summary">Missing pages description</label>
                <input
                  id="mrg-missing-summary"
                  type="text"
                  placeholder="e.g., Missing ICU nursing notes p. 4-6"
                  value={form.missingPagesSummary}
                  onChange={(e) => setForm((prev) => ({ ...prev, missingPagesSummary: e.target.value }))}
                />
              </div>

              <div className="mrg-field">
                <label htmlFor="mrg-notes">Private tracking notes (no passwords/OTPs)</label>
                <input
                  id="mrg-notes"
                  type="text"
                  placeholder="Optional counter desk notes"
                  value={form.notes}
                  onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                />
              </div>
            </div>

            <div className="mrg-btn-row">
              <button type="submit" className="mrg-btn mrg-btn--primary">
                Save status &amp; missing pages locally
              </button>
            </div>
          </form>

          <hr style={{ margin: '1.25rem 0', borderColor: 'var(--border-main, #cbd5e1)' }} />

          <h3>Log Follow-Up Event</h3>
          <form onSubmit={handleLogFollowUp}>
            <div className="mrg-grid-3">
              <div className="mrg-field">
                <label htmlFor="mrg-fu-date">Follow-up date</label>
                <input
                  id="mrg-fu-date"
                  type="date"
                  value={followUpDraft.date}
                  onChange={(e) => setFollowUpDraft((prev) => ({ ...prev, date: e.target.value }))}
                />
              </div>
              <div className="mrg-field">
                <label htmlFor="mrg-fu-channel">Channel used</label>
                <input
                  id="mrg-fu-channel"
                  type="text"
                  placeholder="Enter the channel you used (optional)"
                  value={followUpDraft.channel}
                  onChange={(e) => setFollowUpDraft((prev) => ({ ...prev, channel: e.target.value }))}
                />
              </div>
              <div className="mrg-field">
                <label htmlFor="mrg-fu-ref">Diary / grievance reference</label>
                <input
                  id="mrg-fu-ref"
                  type="text"
                  placeholder="e.g., MS-ESC-22"
                  value={followUpDraft.referenceId}
                  onChange={(e) => setFollowUpDraft((prev) => ({ ...prev, referenceId: e.target.value }))}
                />
              </div>
              <div className="mrg-field">
                <label htmlFor="mrg-fu-status">Updated facility response</label>
                <select
                  id="mrg-fu-status"
                  value={followUpDraft.responseStatus}
                  onChange={(e) => setFollowUpDraft((prev) => ({ ...prev, responseStatus: e.target.value }))}
                >
                  {RESPONSE_STATUSES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mrg-field">
                <label htmlFor="mrg-fu-missing">Missing pages reported</label>
                <input
                  id="mrg-fu-missing"
                  type="number"
                  min="0"
                  value={followUpDraft.missingPagesReported}
                  onChange={(e) =>
                    setFollowUpDraft((prev) => ({ ...prev, missingPagesReported: e.target.value }))
                  }
                />
              </div>
              <div className="mrg-field">
                <label htmlFor="mrg-fu-summary">Response summary</label>
                <input
                  id="mrg-fu-summary"
                  type="text"
                  placeholder="e.g., MRD issued partial discharge summary; lab pages pending"
                  value={followUpDraft.responseSummary}
                  onChange={(e) =>
                    setFollowUpDraft((prev) => ({ ...prev, responseSummary: e.target.value }))
                  }
                />
              </div>
            </div>

            {followUpErrors.length > 0 ? (
              <div className="mrg-callout mrg-callout--emergency" role="alert">
                {followUpErrors.map((err, i) => (
                  <div key={i}>{err}</div>
                ))}
              </div>
            ) : null}

            <div className="mrg-btn-row">
              <button type="submit" className="mrg-btn mrg-btn--primary">
                Record follow-up entry
              </button>
            </div>
          </form>

          <div style={{ marginTop: '1.25rem' }} data-testid="follow-up-history-list">
            <h3>Follow-Up History ({activeCaseForPreview.followUpHistory?.length || 0})</h3>
            {activeCaseForPreview.followUpHistory?.length ? (
              <ul className="mrg-list">
                {activeCaseForPreview.followUpHistory.map((entry) => (
                  <li key={entry.id}>
                    <strong>{entry.date}</strong> · {entry.channel} (Ref: {entry.referenceId}) —{' '}
                    {getResponseStatusLabel(entry.responseStatus)}: {entry.responseSummary}
                    {entry.missingPagesReported > 0 ? ` [${entry.missingPagesReported} missing page(s)]` : ''}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mrg-muted">No follow-up events recorded yet.</p>
            )}
          </div>

          {savedCases.length > 0 ? (
            <div style={{ marginTop: '1.25rem' }}>
              <h3>Saved Local Tracker Cases ({savedCases.length})</h3>
              <ul className="mrg-list">
                {savedCases.map((saved) => (
                  <li key={saved.caseId}>
                    <strong>{saved.caseId}</strong> ({saved.requestDate}) —{' '}
                    {getResponseStatusLabel(saved.facilityResponse)}{' '}
                    <button type="button" className="mrg-btn" onClick={() => handleLoadCase(saved)}>
                      Load
                    </button>{' '}
                    <button
                      type="button"
                      className="mrg-btn mrg-btn--danger"
                      onClick={() => handleDeleteCase(saved.caseId)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <section
          id="mrg-tabpanel-outline"
          role="tabpanel"
          aria-labelledby="mrg-tab-outline"
          hidden={activeTab !== 'outline'}
          className="mrg-panel"
        >
          <h2>Plain-Language Request Outline &amp; Redaction Guidance</h2>

          <div className="mrg-grid-2">
            {REDACTION_GUIDANCE_ITEMS.map((item) => (
              <article key={item.id} className="mrg-card">
                <h4>{item.title}</h4>
                <p className="mrg-muted">{item.detail}</p>
              </article>
            ))}
          </div>

          <div className="mrg-grid-2" style={{ marginTop: '1rem' }}>
            <div className="mrg-field">
              <label htmlFor="mrg-patient-label">Optional local label for patient (redacted on export by default)</label>
              <input
                id="mrg-patient-label"
                type="text"
                placeholder="Redacted automatically in exports"
                value={form.patientLabel}
                onChange={(e) => setForm((prev) => ({ ...prev, patientLabel: e.target.value }))}
              />
            </div>
            <div className="mrg-field">
              <label htmlFor="mrg-requester-label">Optional local label for requester (redacted on export by default)</label>
              <input
                id="mrg-requester-label"
                type="text"
                placeholder="Redacted automatically in exports"
                value={form.requesterLabel}
                onChange={(e) => setForm((prev) => ({ ...prev, requesterLabel: e.target.value }))}
              />
            </div>
          </div>

          <label className="mrg-checkbox-row">
            <input
              id="mrg-redact-toggle"
              type="checkbox"
              checked={redactExport}
              onChange={(e) => setRedactExport(e.target.checked)}
            />
            <span>Redact personal names, family cues, phone numbers, Aadhaar/ABHA, and record IDs in outline &amp; export (recommended)</span>
          </label>

          <h3>Plain-Language Request Outline</h3>
          <pre className="mrg-pre" data-testid="plain-language-outline">
            {outlinePreview.outlineText}
          </pre>

          <h3>Privacy-Safe Offline Export Summary</h3>
          <pre className="mrg-pre" data-testid="export-summary-preview">
            {exportPreview.textSummary}
          </pre>

          <div className="mrg-btn-row">
            <button
              type="button"
              className="mrg-btn mrg-btn--primary"
              onClick={() =>
                downloadTextFile(
                  `${activeCaseForPreview.caseId || 'medical-record-request'}.txt`,
                  exportPreview.textSummary,
                  'text/plain;charset=utf-8',
                )
              }
            >
              Download summary (.txt)
            </button>
            <button
              type="button"
              className="mrg-btn"
              onClick={() => {
                if (typeof window !== 'undefined' && typeof window.print === 'function') {
                  window.print();
                }
              }}
            >
              Print offline summary
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
