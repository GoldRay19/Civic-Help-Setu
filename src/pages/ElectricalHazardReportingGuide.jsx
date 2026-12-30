import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../components/common/StandardPageHeader.jsx';
import {
  ASSET_OWNERSHIP_OPTIONS,
  buildFollowUpReference,
  buildHazardSummary,
  clearSavedReferences,
  coarsenLocationText,
  DEFAULT_REFERENCE_DATE,
  detectSensitivePersonalData,
  ELECTRICAL_HAZARDS,
  EMERGENCY_REVIEW_DAYS,
  evaluateSourceFreshness,
  findPotentialDuplicates,
  FOLLOW_UP_CHECKLIST,
  GUIDE_VERSION,
  JURISDICTION_PROFILES,
  loadSavedReferences,
  LOCATION_PRECISION_MODES,
  matchJurisdictionFromQuery,
  OFFICIAL_SOURCES,
  resolveAuthorityRoute,
  saveReferences,
  STANDARD_REVIEW_DAYS,
  validateContactChannel,
  validateHazardSubmission,
} from '../services/electricalHazardGuideService';
import './ElectricalHazardReportingGuide.css';

const TABS = [
  { id: 'report', label: 'Report & route', plainLabel: 'Report safely' },
  { id: 'followup', label: 'Follow-up notes', plainLabel: 'Saved notes' },
  { id: 'sources', label: 'Official sources', plainLabel: 'Sources & dates' },
];

const STATUS_LABELS = {
  verified: 'Verified',
  stale: 'Stale — re-verify',
  conflicting: 'Conflicting sources',
  unverified: 'Unverified',
  unavailable: 'Unavailable',
};

