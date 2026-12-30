/**
 * @file OlderAdultWelfareCheckNavigator.jsx
 * @description Accessible, low-bandwidth, privacy-first public guide to official
 * welfare-check channels, Elderline (14567), emergency response (112), local
 * authority lookup, family/carer guidance, voice-friendly readout, and
 * printable offline contact cards (#8043).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CARER_CHECKLIST,
  CHANNEL_CATEGORIES,
  DEFAULT_AS_OF_DATE,
  JURISDICTION_TIERS,
  OFFICIAL_CHANNELS,
  SITUATION_TYPES,
  SOURCE_OWNER,
  URGENCY_LEVELS,
} from './catalog.js';
import {
  buildPrintableCardData,
  buildSpeechSummary,
  detectSensitiveOrMedicalInput,
  filterChannels,
  isAllowedOfficialUrl,
  routeSituation,
  summarizeChannels,
} from './engine.js';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'router', label: 'Quick Router' },
  { id: 'directory', label: 'Official Directory' },
  { id: 'carer', label: 'Family & Carer Guide' },
  { id: 'print', label: 'Printable Cards' },
]);

function freshnessBadgeClass(status) {
  if (status === 'current') return 'oawc-badge oawc-badge--current';
  if (status === 'stale') return 'oawc-badge oawc-badge--stale';
  if (status === 'unavailable') return 'oawc-badge oawc-badge--unavailable';
  return 'oawc-badge oawc-badge--unverified';
}

function renderOfficialLink(url) {
  if (!isAllowedOfficialUrl(url)) {
    return <span className="oawc-muted">Official URL unavailable or unverified</span>;
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="oawc-link">
      {url}
    </a>
  );
}

export default function OlderAdultWelfareCheckNavigator({
  initialTab = 'router',
  initialState = 'ready',
  initialChannels = OFFICIAL_CHANNELS,
  asOfDate = DEFAULT_AS_OF_DATE,
  simulatedError = '',
  simulateSpeechUnavailable = false,
} = {}) {
  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.id === initialTab) ? initialTab : 'router',
  );
  const [viewState, setViewState] = useState(simulatedError ? 'error' : initialState);
  const [retryCount, setRetryCount] = useState(0);
  const [largeText, setLargeText] = useState(false);

  // Router state (kept strictly in memory — zero personal data persisted)
  const [urgency, setUrgency] = useState('unclear_no_contact');
  const [situationType, setSituationType] = useState('welfare_check_request');
  const [locationTier, setLocationTier] = useState('district');

  // Directory filters
  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');

  // Printable card filter
  const [printTier, setPrintTier] = useState('all');

  // Voice readout state
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef([]);

  const speechSupported =
    !simulateSpeechUnavailable &&
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance !== 'undefined';

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis?.cancel) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const summary = useMemo(
    () => summarizeChannels(initialChannels, asOfDate),
    [initialChannels, asOfDate],
  );

  const routingResult = useMemo(
    () =>
      routeSituation({
        urgency,
        locationTier,
        situationType,
        channels: initialChannels,
        asOfDate,
      }),
    [urgency, locationTier, situationType, initialChannels, asOfDate],
  );

  const speechScript = useMemo(() => buildSpeechSummary(routingResult), [routingResult]);

  const privacyCheck = useMemo(() => detectSensitiveOrMedicalInput(query), [query]);

  const filteredChannels = useMemo(() => {
    if (privacyCheck.hasWarning) return [];
    return filterChannels(initialChannels, {
      query,
      tier: tierFilter,
      category: categoryFilter,
      freshnessFilter,
      asOfDate,
    });
  }, [initialChannels, query, tierFilter, categoryFilter, freshnessFilter, asOfDate, privacyCheck]);

  const printableData = useMemo(
    () => buildPrintableCardData(initialChannels, printTier, asOfDate),
    [initialChannels, printTier, asOfDate],
  );

  const handleSituationChange = (nextSituation) => {
    setSituationType(nextSituation);
    const match = SITUATION_TYPES.find((item) => item.id === nextSituation);
    if (match) {
      setUrgency(match.defaultUrgency);
    }
    setAnnouncement('Routing updated for the selected situation.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleReadAloud = () => {
    if (!speechSupported) {
      setAnnouncement(
        'Voice readout is not available in this browser. Read the plain-language summary below or use your device screen reader.',
      );
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(speechScript);
      utterance.lang = 'en-IN';
      utterance.rate = 0.92;
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => {
        setIsSpeaking(false);
        setAnnouncement('Voice readout stopped unexpectedly. Use the text summary instead.');
      };
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
      setAnnouncement('Reading routing guidance aloud.');
    } catch {
      setIsSpeaking(false);
      setAnnouncement('Voice readout could not start in this browser. Text guidance remains available.');
    }
  };

  const handleStopReading = () => {
    if (typeof window !== 'undefined' && window.speechSynthesis?.cancel) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setAnnouncement('Voice readout stopped.');
  };

  const handleResetFilters = () => {
    setQuery('');
    setTierFilter('all');
    setCategoryFilter('all');
    setFreshnessFilter('all');
    setAnnouncement('Directory filters cleared.');
  };

  const handleRetry = () => {
    setRetryCount((count) => count + 1);
    setViewState('ready');
    setAnnouncement('Loaded local reference directory.');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
    setAnnouncement('Opened print view for contact cards.');
  };

  const emergencyFallback = (
    <div className="oawc-callout oawc-callout--danger">
      <strong>Direct emergency fallback (works without this page):</strong>
      <p>
        Immediate danger: dial <strong>112</strong>. Senior citizen guidance: dial{' '}
        <strong>14567</strong> (confirm current state operating hours on elderline.dosje.gov.in).
      </p>
    </div>
  );

  return (
    <main className={`oawc-root${largeText ? ' oawc-root--large' : ''}`}>
      <div className="oawc-container">
        <a href="#oawc-main-content" className="oawc-skip-link oawc-no-print">
          Skip to navigator content
        </a>

        <StandardPageHeader
          eyebrow="Civic Help Setu · Older Adult Safety"
          title="Older Adult Emergency Welfare Check & Support Referral Navigator"
          subtitle="Plain-language public guide to official welfare-check channels, Elderline (14567), emergency dispatch (112), and State/UT social welfare office lookup. Informational only — never collects medical details, publishes personal status, or promises a welfare visit."
          badgeText={`Reference date: ${asOfDate}`}
          badgeType="neutral"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Older Adult Welfare Check Navigator' },
          ]}
        />

        {/* Always-visible urgent vs. routine separation banner */}
        <section
          className="oawc-urgent-banner"
          aria-label="Urgent danger versus routine support notice"
        >
          <div className="oawc-urgent-grid">
            <div className="oawc-urgent-box oawc-urgent-box--danger">
              <strong className="oawc-urgent-title">Immediate danger? Call 112 now</strong>
              <p>
                For injury, violence, fire, or urgent safety risk, dial <strong>112</strong>{' '}
                directly. Do not wait for routine helpline callbacks or web portals.
              </p>
            </div>
            <div className="oawc-urgent-box oawc-urgent-box--routine">
              <strong className="oawc-urgent-title">Routine support? Call Elderline 14567</strong>
              <p>
                Toll-free guidance via state-operated nodes. Hours vary by state — confirm on{' '}
                <a
                  href="https://elderline.dosje.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="oawc-link"
                >
                  elderline.dosje.gov.in
                </a>
                .
              </p>
            </div>
          </div>
          <p className="oawc-privacy-line" role="note">
            <strong>Privacy boundary:</strong> Do not enter or post a person’s name, home address,
            medical details, or live status. This guide cannot dispatch responders or promise a
            welfare visit.
          </p>
        </section>

        {/* Accessibility toolbar (low bandwidth, no external fetches) */}
        <div className="oawc-toolbar oawc-no-print" aria-label="Reading and voice controls">
          <button
            type="button"
            className="oawc-btn oawc-btn--secondary"
            aria-pressed={largeText}
            onClick={() => {
              setLargeText((enabled) => {
                const next = !enabled;
                setAnnouncement(next ? 'Large text mode enabled.' : 'Standard text size restored.');
                return next;
              });
            }}
          >
            {largeText ? 'Standard text size' : 'Larger text'}
          </button>

          {isSpeaking ? (
            <button
              type="button"
              className="oawc-btn oawc-btn--secondary"
              onClick={handleStopReading}
            >
              Stop reading aloud
            </button>
          ) : (
            <button
              type="button"
              className="oawc-btn oawc-btn--secondary"
              onClick={handleReadAloud}
            >
              Read guidance aloud
            </button>
          )}

          <button
            type="button"
            className="oawc-btn oawc-btn--secondary"
            onClick={() => {
              setActiveTab('print');
              setAnnouncement('Switched to Printable Cards tab.');
            }}
          >
            Printable contact cards
          </button>

          {!speechSupported && (
            <span className="oawc-muted oawc-toolbar-note">
              Audio playback unavailable in this browser; full text readout stays visible.
            </span>
          )}
        </div>

        {/* Directory status summary strip (surfaces stale & unavailable counts transparently) */}
        {viewState === 'ready' && (
          <section className="oawc-summary-strip oawc-no-print" aria-label="Source freshness summary">
            <div className="oawc-stat">
              <span className="oawc-stat-value">{summary.total}</span>
              <span className="oawc-stat-label">Official channel records</span>
            </div>
            <div className="oawc-stat">
              <span className="oawc-stat-value">{summary.current}</span>
              <span className="oawc-stat-label">Within review cycle</span>
            </div>
            <div className="oawc-stat oawc-stat--warning">
              <span className="oawc-stat-value">{summary.stale}</span>
              <span className="oawc-stat-label">Stale (re-verify)</span>
            </div>
            <div className="oawc-stat oawc-stat--muted">
              <span className="oawc-stat-value">{summary.unavailable}</span>
              <span className="oawc-stat-label">Unavailable local sources</span>
            </div>
          </section>
        )}

        {(summary.stale > 0 || summary.unavailable > 0) && viewState === 'ready' && (
          <div className="oawc-callout oawc-callout--warning oawc-no-print" role="note">
            <strong>Data freshness notice:</strong>{' '}
            {summary.stale > 0 && (
              <span>
                {summary.stale} record{summary.stale === 1 ? ' is' : 's are'} past its review cycle
                (stale).{' '}
              </span>
            )}
            {summary.unavailable > 0 && (
              <span>
                {summary.unavailable} local district listing
                {summary.unavailable === 1 ? ' is' : 's are'} currently unavailable — verify directly
                on your official State/District portal.{' '}
              </span>
            )}
            <span>No live external availability check runs automatically.</span>
          </div>
        )}

        {/* Main content states: loading / error / ready */}
        <div id="oawc-main-content">
          {viewState === 'loading' ? (
            <LoadingState
              title="Loading official channel directory"
              message="Preparing verified national guidance and offline card templates..."
            />
          ) : viewState === 'error' ? (
            <ErrorState
              title="Unable to display the channel directory"
              message={
                simulatedError ||
                'The local guidance dataset could not be displayed right now. Use the direct official numbers below.'
              }
              onRetry={handleRetry}
              retryLabel="Retry loading guide"
              retryCount={retryCount}
              maxRetries={3}
              fallbackContent={emergencyFallback}
            />
          ) : (
            <>
              {/* Keyboard-accessible tablist */}
              <div
                className="oawc-tablist oawc-no-print"
                role="tablist"
                aria-label="Navigator sections"
              >
                {TABS.map((tab, index) => {
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      id={`oawc-tab-${tab.id}`}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      aria-controls={`oawc-panel-${tab.id}`}
                      tabIndex={isSelected ? 0 : -1}
                      className={`oawc-tab${isSelected ? ' oawc-tab--active' : ''}`}
                      onClick={() => setActiveTab(tab.id)}
                      onKeyDown={(event) => handleTabKeyDown(event, index)}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Tab 1: Quick Router */}
              {activeTab === 'router' && (
                <section
                  id="oawc-panel-router"
                  role="tabpanel"
                  aria-labelledby="oawc-tab-router"
                  className="oawc-panel"
                >
                  <h2>Quick urgency &amp; local authority router</h2>
                  <p className="oawc-lead">
                    Choose the situation below without entering any personal address, name, or
                    medical detail.
                  </p>

                  <div className="oawc-form-grid">
                    <div className="oawc-field">
                      <label htmlFor="oawc-situation">What do you need help with?</label>
                      <select
                        id="oawc-situation"
                        value={situationType}
                        onChange={(event) => handleSituationChange(event.target.value)}
                      >
                        {SITUATION_TYPES.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="oawc-field">
                      <label htmlFor="oawc-tier">Authority level</label>
                      <select
                        id="oawc-tier"
                        value={locationTier}
                        onChange={(event) => setLocationTier(event.target.value)}
                      >
                        {JURISDICTION_TIERS.filter((item) => item.id !== 'all').map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <fieldset className="oawc-fieldset">
                    <legend>How urgent is the situation?</legend>
                    <div className="oawc-radio-grid">
                      {URGENCY_LEVELS.map((level) => (
                        <label
                          key={level.id}
                          className={`oawc-radio-card oawc-radio-card--${level.tone}${
                            urgency === level.id ? ' oawc-radio-card--selected' : ''
                          }`}
                        >
                          <input
                            type="radio"
                            name="oawc-urgency"
                            value={level.id}
                            checked={urgency === level.id}
                            onChange={() => {
                              setUrgency(level.id);
                              setAnnouncement(`Selected: ${level.label}.`);
                            }}
                          />
                          <span>
                            <strong>{level.label}</strong>
                            <small>{level.summary}</small>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <article
                    className={`oawc-route-result oawc-route-result--${routingResult.mode}`}
                    aria-live="polite"
                  >
                    <h3>{routingResult.heading}</h3>
                    <p className="oawc-route-action">{routingResult.primaryAction}</p>

                    {routingResult.warnings.length > 0 && (
                      <div className="oawc-callout oawc-callout--warning">
                        <strong>Check source freshness before calling:</strong>
                        <ul>
                          {routingResult.warnings.map((warning) => (
                            <li key={warning}>{warning}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <h4>Recommended official channels</h4>
                    <div className="oawc-card-grid">
                      {routingResult.recommendedChannels.map((channel) => (
                        <div key={channel.id} className="oawc-card">
                          <div className="oawc-card-top">
                            <span className={freshnessBadgeClass(channel.freshness.status)}>
                              {channel.freshness.label}
                            </span>
                            <span className="oawc-chip">
                              {channel.urgencyGroup === 'urgent' ? 'Urgent' : 'Routine / Info'}
                            </span>
                          </div>
                          <h5>{channel.name}</h5>
                          {channel.phone && (
                            <p className="oawc-phone">
                              Number: <strong>{channel.phone}</strong>
                            </p>
                          )}
                          <p>{channel.scope}</p>
                          <dl className="oawc-meta">
                            <div>
                              <dt>Jurisdiction</dt>
                              <dd>{channel.jurisdiction}</dd>
                            </div>
                            <div>
                              <dt>Last verified</dt>
                              <dd>{channel.lastVerifiedDate || 'Unavailable'}</dd>
                            </div>
                            <div>
                              <dt>Official source</dt>
                              <dd>{renderOfficialLink(channel.sourceUrl)}</dd>
                            </div>
                          </dl>
                          <p className="oawc-note">{channel.uncertaintyNote}</p>
                        </div>
                      ))}
                    </div>

                    <h4>Suggested steps</h4>
                    <ul className="oawc-steps">
                      {routingResult.nextSteps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ul>

                    <details className="oawc-speech-box">
                      <summary>Voice-friendly plain-language script</summary>
                      <p>{speechScript}</p>
                    </details>

                    <p className="oawc-disclaimer">{routingResult.disclaimer}</p>
                  </article>
                </section>
              )}

              {/* Tab 2: Official Directory */}
              {activeTab === 'directory' && (
                <section
                  id="oawc-panel-directory"
                  role="tabpanel"
                  aria-labelledby="oawc-tab-directory"
                  className="oawc-panel"
                >
                  <h2>Official channel &amp; authority directory</h2>
                  <p className="oawc-lead">
                    Search public authorities by keyword, jurisdiction, or freshness status. Do not
                    enter a person’s address, phone number, or medical details.
                  </p>

                  <div className="oawc-filters">
                    <div className="oawc-field oawc-field--wide">
                      <label htmlFor="oawc-search">Search official channels</label>
                      <input
                        id="oawc-search"
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="e.g. Elderline, 112, legal aid, disaster"
                        autoComplete="off"
                      />
                    </div>
                    <div className="oawc-field">
                      <label htmlFor="oawc-filter-tier">Jurisdiction</label>
                      <select
                        id="oawc-filter-tier"
                        value={tierFilter}
                        onChange={(event) => setTierFilter(event.target.value)}
                      >
                        {JURISDICTION_TIERS.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="oawc-field">
                      <label htmlFor="oawc-filter-category">Channel type</label>
                      <select
                        id="oawc-filter-category"
                        value={categoryFilter}
                        onChange={(event) => setCategoryFilter(event.target.value)}
                      >
                        {CHANNEL_CATEGORIES.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="oawc-field">
                      <label htmlFor="oawc-filter-freshness">Source status</label>
                      <select
                        id="oawc-filter-freshness"
                        value={freshnessFilter}
                        onChange={(event) => setFreshnessFilter(event.target.value)}
                      >
                        <option value="all">All statuses</option>
                        <option value="current">Within review cycle</option>
                        <option value="stale">Stale (needs re-check)</option>
                        <option value="unavailable">Source unavailable</option>
                        <option value="unverified">Unverified / date missing</option>
                      </select>
                    </div>
                  </div>

                  {privacyCheck.hasWarning ? (
                    <div className="oawc-callout oawc-callout--danger" role="alert">
                      <strong>Personal or medical details detected — search paused</strong>
                      <p>
                        Please remove private or health information from the search box. This guide
                        does not collect medical details, home addresses, phone numbers, or personal
                        status.
                      </p>
                      <ul>
                        {privacyCheck.findings.map((finding) => (
                          <li key={finding.code}>{finding.label}</li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        className="oawc-btn oawc-btn--secondary"
                        onClick={handleResetFilters}
                      >
                        Clear search safely
                      </button>
                    </div>
                  ) : filteredChannels.length === 0 ? (
                    <EmptyState
                      title="No official channels match your filters"
                      message="Try clearing the search text or selecting a broader jurisdiction or status filter. This guide never invents contacts to fill empty results."
                      actionLabel="Reset filters"
                      onAction={handleResetFilters}
                      provenanceNote="In immediate danger, call 112 directly."
                    />
                  ) : (
                    <div className="oawc-card-grid">
                      {filteredChannels.map((channel) => (
                        <article
                          key={channel.id}
                          className={`oawc-card${
                            channel.freshness.status === 'unavailable'
                              ? ' oawc-card--unavailable'
                              : channel.freshness.status === 'stale'
                                ? ' oawc-card--stale'
                                : ''
                          }`}
                        >
                          <div className="oawc-card-top">
                            <span className={freshnessBadgeClass(channel.freshness.status)}>
                              {channel.freshness.label}
                            </span>
                            <span className="oawc-chip">
                              {channel.urgencyGroup === 'urgent' ? 'Urgent' : 'Routine / Info'}
                            </span>
                          </div>
                          <h3>{channel.name}</h3>
                          {channel.phone ? (
                            <p className="oawc-phone">
                              Number: <strong>{channel.phone}</strong>
                            </p>
                          ) : (
                            <p className="oawc-muted">
                              No universal helpline number listed — use the official portal.
                            </p>
                          )}
                          <p>{channel.scope}</p>
                          <dl className="oawc-meta">
                            <div>
                              <dt>Authority</dt>
                              <dd>{channel.authority}</dd>
                            </div>
                            <div>
                              <dt>Jurisdiction</dt>
                              <dd>{channel.jurisdiction}</dd>
                            </div>
                            <div>
                              <dt>Last verified</dt>
                              <dd>{channel.lastVerifiedDate || 'Unavailable'}</dd>
                            </div>
                            <div>
                              <dt>Official source</dt>
                              <dd>{renderOfficialLink(channel.sourceUrl)}</dd>
                            </div>
                          </dl>
                          <p className="oawc-note">
                            <strong>Availability &amp; uncertainty:</strong>{' '}
                            {channel.availabilityNote} {channel.freshness.explanation}
                          </p>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* Tab 3: Family & Carer Guide */}
              {activeTab === 'carer' && (
                <section
                  id="oawc-panel-carer"
                  role="tabpanel"
                  aria-labelledby="oawc-tab-carer"
                  className="oawc-panel"
                >
                  <h2>Family &amp; carer guidance</h2>
                  <p className="oawc-lead">
                    Practical, privacy-safe steps for family members, neighbours, and carers when an
                    older adult is isolated during a crisis.
                  </p>

                  <div className="oawc-checklist-grid">
                    {CARER_CHECKLIST.map((item) => (
                      <article key={item.id} className="oawc-card">
                        <h3>{item.heading}</h3>
                        <p>{item.body}</p>
                      </article>
                    ))}
                  </div>

                  <div className="oawc-callout oawc-callout--info">
                    <strong>What this guide intentionally does NOT do</strong>
                    <ul>
                      <li>It does not collect or store medical diagnoses, medications, or symptoms.</li>
                      <li>It does not publish or accept a resident’s name, address, or live status.</li>
                      <li>It does not dispatch police, ambulances, volunteers, or promise a welfare visit.</li>
                      <li>It does not publish unverified local phone numbers or invented response times.</li>
                    </ul>
                  </div>
                </section>
              )}

              {/* Tab 4: Printable Contact Cards */}
              {activeTab === 'print' && (
                <section
                  id="oawc-panel-print"
                  role="tabpanel"
                  aria-labelledby="oawc-tab-print"
                  className="oawc-panel"
                >
                  <div className="oawc-print-controls oawc-no-print">
                    <div>
                      <h2>Printable offline contact cards</h2>
                      <p className="oawc-lead">
                        Print high-contrast official numbers and write private local contacts ONLY
                        on paper after printing.
                      </p>
                    </div>
                    <div className="oawc-print-actions">
                      <label htmlFor="oawc-print-tier" className="oawc-sr-only">
                        Filter cards by jurisdiction
                      </label>
                      <select
                        id="oawc-print-tier"
                        value={printTier}
                        onChange={(event) => setPrintTier(event.target.value)}
                      >
                        {JURISDICTION_TIERS.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="oawc-btn oawc-btn--primary"
                        onClick={handlePrint}
                      >
                        Print contact cards
                      </button>
                    </div>
                  </div>

                  <div className="oawc-print-sheet">
                    <div className="oawc-print-header">
                      <h3>Older Adult Safety &amp; Official Contact Card</h3>
                      <p>
                        Reference date: {printableData.generatedForPrintDate} · Always confirm
                        current local hours on the official portal. This card does not guarantee a
                        welfare visit.
                      </p>
                    </div>

                    <div className="oawc-print-cards">
                      {printableData.officialCards.map((card) => (
                        <article key={card.id} className="oawc-print-card">
                          <h4>{card.name}</h4>
                          {card.phone && <p className="oawc-print-number">{card.phone}</p>}
                          <p>
                            <strong>Jurisdiction:</strong> {card.jurisdiction}
                          </p>
                          <p>
                            <strong>Source:</strong> {card.sourceUrl}
                          </p>
                          <p>
                            <strong>Last verified:</strong> {card.lastVerifiedDate || 'Unavailable'}{' '}
                            ({card.freshness.label})
                          </p>
                          <p className="oawc-note">{card.availabilityNote}</p>
                        </article>
                      ))}
                    </div>

                    <section className="oawc-blank-slots" aria-label="Paper-only private contact lines">
                      <h4>Private local contacts (fill in by hand after printing)</h4>
                      <p className="oawc-note">{printableData.privacyNotice}</p>
                      <ul>
                        {printableData.blankSlots.map((slot) => (
                          <li key={slot}>
                            <span>{slot}:</span>
                            <span className="oawc-write-line" aria-hidden="true" />
                          </li>
                        ))}
                      </ul>
                    </section>
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        <footer className="oawc-footer oawc-no-print">
          <p>
            <strong>Source ownership &amp; update process:</strong> {SOURCE_OWNER.team}.{' '}
            {SOURCE_OWNER.updateCadence}
          </p>
          <p className="oawc-muted">{SOURCE_OWNER.verificationNote}</p>
        </footer>

        <p className="oawc-sr-only" role="status" aria-live="polite">
          {announcement}
        </p>
      </div>
    </main>
  );
}
