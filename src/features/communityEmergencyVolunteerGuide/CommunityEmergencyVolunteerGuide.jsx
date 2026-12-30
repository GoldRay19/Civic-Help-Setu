import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  ACCESSIBILITY_GUIDANCE,
  DOCUMENT_PREP_CHECKLIST,
  GUIDE_META,
  OFFICIAL_SOURCES,
  RECOGNITION_TIERS,
  ROLE_AREAS,
  ROLE_BOUNDARIES,
  SAFEGUARDING_REQUIREMENTS,
  VOLUNTEER_PROGRAMMES,
} from './catalog.js';
import {
  assessCredentialClaim,
  buildCatalogHealthSummary,
  buildPreparationBrief,
  evaluateFreshness,
  evaluateProgrammeStatus,
  filterProgrammes,
  redactPrepNotes,
} from './engine.js';
import './workspace.css';

const TABS = [
  { id: 'programmes', label: 'Programmes' },
  { id: 'verify', label: 'Verify a Claim' },
  { id: 'boundaries', label: 'Boundaries & Safeguarding' },
  { id: 'documents', label: 'Document Prep' },
  { id: 'sources', label: 'Official Sources' },
];

const DEFAULT_FILTERS = {
  query: '',
  tier: 'all',
  roleArea: 'all',
  includeNonActive: false,
};

const DEFAULT_CLAIM = {
  programmeName: '',
  sourceUrl: '',
  expiryDate: '',
  askedForOtpOrIdOnChat: false,
  askedForUnofficialFee: false,
  claimsEnforcementPowers: false,
};