function downloadSummaryText(content) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'electrical-hazard-local-note.txt';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export default function ElectricalHazardReportingGuide({
  initialViewState = 'ready',
  initialSources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialReports = null,
  simulateContactFailure = false,
  initialTab = 'report',
}) {
  const persisted = useMemo(() => loadSavedReferences(), []);

  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.id === initialTab) ? initialTab : 'report'
  );
  const [plainLanguage, setPlainLanguage] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  const [hazardId, setHazardId] = useState('');
  const [jurisdictionId, setJurisdictionId] = useState('national');
  const [jurisdictionSearch, setJurisdictionSearch] = useState('');
  const [ownershipId, setOwnershipId] = useState('unclear');
  const [precisionMode, setPrecisionMode] = useState('broad_area');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');

  const [formErrors, setFormErrors] = useState({});
  const [summary, setSummary] = useState('');
  const [lastRefId, setLastRefId] = useState('');
  const [duplicateOfRef, setDuplicateOfRef] = useState('');
  const [keepSeparateConfirmed, setKeepSeparateConfirmed] = useState(false);

  const [localNotes, setLocalNotes] = useState(() =>
    Array.isArray(initialReports) ? initialReports : persisted.items
  );
  const [persistOptIn, setPersistOptIn] = useState(() =>
    Array.isArray(initialReports) ? false : persisted.optedIn
  );
  const [storageNotice, setStorageNotice] = useState(() => persisted.error || '');

  const [failedUrls, setFailedUrls] = useState(() => {
    if (!simulateContactFailure) return [];
    const list = [];
    for (const src of Array.isArray(initialSources) ? initialSources : []) {
      if (src?.url) list.push(src.url);
    }
    list.push('tel:112');
    return list;
  });

  const [copyStatus, setCopyStatus] = useState({});
  const [downloadStatus, setDownloadStatus] = useState('');
  const [retryStatus, setRetryStatus] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [sourceSort, setSourceSort] = useState('newest');

  const tabRefs = useRef([]);
  const errorSummaryRef = useRef(null);
  const hazardFieldsetRef = useRef(null);
  const locationInputRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const failedUrlSet = useMemo(() => new Set(failedUrls), [failedUrls]);

  const sourcesWithStatus = useMemo(() => {
    const raw = Array.isArray(initialSources) ? initialSources : [];
    return raw.map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, referenceDate),
      linkCheck: validateContactChannel({ type: 'url', url: source.url }, failedUrlSet),
    }));
  }, [initialSources, referenceDate, failedUrlSet]);

  const staleSources = useMemo(
    () => sourcesWithStatus.filter((item) => item.freshness.status === 'stale'),
    [sourcesWithStatus]
  );

  const unavailableSources = useMemo(
    () =>
      sourcesWithStatus.filter(
        (item) => item.freshness.status === 'unavailable' || !item.linkCheck.ok
      ),
    [sourcesWithStatus]
  );

  const selectedHazard = useMemo(
    () => ELECTRICAL_HAZARDS.find((item) => item.id === hazardId) || null,
    [hazardId]
  );

  const route = useMemo(
    () =>
      resolveAuthorityRoute({
        hazardId,
        jurisdictionId,
        ownershipId,
        sources: initialSources,
        referenceDate,
        failedUrls: failedUrlSet,
      }),
    [hazardId, jurisdictionId, ownershipId, initialSources, referenceDate, failedUrlSet]
  );

  const jurisdictionMatch = useMemo(
    () => matchJurisdictionFromQuery(jurisdictionSearch),
    [jurisdictionSearch]
  );

  const piiWarnings = useMemo(() => {
    const all = [
      ...detectSensitivePersonalData(location),
      ...detectSensitivePersonalData(description),
    ];
    return Array.from(new Map(all.map((item) => [item.type, item])).values());
  }, [location, description]);

  const coarsenedPreview = useMemo(
    () => coarsenLocationText(location, precisionMode),
    [location, precisionMode]
  );

  const duplicateMatches = useMemo(() => {
    if (!hazardId || !location.trim()) return [];
    return findPotentialDuplicates(
      { hazardId, jurisdictionId, location, precisionMode },
      localNotes
    );
  }, [hazardId, jurisdictionId, location, precisionMode, localNotes]);

  const filteredSources = useMemo(() => {
    let list = [...sourcesWithStatus];
    if (sourceFilter === 'national') {
      list = list.filter((item) => item.tier === 'emergency' || item.tier === 'central');
    } else if (sourceFilter === 'local') {
      list = list.filter((item) => item.tier === 'local_body' || item.tier === 'state');
    } else if (sourceFilter === 'attention') {
      list = list.filter(
        (item) => item.freshness.status !== 'verified' || !item.linkCheck.ok
      );
    }

    list.sort((a, b) => {
      if (sourceSort === 'status') {
        return a.freshness.status.localeCompare(b.freshness.status);
      }
      const dateA = a.lastVerifiedAt || '';
      const dateB = b.lastVerifiedAt || '';
      return sourceSort === 'oldest'
        ? dateA.localeCompare(dateB)
        : dateB.localeCompare(dateA);
    });
    return list;
  }, [sourcesWithStatus, sourceFilter, sourceSort]);

  const showSourceUnavailableNotice =
    sourcesWithStatus.length === 0 ||
    route.hasUnavailableSource ||
    !isOnline;

  function syncPersistence(nextNotes, nextOptIn) {
    if (nextOptIn) {
      const result = saveReferences(nextNotes, true);
      setStorageNotice(
        result.error ||
          'Sanitised local follow-up notes are saved only in this browser. Do not enter personal details.'
      );
    } else {
      clearSavedReferences();
      setStorageNotice(
        'Memory-only mode: notes clear when you close or reload this tab.'
      );
    }
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextIndex]?.focus();
  }

  function handlePrepareSummary(event) {
    event.preventDefault();
    setDownloadStatus('');
    const validation = validateHazardSubmission({ hazardId, location, description });
    setFormErrors(validation.errors);

    if (!validation.valid) {
      setSummary('');
      if (validation.errors.hazardId) {
        hazardFieldsetRef.current?.focus();
      } else if (validation.errors.location) {
        locationInputRef.current?.focus();
      } else {
        errorSummaryRef.current?.focus();
      }
      return;
    }

    const activeDuplicateRef =
      duplicateOfRef ||
      (!keepSeparateConfirmed && duplicateMatches.length > 0
        ? duplicateMatches[0].referenceId
        : '');

    const noteRecord = buildFollowUpReference({
      hazardId,
      location,
      description,
      jurisdictionId,
      ownershipId,
      precisionMode,
      duplicateOfRef: activeDuplicateRef,
      keepSeparateConfirmed,
      createdAt: referenceDate,
    });

    const text = buildHazardSummary({
      hazardId,
      location,
      description,
      jurisdictionId,
      ownershipId,
      precisionMode,
      localReferenceId: noteRecord?.referenceId || '',
      duplicateOfRef: activeDuplicateRef,
    });

    setLastRefId(noteRecord?.referenceId || '');
    setSummary(text || '');
  }

  function handleSaveLocalNote() {
    if (!hazardId || !location.trim()) return;
    const activeDuplicateRef =
      duplicateOfRef ||
      (!keepSeparateConfirmed && duplicateMatches.length > 0
        ? duplicateMatches[0].referenceId
        : '');
    const noteRecord = buildFollowUpReference({
      hazardId,
      location,
      description,
      jurisdictionId,
      ownershipId,
      precisionMode,
      duplicateOfRef: activeDuplicateRef,
      keepSeparateConfirmed,
      createdAt: referenceDate,
      seed: lastRefId ? `${lastRefId}-${localNotes.length}` : undefined,
    });
    if (!noteRecord) return;
    const finalRecord = lastRefId
      ? { ...noteRecord, id: lastRefId, referenceId: lastRefId }
      : noteRecord;
    const alreadyExists = localNotes.some((item) => item.referenceId === finalRecord.referenceId);
    const nextNotes = alreadyExists
      ? localNotes
      : [finalRecord, ...localNotes].slice(0, 25);
    setLocalNotes(nextNotes);
    syncPersistence(nextNotes, persistOptIn);
    setActiveTab('followup');
  }

  function updateLocalNoteField(refId, field, value) {
    const nextNotes = localNotes.map((item) =>
      item.referenceId === refId ? { ...item, [field]: value } : item
    );
    setLocalNotes(nextNotes);
    if (persistOptIn) saveReferences(nextNotes, true);
  }

  function removeLocalNote(refId) {
    const nextNotes = localNotes.filter((item) => item.referenceId !== refId);
    setLocalNotes(nextNotes);
    if (persistOptIn) saveReferences(nextNotes, true);
  }

  function handleTogglePersist(event) {
    const nextOptIn = event.target.checked;
    setPersistOptIn(nextOptIn);
    syncPersistence(localNotes, nextOptIn);
  }

  function handleClearAllNotes() {
    setLocalNotes([]);
    clearSavedReferences();
    setStorageNotice('All local follow-up notes cleared from this browser.');
  }

  async function handleCopyText(key, text) {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopyStatus((prev) => ({ ...prev, [key]: 'copied' }));
        return;
      }
      setCopyStatus((prev) => ({ ...prev, [key]: 'failed' }));
    } catch {
      setCopyStatus((prev) => ({ ...prev, [key]: 'failed' }));
    }
  }

  function handleFlagFailedLink(urlKey) {
    if (!urlKey) return;
    setFailedUrls((prev) => (prev.includes(urlKey) ? prev : [...prev, urlKey]));
    setRetryStatus(
      'Link marked as failed. Entered location and description were preserved. Use the copyable URL, official directory, or call 112 for immediate danger.'
    );
  }

  function handleRetryLink(urlKey) {
    setFailedUrls((prev) => prev.filter((item) => item !== urlKey));
    setRetryStatus(
      isOnline
        ? 'Link reset for manual retry. Confirm the destination domain before entering any details.'
        : 'Still offline. Keep safety guidance visible and retry when connected.'
    );
  }

  function handleRetrySourceCheck() {
    setViewState('ready');
    setFailedUrls([]);
    setRetryStatus(
      isOnline
        ? 'Source checks refreshed without clearing your draft.'
        : 'You appear to be offline. Local safety instructions remain active and your draft was kept.'
    );
  }

  function renderContactChannel(channel, keyPrefix) {
    const linkCheck = channel.linkCheck || validateContactChannel(channel, failedUrlSet);
    const copyKey = `${keyPrefix}-copy`;
    const copyState = copyStatus[copyKey];
    const flagKey = channel.url || linkCheck.displayValue;

    if (!linkCheck.ok) {
      return (
        <div className="hazard-guide__fallback-box" role="status">
          <p className="hazard-guide__fallback-title">
            Contact link unavailable ({linkCheck.status})
          </p>
          <p>{linkCheck.fallbackMessage}</p>
          <p className="hazard-guide__mono">{linkCheck.displayValue}</p>
          <div className="hazard-guide__action-row">
            <button
              type="button"
              className="hazard-guide__btn-secondary"
              onClick={() => handleCopyText(copyKey, linkCheck.displayValue)}
            >
              {copyState === 'copied' ? 'Copied text' : 'Copy contact text'}
            </button>
            {linkCheck.status === 'failed_runtime' && (
              <button
                type="button"
                className="hazard-guide__btn-secondary"
                onClick={() => handleRetryLink(flagKey)}
              >
                Retry link
              </button>
            )}
            <span className="hazard-guide__inline-note">
              Manual directory: india.gov.in/official-website-states-and-union-territories
            </span>
          </div>
          {copyState === 'failed' && (
            <p role="alert" className="hazard-guide__field-error">
              Could not copy automatically. Select the text above and copy it manually.
            </p>
          )}
        </div>
      );
    }

    return (
      <div className="hazard-guide__contact-row">
        <a
          className="hazard-guide__ext-link"
          href={linkCheck.href}
          target={channel.type === 'tel' ? undefined : '_blank'}
          rel={channel.type === 'tel' ? undefined : 'noopener noreferrer'}
        >
          {channel.type === 'tel' ? `Call ${linkCheck.displayValue}` : linkCheck.displayValue}
        </a>
        <div className="hazard-guide__action-row">
          <button
            type="button"
            className="hazard-guide__btn-secondary"
            onClick={() => handleCopyText(copyKey, linkCheck.displayValue)}
          >
            {copyState === 'copied' ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            className="hazard-guide__btn-ghost"
            onClick={() => handleFlagFailedLink(flagKey)}
          >
            Link didn&apos;t open?
          </button>
        </div>
        {copyState === 'failed' && (
          <p role="alert" className="hazard-guide__field-error">
            Could not copy automatically. Select the link text and copy it manually.
          </p>
        )}
      </div>
    );
  }

  function renderSourceCard(source, keyPrefix) {
    const freshness = source.freshness || evaluateSourceFreshness(source, referenceDate);
    return (
      <article
        key={`${keyPrefix}-${source.id}`}
        className={`hazard-guide__source-card hazard-guide__source-card--${freshness.status}`}
      >
        <div className="hazard-guide__source-head">
          <h4>{source.title}</h4>
          <span className={`hazard-guide__badge hazard-guide__badge--${freshness.status}`}>
            {STATUS_LABELS[freshness.status] || freshness.label}
          </span>
        </div>
        <dl className="hazard-guide__meta-grid">
          <div>
            <dt>Issuing authority</dt>
            <dd>{source.issuingAuthority}</dd>
          </div>
          <div>
            <dt>Jurisdiction</dt>
            <dd>{source.jurisdiction}</dd>
          </div>
          <div>
            <dt>Last verified</dt>
            <dd>{source.lastVerifiedAt || 'Not recorded'}</dd>
          </div>
          <div>
            <dt>Publication date</dt>
            <dd>{source.publicationDate || 'Not recorded'}</dd>
          </div>
          <div>
            <dt>Next review due</dt>
            <dd>{source.nextReviewDue || 'Not recorded'}</dd>
          </div>
          <div>
            <dt>Review status</dt>
            <dd>{freshness.reason}</dd>
          </div>
        </dl>
        {source.helpline && (
          <p className="hazard-guide__note">
            <strong>Helpline note:</strong> {source.helpline} — {source.helplineNote}
          </p>
        )}
        <p className="hazard-guide__uncertainty">
          <strong>Uncertainty &amp; scope:</strong> {source.uncertaintyNote}
        </p>
        {renderContactChannel(
          { type: 'url', url: source.url, linkCheck: source.linkCheck },
          `${keyPrefix}-${source.id}`
        )}
      </article>
    );
  }

  return (
    <main className="hazard-guide" id="electrical-hazard-main">
      <StandardPageHeader
        eyebrow="Safety-first public electrical hazard guide"
        badgeText={`Guide v${GUIDE_VERSION}`}
        badgeType="warning"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Electrical Hazard Guide' },
        ]}
        title={
          plainLanguage
            ? 'Report fallen wires or broken transformers safely'
            : 'Fallen electrical wire and transformer hazard workflow'
        }
        subtitle={
          plainLanguage
            ? 'Stay far back and contact 112 or your power utility. Prepare a short note without sharing personal details.'
            : 'Prepare a privacy-minimized hazard summary from a safe distance and find official authority-routing sources. Civic Help Setu does not dispatch responders.'
        }
      >
        <button
          type="button"
          className="hazard-guide__btn-secondary"
          aria-pressed={plainLanguage}
          onClick={() => setPlainLanguage((prev) => !prev)}
        >
          {plainLanguage ? 'Plain language: ON' : 'Switch to plain language'}
        </button>
      </StandardPageHeader>

      <aside className="hazard-guide__emergency" role="alert" aria-live="assertive">
        <h2>
          {plainLanguage
            ? 'Immediate danger — stay far away'
            : 'Immediate danger: keep away and call emergency services'}
        </h2>
        <p>
          {plainLanguage
            ? 'Keep people, children, and animals far back. Do not touch, move, climb, inspect, fix, or take close-up photos of fallen wires, poles, or damaged transformers.'
            : 'Keep away, keep others away, and contact local emergency services or the responsible utility. Do not touch, move, climb, inspect, photograph at close range, or attempt repairs.'}
        </p>
        <div className="hazard-guide__emergency-actions">
          {renderContactChannel(
            { type: 'tel', value: '112', linkCheck: route.emergencyChannel },
            'emergency-112'
          )}
        </div>
        <p className="hazard-guide__emergency-meta">
          {route.emergencyChannel.note} Source: 112.gov.in (Ministry of Home Affairs, last verified{' '}
          {OFFICIAL_SOURCES[0].lastVerifiedAt}).
        </p>
      </aside>

      {!isOnline && (
        <section className="hazard-guide__banner hazard-guide__banner--offline" role="status">
          <strong>Offline mode:</strong> Live link verification cannot run while offline.
          Keep-away safety guidance stays available here, and your draft text is preserved.
          <button
            type="button"
            className="hazard-guide__btn-secondary"
            onClick={handleRetrySourceCheck}
          >
            Retry source check
          </button>
        </section>
      )}

      {staleSources.length > 0 && (
        <section className="hazard-guide__banner hazard-guide__banner--stale" role="status">
          <strong>Stale-data warning:</strong> {staleSources.length} source record
          {staleSources.length === 1 ? '' : 's'} exceed the maintainer review cadence (
          {EMERGENCY_REVIEW_DAYS} days for emergency guidance, {STANDARD_REVIEW_DAYS} days for
          standard references). Confirm contacts directly on official portals before relying on them.
        </section>
      )}

      {showSourceUnavailableNotice && isOnline && (
        <section className="hazard-guide__banner hazard-guide__banner--unavailable" role="status">
          <strong>Unavailable or incomplete source:</strong>{' '}
          {sourcesWithStatus.length === 0
            ? 'No regional official source records could be loaded.'
            : `${unavailableSources.length || 1} source or contact channel is unavailable, flagged as failed, or unmapped for this region.`}{' '}
          Fallback remains active: call 112 for immediate danger and check official state portals
          at <code>india.gov.in/official-website-states-and-union-territories</code>.
          <button
            type="button"
            className="hazard-guide__btn-secondary"
            onClick={handleRetrySourceCheck}
          >
            Retry source lookup
          </button>
        </section>
      )}

      {retryStatus && (
        <p className="hazard-guide__status-msg" role="status" aria-live="polite">
          {retryStatus}
        </p>
      )}

      {viewState === 'loading' && (
        <LoadingState
          title="Loading regional routing guidance"
          message="Checking official source metadata. Keep-away safety instructions above remain active."
        />
      )}

      {viewState === 'error' && (
        <ErrorState
          title="Unable to load regional source records"
          message="Source lookup failed, so Civic Help Setu cannot confirm local utility routes right now. Keep away from the hazard and dial 112 for immediate danger."
          errorCode="SOURCE_LOOKUP_FAILED"
          onRetry={handleRetrySourceCheck}
          retryLabel="Retry and keep my draft"
          fallbackContent={
            <p className="hazard-guide__note">
              Your entered location and description remain in memory for this visit.
            </p>
          }
        />
      )}

      {viewState === 'empty' && (
        <EmptyState
          title="No hazard report draft started"
          message="No saved local hazard notes or active report drafts are present. Start a privacy-minimized note from a safe distance if needed."
          actionLabel="Start a safe report note"
          onAction={() => setViewState('ready')}
          provenanceNote="Local preparation tool only — Civic Help Setu does not dispatch responders."
        />
      )}

      {viewState === 'ready' && (
        <>
          <div className="hazard-guide__tabs" role="tablist" aria-label="Electrical hazard workflow">
            {TABS.map((tab, index) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  className={`hazard-guide__tab${selected ? ' is-active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                >
                  {plainLanguage ? tab.plainLabel : tab.label}
                  {tab.id === 'followup' && localNotes.length > 0 ? ` (${localNotes.length})` : ''}
                </button>
              );
            })}
          </div>

          <section
            id="panel-report"
            role="tabpanel"
            aria-labelledby="tab-report"
            hidden={activeTab !== 'report'}
            className="hazard-guide__panel"
          >
            {Object.keys(formErrors).length > 0 && (
              <div
                ref={errorSummaryRef}
                tabIndex={-1}
                className="hazard-guide__error-summary"
                role="alert"
              >
                <h3>Fix the following before preparing your summary</h3>
                <ul>
                  {formErrors.hazardId && <li>{formErrors.hazardId}</li>}
                  {formErrors.location && <li>{formErrors.location}</li>}
                </ul>
              </div>
            )}

            <form className="hazard-guide__form" onSubmit={handlePrepareSummary} noValidate>
              <fieldset
                ref={hazardFieldsetRef}
                tabIndex={-1}
                className="hazard-guide__fieldset"
                aria-invalid={Boolean(formErrors.hazardId)}
              >
                <legend>
                  {plainLanguage
                    ? '1. What danger do you see?'
                    : '1. Choose a hazard category'}
                </legend>
                {ELECTRICAL_HAZARDS.map((item) => (
                  <label
                    className={`hazard-guide__option${hazardId === item.id ? ' is-selected' : ''}`}
                    key={item.id}
                  >
                    <input
                      type="radio"
                      name="hazard"
                      value={item.id}
                      checked={hazardId === item.id}
                      onChange={(event) => {
                        setHazardId(event.target.value);
                        setFormErrors((prev) => ({ ...prev, hazardId: undefined }));
                      }}
                    />
                    <span>
                      <strong>{plainLanguage ? item.plainLabel : item.label}</strong>
                      <small>{plainLanguage ? item.plainInstruction : item.instruction}</small>
                    </span>
                  </label>
                ))}
                {formErrors.hazardId && (
                  <p className="hazard-guide__field-error" role="alert">
                    {formErrors.hazardId}
                  </p>
                )}
              </fieldset>

              {selectedHazard?.urgent && (
                <p className="hazard-guide__urgent" role="status">
                  {plainLanguage
                    ? 'Urgent danger: call 112 and your power utility before writing this note.'
                    : 'Urgent route: prioritize emergency/utility contact over report preparation.'}
                </p>
              )}

              <div className="hazard-guide__grid-2">
                <div className="hazard-guide__field">
                  <label htmlFor="hazard-jurisdiction-search">
                    2. Search city/state (optional)
                  </label>
                  <input
                    id="hazard-jurisdiction-search"
                    type="text"
                    value={jurisdictionSearch}
                    maxLength={80}
                    onChange={(event) => setJurisdictionSearch(event.target.value)}
                    placeholder="e.g. Delhi, Bengaluru, Kolkata"
                  />
                  {jurisdictionMatch.status === 'partial' && (
                    <p className="hazard-guide__hint" role="status">
                      Partial match found ({jurisdictionMatch.matches.map((m) => m.stateHint).join(', ')}).
                      Select your exact region manually below rather than assuming one.
                    </p>
                  )}
                  {jurisdictionMatch.status === 'unknown' && (
                    <p className="hazard-guide__hint" role="status">
                      No local match in this catalog. Select &quot;Other State / UT / Rural area&quot;
                      for the safe national fallback.
                    </p>
                  )}
                  {jurisdictionMatch.status === 'exact' && (
                    <p className="hazard-guide__hint" role="status">
                      Suggested match: {jurisdictionMatch.matches[0].label}. Select it below to confirm.
                    </p>
                  )}
                </div>

                <div className="hazard-guide__field">
                  <label htmlFor="hazard-jurisdiction">Jurisdiction</label>
                  <select
                    id="hazard-jurisdiction"
                    value={jurisdictionId}
                    onChange={(event) => setJurisdictionId(event.target.value)}
                  >
                    {JURISDICTION_PROFILES.map((profile) => (
                      <option key={profile.id} value={profile.id}>
                        {profile.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <fieldset className="hazard-guide__fieldset">
                <legend>
                  {plainLanguage
                    ? '3. Who owns the pole, wire, or transformer?'
                    : '3. Suspected asset ownership'}
                </legend>
                <p className="hazard-guide__hint">
                  Do not approach equipment to read stickers or pole numbers. Choose &quot;Not sure&quot;
                  when ownership is unclear.
                </p>
                {ASSET_OWNERSHIP_OPTIONS.map((option) => (
                  <label
                    className={`hazard-guide__option${ownershipId === option.id ? ' is-selected' : ''}`}
                    key={option.id}
                  >
                    <input
                      type="radio"
                      name="ownership"
                      value={option.id}
                      checked={ownershipId === option.id}
                      onChange={(event) => setOwnershipId(event.target.value)}
                    />
                    <span>
                      <strong>{plainLanguage ? option.plainLabel : option.label}</strong>
                      <small>{option.summary}</small>
                    </span>
                  </label>
                ))}
              </fieldset>

              <fieldset className="hazard-guide__fieldset">
                <legend>
                  {plainLanguage
                    ? '4. How broad should your location be?'
                    : '4. Approximate-location control'}
                </legend>
                {LOCATION_PRECISION_MODES.map((mode) => (
                  <label
                    className={`hazard-guide__option${precisionMode === mode.id ? ' is-selected' : ''}`}
                    key={mode.id}
                  >
                    <input
                      type="radio"
                      name="precision"
                      value={mode.id}
                      checked={precisionMode === mode.id}
                      onChange={(event) => setPrecisionMode(event.target.value)}
                    />
                    <span>
                      <strong>{plainLanguage ? mode.plainLabel : mode.label}</strong>
                      <small>{mode.hint}</small>
                    </span>
                  </label>
                ))}
              </fieldset>

              <div className="hazard-guide__field">
                <label htmlFor="hazard-location">
                  {plainLanguage ? 'Approximate place' : 'Approximate location'}
                </label>
                <input
                  ref={locationInputRef}
                  id="hazard-location"
                  type="text"
                  value={location}
                  maxLength={160}
                  aria-invalid={Boolean(formErrors.location)}
                  onChange={(event) => {
                    setLocation(event.target.value);
                    setKeepSeparateConfirmed(false);
                    setDuplicateOfRef('');
                    setFormErrors((prev) => ({ ...prev, location: undefined }));
                  }}
                  placeholder="Landmark, junction, or broad area"
                />
                <p className="hazard-guide__hint">
                  Avoid full addresses, house/flat numbers, names, phone numbers, or IDs.
                </p>
                {coarsenedPreview && coarsenedPreview !== location.trim() && (
                  <p className="hazard-guide__privacy-preview" role="status">
                    Summary will use coarsened location: <strong>{coarsenedPreview}</strong>
                  </p>
                )}
                {formErrors.location && (
                  <p className="hazard-guide__field-error" role="alert">
                    {formErrors.location}
                  </p>
                )}
              </div>

              <div className="hazard-guide__field">
                <label htmlFor="hazard-description">
                  Safe-distance description (optional)
                </label>
                <textarea
                  id="hazard-description"
                  value={description}
                  maxLength={500}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="What can be seen safely from where you are standing?"
                />
                <p className="hazard-guide__hint">
                  Do not approach for a better photograph, label reading, or measurement. No photo
                  upload is requested.
                </p>
              </div>

              {piiWarnings.length > 0 && (
                <div className="hazard-guide__pii-warning" role="alert">
                  <strong>Personal or precise details detected — will be removed in summary:</strong>
                  <ul>
                    {piiWarnings.map((warning) => (
                      <li key={warning.type}>{warning.label}</li>
                    ))}
                  </ul>
                </div>
              )}

              {duplicateMatches.length > 0 && (
                <div className="hazard-guide__duplicate-box" role="status">
                  <h3>
                    {duplicateMatches[0].matchType === 'possible_duplicate'
                      ? 'Possible duplicate hazard report detected'
                      : 'Related hazard note found nearby'}
                  </h3>
                  <p>{duplicateMatches[0].guidance}</p>
                  <ul>
                    {duplicateMatches.map((match) => (
                      <li key={match.referenceId}>
                        <strong>{match.referenceId}</strong> — {match.hazardLabel} ({match.location})
                        <button
                          type="button"
                          className="hazard-guide__btn-secondary"
                          onClick={() => {
                            setDuplicateOfRef(match.referenceId);
                            setKeepSeparateConfirmed(false);
                          }}
                        >
                          {duplicateOfRef === match.referenceId
                            ? 'Linked to this note'
                            : 'Refer to existing note'}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <label className="hazard-guide__checkbox">
                    <input
                      type="checkbox"
                      checked={keepSeparateConfirmed}
                      onChange={(event) => {
                        setKeepSeparateConfirmed(event.target.checked);
                        if (event.target.checked) setDuplicateOfRef('');
                      }}
                    />
                    <span>This is a separate hazard — keep it as a distinct local note</span>
                  </label>
                </div>
              )}

              <div className="hazard-guide__action-row">
                <button type="submit" className="hazard-guide__btn-primary">
                  Prepare report summary
                </button>
                <button
                  type="button"
                  className="hazard-guide__btn-secondary"
                  onClick={() => {
                    setHazardId('');
                    setLocation('');
                    setDescription('');
                    setSummary('');
                    setLastRefId('');
                    setDuplicateOfRef('');
                    setKeepSeparateConfirmed(false);
                    setFormErrors({});
                  }}
                >
                  Clear form
                </button>
              </div>
            </form>

            {summary && (
              <section className="hazard-guide__summary" aria-live="polite">
                <h2>Prepared report summary (local only)</h2>
                <p className="hazard-guide__hint">
                  This text is NOT sent to Civic Help Setu or any utility. Share only what is needed
                  with the official channel.
                </p>
                <pre>{summary}</pre>
                <div className="hazard-guide__action-row">
                  <button
                    type="button"
                    className="hazard-guide__btn-primary"
                    onClick={() => handleCopyText('summary', summary)}
                  >
                    {copyStatus.summary === 'copied' ? 'Summary copied' : 'Copy summary'}
                  </button>
                  <button
                    type="button"
                    className="hazard-guide__btn-secondary"
                    onClick={() => {
                      const ok = downloadSummaryText(summary);
                      setDownloadStatus(
                        ok
                          ? 'Downloaded electrical-hazard-local-note.txt.'
                          : 'Download unavailable in this browser. Copy the summary manually.'
                      );
                    }}
                  >
                    Download .txt
                  </button>
                  <button
                    type="button"
                    className="hazard-guide__btn-secondary"
                    onClick={handleSaveLocalNote}
                  >
                    Save local follow-up note
                  </button>
                </div>
                {copyStatus.summary === 'failed' && (
                  <p role="alert" className="hazard-guide__field-error">
                    Could not copy automatically. Select the summary text above and copy it manually.
                  </p>
                )}
                {downloadStatus && (
                  <p role="status" className="hazard-guide__status-msg">
                    {downloadStatus}
                  </p>
                )}
              </section>
            )}

            <section className="hazard-guide__routing" aria-labelledby="routing-heading">
              <h2 id="routing-heading">Authority routing &amp; official sources</h2>
              <p className="hazard-guide__uncertainty">
                <strong>Jurisdiction:</strong> {route.jurisdiction.label}.{' '}
                {route.jurisdiction.uncertaintyNote}
              </p>
              <ul className="hazard-guide__guidance-list">
                {route.routeGuidance.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <div className="hazard-guide__source-list">
                {route.primarySources.map((source) => renderSourceCard(source, 'route'))}
              </div>
              {route.escalationSources.length > 0 && (
                <>
                  <h3>Non-emergency follow-up &amp; escalation references</h3>
                  <div className="hazard-guide__source-list">
                    {route.escalationSources.map((source) =>
                      renderSourceCard(source, 'escalation')
                    )}
                  </div>
                </>
              )}
            </section>
          </section>

          <section
            id="panel-followup"
            role="tabpanel"
            aria-labelledby="tab-followup"
            hidden={activeTab !== 'followup'}
            className="hazard-guide__panel"
          >
            <h2>Follow-up reference guidance</h2>
            <p className="hazard-guide__hint">
              Civic Help Setu cannot track official utility tickets. Keep personal details out of
              these local notes.
            </p>
            <div className="hazard-guide__storage-bar">
              <label className="hazard-guide__checkbox">
                <input
                  type="checkbox"
                  checked={persistOptIn}
                  onChange={handleTogglePersist}
                />
                <span>
                  Opt in to save sanitised notes in this browser (off by default — memory-only)
                </span>
              </label>
              {localNotes.length > 0 && (
                <button
                  type="button"
                  className="hazard-guide__btn-secondary"
                  onClick={handleClearAllNotes}
                >
                  Clear all local notes
                </button>
              )}
            </div>
            {storageNotice && (
              <p className="hazard-guide__status-msg" role="status">
                {storageNotice}
              </p>
            )}

            <div className="hazard-guide__checklist">
              <h3>What to record when you contact the authority</h3>
              <ul>
                {FOLLOW_UP_CHECKLIST.map((item) => (
                  <li key={item.id}>{plainLanguage ? item.plainLabel : item.label}</li>
                ))}
              </ul>
            </div>

            {localNotes.length === 0 ? (
              <EmptyState
                title="No local follow-up notes yet"
                message="Prepare a report summary and select 'Save local follow-up note' to track an official docket number locally."
                actionLabel="Go to report form"
                onAction={() => setActiveTab('report')}
                provenanceNote="Notes remain in this browser only and are never uploaded."
              />
            ) : (
              <div className="hazard-guide__notes-list">
                {localNotes.map((note) => (
                  <article key={note.referenceId} className="hazard-guide__note-card">
                    <div className="hazard-guide__source-head">
                      <h3>{note.hazardLabel}</h3>
                      <span className="hazard-guide__badge hazard-guide__badge--neutral">
                        {note.referenceId} (local only)
                      </span>
                    </div>
                    <p className="hazard-guide__hint">
                      Area: <strong>{note.location || 'Not provided'}</strong> · Recorded:{' '}
                      {note.createdAt}
                      {note.duplicateOfRef ? ` · Linked to ${note.duplicateOfRef}` : ''}
                      {note.keepSeparateConfirmed ? ' · Confirmed separate hazard' : ''}
                    </p>
                    <div className="hazard-guide__grid-2">
                      <div className="hazard-guide__field">
                        <label htmlFor={`docket-${note.referenceId}`}>
                          Official docket / complaint number (from authority)
                        </label>
                        <input
                          id={`docket-${note.referenceId}`}
                          type="text"
                          value={note.officialDocketNumber || ''}
                          maxLength={48}
                          onChange={(event) =>
                            updateLocalNoteField(
                              note.referenceId,
                              'officialDocketNumber',
                              event.target.value
                            )
                          }
                          placeholder="Enter ticket number given by 112/DISCOM"
                        />
                      </div>
                      <div className="hazard-guide__field">
                        <label htmlFor={`authority-${note.referenceId}`}>
                          Office / utility contacted
                        </label>
                        <input
                          id={`authority-${note.referenceId}`}
                          type="text"
                          value={note.authorityContacted || ''}
                          maxLength={120}
                          onChange={(event) =>
                            updateLocalNoteField(
                              note.referenceId,
                              'authorityContacted',
                              event.target.value
                            )
                          }
                          placeholder="e.g. Local DISCOM control room"
                        />
                      </div>
                    </div>
                    <div className="hazard-guide__action-row">
                      <button
                        type="button"
                        className="hazard-guide__btn-secondary"
                        onClick={() =>
                          updateLocalNoteField(
                            note.referenceId,
                            'status',
                            note.status === 'reported_externally'
                              ? 'closed_locally'
                              : 'reported_externally'
                          )
                        }
                      >
                        {note.status === 'reported_externally'
                          ? 'Mark resolved locally'
                          : 'Mark reported to authority'}
                      </button>
                      <button
                        type="button"
                        className="hazard-guide__btn-ghost"
                        onClick={() => removeLocalNote(note.referenceId)}
                      >
                        Remove note
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section
            id="panel-sources"
            role="tabpanel"
            aria-labelledby="tab-sources"
            hidden={activeTab !== 'sources'}
            className="hazard-guide__panel"
          >
            <h2>Jurisdiction and official source provenance</h2>
            <p className="hazard-guide__hint">
              Utility ownership and emergency channels vary. Emergency guidance is reviewed every{' '}
              {EMERGENCY_REVIEW_DAYS} days; standard references every {STANDARD_REVIEW_DAYS} days.
              Dates reflect manual checks recorded in repository documentation — never live feed
              status.
            </p>
            <div className="hazard-guide__grid-2">
              <div className="hazard-guide__field">
                <label htmlFor="source-filter">Filter sources</label>
                <select
                  id="source-filter"
                  value={sourceFilter}
                  onChange={(event) => setSourceFilter(event.target.value)}
                >
                  <option value="all">All sources</option>
                  <option value="national">Emergency &amp; central</option>
                  <option value="local">State &amp; municipal</option>
                  <option value="attention">Needs attention (stale / conflict / unavailable)</option>
                </select>
              </div>
              <div className="hazard-guide__field">
                <label htmlFor="source-sort">Sort sources</label>
                <select
                  id="source-sort"
                  value={sourceSort}
                  onChange={(event) => setSourceSort(event.target.value)}
                >
                  <option value="newest">Last verified (newest first)</option>
                  <option value="oldest">Last verified (oldest first)</option>
                  <option value="status">Review status</option>
                </select>
              </div>
            </div>

            {filteredSources.length === 0 ? (
              <EmptyState
                title="No matching source records"
                message="Change the filter to inspect available official references, or rely on 112 and india.gov.in for manual verification."
                actionLabel="Show all sources"
                onAction={() => setSourceFilter('all')}
              />
            ) : (
              <div className="hazard-guide__source-list">
                {filteredSources.map((source) => renderSourceCard(source, 'catalog'))}
              </div>
            )}

            <dl className="hazard-guide__governance">
              <dt>Source ownership</dt>
              <dd>
                Issuing agencies own their regulations and portals. Civic Help Setu maintainers
                record verified links via reviewed pull requests in{' '}
                <code>src/services/electricalHazardGuideService.js</code>.
              </dd>
              <dt>Dispatch status</dt>
              <dd>Civic Help Setu does not dispatch responders or transmit hazard reports.</dd>
              <dt>Reference date used for staleness checks</dt>
              <dd>{referenceDate}</dd>
            </dl>
          </section>
        </>
      )}
    </main>
  );
}
