/**
 * @file EmergencyAlertAuthenticityCentre.jsx
 * @description Public-facing, low-bandwidth, keyboard-accessible Emergency
 * Public Alert Authenticity & Misinformation Verification Centre (#8031).
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  DEFAULT_REFERENCE_TIME,
  INITIAL_OFFICIAL_ALERTS,
  OFFICIAL_SOURCES,
  PROVENANCE_DISCLAIMER,
  REFERENCE_TIME_PRESETS,
  SAMPLE_CHECK_PRESETS,
} from './catalog.js';
import {
  DEFAULT_STALE_WINDOW_DAYS,
  SUBMISSION_CHANNELS,
  VERIFICATION_VERDICTS,
} from './schema.js';
import {
  buildVerificationBriefText,
  createSuspiciousReport,
  evaluateAlertDataset,
  verifyCirculatingNotice,
} from './verificationEngine.js';
import { safeOfficialSourceUrl } from './privacy.js';
import {
  clearLocalReportsState,
  loadLocalReportsState,
  saveLocalReportsState,
} from './storage.js';
import {
  AlertBoardPanel,
  HistoryPanel,
  ReportPanel,
  SourcesPanel,
} from './Panels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'verify', label: 'Verify Notice' },
  { id: 'alerts', label: 'Alert Board' },
  { id: 'history', label: 'Correction & Withdrawal History' },
  { id: 'report', label: 'Report Suspicious Message' },
  { id: 'sources', label: 'Official Sources' },
]);

function getVerdictTone(verdict) {
  if (
    verdict === VERIFICATION_VERDICTS.FORGED_OR_UNTRUSTED_LINK ||
    verdict === VERIFICATION_VERDICTS.WITHDRAWN_NOTICE
  ) {
    return 'eaa-verdict--danger';
  }
  if (
    verdict === VERIFICATION_VERDICTS.CANNOT_AUTHENTICATE_SCREENSHOT ||
    verdict === VERIFICATION_VERDICTS.EXPIRED_WARNING ||
    verdict === VERIFICATION_VERDICTS.REVISED_OR_SUPERSEDED ||
    verdict === VERIFICATION_VERDICTS.CONFLICTING_AUTHORITY ||
    verdict === VERIFICATION_VERDICTS.STALE_OR_UNAVAILABLE_SOURCE
  ) {
    return 'eaa-verdict--warn';
  }
  if (verdict === VERIFICATION_VERDICTS.MATCHES_OFFICIAL) {
    return 'eaa-verdict--ok';
  }
  return 'eaa-verdict--info';
}

export default function EmergencyAlertAuthenticityCentre({
  initialSources = OFFICIAL_SOURCES,
  initialAlerts = INITIAL_OFFICIAL_ALERTS,
  initialReferenceTime = DEFAULT_REFERENCE_TIME,
  staleWindowDays = DEFAULT_STALE_WINDOW_DAYS,
  initialStatus = 'ready',
  initialErrorMessage = '',
}) {
  const [activeTab, setActiveTab] = useState('verify');
  const [referenceTime, setReferenceTime] = useState(initialReferenceTime);
  const [viewStatus, setViewStatus] = useState(initialStatus);
  const [errorMessage, setErrorMessage] = useState(initialErrorMessage);
  const [retryCount, setRetryCount] = useState(0);

  const [initialStorageState] = useState(() => loadLocalReportsState());
  const [reports, setReports] = useState(() => initialStorageState.reports);
  const [storageNotice, setStorageNotice] = useState(() => {
    if (initialStorageState.recoveredFromError) {
      return 'Corrupted local storage data was safely reset to default sample entries.';
    }
    if (initialStorageState.usedMemoryFallback) {
      return 'Browser storage is unavailable; local reports are held in memory only.';
    }
    return '';
  });

  // Verify form state
  const [noticeText, setNoticeText] = useState('');
  const [claimedAuthority, setClaimedAuthority] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [channel, setChannel] = useState('whatsapp_forward');
  const [claimedIssueTime, setClaimedIssueTime] = useState('');
  const [screenshotOnly, setScreenshotOnly] = useState(false);
  const [verifyErrors, setVerifyErrors] = useState({});
  const [verifyResult, setVerifyResult] = useState(null);
  const [showBrief, setShowBrief] = useState(false);
  const [reportPrefill, setReportPrefill] = useState(null);
  const [reportFormKey, setReportFormKey] = useState(0);

  const tabRefs = useRef([]);

  const datasetEval = useMemo(
    () =>
      evaluateAlertDataset(initialSources, initialAlerts, {
        referenceTime,
        staleWindowDays,
      }),
    [initialSources, initialAlerts, referenceTime, staleWindowDays]
  );

  const effectiveStatus = useMemo(() => {
    if (viewStatus === 'loading' || viewStatus === 'error') return viewStatus;
    if (initialSources.length === 0 && initialAlerts.length === 0) return 'empty';
    return 'ready';
  }, [viewStatus, initialSources.length, initialAlerts.length]);

  const runVerification = useCallback(
    (payload) => {
      const result = verifyCirculatingNotice(payload, datasetEval, reports);
      if (!result.ok) {
        setVerifyErrors(result.errors || {});
        setVerifyResult(null);
        setShowBrief(false);
        return;
      }
      setVerifyErrors({});
      setVerifyResult(result);
      setShowBrief(false);
    },
    [datasetEval, reports]
  );

  const handleVerifySubmit = (event) => {
    event.preventDefault();
    runVerification({
      noticeText,
      claimedAuthority,
      sourceUrl,
      jurisdiction,
      channel,
      claimedIssueTime,
      screenshotOnly,
    });
  };

  const handlePresetClick = (preset) => {
    const p = preset.input;
    setNoticeText(p.noticeText);
    setClaimedAuthority(p.claimedAuthority);
    setSourceUrl(p.sourceUrl);
    setJurisdiction(p.jurisdiction);
    setChannel(p.channel);
    setClaimedIssueTime(p.claimedIssueTime);
    setScreenshotOnly(p.screenshotOnly);
    runVerification(p);
  };

  const handleChannelChange = (nextChannel) => {
    setChannel(nextChannel);
    if (nextChannel === 'screenshot_only') {
      setScreenshotOnly(true);
    }
  };

  const handleSubmitReport = useCallback(
    (draft) => {
      const outcome = createSuspiciousReport(draft, reports, datasetEval.sources);
      if (!outcome.ok) return outcome;
      setReports(outcome.reports);
      const saved = saveLocalReportsState(outcome.reports);
      if (saved.usedMemoryFallback) {
        setStorageNotice(
          'Browser storage could not save permanently; your report is held in memory for this session.'
        );
      }
      return outcome;
    },
    [reports, datasetEval.sources]
  );

  const handleResetReports = useCallback(() => {
    clearLocalReportsState();
    setReports([]);
    setStorageNotice('Local suspicious reports cleared from this device.');
  }, []);

  const handleRetry = useCallback(() => {
    setRetryCount((count) => count + 1);
    setErrorMessage('');
    setViewStatus('ready');
  }, []);

  const handleFlagFromVerdict = () => {
    if (!verifyResult) return;
    const prefillReasons = [];
    if (verifyResult.screenshotOnly) prefillReasons.push('screenshot_only');
    if (
      verifyResult.urlAnalysis?.status === 'forged' ||
      verifyResult.urlAnalysis?.status === 'suspicious'
    ) {
      prefillReasons.push('forged_link');
    }
    if (verifyResult.verdict === VERIFICATION_VERDICTS.EXPIRED_WARNING) {
      prefillReasons.push('expired_recirculated');
    }
    if (verifyResult.verdict === VERIFICATION_VERDICTS.CONFLICTING_AUTHORITY) {
      prefillReasons.push('conflicting_claim');
    }
    setReportPrefill({
      summary: verifyResult.redactedQuery || '',
      claimedAuthority,
      jurisdiction,
      suspiciousUrl: sourceUrl,
      channel,
      reasons: prefillReasons.length > 0 ? prefillReasons : ['other'],
    });
    setReportFormKey((k) => k + 1);
    setActiveTab('report');
  };

  const handleDownloadBrief = () => {
    const text = buildVerificationBriefText(verifyResult, referenceTime);
    if (!text) return;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `alert-verification-brief-${datasetEval.referenceDate}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const targetTab = TABS[nextIndex];
    setActiveTab(targetTab.id);
    tabRefs.current[nextIndex]?.focus();
  };

  const briefText = useMemo(
    () => (verifyResult?.ok ? buildVerificationBriefText(verifyResult, referenceTime) : ''),
    [verifyResult, referenceTime]
  );

  return (
    <main className="eaa-page" id="emergency-alert-authenticity-centre">
      <StandardPageHeader
        eyebrow="Public Safety Verification"
        badgeText="Independent Guide"
        badgeType="accent"
        align="left"
        maxWidth="820px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Emergency Alert Authenticity Verification Centre' },
        ]}
        title="Emergency Public Alert Authenticity & Misinformation Verification Centre"
        subtitle="Check whether a circulating emergency message matches official alerts, spot forged links, inspect expiry and revision history, and log suspicious forwards privately on your device."
      />

      <section className="eaa-disclaimer" aria-label="Provenance and safety notice">
        <strong>Independent Tool — Not an Official Government Alert Feed</strong>
        <p>{PROVENANCE_DISCLAIMER}</p>
      </section>

      <section className="eaa-rules-grid" aria-label="Core verification rules">
        <div className="eaa-rule-card">
          <strong>Never trust a screenshot alone</strong>
          <span>Forwarded screenshots can be cropped or edited and are never authenticated by themselves.</span>
        </div>
        <div className="eaa-rule-card">
          <strong>Check links without clicking</strong>
          <span>Lookalike domains, shorteners, IP links, and @-spoofing are shown defanged and flagged.</span>
        </div>
        <div className="eaa-rule-card">
          <strong>No match ≠ fake emergency</strong>
          <span>Absence from this local snapshot never proves a hazard is false. Always verify on official portals.</span>
        </div>
        <div className="eaa-rule-card">
          <strong>Minimal personal data</strong>
          <span>Reports stay local only (unpublished) with phone numbers, emails, IDs, and OTPs redacted.</span>
        </div>
      </section>

      {datasetEval.summary.unavailableSourcesCount > 0 && (
        <div className="eaa-banner eaa-banner--danger" role="alert">
          <p className="eaa-banner-title">
            Upstream source unavailable ({datasetEval.summary.unavailableSourcesCount})
          </p>
          <p className="eaa-banner-body">
            One or more official source portals could not be verified during the latest snapshot
            check. Related alerts remain marked unverified rather than silently cleared.
          </p>
        </div>
      )}

      {(datasetEval.summary.staleAlertsCount > 0 || datasetEval.summary.staleSourcesCount > 0) && (
        <div className="eaa-banner eaa-banner--warn" role="status">
          <p className="eaa-banner-title">Stale verification warning</p>
          <p className="eaa-banner-body">
            {datasetEval.summary.staleSourcesCount} source(s) and{' '}
            {datasetEval.summary.staleAlertsCount} alert record(s) are older than the{' '}
            {staleWindowDays}-day verification window as of {datasetEval.referenceDate}.
          </p>
        </div>
      )}

      {!datasetEval.integrity.valid && (
        <div className="eaa-banner eaa-banner--danger" role="alert">
          <p className="eaa-banner-title">Dataset integrity notice</p>
          <p className="eaa-banner-body">{datasetEval.integrity.issues.join(' ')}</p>
        </div>
      )}

      <section className="eaa-summary-strip" aria-label="Snapshot summary counts">
        <div className="eaa-stat">
          <span className="eaa-stat__value">{datasetEval.summary.activeCount}</span>
          <span className="eaa-stat__label">Active records</span>
        </div>
        <div className="eaa-stat">
          <span className="eaa-stat__value">{datasetEval.summary.expiredCount}</span>
          <span className="eaa-stat__label">Expired</span>
        </div>
        <div className="eaa-stat">
          <span className="eaa-stat__value">{datasetEval.summary.supersededCount}</span>
          <span className="eaa-stat__label">Superseded</span>
        </div>
        <div className="eaa-stat">
          <span className="eaa-stat__value">{datasetEval.summary.withdrawnCount}</span>
          <span className="eaa-stat__label">Withdrawn</span>
        </div>
        <div className="eaa-stat">
          <span className="eaa-stat__value">{datasetEval.summary.conflictsCount}</span>
          <span className="eaa-stat__label">Conflicts</span>
        </div>
        <div className="eaa-stat">
          <span className="eaa-stat__value">{reports.length}</span>
          <span className="eaa-stat__label">Local reports</span>
        </div>
      </section>

      <div className="eaa-controls-bar eaa-no-print">
        <div className="eaa-field" style={{ margin: 0, flex: '1 1 260px' }}>
          <label htmlFor="eaa-ref-time">Reference time (for UTC/IST expiry checks)</label>
          <select
            id="eaa-ref-time"
            className="eaa-select"
            value={referenceTime}
            onChange={(e) => setReferenceTime(e.target.value)}
          >
            {REFERENCE_TIME_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.value}>
                {preset.label}
              </option>
            ))}
          </select>
        </div>
        <div className="eaa-actions" style={{ marginTop: 0 }}>
          <button
            type="button"
            className="eaa-btn eaa-btn--compact"
            onClick={() => window.print()}
          >
            Print summary
          </button>
          <button
            type="button"
            className="eaa-btn eaa-btn--compact"
            onClick={() => {
              setErrorMessage('Simulated source feed read error for testing recovery states.');
              setViewStatus('error');
            }}
          >
            Simulate source error
          </button>
        </div>
      </div>

      {effectiveStatus === 'loading' ? (
        <LoadingState
          title="Loading verification registry"
          message="Checking official portal metadata, revision chains, and local reports..."
        />
      ) : effectiveStatus === 'error' ? (
        <ErrorState
          title="Unable to verify against snapshot"
          message={errorMessage || 'An unexpected error prevented loading the alert registry.'}
          errorCode="ALERT_REGISTRY_UNAVAILABLE"
          retryCount={retryCount}
          onRetry={handleRetry}
          fallbackContent={
            <p className="eaa-help" style={{ marginTop: '0.6rem' }}>
              Fallback: verify live alerts directly at{' '}
              <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">
                https://sachet.ndma.gov.in/
              </a>{' '}
              or{' '}
              <a href="https://ndma.gov.in/" target="_blank" rel="noopener noreferrer">
                https://ndma.gov.in/
              </a>
              .
            </p>
          }
        />
      ) : effectiveStatus === 'empty' ? (
        <EmptyState
          title="No official alert records loaded"
          message="No official sources or alert snapshots are currently available in this view."
          provenanceNote="Absence of records does not mean there is no active emergency."
        />
      ) : (
        <>
          <div className="eaa-tabs" role="tablist" aria-label="Verification centre sections">
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`eaa-tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls={`eaa-panel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                className="eaa-tab"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <section
            id="eaa-panel-verify"
            role="tabpanel"
            aria-labelledby="eaa-tab-verify"
            hidden={activeTab !== 'verify'}
            className="eaa-panel"
          >
            <h2>Check a Circulating Emergency Notice</h2>
            <p className="eaa-panel-lead">
              Paste the text or link from a forwarded message to check against official source
              domains, expiry windows, revision chains, and conflicting authority statements.
            </p>

            <div className="eaa-presets eaa-no-print" role="group" aria-label="Sample check scenarios">
              <span className="eaa-presets-label">Try sample case:</span>
              {SAMPLE_CHECK_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="eaa-btn eaa-btn--compact"
                  onClick={() => handlePresetClick(preset)}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleVerifySubmit} noValidate>
              <div className="eaa-field">
                <label htmlFor="eaa-verify-text">Notice text or headline</label>
                <textarea
                  id="eaa-verify-text"
                  className="eaa-textarea"
                  value={noticeText}
                  onChange={(e) => setNoticeText(e.target.value)}
                  placeholder="Paste the alert headline or message text (personal details are redacted automatically)."
                  aria-invalid={Boolean(verifyErrors.noticeText)}
                  aria-describedby={verifyErrors.noticeText ? 'eaa-verify-text-err' : undefined}
                />
                {verifyErrors.noticeText && (
                  <p id="eaa-verify-text-err" className="eaa-error-text" role="alert">
                    {verifyErrors.noticeText}
                  </p>
                )}
              </div>

              <div className="eaa-form-grid">
                <div className="eaa-field">
                  <label htmlFor="eaa-verify-url">Link in message (inspected, never opened)</label>
                  <input
                    id="eaa-verify-url"
                    type="text"
                    className="eaa-input"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="e.g., https://mausam.imd.gov.in/"
                  />
                </div>

                <div className="eaa-field">
                  <label htmlFor="eaa-verify-authority">Claimed issuing authority</label>
                  <input
                    id="eaa-verify-authority"
                    type="text"
                    className="eaa-input"
                    value={claimedAuthority}
                    onChange={(e) => setClaimedAuthority(e.target.value)}
                    placeholder="e.g., IMD, NDMA, OSDMA, CWC"
                  />
                </div>

                <div className="eaa-field">
                  <label htmlFor="eaa-verify-jurisdiction">State / district / jurisdiction</label>
                  <input
                    id="eaa-verify-jurisdiction"
                    type="text"
                    className="eaa-input"
                    value={jurisdiction}
                    onChange={(e) => setJurisdiction(e.target.value)}
                    placeholder="e.g., IN-OD, IN-AS, Odisha, India"
                  />
                </div>

                <div className="eaa-field">
                  <label htmlFor="eaa-verify-channel">How did you receive this?</label>
                  <select
                    id="eaa-verify-channel"
                    className="eaa-select"
                    value={channel}
                    onChange={(e) => handleChannelChange(e.target.value)}
                  >
                    {SUBMISSION_CHANNELS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="eaa-field">
                  <label htmlFor="eaa-verify-issue-time">Claimed issue time (optional)</label>
                  <input
                    id="eaa-verify-issue-time"
                    type="text"
                    className="eaa-input"
                    value={claimedIssueTime}
                    onChange={(e) => setClaimedIssueTime(e.target.value)}
                    placeholder="2026-12-30T08:00:00+05:30 or YYYY-MM-DD"
                    aria-invalid={Boolean(verifyErrors.claimedIssueTime)}
                    aria-describedby={verifyErrors.claimedIssueTime ? 'eaa-verify-time-err' : undefined}
                  />
                  {verifyErrors.claimedIssueTime && (
                    <p id="eaa-verify-time-err" className="eaa-error-text" role="alert">
                      {verifyErrors.claimedIssueTime}
                    </p>
                  )}
                </div>
              </div>

              <label className="eaa-checkbox-row">
                <input
                  type="checkbox"
                  checked={screenshotOnly}
                  onChange={(e) => setScreenshotOnly(e.target.checked)}
                />
                <span>
                  I only have a forwarded screenshot (no official link verified directly)
                </span>
              </label>

              <div className="eaa-actions">
                <button type="submit" className="eaa-btn eaa-btn--primary">
                  Verify notice
                </button>
                <button
                  type="button"
                  className="eaa-btn"
                  onClick={() => {
                    setNoticeText('');
                    setClaimedAuthority('');
                    setSourceUrl('');
                    setJurisdiction('');
                    setChannel('whatsapp_forward');
                    setClaimedIssueTime('');
                    setScreenshotOnly(false);
                    setVerifyErrors({});
                    setVerifyResult(null);
                    setShowBrief(false);
                  }}
                >
                  Clear form
                </button>
              </div>
            </form>

            {verifyResult?.ok && (
              <section
                className={`eaa-verdict ${getVerdictTone(verifyResult.verdict)}`}
                aria-live="polite"
                aria-label="Verification result"
              >
                <div className="eaa-badges">
                  <span className="eaa-badge">
                    Verdict: {verifyResult.verdict.replace(/_/g, ' ')}
                  </span>
                  <span className="eaa-badge">
                    Uncertainty: {verifyResult.uncertaintyLevel}
                  </span>
                  {verifyResult.screenshotOnly && (
                    <span className="eaa-badge eaa-badge--warn">Screenshot safeguard active</span>
                  )}
                  {verifyResult.redactionApplied && (
                    <span className="eaa-badge eaa-badge--ok">
                      Redacted {verifyResult.redactionCount} sensitive item(s)
                    </span>
                  )}
                </div>

                <h3>{verifyResult.headline}</h3>
                <p>{verifyResult.explanation}</p>

                {verifyResult.urlAnalysis?.status !== 'none' && (
                  <p>
                    <strong>Inspected link (defanged): </strong>
                    <span className="eaa-defanged">{verifyResult.urlAnalysis.defangedUrl}</span>{' '}
                    <span
                      className={`eaa-badge ${
                        verifyResult.urlAnalysis.status === 'forged'
                          ? 'eaa-badge--forged'
                          : verifyResult.urlAnalysis.status === 'official'
                            ? 'eaa-badge--official'
                            : 'eaa-badge--warn'
                      }`}
                    >
                      {verifyResult.urlAnalysis.status}
                    </span>
                    <br />
                    <span className="eaa-help">{verifyResult.urlAnalysis.explanation}</span>
                  </p>
                )}

                {verifyResult.matchedAlert && (
                  <div className="eaa-card" style={{ marginTop: '0.75rem' }}>
                    <div className="eaa-badges">
                      <span className="eaa-badge eaa-badge--demo">
                        {verifyResult.matchedAlert.dataKind === 'illustrative_demo'
                          ? 'Illustrative demo'
                          : 'Official reference'}
                      </span>
                      <span className="eaa-badge">
                        Similarity {Math.round(verifyResult.matchConfidence * 100)}%
                      </span>
                      <span className="eaa-badge">
                        Rev v{verifyResult.matchedAlert.revisionNumber}
                      </span>
                    </div>
                    <h3>{verifyResult.matchedAlert.title}</h3>
                    <dl className="eaa-meta-list">
                      <div>
                        <dt>Issuing authority</dt>
                        <dd>{verifyResult.matchedAlert.issuingAuthority}</dd>
                      </div>
                      <div>
                        <dt>Jurisdiction</dt>
                        <dd>{verifyResult.matchedAlert.jurisdiction}</dd>
                      </div>
                      <div>
                        <dt>Issue time</dt>
                        <dd>
                          {verifyResult.matchedAlert.issueTimeFormatted?.valid
                            ? `${verifyResult.matchedAlert.issueTimeFormatted.ist} (${verifyResult.matchedAlert.issueTimeFormatted.utc})`
                            : verifyResult.matchedAlert.issueTimeFormatted?.raw}
                        </dd>
                      </div>
                      <div>
                        <dt>Expiry</dt>
                        <dd>
                          {verifyResult.matchedAlert.expiryTimeFormatted?.valid
                            ? `${verifyResult.matchedAlert.expiryTimeFormatted.ist} (${verifyResult.matchedAlert.expiryTimeFormatted.utc})`
                            : verifyResult.matchedAlert.expiryTimeFormatted?.raw ||
                              'No expiry published'}
                        </dd>
                      </div>
                      <div>
                        <dt>Last verified</dt>
                        <dd>{verifyResult.matchedAlert.lastVerifiedDate}</dd>
                      </div>
                      <div>
                        <dt>Official source URL</dt>
                        <dd>
                          {safeOfficialSourceUrl(verifyResult.matchedAlert.safeSourceUrl) ? (
                            <a
                              href={safeOfficialSourceUrl(verifyResult.matchedAlert.safeSourceUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {safeOfficialSourceUrl(verifyResult.matchedAlert.safeSourceUrl)}
                            </a>
                          ) : (
                            'Unavailable'
                          )}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}

                {verifyResult.latestRevision && (
                  <div className="eaa-banner eaa-banner--warn" style={{ marginTop: '0.75rem' }}>
                    <p className="eaa-banner-title">
                      Newer revision available: v{verifyResult.latestRevision.revisionNumber}
                    </p>
                    <p className="eaa-banner-body">
                      {verifyResult.latestRevision.title} —{' '}
                      {verifyResult.latestRevision.recommendedAction}
                    </p>
                  </div>
                )}

                {verifyResult.conflicts?.length > 0 && (
                  <div className="eaa-banner eaa-banner--warn" style={{ marginTop: '0.75rem' }}>
                    <p className="eaa-banner-title">Conflicting statements to compare</p>
                    {verifyResult.conflicts[0].alerts.map((item) => (
                      <p key={item.id} className="eaa-banner-body">
                        <strong>
                          {item.sourceShortName} ({item.authorityTier}, {item.severity}):
                        </strong>{' '}
                        {item.recommendedAction} — issued {item.issueTimeFormatted?.ist}
                      </p>
                    ))}
                  </div>
                )}

                {verifyResult.similarSuspiciousReports?.length > 0 && (
                  <p className="eaa-help" style={{ marginTop: '0.65rem' }}>
                    <strong>Related local suspicious report(s):</strong>{' '}
                    {verifyResult.similarSuspiciousReports
                      .map((entry) => `${entry.report.id} (${Math.round(entry.similarity * 100)}%)`)
                      .join(', ')}
                  </p>
                )}

                <ul className="eaa-next-steps">
                  {verifyResult.nextSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>

                <div className="eaa-actions eaa-no-print" style={{ marginTop: '0.85rem' }}>
                  <button
                    type="button"
                    className="eaa-btn eaa-btn--compact"
                    onClick={handleFlagFromVerdict}
                  >
                    Flag as suspicious message
                  </button>
                  <button
                    type="button"
                    className="eaa-btn eaa-btn--compact"
                    onClick={() => setShowBrief((prev) => !prev)}
                  >
                    {showBrief ? 'Hide plain-text brief' : 'View plain-text brief'}
                  </button>
                  <button
                    type="button"
                    className="eaa-btn eaa-btn--compact"
                    onClick={handleDownloadBrief}
                  >
                    Download brief (.txt)
                  </button>
                </div>

                {showBrief && briefText && <pre className="eaa-brief-pre">{briefText}</pre>}
              </section>
            )}
          </section>

          <section
            id="eaa-panel-alerts"
            role="tabpanel"
            aria-labelledby="eaa-tab-alerts"
            hidden={activeTab !== 'alerts'}
            className="eaa-panel"
          >
            <AlertBoardPanel datasetEval={datasetEval} />
          </section>

          <section
            id="eaa-panel-history"
            role="tabpanel"
            aria-labelledby="eaa-tab-history"
            hidden={activeTab !== 'history'}
            className="eaa-panel"
          >
            <HistoryPanel datasetEval={datasetEval} />
          </section>

          <section
            id="eaa-panel-report"
            role="tabpanel"
            aria-labelledby="eaa-tab-report"
            hidden={activeTab !== 'report'}
            className="eaa-panel"
          >
            <ReportPanel
              key={reportFormKey}
              reports={reports}
              referenceDate={datasetEval.referenceDate}
              prefill={reportPrefill}
              onSubmitReport={handleSubmitReport}
              onResetReports={handleResetReports}
              storageNotice={storageNotice}
            />
          </section>

          <section
            id="eaa-panel-sources"
            role="tabpanel"
            aria-labelledby="eaa-tab-sources"
            hidden={activeTab !== 'sources'}
            className="eaa-panel"
          >
            <SourcesPanel datasetEval={datasetEval} />
          </section>
        </>
      )}
    </main>
  );
}