function badgeClass(displayStatus) {
  if (displayStatus === 'active_verified') return 'cevg-badge cevg-badge--verified';
  if (displayStatus === 'active_stale') return 'cevg-badge cevg-badge--warning';
  if (displayStatus === 'expired' || displayStatus === 'unverified' || displayStatus === 'unsupported') {
    return 'cevg-badge cevg-badge--danger';
  }
  return 'cevg-badge cevg-badge--neutral';
}

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function CommunityEmergencyVolunteerGuide({
  programmes = VOLUNTEER_PROGRAMMES,
  sources = OFFICIAL_SOURCES,
  referenceDate = GUIDE_META.referenceDate,
  initialFeedMode = 'ready',
}) {
  const [activeTab, setActiveTab] = useState('programmes');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [feedMode, setFeedMode] = useState(initialFeedMode); // ready | loading | error | unavailable
  const [retryCount, setRetryCount] = useState(0);
  const [claim, setClaim] = useState(DEFAULT_CLAIM);
  const [checkedDocs, setCheckedDocs] = useState([]);
  const [prepNotes, setPrepNotes] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );
  const tabRefs = useRef({});

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const sourceMap = useMemo(
    () => new Map(sources.map((source) => [source.id, source])),
    [sources],
  );

  const health = useMemo(
    () => buildCatalogHealthSummary(programmes, sources, referenceDate),
    [programmes, sources, referenceDate],
  );

  const filteredProgrammes = useMemo(
    () => filterProgrammes(programmes, filters, sourceMap, referenceDate),
    [programmes, filters, sourceMap, referenceDate],
  );

  const claimAssessment = useMemo(
    () => assessCredentialClaim(claim, programmes, sourceMap, referenceDate),
    [claim, programmes, sourceMap, referenceDate],
  );

  const redactedPreview = useMemo(() => redactPrepNotes(prepNotes), [prepNotes]);

  const preparationBrief = useMemo(
    () =>
      buildPreparationBrief({
        checklistItems: DOCUMENT_PREP_CHECKLIST,
        checkedIds: checkedDocs,
        notes: prepNotes,
        programmes,
        sourceMap,
        referenceDate,
      }),
    [checkedDocs, prepNotes, programmes, sourceMap, referenceDate],
  );

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === -1) return;
    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  }

  function handleRetry() {
    setRetryCount((count) => count + 1);
    setFeedMode('ready');
    setStatusMessage('Reloaded bundled official reference guidance.');
  }

  function resetFilters() {
    setFilters(DEFAULT_FILTERS);
    setStatusMessage('Programme filters reset.');
  }

  function toggleDoc(id) {
    setCheckedDocs((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(preparationBrief);
      setStatusMessage('Privacy-safe preparation brief copied (sensitive values redacted).');
    } catch {
      setStatusMessage('Clipboard unavailable. Use Download brief (.txt) instead.');
    }
  }

  function applyClaimPreset(preset) {
    if (preset === 'active') {
      setClaim({
        ...DEFAULT_CLAIM,
        programmeName: 'Aapda Mitra',
        sourceUrl: 'https://aapdamitra.ndma.gov.in/',
      });
    } else if (preset === 'expired') {
      setClaim({
        ...DEFAULT_CLAIM,
        programmeName: 'Illustrative Example: Expired 2023–2024 Preparedness Cohort Certificate',
        expiryDate: '2024-03-31',
      });
    } else if (preset === 'unsupported') {
      setClaim({
        ...DEFAULT_CLAIM,
        programmeName: 'Ward Rapid Rescue Squad Pass',
        sourceUrl: 'https://example-unverified-group.org/join',
      });
    } else if (preset === 'scam') {
      setClaim({
        ...DEFAULT_CLAIM,
        programmeName: 'Fast-Track Responder Card',
        askedForOtpOrIdOnChat: true,
        askedForUnofficialFee: true,
      });
    }
  }

  const hasStaleOrUnavailable = health.staleSources > 0 || health.activeStale > 0;
  const unavailableSources = sources.filter((source) => source.availabilityStatus === 'unavailable');

  return (
    <div className="cevg-root">
      <div className="cevg-container">
        <StandardPageHeader
          eyebrow="Emergency Preparedness · Volunteer Guidance"
          badgeText={`Last checked: ${referenceDate}`}
          badgeType="accent"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Guides', to: '/nsoc26-guides' },
            { label: GUIDE_META.shortTitle },
          ]}
          title={GUIDE_META.title}
          subtitle={GUIDE_META.summary}
        />

        <div className="cevg-callout cevg-callout--info" role="note">
          <strong>Important boundary:</strong> {GUIDE_META.disclaimer}
        </div>

        {!isOnline && (
          <div className="cevg-callout cevg-callout--warning" role="alert">
            <strong>Offline mode:</strong> External official portals cannot be reached right now.
            Bundled guidance stays available, but live intake status is unconfirmed until you reconnect.
          </div>
        )}

        {hasStaleOrUnavailable && (
          <div className="cevg-callout cevg-callout--warning" role="note">
            <strong>Stale-data notice:</strong> {health.staleSources} source record(s) exceed the{' '}
            {GUIDE_META.staleThresholdDays}-day review threshold and {health.unavailableSources}{' '}
            illustrative source feed(s) are marked unavailable. Re-verify directly on the official portal
            before relying on time-sensitive details.
          </div>
        )}

        <section className="cevg-summary-grid" aria-label="Catalogue status summary">
          <div className="cevg-stat">
            <span className="cevg-stat__value">{health.activeRecognised}</span>
            <span className="cevg-stat__label">Recognised pathways</span>
          </div>
          <div className="cevg-stat">
            <span className="cevg-stat__value">{health.expired}</span>
            <span className="cevg-stat__label">Expired example(s)</span>
          </div>
          <div className="cevg-stat">
            <span className="cevg-stat__value">{health.unverified + health.unsupported}</span>
            <span className="cevg-stat__label">Unverified / unsupported</span>
          </div>
          <div className="cevg-stat">
            <span className="cevg-stat__value">{health.totalSources}</span>
            <span className="cevg-stat__label">Registered source entries</span>
          </div>
        </section>

        <div className="cevg-tablist" role="tablist" aria-label="Emergency volunteer guide sections">
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[tab.id] = node;
              }}
              id={`cevg-tab-${tab.id}`}
              type="button"
              role="tab"
              className="cevg-tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`cevg-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'programmes' && (
          <section
            id="cevg-panel-programmes"
            role="tabpanel"
            aria-labelledby="cevg-tab-programmes"
            className="cevg-panel"
          >
            <h2>Recognised volunteer programmes</h2>
            <p className="cevg-muted">
              Only government programmes and authorised relief organisations with allowlisted HTTPS
              sources are marked as recognised pathways. Unverified groups and expired examples are
              hidden by default and never labelled as approved responders.
            </p>

            <div className="cevg-controls">
              <label className="cevg-field" htmlFor="cevg-search">
                Search programmes or authorities
                <input
                  id="cevg-search"
                  type="search"
                  value={filters.query}
                  onChange={(event) =>
                    setFilters((prev) => ({ ...prev, query: event.target.value }))
                  }
                  placeholder="e.g., Aapda Mitra, Red Cross, Civil Defence"
                />
              </label>

              <label className="cevg-field" htmlFor="cevg-tier">
                Recognition tier
                <select
                  id="cevg-tier"
                  value={filters.tier}
                  onChange={(event) =>
                    setFilters((prev) => ({ ...prev, tier: event.target.value }))
                  }
                >
                  <option value="all">All tiers</option>
                  {Object.values(RECOGNITION_TIERS).map((tier) => (
                    <option key={tier.id} value={tier.id}>
                      {tier.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="cevg-field" htmlFor="cevg-role">
                Role area
                <select
                  id="cevg-role"
                  value={filters.roleArea}
                  onChange={(event) =>
                    setFilters((prev) => ({ ...prev, roleArea: event.target.value }))
                  }
                >
                  <option value="all">All role areas</option>
                  {ROLE_AREAS.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </label>

              <label className="cevg-field" htmlFor="cevg-view-mode">
                Source feed state (preview)
                <select
                  id="cevg-view-mode"
                  value={feedMode}
                  onChange={(event) => setFeedMode(event.target.value)}
                >
                  <option value="ready">Ready (bundled official guidance)</option>
                  <option value="loading">Loading state</option>
                  <option value="unavailable">Unavailable source state</option>
                  <option value="error">Error state</option>
                </select>
              </label>
            </div>

            <div className="cevg-toolbar-row">
              <label className="cevg-checkbox-row" htmlFor="cevg-include-non-active">
                <input
                  id="cevg-include-non-active"
                  type="checkbox"
                  checked={filters.includeNonActive}
                  onChange={(event) =>
                    setFilters((prev) => ({ ...prev, includeNonActive: event.target.checked }))
                  }
                />
                <span>Show illustrative expired &amp; unverified warning examples</span>
              </label>

              <div className="cevg-btn-group">
                <button
                  type="button"
                  className="cevg-btn cevg-btn--secondary"
                  onClick={resetFilters}
                >
                  Reset filters
                </button>
              </div>
            </div>

            {feedMode === 'loading' && (
              <LoadingState
                title="Loading volunteer programme guidance"
                message="Reading official portal references and freshness metadata..."
              />
            )}

            {feedMode === 'error' && (
              <ErrorState
                title="Unable to load live volunteer guidance"
                message="External source refresh failed. No registration status or availability is assumed."
                errorCode="SOURCE_REFRESH_FAILED"
                onRetry={handleRetry}
                retryLabel="Use bundled guidance"
                retryCount={retryCount}
                fallbackContent={
                  <p className="cevg-muted">
                    You can still check verified portal links in the Official Sources tab.
                  </p>
                }
              />
            )}

            {feedMode === 'unavailable' && (
              <div className="cevg-callout cevg-callout--danger" role="alert">
                <h3>Official source temporarily unavailable</h3>
                <p>
                  One or more local authority feeds cannot be reached. Civic Help Setu will not
                  estimate open training seats, onboarding deadlines, or responder approvals while a
                  source is unavailable.
                </p>
                {unavailableSources.length > 0 && (
                  <ul className="cevg-list">
                    {unavailableSources.map((src) => (
                      <li key={src.id}>
                        <strong>{src.title}</strong> ({src.jurisdiction}) — last verified:{' '}
                        {src.lastVerified || 'Unknown'}. {src.uncertaintyNote}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="cevg-btn-group" style={{ marginTop: '0.65rem' }}>
                  <button
                    type="button"
                    className="cevg-btn"
                    onClick={handleRetry}
                  >
                    Return to bundled verified portals
                  </button>
                </div>
              </div>
            )}

            {feedMode === 'ready' && filteredProgrammes.length === 0 && (
              <EmptyState
                title="No matching volunteer programmes"
                message="No entries match your current search and filter criteria. Try clearing filters or enabling illustrative expired/unverified examples."
                provenanceNote="Empty results never imply a local group is approved."
                actionLabel="Reset filters"
                onAction={resetFilters}
              />
            )}

            {feedMode === 'ready' && filteredProgrammes.length > 0 && (
              <>
                <p className="cevg-muted" aria-live="polite">
                  Showing {filteredProgrammes.length} of {programmes.length} programme entries
                  (reference date: {referenceDate}).
                </p>
                <div className="cevg-card-grid">
                  {filteredProgrammes.map((programme) => {
                    const status = evaluateProgrammeStatus(programme, sourceMap, referenceDate);
                    const tierInfo = RECOGNITION_TIERS[programme.recognitionTier];
                    const safeUrl = status.source ? safeHttpUrl(status.source.url) : '';
                    return (
                      <article
                        key={programme.id}
                        className={`cevg-card${status.isApprovedResponderRoute ? '' : ' cevg-card--non-approved'}`}
                      >
                        <div className="cevg-badge-row">
                          <span className={badgeClass(status.displayStatus)}>
                            <span aria-hidden="true">{status.symbol}</span> {status.label}
                          </span>
                          {tierInfo && (
                            <span className="cevg-badge cevg-badge--neutral">{tierInfo.label}</span>
                          )}
                        </div>

                        <h3>{programme.title}</h3>
                        <dl className="cevg-meta">
                          <dt>Authority</dt>
                          <dd>{programme.issuingAuthority}</dd>
                          <dt>Jurisdiction</dt>
                          <dd>{programme.jurisdiction}</dd>
                          <dt>Last verified</dt>
                          <dd>
                            {status.source?.lastVerified || programme.lastVerified || 'Not verified'}
                          </dd>
                          <dt>Official source</dt>
                          <dd>
                            {safeUrl ? (
                              <a
                                className="cevg-link"
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {safeUrl}
                              </a>
                            ) : (
                              <span>No verified official URL</span>
                            )}
                          </dd>
                          {programme.expiresOn && (
                            <>
                              <dt>Expired on</dt>
                              <dd>{programme.expiresOn}</dd>
                            </>
                          )}
                        </dl>

                        <p>
                          <strong>Registration:</strong> {programme.officialRegistrationPath}
                        </p>
                        <p>
                          <strong>Training &amp; verification:</strong> {programme.trainingOverview}{' '}
                          {programme.identityVerificationOverview}
                        </p>
                        <p className="cevg-muted">
                          <strong>Safeguarding:</strong> {programme.safeguardingOverview}
                        </p>

                        {status.warnings.length > 0 && (
                          <div className="cevg-callout cevg-callout--danger" role="note">
                            <strong>Warning:</strong> {status.warnings.join(' ')}
                          </div>
                        )}

                        <p className="cevg-muted">
                          <strong>Uncertainty note:</strong> {programme.uncertaintyNote}
                        </p>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        )}

        {activeTab === 'verify' && (
          <section
            id="cevg-panel-verify"
            role="tabpanel"
            aria-labelledby="cevg-tab-verify"
            className="cevg-panel"
          >
            <h2>Check a volunteer programme or credential claim</h2>
            <p className="cevg-muted">
              Test a programme name, portal URL, certificate expiry date, or warning signs before
              trusting a responder claim. Do not enter personal ID numbers, phone numbers, or names.
            </p>

            <div className="cevg-btn-group" style={{ marginBottom: '0.75rem' }}>
              <button
                type="button"
                className="cevg-btn cevg-btn--secondary"
                onClick={() => applyClaimPreset('active')}
              >
                Test active official
              </button>
              <button
                type="button"
                className="cevg-btn cevg-btn--secondary"
                onClick={() => applyClaimPreset('expired')}
              >
                Test expired programme
              </button>
              <button
                type="button"
                className="cevg-btn cevg-btn--secondary"
                onClick={() => applyClaimPreset('unsupported')}
              >
                Test unsupported claim
              </button>
              <button
                type="button"
                className="cevg-btn cevg-btn--secondary"
                onClick={() => applyClaimPreset('scam')}
              >
                Test chat OTP/fee red flag
              </button>
              <button
                type="button"
                className="cevg-btn cevg-btn--secondary"
                onClick={() => setClaim(DEFAULT_CLAIM)}
              >
                Clear check
              </button>
            </div>

            <div className="cevg-controls">
              <label className="cevg-field" htmlFor="cevg-claim-name">
                Claimed programme or issuer name
                <input
                  id="cevg-claim-name"
                  type="text"
                  maxLength={160}
                  value={claim.programmeName}
                  onChange={(event) =>
                    setClaim((prev) => ({ ...prev, programmeName: event.target.value }))
                  }
                  placeholder="e.g., Aapda Mitra or Rapid Rescue Squad"
                />
              </label>

              <label className="cevg-field" htmlFor="cevg-claim-url">
                Claimed official URL (optional)
                <input
                  id="cevg-claim-url"
                  type="url"
                  maxLength={500}
                  value={claim.sourceUrl}
                  onChange={(event) =>
                    setClaim((prev) => ({ ...prev, sourceUrl: event.target.value }))
                  }
                  placeholder="https://..."
                />
              </label>

              <label className="cevg-field" htmlFor="cevg-claim-expiry">
                Certificate expiry date (optional)
                <input
                  id="cevg-claim-expiry"
                  type="date"
                  value={claim.expiryDate}
                  onChange={(event) =>
                    setClaim((prev) => ({ ...prev, expiryDate: event.target.value }))
                  }
                />
              </label>
            </div>

            <fieldset className="cevg-panel" style={{ marginTop: '0.5rem' }}>
              <legend><strong>Observed warning signs (check any that apply)</strong></legend>
              <label className="cevg-checkbox-row" htmlFor="cevg-flag-otp">
                <input
                  id="cevg-flag-otp"
                  type="checkbox"
                  checked={claim.askedForOtpOrIdOnChat}
                  onChange={(event) =>
                    setClaim((prev) => ({ ...prev, askedForOtpOrIdOnChat: event.target.checked }))
                  }
                />
                <span>Asked to send Aadhaar/PAN photos or OTP over WhatsApp, Telegram, or personal email</span>
              </label>
              <label className="cevg-checkbox-row" htmlFor="cevg-flag-fee">
                <input
                  id="cevg-flag-fee"
                  type="checkbox"
                  checked={claim.askedForUnofficialFee}
                  onChange={(event) =>
                    setClaim((prev) => ({ ...prev, askedForUnofficialFee: event.target.checked }))
                  }
                />
                <span>Asked to pay a registration or instant-badge fee to a personal UPI or account</span>
              </label>
              <label className="cevg-checkbox-row" htmlFor="cevg-flag-powers">
                <input
                  id="cevg-flag-powers"
                  type="checkbox"
                  checked={claim.claimsEnforcementPowers}
                  onChange={(event) =>
                    setClaim((prev) => ({ ...prev, claimsEnforcementPowers: event.target.checked }))
                  }
                />
                <span>Claims policing, fine-collection, clinical, or building-clearance powers from a volunteer card</span>
              </label>
            </fieldset>

            <div
              className={`cevg-callout ${
                claimAssessment.outcome === 'incomplete'
                  ? 'cevg-callout--info'
                  : claimAssessment.approvedSignal
                    ? 'cevg-callout--warning'
                    : 'cevg-callout--danger'
              }`}
              role="status"
              aria-live="polite"
            >
              <h3>{claimAssessment.headline}</h3>
              <p>{claimAssessment.guidance}</p>
              {claimAssessment.redFlags.length > 0 && (
                <ul className="cevg-list">
                  {claimAssessment.redFlags.map((flag) => (
                    <li key={flag}>{flag}</li>
                  ))}
                </ul>
              )}
              <p className="cevg-muted" style={{ marginTop: '0.5rem' }}>
                No public volunteer roster is queried or stored here. Reference date: {referenceDate}.
              </p>
            </div>
          </section>
        )}

        {activeTab === 'boundaries' && (
          <section
            id="cevg-panel-boundaries"
            role="tabpanel"
            aria-labelledby="cevg-tab-boundaries"
            className="cevg-panel"
          >
            <h2>Role boundaries &amp; safeguarding requirements</h2>
            <p className="cevg-muted">
              Recognised volunteering is always scoped, trained, and supervised. No volunteer badge
              replaces licensed professionals or statutory authorities.
            </p>

            <div className="cevg-card-grid">
              {ROLE_BOUNDARIES.map((item) => (
                <article
                  key={item.id}
                  className={`cevg-card${item.status === 'prohibited' ? ' cevg-card--non-approved' : ''}`}
                >
                  <div className="cevg-badge-row">
                    <span
                      className={
                        item.status === 'permitted'
                          ? 'cevg-badge cevg-badge--verified'
                          : 'cevg-badge cevg-badge--danger'
                      }
                    >
                      <span aria-hidden="true">{item.status === 'permitted' ? '✓' : '⊘'}</span>{' '}
                      {item.category}
                    </span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.detail}</p>
                </article>
              ))}
            </div>

            <h3 style={{ marginTop: '1.25rem' }}>Identity verification &amp; safeguarding rules</h3>
            <ul className="cevg-list">
              {SAFEGUARDING_REQUIREMENTS.map((rule) => (
                <li key={rule.id}>
                  <strong>{rule.title}:</strong> {rule.detail}
                </li>
              ))}
            </ul>

            <h3 style={{ marginTop: '1.25rem' }}>Accessibility &amp; low-bandwidth commitments</h3>
            <ul className="cevg-list">
              {ACCESSIBILITY_GUIDANCE.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </section>
        )}

        {activeTab === 'documents' && (
          <section
            id="cevg-panel-documents"
            role="tabpanel"
            aria-labelledby="cevg-tab-documents"
            className="cevg-panel"
          >
            <h2>Privacy-safe document preparation</h2>
            <p className="cevg-muted">
              Checklist progress and notes stay in memory for this browser session only—nothing is
              sent to a server or saved to a public volunteer roster. Do not enter Aadhaar, PAN,
              phone numbers, emails, OTPs, bank numbers, or exact addresses.
            </p>

            <p className="cevg-muted" aria-live="polite">
              Completed: {checkedDocs.length} of {DOCUMENT_PREP_CHECKLIST.length} checks
            </p>

            <div className="cevg-checklist">
              {DOCUMENT_PREP_CHECKLIST.map((item) => (
                <label key={item.id} className="cevg-check-item" htmlFor={item.id}>
                  <input
                    id={item.id}
                    type="checkbox"
                    checked={checkedDocs.includes(item.id)}
                    onChange={() => toggleDoc(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.detail}</small>
                    <small>Privacy note: {item.privacyTip}</small>
                  </span>
                </label>
              ))}
            </div>

            <label className="cevg-field" htmlFor="cevg-prep-notes" style={{ marginTop: '1rem' }}>
              Optional private questions or prep notes (auto-redacted before export)
              <textarea
                id="cevg-prep-notes"
                maxLength={1200}
                value={prepNotes}
                onChange={(event) => setPrepNotes(event.target.value)}
                placeholder="Write questions to ask the official desk (e.g., venue accessibility or refresher batch timing)."
              />
            </label>

            {prepNotes.trim() && (
              <div className="cevg-callout cevg-callout--info" role="status" aria-live="polite">
                <strong>Redacted preview:</strong> <span>{redactedPreview}</span>
              </div>
            )}

            <div className="cevg-btn-group" style={{ marginTop: '0.75rem' }}>
              <button type="button" className="cevg-btn" onClick={copyBrief}>
                Copy redacted brief
              </button>
              <button
                type="button"
                className="cevg-btn cevg-btn--secondary"
                onClick={() => {
                  downloadTextFile('emergency-volunteer-prep-brief.txt', preparationBrief);
                  setStatusMessage('Redacted preparation brief downloaded.');
                }}
              >
                Download brief (.txt)
              </button>
              <button
                type="button"
                className="cevg-btn cevg-btn--secondary"
                onClick={() => {
                  setCheckedDocs([]);
                  setPrepNotes('');
                  setStatusMessage('Session preparation checklist and notes cleared.');
                }}
              >
                Clear session data
              </button>
            </div>

            <pre className="cevg-preview" aria-label="Redacted preparation brief preview">
              {preparationBrief}
            </pre>
          </section>
        )}

        {activeTab === 'sources' && (
          <section
            id="cevg-panel-sources"
            role="tabpanel"
            aria-labelledby="cevg-tab-sources"
            className="cevg-panel"
          >
            <h2>Official sources &amp; verification register</h2>
            <p className="cevg-muted">
              Every authoritative portal entry lists its source URL, responsible owner,
              jurisdiction, last-verified date, availability status, and known uncertainty limits.
            </p>

            <div className="cevg-table-wrap">
              <table className="cevg-table">
                <thead>
                  <tr>
                    <th scope="col">Source &amp; Authority</th>
                    <th scope="col">Jurisdiction</th>
                    <th scope="col">URL</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">Status &amp; Limits</th>
                  </tr>
                </thead>
                <tbody>
                  {sources.map((src) => {
                    const freshness = evaluateFreshness(
                      src.lastVerified,
                      referenceDate,
                      src.reviewCadenceDays,
                    );
                    const safeUrl = safeHttpUrl(src.url);
                    const isUnavailable = src.availabilityStatus === 'unavailable';
                    const isStale = freshness.status === 'stale';
                    return (
                      <tr key={src.id}>
                        <td>
                          <strong>{src.title}</strong>
                          <div className="cevg-muted">{src.authority}</div>
                          <div className="cevg-muted">Owner: {src.owner}</div>
                        </td>
                        <td>{src.jurisdiction}</td>
                        <td>
                          {safeUrl ? (
                            <a
                              className="cevg-link"
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {safeUrl}
                            </a>
                          ) : (
                            'Unavailable'
                          )}
                        </td>
                        <td>{src.lastVerified || 'Not verified'}</td>
                        <td>
                          <span
                            className={
                              isUnavailable
                                ? 'cevg-badge cevg-badge--danger'
                                : isStale
                                  ? 'cevg-badge cevg-badge--warning'
                                  : 'cevg-badge cevg-badge--verified'
                            }
                          >
                            {isUnavailable
                              ? '⊘ Unavailable'
                              : isStale
                                ? '! Stale'
                                : '✓ Current'}
                          </span>
                          <p className="cevg-muted" style={{ margin: '0.35rem 0 0' }}>
                            {src.uncertaintyNote}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <footer className="cevg-muted" style={{ marginTop: '1rem' }}>
          <p role="status" aria-live="polite">
            {statusMessage ||
              'Privacy: Zero volunteer rosters, personal contacts, or submitted documents are stored or published by Civic Help Setu.'}
          </p>
        </footer>
      </div>
    </div>
  );
}
