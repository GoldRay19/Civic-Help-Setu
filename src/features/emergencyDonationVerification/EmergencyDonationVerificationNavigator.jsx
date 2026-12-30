/**
 * @file EmergencyDonationVerificationNavigator.jsx
 * @description Emergency Donation and Relief Fund Legitimacy Verification Navigator (#8047).
 *
 * Independent civic-information guide:
 * - Reuses StandardPageHeader and AsyncStatePanel (Loading, Empty, Error/Retry).
 * - Displays source URL, jurisdiction, notification date, and last-verified date.
 * - Warns against forwarded payment requests and altered details.
 * - Provides offline lookalike-link analysis and changed-payment-details comparison.
 * - Never collects payment credentials, processes donations, or labels an organisation
 *   legitimate without authoritative evidence.
 * - Privacy-minimised, keyboard-accessible, responsive, low-bandwidth, no external assets.
 */

import { useMemo, useRef, useState } from 'react';
import {
  COMPARISON_BASELINES,
  FORWARDED_RED_FLAGS,
  IMPERSONATION_REPORTING_CHANNELS,
  INDEPENDENT_VERIFICATION_STEPS,
  NOTICE_STALE_DAYS,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  POLICY_STALE_DAYS,
  PORTAL_REFERENCE_DATE,
  RELIEF_FUND_CHANNELS,
} from './catalog.js';
import {
  analyzeUrlForLookalikes,
  assessForwardRisk,
  buildPrintableVerificationSheet,
  comparePaymentDetails,
  evaluateFreshness,
  extractFilterOptions,
  getSourceById,
  matchesFilters,
} from './engine.js';
import {
  detectCredentialRisk,
  detectSensitiveRedactions,
  safeOfficialUrl,
} from './privacy.js';
import { validateVerificationNote } from './schema.js';
import { clearLocalDraft, loadLocalDraft, saveLocalDraft } from './storage.js';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import './workspace.css';

const TABS = [
  { id: 'directory', label: 'Channels & Sources' },
  { id: 'lookalike', label: 'Lookalike Link Check' },
  { id: 'compare', label: 'Changed Details Check' },
  { id: 'reporting', label: 'Forwards & Reporting' },
  { id: 'prep', label: 'Local Prep Sheet' },
];

const STATUS_META = {
  source_referenced: {
    glyph: 'i',
    label: 'Official Source Referenced (Verify Directly)',
    className: 'edv-badge--source',
  },
  stale: {
    glyph: '⚠',
    label: 'Stale — Re-verify',
    className: 'edv-badge--stale',
  },
  conflicting: {
    glyph: '⚡',
    label: 'Conflicting Notices',
    className: 'edv-badge--conflicting',
  },
  incomplete: {
    glyph: '◷',
    label: 'Incomplete / No Authoritative Source',
    className: 'edv-badge--incomplete',
  },
  unavailable: {
    glyph: '✕',
    label: 'Source Unavailable',
    className: 'edv-badge--unavailable',
  },
  superseded: {
    glyph: '↺',
    label: 'Superseded — Outdated',
    className: 'edv-badge--superseded',
  },
};

const LOOKALIKE_SAMPLES = [
  { label: 'Listed official domain', url: 'https://pmnrf.gov.in' },
  { label: 'Subdomain spoof', url: 'https://pmnrf.gov.in.relief-help.example' },
  { label: 'Hyphen spoof', url: 'https://pmnrf-gov-in.example' },
  { label: 'Digit/typo spoof', url: 'https://pmrnf.gov.in' },
  { label: 'URL shortener', url: 'https://bit.ly/relief-demo' },
  { label: 'Insecure HTTP', url: 'http://ndma.gov.in' },
  { label: 'Punycode IDN', url: 'https://xn--pmrf-8qa.gov.in' },
];

const INITIAL_DRAFT = {
  institution: '',
  receivedUrl: '',
  notificationDate: '',
  paymentDetailLabel: '',
  arrivedViaForward: false,
  notes: '',
};

function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.incomplete;
  return (
    <span className={`edv-badge ${meta.className}`}>
      <span aria-hidden="true">{meta.glyph}</span>
      <span>{meta.label}</span>
    </span>
  );
}

