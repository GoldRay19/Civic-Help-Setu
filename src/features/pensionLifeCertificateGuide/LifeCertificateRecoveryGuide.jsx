import { useEffect, useMemo, useState } from 'react';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  ADMINISTRATION_CATEGORIES,
  ADMINISTRATION_PROCESS_COMPARISON,
  DECEASED_PENSIONER_GUIDANCE,
  FAILURE_SCENARIOS,
  GUIDE_VERIFIED_DATE,
  NON_INFERENCE_NOTICE,
  PENSION_PATHWAYS,
  PRIVACY_NOTICE,
  SUBMISSION_CHANNELS,
  TROUBLESHOOTING_CHECKLIST_ITEMS,
} from './catalog.js';
import {
  buildPrintableSummary,
  checkVerificationStaleness,
  createSubmissionRecord,
  detectForbiddenSensitiveData,
  diagnoseFailureScenario,
  filterPathways,
  getChannelsForPathway,
  getEscalationGuidanceForPathway,
  getPathwayById,
} from './recoveryEngine.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import './guide.css';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function getCategoryBadgeLabel(categoryId) {
  const match = ADMINISTRATION_CATEGORIES.find((item) => item.id === categoryId);
  return match ? match.shortLabel : categoryId;
}

export default function LifeCertificateRecoveryGuide() {
  const [initialState] = useState(() => loadGuideState());
  const [largeText, setLargeText] = useState(Boolean(initialState.largeText));
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  // Pathway and channel explorer state
  const [administrationFilter, setAdministrationFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPathwayId, setSelectedPathwayId] = useState(PENSION_PATHWAYS[0].id);

  // Scenario troubleshooter state
  const [selectedScenarioId, setSelectedScenarioId] = useState('failed_authentication');

  // Local checklist and submission log state
  const [checkedSteps, setCheckedSteps] = useState(initialState.checkedSteps);
  const [records, setRecords] = useState(initialState.records);
  const [storageAvailable] = useState(initialState.storageAvailable);

  // Record form state
  const [submissionDate, setSubmissionDate] = useState(todayIso);
  const [formPathwayId, setFormPathwayId] = useState(PENSION_PATHWAYS[0].id);
  const [formChannelId, setFormChannelId] = useState(SUBMISSION_CHANNELS[0].id);
  const [formScenarioId, setFormScenarioId] = useState('failed_authentication');
  const [acknowledgementRef, setAcknowledgementRef] = useState('');
  const [failureMessage, setFailureMessage] = useState('');
  const [submittedOffline, setSubmittedOffline] = useState(false);
  const [authorityChanged, setAuthorityChanged] = useState(false);
  const [previousAuthority, setPreviousAuthority] = useState('');
  const [currentAuthority, setCurrentAuthority] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    saveGuideState({ records, checkedSteps, largeText });
  }, [records, checkedSteps, largeText]);

  const filteredPathways = useMemo(
    () => filterPathways({ administrationCategory: administrationFilter, search: searchQuery }),
    [administrationFilter, searchQuery],
  );

  const selectedPathway = useMemo(
    () => getPathwayById(selectedPathwayId) || PENSION_PATHWAYS[0],
    [selectedPathwayId],
  );

  const supportedChannels = useMemo(
    () => getChannelsForPathway(selectedPathway.id),
    [selectedPathway.id],
  );

  const activeDiagnosis = useMemo(
    () =>
      diagnoseFailureScenario({
        scenarioId: selectedScenarioId,
        isDeceasedCase: selectedScenarioId === 'deceased_pensioner',
        authorityChanged: selectedScenarioId === 'pension_authority_change',
        submittedOffline: selectedScenarioId === 'offline_submission',
      }),
    [selectedScenarioId],
  );

  const escalationGuidance = useMemo(
    () => getEscalationGuidanceForPathway(selectedPathway.id, selectedScenarioId),
    [selectedPathway.id, selectedScenarioId],
  );

  const liveSensitivityWarning = useMemo(
    () =>
      detectForbiddenSensitiveData({
        acknowledgementRef,
        failureMessage,
        previousAuthority,
        currentAuthority,
      }),
    [acknowledgementRef, failureMessage, previousAuthority, currentAuthority],
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableSummary({
        pathway: selectedPathway,
        diagnosis: activeDiagnosis,
        records,
        checkedSteps,
      }),
    [selectedPathway, activeDiagnosis, records, checkedSteps],
  );

  const completedChecklistCount = TROUBLESHOOTING_CHECKLIST_ITEMS.filter((item) =>
    Boolean(checkedSteps[item.id]),
  ).length;

  const handleSelectPathway = (pathwayId) => {
    setSelectedPathwayId(pathwayId);
    setFormPathwayId(pathwayId);
    const pathway = getPathwayById(pathwayId);
    if (pathway) {
      setStatusMessage(
        `Selected ${pathway.pensionType} (${getCategoryBadgeLabel(pathway.administrationCategory)}).`,
      );
    }
  };

  const handleScenarioChange = (scenarioId) => {
    setSelectedScenarioId(scenarioId);
    setFormScenarioId(scenarioId);
    setSubmittedOffline(scenarioId === 'offline_submission');
    setAuthorityChanged(scenarioId === 'pension_authority_change');
    if (scenarioId === 'deceased_pensioner') {
      setStatusMessage(
        'Switched to separate deceased-pensioner guidance. Do not submit a life certificate for a deceased pensioner.',
      );
    } else {
      const next = diagnoseFailureScenario({ scenarioId });
      setStatusMessage(`Loaded recovery guidance: ${next.categoryLabel}.`);
    }
  };

  const handleAddRecord = (event) => {
    event.preventDefault();
    setFormErrors([]);
    setStatusMessage('');

    const result = createSubmissionRecord({
      submissionDate,
      acknowledgementRef,
      pathwayId: formPathwayId,
      channelId: formChannelId,
      failureCategory: formScenarioId,
      failureMessage,
      isOffline: submittedOffline || isOffline,
      authorityChanged,
      previousAuthority,
      currentAuthority,
      isDeceasedCase: formScenarioId === 'deceased_pensioner',
    });

    if (!result.ok) {
      setFormErrors(result.errors);
      setStatusMessage('Submission record was not saved. Review the validation alerts.');
      return;
    }

    setRecords((prev) => [result.record, ...prev]);
    setSelectedScenarioId(result.diagnosis.scenarioId);
    setSelectedPathwayId(result.record.pathwayId);
    setAcknowledgementRef('');
    setFailureMessage('');
    setPreviousAuthority('');
    setCurrentAuthority('');
    setStatusMessage(
      result.record.isDeceasedCase
        ? 'Saved deceased-pensioner notification note locally. This is NOT a life-certificate submission.'
        : 'Saved local submission record without storing any biometric data.',
    );
  };

  const handleRemoveRecord = (id) => {
    setRecords((prev) => prev.filter((item) => item.id !== id));
    setStatusMessage('Removed local record.');
  };

  const handleClearAll = () => {
    clearGuideState();
    setRecords([]);
    setCheckedSteps({});
    setFormErrors([]);
    setStatusMessage('Cleared all locally saved records and checklist marks.');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleDownloadSummary = () => {
    if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
    const blob = new Blob([printableSummary], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pension-life-certificate-recovery-guide.txt';
    link.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Downloaded plain-text recovery instructions.');
  };

  const pathwayStaleness = checkVerificationStaleness(
    selectedPathway.lastVerifiedDate,
    todayIso(),
  );

  const sensitivityDescribedBy = liveSensitivityWarning.blocked
    ? 'plcr-form-privacy-hint plcr-privacy-alert'
    : 'plcr-form-privacy-hint';

  return (
    <div className="plcr-guide" data-large-text={largeText ? 'true' : 'false'}>
      <a className="plcr-skip-link" href="#plcr-main">
        Skip to main content
      </a>

      <main
        id="plcr-main"
        aria-label="Public Pension Life Certificate Submission Channel and Failure Recovery Guide"
      >
        <header className="plcr-header">
          <div>
            <p className="plcr-eyebrow">
              Cross-Channel Senior-Friendly Guide · Central, State &amp; Employer Pathways
            </p>
            <h1>Public Pension Life Certificate Submission Channel and Failure Recovery Guide</h1>
            <p className="plcr-subtitle">
              Compare official submission channels across Central, State/UT, and Employer-administered
              pensions, record submission acknowledgements and failures without biometric data, and
              follow structured troubleshooting and escalation steps.
            </p>
          </div>

          <div className="plcr-toolbar" role="toolbar" aria-label="Display and print options">
            <button
              type="button"
              className="plcr-btn plcr-btn-secondary"
              aria-pressed={largeText}
              onClick={() => setLargeText((value) => !value)}
            >
              {largeText ? 'Standard Text Size' : 'Large Text Mode'}
            </button>
            <button type="button" className="plcr-btn" onClick={handlePrint}>
              Print Instructions
            </button>
            <button
              type="button"
              className="plcr-btn plcr-btn-secondary"
              onClick={handleDownloadSummary}
            >
              Download Summary (.txt)
            </button>
          </div>
        </header>

        <div role="note" aria-label="Non-inference boundary" className="plcr-notice plcr-notice-info">
          <strong>Important Boundary:</strong> {NON_INFERENCE_NOTICE}
        </div>

        <div role="note" aria-label="Privacy policy" className="plcr-notice plcr-notice-privacy">
          <strong>Zero Biometrics / Zero Credentials Policy:</strong> {PRIVACY_NOTICE}
        </div>

        {isOffline && (
          <div role="status" className="plcr-notice plcr-notice-offline">
            <strong>Offline mode active:</strong> Official channel guidance, checklists, and local
            record logging continue to work offline in this browser. Confirm current portal rules
            once back online.
          </div>
        )}

        {!storageAvailable && (
          <div role="status" className="plcr-notice plcr-notice-offline">
            Browser storage is unavailable; records will stay in memory for this session only.
          </div>
        )}

        <p role="status" aria-live="polite" className="plcr-print-only">
          Printed on {todayIso()} · Last verified reference date: {GUIDE_VERIFIED_DATE}
        </p>

        {/* Live screen reader announcements */}
        <div role="status" aria-live="polite" style={{ minHeight: statusMessage ? 'auto' : 0 }}>
          {statusMessage && (
            <p className="plcr-notice plcr-notice-info" style={{ marginBlock: '0.5rem' }}>
              {statusMessage}
            </p>
          )}
        </div>

        {/* Section 1: Central, State, and Employer-Administered Processes */}
        <section className="plcr-section" aria-labelledby="plcr-admin-heading">
          <h2 id="plcr-admin-heading">
            1. Official Channels by Pension Type &amp; Administering Authority
          </h2>
          <p>
            Pension rules differ depending on whether a pension is{' '}
            <strong>Central-administered</strong>, <strong>State/UT-administered</strong>, or{' '}
            <strong>Employer / Statutory Fund-administered</strong>. Select a category below to
            inspect the issuing authority, applicable period, official source URL, last-verified
            date, and assisted-service alternatives.
          </p>

          <div className="plcr-grid" aria-label="Pension administration process comparison">
            {ADMINISTRATION_CATEGORIES.map((category) => (
              <article key={category.id} className={`plcr-card plcr-card-${category.id}`}>
                <span className={`plcr-badge plcr-badge-${category.id}`}>
                  {category.shortLabel}
                </span>
                <h3>{category.label}</h3>
                <p>{category.description}</p>
              </article>
            ))}
          </div>

          <div className="plcr-table-wrap">
            <table className="plcr-table">
              <caption>
                Process Differences: Central vs. State/UT vs. Employer-Administered Pensions
              </caption>
              <thead>
                <tr>
                  <th scope="col">Administration Type</th>
                  <th scope="col">Administering Authorities</th>
                  <th scope="col">Typical Submission Cycle</th>
                  <th scope="col">Digital &amp; Assisted Options</th>
                  <th scope="col">Escalation Portal / Authority</th>
                  <th scope="col">Key Distinction</th>
                </tr>
              </thead>
              <tbody>
                {ADMINISTRATION_PROCESS_COMPARISON.map((row) => (
                  <tr key={row.categoryId}>
                    <th scope="row">{row.categoryLabel}</th>
                    <td>{row.authorities}</td>
                    <td>{row.cycle}</td>
                    <td>{row.digitalAndAssisted}</td>
                    <td>{row.escalationSystem}</td>
                    <td>{row.keyPitfall}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div
            className="plcr-filter-row"
            role="group"
            aria-label="Filter by administering authority category"
          >
            <button
              type="button"
              className="plcr-btn plcr-btn-secondary"
              aria-pressed={administrationFilter === 'all'}
              onClick={() => setAdministrationFilter('all')}
            >
              All Authorities ({PENSION_PATHWAYS.length})
            </button>
            {ADMINISTRATION_CATEGORIES.map((category) => (
              <button
                key={category.id}
                type="button"
                className="plcr-btn plcr-btn-secondary"
                aria-pressed={administrationFilter === category.id}
                onClick={() => setAdministrationFilter(category.id)}
              >
                {category.shortLabel}
              </button>
            ))}
          </div>

          <div className="plcr-field plcr-no-print" style={{ maxWidth: 420 }}>
            <label htmlFor="plcr-search" className="plcr-label">
              Search pension type or authority
            </label>
            <input
              id="plcr-search"
              type="search"
              className="plcr-input"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="e.g. SPARSH, State Treasury, EPS-95, Employer"
            />
          </div>

          {filteredPathways.length === 0 ? (
            <p role="status">
              No pension pathways match your current filter. Try selecting All Authorities.
            </p>
          ) : (
            <div className="plcr-grid">
              {filteredPathways.map((pathway) => {
                const isSelected = pathway.id === selectedPathway.id;
                const safeSource = safeHttpUrl(pathway.sourceUrl);
                return (
                  <article
                    key={pathway.id}
                    className={`plcr-card plcr-card-${pathway.administrationCategory}`}
                    data-selected={isSelected ? 'true' : 'false'}
                  >
                    <div className="plcr-badge-row">
                      <span className={`plcr-badge plcr-badge-${pathway.administrationCategory}`}>
                        {getCategoryBadgeLabel(pathway.administrationCategory)}
                      </span>
                    </div>
                    <h3>{pathway.pensionType}</h3>
                    <ul className="plcr-meta">
                      <li>
                        <strong>Issuing authority:</strong> {pathway.issuingAuthority}
                      </li>
                      <li>
                        <strong>Applicable period:</strong> {pathway.applicablePeriod}
                      </li>
                      <li>
                        <strong>Last verified:</strong> {pathway.lastVerifiedDate}
                      </li>
                      {safeSource && (
                        <li>
                          <strong>Official source:</strong>{' '}
                          <a href={safeSource} target="_blank" rel="noopener noreferrer">
                            {safeSource}
                          </a>
                        </li>
                      )}
                      {pathway.sourceScopeNote && (
                        <li>
                          <strong>Source scope:</strong> {pathway.sourceScopeNote}
                        </li>
                      )}
                    </ul>
                    <p>{pathway.authorityNote}</p>
                    <button
                      type="button"
                      className="plcr-btn plcr-btn-secondary"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectPathway(pathway.id)}
                    >
                      {isSelected ? 'Selected Pathway' : 'View Channels & Escalation'}
                    </button>
                  </article>
                );
              })}
            </div>
          )}

          {/* Selected Pathway Channels & Assisted Alternatives */}
          <div style={{ marginTop: '1.5rem' }} aria-live="polite">
            <h3>
              Supported Channels &amp; Assisted-Service Alternatives — {selectedPathway.pensionType}
            </h3>
            <p>
              <strong>Assisted alternatives note:</strong> {selectedPathway.assistedAlternativesNote}
            </p>
            <p>
              <strong>Verification status:</strong> {pathwayStaleness.message}
            </p>
            <div className="plcr-grid">
              {supportedChannels.map((channel) => {
                const channelUrl = safeHttpUrl(channel.sourceUrl);
                return (
                  <article key={channel.id} className="plcr-card">
                    <div className="plcr-badge-row">
                      {channel.isAssistedService && (
                        <span className="plcr-badge plcr-badge-assisted">Assisted Service</span>
                      )}
                      {channel.modeType === 'offline' && (
                        <span className="plcr-badge plcr-badge-offline">Offline / Physical</span>
                      )}
                    </div>
                    <h4>{channel.label}</h4>
                    <p>{channel.summary}</p>
                    <ul className="plcr-meta">
                      <li>
                        <strong>Issuing authority:</strong> {channel.issuingAuthority}
                      </li>
                      <li>
                        <strong>Applicable period:</strong> {channel.applicablePeriod}
                      </li>
                      <li>
                        <strong>Last verified:</strong> {channel.lastVerifiedDate}
                      </li>
                      {channelUrl && (
                        <li>
                          <strong>Source URL:</strong>{' '}
                          <a href={channelUrl} target="_blank" rel="noopener noreferrer">
                            {channelUrl}
                          </a>
                        </li>
                      )}
                      {channel.sourceScopeNote && (
                        <li>
                          <strong>Source scope:</strong> {channel.sourceScopeNote}
                        </li>
                      )}
                    </ul>
                    <p>
                      <strong>Important:</strong> {channel.requirementsNote}
                    </p>
                    <p>
                      <strong>Privacy:</strong> {channel.biometricWarning}
                    </p>
                  </article>
                );
              })}
            </div>

            <h3>Escalation Route for Non-Updated Status</h3>
            <ol>
              <li>
                <strong>Level 1:</strong> {selectedPathway.escalationRoute.level1}
              </li>
              <li>
                <strong>Level 2:</strong> {selectedPathway.escalationRoute.level2}
              </li>
              <li>
                <strong>Level 3:</strong> {selectedPathway.escalationRoute.level3}
              </li>
            </ol>
            {safeHttpUrl(selectedPathway.escalationRoute.escalationUrl) && (
              <p>
                Official escalation portal:{' '}
                <a
                  href={safeHttpUrl(selectedPathway.escalationRoute.escalationUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {safeHttpUrl(selectedPathway.escalationRoute.escalationUrl)}
                </a>
              </p>
            )}
          </div>

          {/* Cross-Channel Comparison Matrix */}
          <div className="plcr-table-wrap">
            <table className="plcr-table">
              <caption>Cross-Channel Submission Comparison Matrix</caption>
              <thead>
                <tr>
                  <th scope="col">Channel</th>
                  <th scope="col">Mode / Assisted</th>
                  <th scope="col">Issuing Authority</th>
                  <th scope="col">Applicable Period &amp; Fee Note</th>
                  <th scope="col">Official Source &amp; Last Verified</th>
                </tr>
              </thead>
              <tbody>
                {SUBMISSION_CHANNELS.map((channel) => {
                  const channelUrl = safeHttpUrl(channel.sourceUrl);
                  return (
                    <tr key={channel.id}>
                      <th scope="row">{channel.label}</th>
                      <td>
                        {channel.modeType.toUpperCase()}
                        {channel.isAssistedService ? ' · Assisted' : ' · Self-service'}
                      </td>
                      <td>{channel.issuingAuthority}</td>
                      <td>
                        {channel.applicablePeriod}
                        {channel.feeAndAvailabilityNote
                          ? ` (${channel.feeAndAvailabilityNote})`
                          : ''}
                      </td>
                      <td>
                        {channelUrl ? (
                          <a href={channelUrl} target="_blank" rel="noopener noreferrer">
                            {channelUrl}
                          </a>
                        ) : (
                          'Confirm directly with administering authority'
                        )}
                        <br />
                        Verified: {channel.lastVerifiedDate}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 2: Failure Recovery Scenario Selector */}
        <section className="plcr-section" aria-labelledby="plcr-recovery-heading">
          <h2 id="plcr-recovery-heading">2. Failure Recovery Scenarios &amp; Escalation Steps</h2>
          <p>
            Choose the situation that best matches your case to get targeted recovery steps,
            officially documented fallback channels, and escalation notes for non-updated status.
          </p>

          <div className="plcr-filter-row" role="group" aria-label="Select failure or case scenario">
            {FAILURE_SCENARIOS.map((scenario) => (
              <button
                key={scenario.id}
                type="button"
                className={
                  scenario.id === 'deceased_pensioner'
                    ? 'plcr-btn plcr-btn-danger'
                    : 'plcr-btn plcr-btn-secondary'
                }
                aria-pressed={selectedScenarioId === scenario.id}
                onClick={() => handleScenarioChange(scenario.id)}
              >
                {scenario.categoryLabel}
              </button>
            ))}
          </div>

          <article
            className={
              activeDiagnosis.isDeceasedCase ? 'plcr-section plcr-section-deceased' : 'plcr-card'
            }
            role={activeDiagnosis.isDeceasedCase ? 'alert' : 'region'}
            aria-label={activeDiagnosis.label}
          >
            {activeDiagnosis.isDeceasedCase && (
              <p className="plcr-notice plcr-notice-danger">
                <strong>Urgent Separate Guidance:</strong>{' '}
                {DECEASED_PENSIONER_GUIDANCE.urgentWarning}
              </p>
            )}
            <h3>{activeDiagnosis.label}</h3>
            <p>{activeDiagnosis.summary}</p>
            <h4>Action Checklist</h4>
            <ol>
              {activeDiagnosis.checklist.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p>
              <strong>Escalation note:</strong> {activeDiagnosis.escalationNote}
            </p>
            <p>
              <strong>Boundary note:</strong> {activeDiagnosis.doNotPromiseNote}
            </p>

            <h4>{escalationGuidance.heading}</h4>
            <ol>
              {escalationGuidance.levels.map((level) => (
                <li key={level}>{level}</li>
              ))}
            </ol>
            <p>
              <strong>Non-sensitive details to keep ready:</strong>{' '}
              {escalationGuidance.requiredNonSensitiveDetails.join('; ')}.{' '}
              {escalationGuidance.neverShare}
            </p>

            {activeDiagnosis.recommendedChannels.length > 0 && (
              <div>
                <h4>Documented Options to Confirm With Your Authority</h4>
                <ul>
                  {activeDiagnosis.recommendedChannels.map((ch) => (
                    <li key={ch.id}>
                      <strong>{ch.label}</strong> —{' '}
                      <a href={safeHttpUrl(ch.sourceUrl)} target="_blank" rel="noopener noreferrer">
                        {safeHttpUrl(ch.sourceUrl)}
                      </a>{' '}
                      (Verified {ch.lastVerifiedDate})
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        </section>

        {/* Section 3: Troubleshooting Checklist */}
        <section className="plcr-section" aria-labelledby="plcr-checklist-heading">
          <h2 id="plcr-checklist-heading">
            3. Troubleshooting Checklist ({completedChecklistCount}/
            {TROUBLESHOOTING_CHECKLIST_ITEMS.length} completed)
          </h2>
          <progress
            value={completedChecklistCount}
            max={TROUBLESHOOTING_CHECKLIST_ITEMS.length}
            aria-label="Troubleshooting checklist progress"
            aria-valuetext={`${completedChecklistCount} of ${TROUBLESHOOTING_CHECKLIST_ITEMS.length} steps completed`}
            style={{ width: '100%', height: '1.1rem' }}
          />
          <ul className="plcr-checklist">
            {TROUBLESHOOTING_CHECKLIST_ITEMS.map((item) => (
              <li key={item.id}>
                <label className="plcr-checkbox-label">
                  <input
                    type="checkbox"
                    checked={Boolean(checkedSteps[item.id])}
                    onChange={(event) =>
                      setCheckedSteps((prev) => ({
                        ...prev,
                        [item.id]: event.target.checked,
                      }))
                    }
                  />
                  <span>{item.label}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        {/* Section 4: Local Submission & Failure Tracker (No Biometric Data) */}
        <section className="plcr-section" aria-labelledby="plcr-tracker-heading">
          <h2 id="plcr-tracker-heading">
            4. Local Submission &amp; Acknowledgement Failure Log (No Biometric Data)
          </h2>
          <p id="plcr-form-privacy-hint">
            Record the submission date, acknowledgement reference, channel, and plain failure
            message strictly on this device. This form actively blocks biometric data, Aadhaar
            numbers/VIDs, PANs, phone numbers, OTPs, PINs, passwords, and bank login details.
          </p>

          <form className="plcr-form" onSubmit={handleAddRecord} noValidate>
            <div className="plcr-form-grid">
              <div className="plcr-field">
                <label htmlFor="plcr-date" className="plcr-label">
                  Submission / notification date
                </label>
                <input
                  id="plcr-date"
                  type="date"
                  className="plcr-input"
                  value={submissionDate}
                  onChange={(event) => setSubmissionDate(event.target.value)}
                  required
                />
              </div>

              <div className="plcr-field">
                <label htmlFor="plcr-pathway" className="plcr-label">
                  Pension pathway
                </label>
                <select
                  id="plcr-pathway"
                  className="plcr-select"
                  value={formPathwayId}
                  onChange={(event) => setFormPathwayId(event.target.value)}
                >
                  {PENSION_PATHWAYS.map((pathway) => (
                    <option key={pathway.id} value={pathway.id}>
                      {pathway.pensionType} ({getCategoryBadgeLabel(pathway.administrationCategory)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="plcr-field">
                <label htmlFor="plcr-channel" className="plcr-label">
                  Submission channel
                </label>
                <select
                  id="plcr-channel"
                  className="plcr-select"
                  value={formChannelId}
                  onChange={(event) => setFormChannelId(event.target.value)}
                >
                  {SUBMISSION_CHANNELS.map((channel) => (
                    <option key={channel.id} value={channel.id}>
                      {channel.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="plcr-field">
                <label htmlFor="plcr-scenario" className="plcr-label">
                  Recovery / case category
                </label>
                <select
                  id="plcr-scenario"
                  className="plcr-select"
                  value={formScenarioId}
                  onChange={(event) => {
                    const value = event.target.value;
                    setFormScenarioId(value);
                    if (value === 'offline_submission') setSubmittedOffline(true);
                    if (value === 'pension_authority_change') setAuthorityChanged(true);
                  }}
                >
                  {FAILURE_SCENARIOS.map((scenario) => (
                    <option key={scenario.id} value={scenario.id}>
                      {scenario.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="plcr-field">
                <label htmlFor="plcr-ack-ref" className="plcr-label">
                  Acknowledgement reference (non-sensitive only)
                </label>
                <input
                  id="plcr-ack-ref"
                  type="text"
                  className="plcr-input"
                  value={acknowledgementRef}
                  maxLength={64}
                  aria-invalid={liveSensitivityWarning.blocked ? 'true' : undefined}
                  aria-describedby={sensitivityDescribedBy}
                  onChange={(event) => setAcknowledgementRef(event.target.value)}
                  placeholder="e.g. DLC-2026-REF-104 (no Aadhaar/OTP/PIN)"
                />
              </div>

              <div className="plcr-field plcr-field-full">
                <label htmlFor="plcr-failure-msg" className="plcr-label">
                  Failure message or plain observation (no biometrics, OTPs, PINs, or bank logins)
                </label>
                <textarea
                  id="plcr-failure-msg"
                  className="plcr-textarea"
                  value={failureMessage}
                  maxLength={320}
                  aria-invalid={liveSensitivityWarning.blocked ? 'true' : undefined}
                  aria-describedby={sensitivityDescribedBy}
                  onChange={(event) => setFailureMessage(event.target.value)}
                  placeholder="e.g. Face authentication timed out; switched to IPPB doorstep booking"
                />
              </div>

              <div className="plcr-field plcr-field-full">
                <label className="plcr-checkbox-label">
                  <input
                    type="checkbox"
                    checked={submittedOffline}
                    onChange={(event) => setSubmittedOffline(event.target.checked)}
                  />
                  <span>
                    Submitted offline (physical branch/treasury form, postal receipt, or no
                    internet)
                  </span>
                </label>

                <label className="plcr-checkbox-label">
                  <input
                    type="checkbox"
                    checked={authorityChanged}
                    onChange={(event) => setAuthorityChanged(event.target.checked)}
                  />
                  <span>
                    Pension authority changed or migrated (e.g. bank to SPARSH or treasury transfer)
                  </span>
                </label>
              </div>

              {authorityChanged && (
                <>
                  <div className="plcr-field">
                    <label htmlFor="plcr-prev-auth" className="plcr-label">
                      Previous administering authority (name only)
                    </label>
                    <input
                      id="plcr-prev-auth"
                      type="text"
                      className="plcr-input"
                      maxLength={120}
                      value={previousAuthority}
                      aria-invalid={liveSensitivityWarning.blocked ? 'true' : undefined}
                      aria-describedby={sensitivityDescribedBy}
                      onChange={(event) => setPreviousAuthority(event.target.value)}
                      placeholder="e.g. Legacy Bank Pension Branch"
                    />
                  </div>
                  <div className="plcr-field">
                    <label htmlFor="plcr-new-auth" className="plcr-label">
                      New administering authority (name only)
                    </label>
                    <input
                      id="plcr-new-auth"
                      type="text"
                      className="plcr-input"
                      maxLength={120}
                      value={currentAuthority}
                      aria-invalid={liveSensitivityWarning.blocked ? 'true' : undefined}
                      aria-describedby={sensitivityDescribedBy}
                      onChange={(event) => setCurrentAuthority(event.target.value)}
                      placeholder="e.g. SPARSH PCDA Prayagraj"
                    />
                  </div>
                </>
              )}
            </div>

            {liveSensitivityWarning.blocked && (
              <p id="plcr-privacy-alert" role="alert" className="plcr-notice plcr-notice-danger">
                {liveSensitivityWarning.message}
              </p>
            )}

            {formErrors.length > 0 && (
              <div role="alert" className="plcr-notice plcr-notice-danger">
                <ul>
                  {formErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="plcr-filter-row">
              <button type="submit" className="plcr-btn">
                Save Local Record
              </button>
              {records.length > 0 && (
                <button
                  type="button"
                  className="plcr-btn plcr-btn-danger"
                  onClick={handleClearAll}
                >
                  Clear All Local Records
                </button>
              )}
            </div>
          </form>

          <h3>Saved Local Records ({records.length})</h3>
          {records.length === 0 ? (
            <p>No local records saved yet.</p>
          ) : (
            <ul className="plcr-record-list" aria-live="polite">
              {records.map((rec) => (
                <li
                  key={rec.id}
                  className="plcr-record-item"
                  data-deceased={rec.isDeceasedCase ? 'true' : 'false'}
                >
                  <div className="plcr-badge-row">
                    <span className={`plcr-badge plcr-badge-${rec.administrationCategory}`}>
                      {getCategoryBadgeLabel(rec.administrationCategory)}
                    </span>
                    {rec.isOffline && (
                      <span className="plcr-badge plcr-badge-offline">Offline Submission</span>
                    )}
                    {rec.isDeceasedCase && (
                      <span className="plcr-badge plcr-badge-deceased">
                        Deceased-Pensioner Notice (Not a Life Certificate)
                      </span>
                    )}
                  </div>
                  <p>
                    <strong>{rec.submissionDate}</strong> — {rec.pathwayLabel} · {rec.channelLabel}
                  </p>
                  <ul className="plcr-meta">
                    <li>
                      <strong>Acknowledgement reference:</strong>{' '}
                      {rec.acknowledgementRef || 'Not recorded'}
                    </li>
                    <li>
                      <strong>Issuing authority:</strong> {rec.issuingAuthority}
                    </li>
                    <li>
                      <strong>Scenario:</strong> {rec.failureCategory.replace(/_/g, ' ')}
                    </li>
                    {rec.failureMessage && (
                      <li>
                        <strong>Failure / note:</strong> {rec.failureMessage}
                      </li>
                    )}
                    {rec.authorityChanged && (
                      <li>
                        <strong>Authority change:</strong>{' '}
                        {rec.previousAuthority || 'Previous authority'} →{' '}
                        {rec.currentAuthority || 'New authority'}
                      </li>
                    )}
                    {rec.channelPathwayMismatch && (
                      <li>
                        <strong>Channel note:</strong> Selected channel is not standard for this
                        pathway; confirm authority compatibility.
                      </li>
                    )}
                    <li>
                      <strong>Last verified:</strong> {rec.lastVerifiedDate} ·{' '}
                      <strong>Biometric data stored:</strong> No
                    </li>
                  </ul>
                  <button
                    type="button"
                    className="plcr-btn plcr-btn-danger"
                    onClick={() => handleRemoveRecord(rec.id)}
                  >
                    Remove Record
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Section 5: Separate Always-Visible Guidance for Deceased-Pensioner Cases */}
        <section
          className="plcr-section plcr-section-deceased"
          aria-labelledby="plcr-deceased-heading"
        >
          <span className="plcr-badge plcr-badge-deceased">Separate Guidance</span>
          <h2 id="plcr-deceased-heading">5. {DECEASED_PENSIONER_GUIDANCE.heading}</h2>
          <p role="note" className="plcr-notice plcr-notice-danger">
            <strong>Do not submit a life certificate:</strong>{' '}
            {DECEASED_PENSIONER_GUIDANCE.urgentWarning}
          </p>
          <ul className="plcr-meta">
            <li>
              <strong>Issuing authority:</strong> {DECEASED_PENSIONER_GUIDANCE.issuingAuthority}
            </li>
            <li>
              <strong>Applicable period:</strong> {DECEASED_PENSIONER_GUIDANCE.applicablePeriod}
            </li>
            <li>
              <strong>Official source:</strong>{' '}
              <a
                href={safeHttpUrl(DECEASED_PENSIONER_GUIDANCE.sourceUrl)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {safeHttpUrl(DECEASED_PENSIONER_GUIDANCE.sourceUrl)}
              </a>
            </li>
            {DECEASED_PENSIONER_GUIDANCE.sourceScopeNote && (
              <li>
                <strong>Source scope:</strong> {DECEASED_PENSIONER_GUIDANCE.sourceScopeNote}
              </li>
            )}
            <li>
              <strong>Last verified:</strong> {DECEASED_PENSIONER_GUIDANCE.lastVerifiedDate}
            </li>
          </ul>
          <ol>
            {DECEASED_PENSIONER_GUIDANCE.steps.map((item) => (
              <li key={item.step}>
                <strong>{item.title}:</strong> {item.detail}
              </li>
            ))}
          </ol>
          <p>
            <strong>Boundary:</strong> {DECEASED_PENSIONER_GUIDANCE.disclaimer}
          </p>
        </section>

        {/* Section 6: Print-Friendly Instructions Preview */}
        <section className="plcr-section" aria-labelledby="plcr-print-heading">
          <h2 id="plcr-print-heading">6. Print-Friendly Recovery Instructions</h2>
          <p>
            Use the Print Instructions or Download Summary button at the top to keep an offline copy
            for the pensioner or family helper. No biometric data, OTPs, PINs, or bank login
            details are included.
          </p>
          <pre className="plcr-summary-pre">{printableSummary}</pre>
        </section>
      </main>
    </div>
  );
}