function DataKindBadge({ dataKind }) {
  const isOfficial = dataKind === 'official_reference';
  return (
    <span className={`edv-kind ${isOfficial ? 'edv-kind--official' : 'edv-kind--demo'}`}>
      {isOfficial ? 'Official Reference' : 'Illustrative Sample Data'}
    </span>
  );
}

export default function EmergencyDonationVerificationNavigator() {
  const [activeTab, setActiveTab] = useState('directory');
  const [viewMode, setViewMode] = useState('ready'); // ready | loading | empty | error | unavailable
  const [retryCount, setRetryCount] = useState(0);

  // Directory filters
  const [stateFilter, setStateFilter] = useState('All States');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [includeDemo, setIncludeDemo] = useState(true);

  // Lookalike link checker
  const [urlInput, setUrlInput] = useState('');

  // Changed-details comparator
  const [baselineId, setBaselineId] = useState(COMPARISON_BASELINES[0].id);
  const [receivedInst, setReceivedInst] = useState('');
  const [receivedRefLabel, setReceivedRefLabel] = useState('');
  const [receivedDate, setReceivedDate] = useState('');
  const [receivedSourceUrl, setReceivedSourceUrl] = useState('');
  const [receivedViaForward, setReceivedViaForward] = useState(true);

  // Forwarded-request red-flag checklist
  const [checkedFlags, setCheckedFlags] = useState([]);

  // Local-only prep sheet draft
  const [draft, setDraft] = useState(() => {
    const stored = loadLocalDraft();
    return stored ? { ...INITIAL_DRAFT, ...stored } : INITIAL_DRAFT;
  });
  const [saveMessage, setSaveMessage] = useState('');
  const [validationState, setValidationState] = useState({ valid: true, errors: {}, warnings: [] });

  const tabRefs = useRef([]);

  const filterOptions = useMemo(() => extractFilterOptions(RELIEF_FUND_CHANNELS), []);

  const filteredChannels = useMemo(
    () =>
      RELIEF_FUND_CHANNELS.filter((record) =>
        matchesFilters(record, {
          state: stateFilter,
          status: statusFilter,
          search: searchQuery,
          includeDemo,
        }),
      ),
    [stateFilter, statusFilter, searchQuery, includeDemo],
  );

  const lookalikeResult = useMemo(() => analyzeUrlForLookalikes(urlInput), [urlInput]);

  const selectedBaseline = useMemo(
    () => COMPARISON_BASELINES.find((b) => b.id === baselineId) || COMPARISON_BASELINES[0],
    [baselineId],
  );

  const comparisonResult = useMemo(
    () =>
      comparePaymentDetails(selectedBaseline, {
        institution: receivedInst,
        referenceLabel: receivedRefLabel,
        notificationDate: receivedDate,
        sourceUrl: receivedSourceUrl,
        arrivedViaForward: receivedViaForward,
      }),
    [selectedBaseline, receivedInst, receivedRefLabel, receivedDate, receivedSourceUrl, receivedViaForward],
  );

  const receivedCredentialWarning = useMemo(
    () => detectCredentialRisk(`${receivedInst} ${receivedRefLabel} ${receivedSourceUrl}`),
    [receivedInst, receivedRefLabel, receivedSourceUrl],
  );

  const forwardRisk = useMemo(
    () => assessForwardRisk(checkedFlags, FORWARDED_RED_FLAGS),
    [checkedFlags],
  );

  const notesRedaction = useMemo(() => detectSensitiveRedactions(draft.notes), [draft.notes]);
  const draftCredentialRisk = useMemo(
    () => detectCredentialRisk(`${draft.institution} ${draft.paymentDetailLabel} ${draft.notes}`),
    [draft.institution, draft.paymentDetailLabel, draft.notes],
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableVerificationSheet({
        institution: draft.institution,
        receivedUrl: safeOfficialUrl(draft.receivedUrl),
        notificationDate: draft.notificationDate,
        paymentDetailLabel: draft.paymentDetailLabel,
        notes: notesRedaction.redacted,
        arrivedViaForward: draft.arrivedViaForward,
        referenceDate: PORTAL_REFERENCE_DATE,
      }),
    [draft, notesRedaction.redacted],
  );

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function resetFilters() {
    setStateFilter('All States');
    setStatusFilter('all');
    setSearchQuery('');
    setIncludeDemo(true);
    setViewMode('ready');
  }

  function toggleFlag(flagId) {
    setCheckedFlags((prev) =>
      prev.includes(flagId) ? prev.filter((id) => id !== flagId) : [...prev, flagId],
    );
  }

  function handleSaveDraft(event) {
    event.preventDefault();
    const check = validateVerificationNote(draft);
    setValidationState(check);
    if (!check.valid) {
      setSaveMessage('');
      return;
    }
    const saved = saveLocalDraft(draft);
    setDraft((prev) => ({
      ...prev,
      institution: saved.institution,
      receivedUrl: saved.receivedUrl,
      paymentDetailLabel: saved.paymentDetailLabel,
      notes: saved.notes,
    }));
    setSaveMessage('Saved locally in this browser only after privacy redaction. Nothing was sent to any server.');
  }

  function handleClearDraft() {
    clearLocalDraft();
    setDraft(INITIAL_DRAFT);
    setValidationState({ valid: true, errors: {}, warnings: [] });
    setSaveMessage('Local draft cleared.');
  }

  function handleRetry() {
    setRetryCount((count) => count + 1);
    setViewMode('ready');
  }

  return (
    <div className="edv-workspace">
      <a className="edv-skip-link" href="#edv-main-content">
        Skip to verification tools
      </a>

      <StandardPageHeader
        eyebrow="Disaster Preparedness & Fraud Safety"
        badgeText="Independent Public Guide"
        badgeType="accent"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Emergency Donation Verification' },
        ]}
        title="Emergency Donation and Relief Fund Legitimacy Verification Navigator"
        subtitle="Verify government relief funds and recognised donation channels directly from official sources before contributing. Inspect lookalike links, spot changed payment details, and learn how to report suspected impersonation."
      >
        <div className="edv-toolbar edv-no-print" role="group" aria-label="View state preview">
          <span className="edv-muted">View state:</span>
          {['ready', 'loading', 'empty', 'error', 'unavailable'].map((mode) => (
            <button
              key={mode}
              type="button"
              className={`edv-btn edv-btn--small${viewMode === mode ? ' edv-btn--primary' : ''}`}
              onClick={() => setViewMode(mode)}
            >
              {mode === 'ready'
                ? 'Normal'
                : mode === 'unavailable'
                  ? 'Unavailable Source'
                  : mode.charAt(0).toUpperCase() + mode.slice(1)}
            </button>
          ))}
        </div>
      </StandardPageHeader>

      <div className="edv-banner edv-banner--warning" role="note">
        <strong>Independent Civic Information — Never Share Payment Credentials:</strong>{' '}
        Civic Help Setu is an independent civic-information platform. It does{' '}
        <strong>not</strong> collect payment credentials (OTP, UPI PIN, CVV, card number, or
        passwords), does <strong>not</strong> accept or process donations, and{' '}
        <strong>never</strong> labels an organisation legitimate without authoritative evidence.
        Do not transfer funds based solely on forwarded WhatsApp, SMS, or social media requests.
        Documented reference checks are dated <strong>2026-12-27</strong> (reference clock:{' '}
        <strong>{PORTAL_REFERENCE_DATE}</strong>) and are not live automated checks.
      </div>

      <nav className="edv-tabs edv-no-print" role="tablist" aria-label="Verification navigator sections">
        {TABS.map((tab, index) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`edv-tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls={`edv-panel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              className={`edv-tab${isActive ? ' edv-tab--active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      <main id="edv-main-content">
        {activeTab === 'directory' && (
          <section
            id="edv-panel-directory"
            role="tabpanel"
            aria-labelledby="edv-tab-directory"
            className="edv-panel"
          >
            <div className="edv-filters edv-no-print">
              <div className="edv-filters__grid">
                <label className="edv-field" htmlFor="edv-state-filter">
                  Jurisdiction / State
                  <select
                    id="edv-state-filter"
                    className="edv-select"
                    value={stateFilter}
                    onChange={(e) => setStateFilter(e.target.value)}
                  >
                    <option value="All States">All States</option>
                    {filterOptions.states.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="edv-field" htmlFor="edv-status-filter">
                  Verification Status
                  <select
                    id="edv-status-filter"
                    className="edv-select"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All Statuses</option>
                    {Object.entries(STATUS_META).map(([value, meta]) => (
                      <option key={value} value={value}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="edv-field" htmlFor="edv-search-filter">
                  Search Institution or Portal
                  <input
                    id="edv-search-filter"
                    type="search"
                    className="edv-input"
                    placeholder="e.g. PMNRF, Red Cross, Kerala"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </label>
              </div>

              <div className="edv-filters__actions">
                <label className="edv-checkbox">
                  <input
                    type="checkbox"
                    checked={includeDemo}
                    onChange={(e) => setIncludeDemo(e.target.checked)}
                  />
                  <span>Include illustrative sample scenarios (stale, conflicting, incomplete, unavailable, superseded)</span>
                </label>

                <button type="button" className="edv-btn edv-btn--small" onClick={resetFilters}>
                  Reset Filters
                </button>
              </div>
            </div>

            {viewMode === 'loading' && (
              <LoadingState
                title="Loading relief fund references"
                message="Preparing official portal metadata and documented verification timestamps..."
              />
            )}

            {viewMode === 'error' && (
              <ErrorState
                title="Unable to refresh verification directory"
                message="A temporary display error interrupted loading. You can still type official portals (such as pmnrf.gov.in or ndma.gov.in) directly in your browser."
                errorCode="EDV_FEED_ERROR"
                onRetry={handleRetry}
                retryCount={retryCount}
                fallbackContent={
                  <p className="edv-muted">
                    Direct official reporting link:{' '}
                    <a
                      className="edv-link"
                      href="https://cybercrime.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      https://cybercrime.gov.in
                    </a>
                  </p>
                }
              />
            )}

            {viewMode === 'unavailable' && (
              <div className="edv-banner edv-banner--danger" role="alert">
                <strong>Official Source Currently Unavailable:</strong> When an authoritative
                government portal cannot be reached, do not rely on cached screenshots, old PDFs,
                or forwarded chat messages to transfer funds. Wait and verify directly once the
                official portal loads cleanly over HTTPS.
              </div>
            )}

            {viewMode === 'empty' && (
              <EmptyState
                title="No relief fund records available"
                message="No entries are shown in this preview state. Reset the view to inspect documented official portal references."
                actionLabel="Show documented references"
                onAction={resetFilters}
              />
            )}

            {viewMode === 'ready' && filteredChannels.length === 0 && (
              <EmptyState
                title="No matching channels found"
                message="Try broadening your search text or selecting All States / All Statuses."
                actionLabel="Reset filters"
                onAction={resetFilters}
              />
            )}

            {viewMode === 'ready' && filteredChannels.length > 0 && (
              <div className="edv-grid">
                {filteredChannels.map((record) => {
                  const source = getSourceById(OFFICIAL_SOURCES, record.sourceId);
                  const safeUrl = safeOfficialUrl(record.sourceUrl);
                  const freshness = evaluateFreshness(record.lastVerifiedAt, {
                    referenceDate: PORTAL_REFERENCE_DATE,
                    staleAfterDays: NOTICE_STALE_DAYS,
                  });

                  return (
                    <article key={record.id} className="edv-card">
                      <div className="edv-card__header">
                        <h3>{record.institution}</h3>
                      </div>

                      <div className="edv-badge-row">
                        <StatusBadge status={record.verificationStatus} />
                        <DataKindBadge dataKind={record.dataKind} />
                      </div>

                      <p>
                        <strong>Jurisdiction:</strong> {record.jurisdiction}
                      </p>
                      <p>
                        <strong>Published payment details:</strong>{' '}
                        {record.publishedPaymentDetails}
                      </p>
                      <p className="edv-muted">
                        <strong>Uncertainty note:</strong> {record.uncertaintyNote}
                      </p>

                      {record.supersededById && (
                        <p className="edv-muted">
                          <strong>Replaced by:</strong> {record.supersededById} — rely on the
                          current authoritative portal reference instead.
                        </p>
                      )}

                      <div className="edv-meta">
                        <span>
                          <strong>Notification date:</strong>{' '}
                          {record.notificationDate || 'Missing — unverified'}
                        </span>
                        <span>
                          <strong>Last verified:</strong>{' '}
                          {record.lastVerifiedAt || 'Not verified'} ({freshness.label})
                        </span>
                        <span>
                          <strong>Source URL:</strong>{' '}
                          {safeUrl ? (
                            <a
                              className="edv-link"
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {safeUrl}
                            </a>
                          ) : (
                            <span>Missing — do not assume legitimacy</span>
                          )}
                        </span>
                        {source && (
                          <span className="edv-muted">
                            Issuing authority: {source.issuingAuthority}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'lookalike' && (
          <section
            id="edv-panel-lookalike"
            role="tabpanel"
            aria-labelledby="edv-tab-lookalike"
            className="edv-panel"
          >
            <div className="edv-card">
              <h3>Lookalike Link &amp; Spoofed Domain Checker (Offline)</h3>
              <p className="edv-muted">
                Paste a link from a message, poster, or email without clicking it. This offline
                check tests for non-HTTPS schemes, embedded &ldquo;@&rdquo; tricks, punycode/IDN
                lookalikes, shortened URLs, extra hyphens, subdomains, digit swaps, and spelling
                distance against documented official portals.
              </p>

              <label className="edv-field" htmlFor="edv-lookalike-input">
                Web address to inspect (never clicked or sent anywhere)
                <input
                  id="edv-lookalike-input"
                  type="text"
                  className="edv-input"
                  placeholder="Paste URL here, e.g. https://pmnrf-gov-in.example"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                />
              </label>

              <div className="edv-chip-row edv-no-print" aria-label="Example links to test">
                {LOOKALIKE_SAMPLES.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    className="edv-btn edv-btn--small"
                    onClick={() => setUrlInput(sample.url)}
                  >
                    Test: {sample.label}
                  </button>
                ))}
              </div>

              <div
                className={`edv-banner ${
                  lookalikeResult.verdict === 'suspicious_lookalike' ||
                  lookalikeResult.verdict === 'invalid'
                    ? 'edv-banner--danger'
                    : lookalikeResult.verdict === 'matches_listed_domain'
                      ? 'edv-banner--ok'
                      : 'edv-banner--info'
                }`}
                role="status"
                aria-live="polite"
              >
                <p>
                  <strong>Result: {lookalikeResult.label}</strong>
                </p>
                {lookalikeResult.hostname && (
                  <p>
                    <strong>Parsed host:</strong> <code>{lookalikeResult.hostname}</code>
                  </p>
                )}
                <p>{lookalikeResult.recommendation}</p>
                {lookalikeResult.findings.length > 0 && (
                  <ul className="edv-list">
                    {lookalikeResult.findings.map((finding, idx) => (
                      <li key={`${finding.code}-${idx}`}>
                        <strong>[{finding.severity.toUpperCase()}]</strong> {finding.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'compare' && (
          <section
            id="edv-panel-compare"
            role="tabpanel"
            aria-labelledby="edv-tab-compare"
            className="edv-panel"
          >
            <div className="edv-card">
              <h3>Changed Payment Details &amp; Notice Comparator</h3>
              <p className="edv-muted">
                Compare an appeal you received against a reference snapshot to spot changed
                institution names, altered payment labels, older or newer notification dates,
                missing source URLs, and forwarded-message warnings.{' '}
                <strong>Never paste real OTPs, UPI PINs, CVVs, card numbers, or passwords.</strong>
              </p>

              <div className="edv-form">
                <label className="edv-field" htmlFor="edv-baseline-select">
                  Reference Baseline
                  <select
                    id="edv-baseline-select"
                    className="edv-select"
                    value={baselineId}
                    onChange={(e) => setBaselineId(e.target.value)}
                  >
                    {COMPARISON_BASELINES.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label} ({b.notificationDate})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="edv-filters__grid">
                  <label className="edv-field" htmlFor="edv-recv-inst">
                    Received Institution / Fund Name
                    <input
                      id="edv-recv-inst"
                      type="text"
                      className="edv-input"
                      placeholder={selectedBaseline.institution}
                      value={receivedInst}
                      onChange={(e) => setReceivedInst(e.target.value)}
                    />
                  </label>

                  <label className="edv-field" htmlFor="edv-recv-ref">
                    Published Payment Label / Reference (non-secret)
                    <input
                      id="edv-recv-ref"
                      type="text"
                      className="edv-input"
                      placeholder="e.g. CHECK-DIRECTLY-ON-PMNRF-GOV-IN"
                      value={receivedRefLabel}
                      onChange={(e) => setReceivedRefLabel(e.target.value)}
                    />
                  </label>

                  <label className="edv-field" htmlFor="edv-recv-date">
                    Notification Date (YYYY-MM-DD)
                    <input
                      id="edv-recv-date"
                      type="text"
                      className="edv-input"
                      placeholder="2026-12-27"
                      value={receivedDate}
                      onChange={(e) => setReceivedDate(e.target.value)}
                    />
                  </label>

                  <label className="edv-field" htmlFor="edv-recv-url">
                    Source URL Cited in Appeal
                    <input
                      id="edv-recv-url"
                      type="text"
                      className="edv-input"
                      placeholder="https://pmnrf.gov.in"
                      value={receivedSourceUrl}
                      onChange={(e) => setReceivedSourceUrl(e.target.value)}
                    />
                  </label>
                </div>

                <label className="edv-checkbox">
                  <input
                    type="checkbox"
                    checked={receivedViaForward}
                    onChange={(e) => setReceivedViaForward(e.target.checked)}
                  />
                  <span>This request arrived via WhatsApp, SMS, email forward, or social media post</span>
                </label>

                {receivedCredentialWarning.hasCredentialRisk && (
                  <div className="edv-banner edv-banner--danger" role="alert">
                    <strong>Sensitive credential detected — clear immediately:</strong> Detected{' '}
                    {receivedCredentialWarning.matchedTypes.join(', ')}. Never enter real bank
                    account numbers, card numbers, OTPs, PINs, or passwords.
                  </div>
                )}

                <div
                  className={`edv-banner ${
                    comparisonResult.status === 'mismatch_high_risk'
                      ? 'edv-banner--danger'
                      : comparisonResult.status === 'incomplete_unverified'
                        ? 'edv-banner--warning'
                        : 'edv-banner--info'
                  }`}
                  role="status"
                  aria-live="polite"
                >
                  <p>
                    <strong>{comparisonResult.headline}</strong>
                  </p>
                  {comparisonResult.issues.length > 0 && (
                    <ul className="edv-list">
                      {comparisonResult.issues.map((issue) => (
                        <li key={issue.code}>
                          <strong>[{issue.severity.toUpperCase()}]</strong> {issue.message}
                        </li>
                      ))}
                    </ul>
                  )}
                  {comparisonResult.matches.length > 0 && (
                    <ul className="edv-list">
                      {comparisonResult.matches.map((item) => (
                        <li key={item}>✓ {item}</li>
                      ))}
                    </ul>
                  )}
                  <p className="edv-muted">{comparisonResult.neverCertified}</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'reporting' && (
          <section
            id="edv-panel-reporting"
            role="tabpanel"
            aria-labelledby="edv-tab-reporting"
            className="edv-panel"
          >
            <div className="edv-card">
              <h3>Forwarded Payment Request Red-Flag Checklist</h3>
              <p className="edv-muted">
                Check any signs that match a message or poster you received. Do not pay while
                uncertainty remains.
              </p>

              <div className="edv-checklist">
                {FORWARDED_RED_FLAGS.map((flag) => (
                  <label key={flag.id} className="edv-checkbox">
                    <input
                      type="checkbox"
                      checked={checkedFlags.includes(flag.id)}
                      onChange={() => toggleFlag(flag.id)}
                    />
                    <span>
                      <strong>{flag.title}</strong> ({flag.severity.toUpperCase()}):{' '}
                      <span className="edv-muted">{flag.guidance}</span>
                    </span>
                  </label>
                ))}
              </div>

              <div
                className={`edv-banner ${
                  forwardRisk.level === 'high'
                    ? 'edv-banner--danger'
                    : forwardRisk.level === 'medium'
                      ? 'edv-banner--warning'
                      : 'edv-banner--info'
                }`}
                role="status"
                aria-live="polite"
              >
                <strong>
                  Risk summary ({forwardRisk.count} flag{forwardRisk.count === 1 ? '' : 's'}{' '}
                  selected):
                </strong>{' '}
                {forwardRisk.guidance}
              </div>
            </div>

            <div className="edv-grid">
              <article className="edv-card">
                <h3>5-Step Independent Verification Guide</h3>
                <ol className="edv-steps">
                  {INDEPENDENT_VERIFICATION_STEPS.map((item) => (
                    <li key={item.step}>
                      <strong>{item.title}:</strong> {item.detail}
                    </li>
                  ))}
                </ol>
              </article>

              <article className="edv-card">
                <h3>Suspected-Impersonation Reporting Channels</h3>
                <p className="edv-muted">
                  Official channels documented in this repository. No unverified phone numbers or
                  response timelines are listed here.
                </p>
                <div className="edv-checklist">
                  {IMPERSONATION_REPORTING_CHANNELS.map((channel) => (
                    <div key={channel.id} className="edv-meta">
                      <strong>{channel.title}</strong>
                      <span>Jurisdiction: {channel.jurisdiction}</span>
                      <span>When to use: {channel.whenToUse}</span>
                      <span>
                        Official portal:{' '}
                        <a
                          className="edv-link"
                          href={safeOfficialUrl(channel.sourceUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {safeOfficialUrl(channel.sourceUrl)}
                        </a>{' '}
                        (last verified: {channel.lastVerifiedAt})
                      </span>
                      <span className="edv-muted">{channel.note}</span>
                    </div>
                  ))}
                </div>
              </article>
            </div>
          </section>
        )}

        {activeTab === 'prep' && (
          <section
            id="edv-panel-prep"
            role="tabpanel"
            aria-labelledby="edv-tab-prep"
            className="edv-panel"
          >
            <div className="edv-card">
              <h3>Local Verification &amp; Reporting Prep Sheet (Stored in Browser Only)</h3>
              <p className="edv-muted">
                Optionally prepare non-sensitive notes before reporting a suspected fake appeal on{' '}
                <a
                  className="edv-link"
                  href="https://cybercrime.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  https://cybercrime.gov.in
                </a>
                . Personal identifiers, UPI handles, IFSC codes, account/card numbers, and OTPs are
                redacted or blocked before saving. Nothing leaves your browser.
              </p>

              <form className="edv-form" onSubmit={handleSaveDraft} noValidate>
                <div className="edv-filters__grid">
                  <label className="edv-field" htmlFor="edv-draft-inst">
                    Institution / Fund Name *
                    <input
                      id="edv-draft-inst"
                      type="text"
                      className="edv-input"
                      value={draft.institution}
                      onChange={(e) => setDraft((prev) => ({ ...prev, institution: e.target.value }))}
                    />
                    {validationState.errors.institution && (
                      <span className="edv-field-error">{validationState.errors.institution}</span>
                    )}
                  </label>

                  <label className="edv-field" htmlFor="edv-draft-url">
                    Received / Source URL (query params stripped)
                    <input
                      id="edv-draft-url"
                      type="text"
                      className="edv-input"
                      placeholder="https://example.org"
                      value={draft.receivedUrl}
                      onChange={(e) => setDraft((prev) => ({ ...prev, receivedUrl: e.target.value }))}
                    />
                    {validationState.errors.receivedUrl && (
                      <span className="edv-field-error">{validationState.errors.receivedUrl}</span>
                    )}
                  </label>

                  <label className="edv-field" htmlFor="edv-draft-date">
                    Notification Date (YYYY-MM-DD)
                    <input
                      id="edv-draft-date"
                      type="text"
                      className="edv-input"
                      placeholder="2026-12-27"
                      value={draft.notificationDate}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, notificationDate: e.target.value }))
                      }
                    />
                    {validationState.errors.notificationDate && (
                      <span className="edv-field-error">
                        {validationState.errors.notificationDate}
                      </span>
                    )}
                  </label>

                  <label className="edv-field" htmlFor="edv-draft-ref">
                    Published Payment Label (masked on save)
                    <input
                      id="edv-draft-ref"
                      type="text"
                      className="edv-input"
                      placeholder="Non-secret label only"
                      value={draft.paymentDetailLabel}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, paymentDetailLabel: e.target.value }))
                      }
                    />
                  </label>
                </div>

                <label className="edv-field" htmlFor="edv-draft-notes">
                  Non-sensitive observation notes (auto-redacted)
                  <textarea
                    id="edv-draft-notes"
                    className="edv-textarea"
                    placeholder="Where the message appeared, what looked different, and whether details changed."
                    value={draft.notes}
                    onChange={(e) => setDraft((prev) => ({ ...prev, notes: e.target.value }))}
                  />
                </label>

                <label className="edv-checkbox">
                  <input
                    type="checkbox"
                    checked={draft.arrivedViaForward}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, arrivedViaForward: e.target.checked }))
                    }
                  />
                  <span>Arrived as a forwarded message or unsolicited poster</span>
                </label>

                {(draftCredentialRisk.hasCredentialRisk || validationState.errors.credentials) && (
                  <div className="edv-banner edv-banner--danger" role="alert">
                    {validationState.errors.credentials ||
                      `Remove sensitive payment credentials before saving (${draftCredentialRisk.matchedTypes.join(', ')}).`}
                  </div>
                )}

                {notesRedaction.changed && (
                  <div className="edv-banner edv-banner--warning" role="status">
                    Privacy protection active: personal data or payment identifiers in your notes
                    will be masked before storage and printing.
                  </div>
                )}

                {validationState.warnings.length > 0 && (
                  <div className="edv-banner edv-banner--info" role="status">
                    <ul className="edv-list">
                      {validationState.warnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {saveMessage && (
                  <div className="edv-banner edv-banner--ok" role="status">
                    {saveMessage}
                  </div>
                )}

                <div className="edv-chip-row edv-no-print">
                  <button type="submit" className="edv-btn edv-btn--primary">
                    Save Redacted Local Draft
                  </button>
                  <button type="button" className="edv-btn" onClick={() => window.print()}>
                    Print Prep Sheet
                  </button>
                  <button type="button" className="edv-btn" onClick={handleClearDraft}>
                    Clear Local Draft
                  </button>
                </div>
              </form>

              <h3>Printable Redacted Preview</h3>
              <pre className="edv-pre">{printableSummary}</pre>
            </div>

            <div className="edv-card">
              <h3>Plain-Language Glossary</h3>
              <ul className="edv-list">
                {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
                  <li key={item.term}>
                    <strong>{item.term}:</strong> {item.definition}
                  </li>
                ))}
              </ul>
            </div>

            <div className="edv-card">
              <h3>Authoritative Sources &amp; Freshness Register</h3>
              <p className="edv-muted">
                Active notices are marked stale after {NOTICE_STALE_DAYS} days; archived policy
                references after {POLICY_STALE_DAYS} days.
              </p>
              <div className="edv-table-wrap">
                <table className="edv-table">
                  <thead>
                    <tr>
                      <th scope="col">Source &amp; Authority</th>
                      <th scope="col">Jurisdiction</th>
                      <th scope="col">Source URL</th>
                      <th scope="col">Last Verified</th>
                      <th scope="col">Freshness</th>
                    </tr>
                  </thead>
                  <tbody>
                    {OFFICIAL_SOURCES.map((source) => {
                      const freshness = evaluateFreshness(source.lastVerifiedAt, {
                        referenceDate: PORTAL_REFERENCE_DATE,
                        policyMode: source.id === 'src-archived-circular',
                      });
                      const safeUrl = safeOfficialUrl(source.sourceUrl);
                      return (
                        <tr key={source.id}>
                          <td>
                            <strong>{source.title}</strong>
                            <div className="edv-muted">{source.issuingAuthority}</div>
                          </td>
                          <td>{source.jurisdictionLabel}</td>
                          <td>
                            <a
                              className="edv-link"
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {safeUrl}
                            </a>
                          </td>
                          <td>{source.lastVerifiedAt}</td>
                          <td>{freshness.label}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
