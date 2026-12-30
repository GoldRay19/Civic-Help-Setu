import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  EMERGENCY_ADVISORIES,
  OFFICIAL_SOURCES,
  ORIGIN_TYPES,
  REVIEW_STATUSES,
  SUPPORTED_LANGUAGES,
  WORKSPACE_META,
} from './catalog.js';
import {
  buildReviewAuditCsv,
  clearWorkspaceState,
  diffSourceRevisions,
  evaluateAdvisoryExpiry,
  evaluateApprovalReadiness,
  evaluateSourceHealth,
  isTranslationStale,
  loadSavedWorkspaceState,
  saveWorkspaceState,
  simulateSourceRevision,
  transitionTranslationStatus,
} from './engine.js';
import { redactSensitiveText } from './privacy.js';
import './workspace.css';

const TABS = [
  { id: 'review', label: 'Side-by-Side Review' },
  { id: 'history', label: 'Revision History' },
  { id: 'sources', label: 'Official Sources' },
];

function createEmptyTranslation(advisory) {
  return {
    text: '',
    origin: 'machine_draft',
    status: 'machine_draft',
    translatedFromRevision: advisory.sourceRevision,
    preservedAuthority: advisory.authorityName,
    preservedArea: advisory.affectedArea,
    preservedIssueTime: advisory.issueTimeDisplay,
    preservedExpiryTime: advisory.expiryTimeDisplay,
    precedenceAcknowledged: false,
    reviewerRole: 'Unassigned',
    lastUpdatedDisplay: 'Not yet saved',
    revisionHistory: [],
  };
}

function cloneAdvisories(list) {
  return list.map((adv) => ({
    ...adv,
    criticalWarnings: adv.criticalWarnings.map((w) => ({ ...w })),
    translations: Object.fromEntries(
      Object.entries(adv.translations || {}).map(([lang, tr]) => [
        lang,
        {
          ...tr,
          revisionHistory: Array.isArray(tr.revisionHistory)
            ? tr.revisionHistory.map((h) => ({ ...h }))
            : [],
        },
      ]),
    ),
  }));
}

function getBadgeClass(tone) {
  switch (tone) {
    case 'verified':
      return 'entr-badge entr-badge--verified';
    case 'warning':
    case 'aging':
      return 'entr-badge entr-badge--warning';
    case 'stale':
      return 'entr-badge entr-badge--stale';
    case 'danger':
    case 'unavailable':
      return 'entr-badge entr-badge--danger';
    case 'info':
      return 'entr-badge entr-badge--info';
    default:
      return 'entr-badge entr-badge--muted';
  }
}

export default function EmergencyNoticeTranslationReview({
  initialAdvisories = EMERGENCY_ADVISORIES,
  initialSources = OFFICIAL_SOURCES,
  referenceIso = WORKSPACE_META.referenceIso,
  initialFeedMode = 'ready',
}) {
  const [advisories, setAdvisories] = useState(() => {
    const saved = loadSavedWorkspaceState();
    return Array.isArray(saved?.advisories) && saved.advisories.length > 0
      ? saved.advisories
      : cloneAdvisories(initialAdvisories);
  });
  const [storageConsent, setStorageConsent] = useState(
    () => Boolean(loadSavedWorkspaceState()),
  );
  const [feedMode, setFeedMode] = useState(initialFeedMode);
  const [retryCount, setRetryCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedAdvisoryId, setSelectedAdvisoryId] = useState(
    initialAdvisories[0]?.id || '',
  );
  const [selectedLang, setSelectedLang] = useState('hi');
  const [activeTab, setActiveTab] = useState('review');
  const [reviewerRole, setReviewerRole] = useState('Editorial reviewer');
  const [reviewNote, setReviewNote] = useState('');
  const [revisionNote, setRevisionNote] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [redactionNotice, setRedactionNotice] = useState('');
  const tabRefs = useRef([]);

  const sourceMap = useMemo(
    () => new Map(initialSources.map((s) => [s.id, s])),
    [initialSources],
  );

  const filteredAdvisories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return advisories.filter((adv) => {
      const source = sourceMap.get(adv.sourceId);
      const sourceHealth = evaluateSourceHealth(source, referenceIso);
      const expiry = evaluateAdvisoryExpiry(adv, referenceIso);
      const entries = Object.values(adv.translations || {});
      const hasStale =
        entries.some((tr) => isTranslationStale(adv, tr) || tr.status === 'stale_source_revised') ||
        sourceHealth.status === 'stale';
      const hasMachineDraft = entries.some((tr) => tr.origin === 'machine_draft');

      if (statusFilter === 'machine_draft' && !hasMachineDraft) return false;
      if (statusFilter === 'stale' && !hasStale) return false;
      if (statusFilter === 'unavailable' && sourceHealth.status !== 'unavailable') return false;
      if (statusFilter === 'expired' && !expiry.isExpired) return false;

      if (!q) return true;
      return [
        adv.code,
        adv.hazardType,
        adv.authorityName,
        adv.affectedArea,
        adv.jurisdiction,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [advisories, searchQuery, statusFilter, sourceMap, referenceIso]);

  const activeAdvisory = useMemo(() => {
    const inFiltered = filteredAdvisories.find((a) => a.id === selectedAdvisoryId);
    return inFiltered || filteredAdvisories[0] || null;
  }, [filteredAdvisories, selectedAdvisoryId]);

  const activeSource = activeAdvisory ? sourceMap.get(activeAdvisory.sourceId) : null;
  const activeTranslation = useMemo(() => {
    if (!activeAdvisory) return null;
    return activeAdvisory.translations?.[selectedLang] || createEmptyTranslation(activeAdvisory);
  }, [activeAdvisory, selectedLang]);

  const readiness = useMemo(() => {
    if (!activeAdvisory || !activeTranslation) return null;
    return evaluateApprovalReadiness({
      advisory: activeAdvisory,
      source: activeSource,
      langCode: selectedLang,
      translation: activeTranslation,
      referenceIso,
    });
  }, [activeAdvisory, activeSource, selectedLang, activeTranslation, referenceIso]);

  const revisionDiff = useMemo(() => {
    if (!activeAdvisory?.previousSourceText) return null;
    return diffSourceRevisions(activeAdvisory.previousSourceText, activeAdvisory.authoritativeText);
  }, [activeAdvisory]);

  const metrics = useMemo(() => {
    let machineDrafts = 0;
    let stalePairs = 0;
    let unavailableSources = 0;
    let approvedPairs = 0;
    for (const adv of advisories) {
      const sh = evaluateSourceHealth(sourceMap.get(adv.sourceId), referenceIso);
      if (sh.status === 'unavailable') unavailableSources += 1;
      for (const tr of Object.values(adv.translations || {})) {
        if (tr.origin === 'machine_draft') machineDrafts += 1;
        if (isTranslationStale(adv, tr) || tr.status === 'stale_source_revised') stalePairs += 1;
        if (tr.status === 'approved_for_sharing') approvedPairs += 1;
      }
    }
    return {
      totalAdvisories: advisories.length,
      machineDrafts,
      stalePairs,
      unavailableSources,
      approvedPairs,
    };
  }, [advisories, sourceMap, referenceIso]);

  const persistIfConsented = (nextList, consented = storageConsent) => {
    if (consented) {
      saveWorkspaceState(nextList, true);
    }
  };

  const updateTranslation = (advisoryId, langCode, updater) => {
    setAdvisories((prev) => {
      const next = prev.map((adv) => {
        if (adv.id !== advisoryId) return adv;
        const current = adv.translations?.[langCode] || createEmptyTranslation(adv);
        return {
          ...adv,
          translations: {
            ...adv.translations,
            [langCode]: updater(adv, current),
          },
        };
      });
      persistIfConsented(next);
      return next;
    });
  };

  const handleFieldRedaction = (rawValue) => {
    const res = redactSensitiveText(rawValue);
    if (res.redacted) {
      setRedactionNotice(
        `Sensitive data redacted (${res.findings.map((f) => f.label).join(', ')}). Do not enter personal identifiers.`,
      );
    }
    return res.sanitized;
  };

  const handleDraftChange = (field, rawValue) => {
    if (!activeAdvisory) return;
    const sanitized = field === 'precedenceAcknowledged' ? rawValue : handleFieldRedaction(rawValue);
    updateTranslation(activeAdvisory.id, selectedLang, (_adv, current) => ({
      ...current,
      [field]: sanitized,
    }));
    setFeedback({ type: '', message: '' });
  };

  const handleSyncMetadataFromSource = () => {
    if (!activeAdvisory) return;
    updateTranslation(activeAdvisory.id, selectedLang, (adv, current) => ({
      ...current,
      translatedFromRevision: adv.sourceRevision,
      preservedAuthority: adv.authorityName,
      preservedArea: adv.affectedArea,
      preservedIssueTime: adv.issueTimeDisplay,
      preservedExpiryTime: adv.expiryTimeDisplay,
      status:
        current.status === 'stale_source_revised' ? 'human_review_required' : current.status,
      lastUpdatedDisplay: WORKSPACE_META.referenceDisplayIst,
      revisionHistory: [
        ...(current.revisionHistory || []),
        {
          rev: (current.revisionHistory?.length || 0) + 1,
          at: WORKSPACE_META.referenceDisplayIst,
          sourceRev: adv.sourceRevision,
          origin: current.origin,
          status:
            current.status === 'stale_source_revised' ? 'human_review_required' : current.status,
          actorRole: handleFieldRedaction(reviewerRole) || 'Editorial reviewer',
          note: `Synced authority, affected area, issue time, and expiry to source revision v${adv.sourceRevision}.`,
        },
      ],
    }));
    setFeedback({
      type: 'success',
      message: `Synced metadata to source revision v${activeAdvisory.sourceRevision}. Re-check warnings and switch origin from machine draft before approving.`,
    });
  };

  const handleTransition = (nextStatus) => {
    if (!activeAdvisory || !activeTranslation) return;
    const result = transitionTranslationStatus({
      advisory: activeAdvisory,
      source: activeSource,
      langCode: selectedLang,
      translation: activeTranslation,
      nextStatus,
      actorRole: handleFieldRedaction(reviewerRole),
      note: handleFieldRedaction(reviewNote),
      referenceIso,
    });
    if (!result.ok) {
      setFeedback({ type: 'danger', message: result.error });
      return;
    }
    updateTranslation(activeAdvisory.id, selectedLang, () => result.translation);
    setReviewNote('');
    setFeedback({
      type: 'success',
      message: `Review status updated to "${REVIEW_STATUSES[nextStatus]?.label || nextStatus}".`,
    });
  };

  const handleSimulateRevision = () => {
    if (!activeAdvisory) return;
    const extraLine =
      'Revised official update: verify local district shelter guidance before travel and do not enter flooded or cordoned zones.';
    const nextNote =
      handleFieldRedaction(revisionNote) ||
      'Simulated official source revision to verify stale-translation flagging.';
    setAdvisories((prev) => {
      const next = prev.map((adv) => {
        if (adv.id !== activeAdvisory.id) return adv;
        const revisedText = adv.authoritativeText.includes(extraLine)
          ? `${adv.authoritativeText} Updated bulletin window.`
          : `${adv.authoritativeText} ${extraLine}`;
        return simulateSourceRevision(adv, {
          revisedText,
          note: nextNote,
        });
      });
      persistIfConsented(next);
      return next;
    });
    setRevisionNote('');
    setFeedback({
      type: 'stale',
      message:
        'Source notice revised. Existing translations were marked "Stale — source revised" and approval is now blocked until re-reviewed.',
    });
  };

  const handleExportCsv = () => {
    const csv = buildReviewAuditCsv(advisories, sourceMap, referenceIso);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'emergency-notice-translation-audit.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setFeedback({ type: 'success', message: 'Audit CSV generated safely (formula-injection neutralized).' });
  };

  const handleConsentToggle = (checked) => {
    setStorageConsent(checked);
    if (checked) {
      saveWorkspaceState(advisories, true);
      setFeedback({ type: 'success', message: 'Local draft saving enabled for this browser only.' });
    } else {
      clearWorkspaceState();
      setFeedback({ type: 'muted', message: 'Local saving disabled and saved browser drafts cleared.' });
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
  };

  const handleResetSamples = () => {
    clearWorkspaceState();
    setStorageConsent(false);
    setAdvisories(cloneAdvisories(initialAdvisories));
    setSelectedAdvisoryId(initialAdvisories[0]?.id || '');
    setSelectedLang('hi');
    setFeedback({ type: 'muted', message: 'Workspace reset to illustrative sample advisories.' });
    setRedactionNotice('');
  };

  const handleRetryFeed = () => {
    setRetryCount((c) => c + 1);
    setFeedMode('ready');
    setFeedback({ type: 'muted', message: 'Reloaded static illustrative snapshot.' });
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TABS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  const selectedLangMeta =
    SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang) || SUPPORTED_LANGUAGES[0];

  const activeStatusMeta = activeTranslation
    ? REVIEW_STATUSES[activeTranslation.status] || REVIEW_STATUSES.machine_draft
    : null;

  return (
    <main className="entr-workspace" id="entr-main">
      <a className="entr-skip-link" href="#entr-content">
        Skip to review workspace
      </a>
      <div className="entr-container">
        <StandardPageHeader
          align="left"
          eyebrow="Emergency Communication Review"
          badgeText="Human Review Required"
          badgeType="warning"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Notice Translation & Review' },
          ]}
          title="Emergency Notice Translation & Plain-Language Review Workspace"
          subtitle="Translate official emergency advisories into local languages and plain language while preserving issuing authority, affected area, issue time, expiry, and critical warnings."
          style={{ marginBottom: '1.25rem' }}
        />

        <div className="entr-banner-grid" role="region" aria-label="Authoritative notice rules">
          <div className="entr-banner entr-banner--precedence">
            <strong>Original official notice always prevails</strong>
            Machine-generated translations and plain-language drafts are marked for human review
            and never replace the authoritative advisory published by the issuing authority.
          </div>
          <div className="entr-banner entr-banner--snapshot">
            <strong>{WORKSPACE_META.dataStatusLabel}</strong>
            Snapshot reference: {WORKSPACE_META.referenceDisplayIst}. Independent informational
            workspace — not a government alert portal. No invented helpline contacts, shelter
            availability, or response timelines.
          </div>
        </div>

        <section className="entr-metrics" aria-label="Workspace review summary">
          <div className="entr-metric">
            <div className="entr-metric__value">{metrics.totalAdvisories}</div>
            <div className="entr-metric__label">Illustrative advisories</div>
          </div>
          <div className="entr-metric">
            <div className="entr-metric__value">{metrics.machineDrafts}</div>
            <div className="entr-metric__label">Machine drafts awaiting review</div>
          </div>
          <div className="entr-metric">
            <div className="entr-metric__value">{metrics.stalePairs}</div>
            <div className="entr-metric__label">Stale translations (source revised)</div>
          </div>
          <div className="entr-metric">
            <div className="entr-metric__value">{metrics.unavailableSources}</div>
            <div className="entr-metric__label">Unavailable source feeds</div>
          </div>
          <div className="entr-metric">
            <div className="entr-metric__value">{metrics.approvedPairs}</div>
            <div className="entr-metric__label">Human-reviewed translations</div>
          </div>
        </section>

        <section className="entr-controls" aria-label="Filter advisories and display state">
          <div className="entr-field">
            <label htmlFor="entr-search">Search advisories</label>
            <input
              id="entr-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Hazard, district, authority, code"
            />
          </div>
          <div className="entr-field">
            <label htmlFor="entr-status-filter">Review or source filter</label>
            <select
              id="entr-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All advisories</option>
              <option value="machine_draft">Contains machine draft</option>
              <option value="stale">Stale translation or source</option>
              <option value="unavailable">Unavailable source</option>
              <option value="expired">Expired advisory</option>
            </select>
          </div>
          <div className="entr-field">
            <label htmlFor="entr-lang-select">Target language</label>
            <select
              id="entr-lang-select"
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label} ({lang.nativeLabel})
                </option>
              ))}
            </select>
          </div>
          <div className="entr-field">
            <label htmlFor="entr-feed-mode">Feed state preview</label>
            <select
              id="entr-feed-mode"
              value={feedMode}
              onChange={(e) => setFeedMode(e.target.value)}
            >
              <option value="ready">Snapshot ready</option>
              <option value="loading">Loading state</option>
              <option value="error">Error state</option>
              <option value="empty">Empty state</option>
            </select>
          </div>
        </section>

        {feedback.message && (
          <div
            className={`entr-banner entr-banner--${feedback.type || 'muted'}`}
            role={feedback.type === 'danger' ? 'alert' : 'status'}
            aria-live={feedback.type === 'danger' ? 'assertive' : 'polite'}
          >
            {feedback.message}
          </div>
        )}

        {redactionNotice && (
          <div className="entr-banner entr-banner--stale" role="status" aria-live="polite">
            <strong>Privacy protection applied</strong>
            {redactionNotice}
          </div>
        )}

        <div id="entr-content">
          {feedMode === 'loading' ? (
            <LoadingState
              title="Loading emergency advisories"
              message="Fetching static advisory snapshot and checking source verification dates..."
            />
          ) : feedMode === 'error' ? (
            <ErrorState
              title="Unable to load advisory feed"
              errorCode="FEED_UNAVAILABLE"
              message="The advisory snapshot could not be loaded right now. Verify active warnings directly on official NDMA, IMD, CWC, or INCOIS portals."
              onRetry={handleRetryFeed}
              retryLabel="Reload snapshot"
              retryCount={retryCount}
              maxRetries={3}
            />
          ) : feedMode === 'empty' || filteredAdvisories.length === 0 ? (
            <EmptyState
              title="No matching emergency advisories"
              message="No advisories match your current search or filter. Do not assume there are no active official alerts — check official authority portals directly."
              actionLabel={feedMode === 'empty' ? 'Restore snapshot' : 'Reset filters'}
              onAction={feedMode === 'empty' ? handleRetryFeed : handleResetFilters}
              provenanceNote="Static illustrative snapshot; no live government alert feed is connected."
            />
          ) : (
            <>
              <div className="entr-advisory-list" role="group" aria-label="Select advisory">
                {filteredAdvisories.map((adv) => {
                  const srcHealth = evaluateSourceHealth(sourceMap.get(adv.sourceId), referenceIso);
                  const exp = evaluateAdvisoryExpiry(adv, referenceIso);
                  const isSelected = adv.id === activeAdvisory?.id;
                  const tr = adv.translations?.[selectedLang];
                  const stale = tr ? isTranslationStale(adv, tr) || tr.status === 'stale_source_revised' : false;
                  return (
                    <button
                      key={adv.id}
                      type="button"
                      className="entr-advisory-btn"
                      aria-pressed={isSelected}
                      onClick={() => {
                        setSelectedAdvisoryId(adv.id);
                        setFeedback({ type: '', message: '' });
                      }}
                    >
                      <span className="entr-advisory-btn__title">
                        {adv.hazardType} ({adv.code})
                      </span>
                      <span className="entr-advisory-btn__meta">
                        {adv.authorityName} · Source rev v{adv.sourceRevision}
                      </span>
                      <span className="entr-badge-row">
                        <span className={getBadgeClass(srcHealth.status)}>
                          {srcHealth.label}
                        </span>
                        {exp.isExpired && (
                          <span className={getBadgeClass('danger')}>Expired</span>
                        )}
                        {stale && (
                          <span className={getBadgeClass('stale')}>Stale translation</span>
                        )}
                        {tr?.origin === 'machine_draft' && (
                          <span className={getBadgeClass('warning')}>Machine draft</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="entr-tablist" role="tablist" aria-label="Workspace sections">
                {TABS.map((tab, idx) => (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    id={`entr-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    className="entr-tab"
                    aria-selected={activeTab === tab.id}
                    aria-controls={`entr-tabpanel-${tab.id}`}
                    tabIndex={activeTab === tab.id ? 0 : -1}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === 'review' && activeAdvisory && activeTranslation && readiness && (
                <section
                  id="entr-tabpanel-review"
                  role="tabpanel"
                  aria-labelledby="entr-tab-review"
                  className="entr-panel"
                >
                  <h2>
                    Side-by-side review: {activeAdvisory.hazardType} — {selectedLangMeta.label}
                  </h2>

                  {readiness.sourceHealth.status === 'unavailable' && (
                    <div className="entr-banner entr-banner--danger" role="alert">
                      <strong>Official source unavailable</strong>
                      {readiness.sourceHealth.reason} Do not publish placeholder translations.
                      {readiness.sourceHealth.safeUrl && (
                        <>
                          {' '}
                          Check directly at{' '}
                          <a
                            className="entr-link"
                            href={readiness.sourceHealth.safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {readiness.sourceHealth.safeUrl}
                          </a>
                          .
                        </>
                      )}
                    </div>
                  )}

                  {readiness.sourceHealth.status === 'stale' && (
                    <div className="entr-banner entr-banner--stale" role="status">
                      <strong>Stale official source verification</strong>
                      {readiness.sourceHealth.reason} Last verified: {activeSource?.lastVerifiedDate}.
                    </div>
                  )}

                  {readiness.expiry.isExpired && (
                    <div className="entr-banner entr-banner--danger" role="status">
                      <strong>Expired emergency advisory</strong>
                      {readiness.expiry.detail}
                    </div>
                  )}

                  {readiness.stale && (
                    <div className="entr-banner entr-banner--stale" role="alert">
                      <strong>Stale translation detected</strong>
                      This {selectedLangMeta.label} translation was created from source revision v
                      {activeTranslation.translatedFromRevision}, but the authoritative notice is now
                      at revision v{activeAdvisory.sourceRevision}. Update the translation and sync
                      metadata before approval.
                    </div>
                  )}

                  {activeAdvisory.previousSourceText && revisionDiff?.hasChanges && (
                    <div className="entr-diff-box" aria-label="Source notice revision diff">
                      <strong>
                        Source revised: v{activeAdvisory.previousSourceRevision} → v
                        {activeAdvisory.sourceRevision} ({activeAdvisory.sourceRevisedAtDisplay})
                      </strong>
                      <div>{activeAdvisory.sourceRevisionNote}</div>
                      <ul className="entr-diff-list">
                        {revisionDiff.removed.map((line, i) => (
                          <li key={`rem-${i}`} className="entr-diff-removed">
                            Removed: {line}
                          </li>
                        ))}
                        {revisionDiff.added.map((line, i) => (
                          <li key={`add-${i}`} className="entr-diff-added">
                            Added: {line}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="entr-side-by-side">
                    <article
                      className="entr-pane entr-pane--source"
                      aria-label="Authoritative source notice"
                    >
                      <div className="entr-badge-row">
                        <span className="entr-badge entr-badge--warning">
                          Authoritative source (rev v{activeAdvisory.sourceRevision})
                        </span>
                        <span className="entr-badge entr-badge--info">
                          Illustrative sample
                        </span>
                        <span className={getBadgeClass(readiness.sourceHealth.status)}>
                          {readiness.sourceHealth.label}
                        </span>
                      </div>

                      <p className="entr-source-text">{activeAdvisory.authoritativeText}</p>

                      <dl className="entr-meta-list">
                        <dt>Authority</dt>
                        <dd>{activeAdvisory.authorityName}</dd>
                        <dt>Affected area</dt>
                        <dd>{activeAdvisory.affectedArea}</dd>
                        <dt>Issue time</dt>
                        <dd>{activeAdvisory.issueTimeDisplay}</dd>
                        <dt>Expiry time</dt>
                        <dd>
                          {activeAdvisory.expiryTimeDisplay} ({readiness.expiry.label})
                        </dd>
                        <dt>Jurisdiction</dt>
                        <dd>{activeSource?.jurisdiction || activeAdvisory.jurisdiction}</dd>
                        <dt>Last verified</dt>
                        <dd>{activeSource?.lastVerifiedDate || 'Unavailable'}</dd>
                        <dt>Official URL</dt>
                        <dd>
                          {readiness.sourceHealth.safeUrl ? (
                            <a
                              className="entr-link"
                              href={readiness.sourceHealth.safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {readiness.sourceHealth.safeUrl}
                            </a>
                          ) : (
                            'Unavailable (failed official URL check)'
                          )}
                        </dd>
                      </dl>

                      <div>
                        <h3>Simulate revised source notice</h3>
                        <div className="entr-field">
                          <label htmlFor="entr-revision-note">Revision note (optional)</label>
                          <input
                            id="entr-revision-note"
                            type="text"
                            value={revisionNote}
                            onChange={(e) => setRevisionNote(e.target.value)}
                            placeholder="Example: Expanded district scope and warning"
                          />
                        </div>
                        <div className="entr-actions">
                          <button
                            type="button"
                            className="entr-btn"
                            onClick={handleSimulateRevision}
                          >
                            Simulate source revision (v{activeAdvisory.sourceRevision + 1})
                          </button>
                        </div>
                      </div>
                    </article>

                    <article
                      className="entr-pane entr-pane--translation"
                      aria-label={`${selectedLangMeta.label} translation draft`}
                    >
                      <div className="entr-badge-row">
                        <span className={getBadgeClass(activeStatusMeta.tone)}>
                          {activeStatusMeta.label}
                        </span>
                        <span
                          className={
                            activeTranslation.origin === 'machine_draft'
                              ? 'entr-badge entr-badge--warning'
                              : 'entr-badge entr-badge--info'
                          }
                        >
                          {ORIGIN_TYPES[activeTranslation.origin] || activeTranslation.origin}
                        </span>
                        <span className="entr-badge entr-badge--muted">
                          Covers source rev v{activeTranslation.translatedFromRevision}
                        </span>
                      </div>

                      <div className="entr-field">
                        <label htmlFor="entr-translation-text">
                          {selectedLangMeta.label} plain-language text
                        </label>
                        <textarea
                          id="entr-translation-text"
                          value={activeTranslation.text}
                          onChange={(e) => handleDraftChange('text', e.target.value)}
                          aria-invalid={!readiness.warnings.complete}
                          placeholder="Enter plain-language translation preserving all official warnings, times, and areas..."
                        />
                      </div>

                      <div className="entr-field">
                        <label htmlFor="entr-origin-select">Translation origin</label>
                        <select
                          id="entr-origin-select"
                          value={activeTranslation.origin}
                          onChange={(e) => handleDraftChange('origin', e.target.value)}
                        >
                          <option value="machine_draft">
                            Machine-generated (human review required)
                          </option>
                          <option value="human_translated">Human-translated draft</option>
                          <option value="human_reviewed">Human-reviewed translation</option>
                        </select>
                      </div>

                      <div className="entr-field">
                        <label htmlFor="entr-preserved-authority">Preserved issuing authority</label>
                        <input
                          id="entr-preserved-authority"
                          type="text"
                          value={activeTranslation.preservedAuthority}
                          onChange={(e) => handleDraftChange('preservedAuthority', e.target.value)}
                        />
                      </div>

                      <div className="entr-field">
                        <label htmlFor="entr-preserved-area">Preserved affected area</label>
                        <input
                          id="entr-preserved-area"
                          type="text"
                          value={activeTranslation.preservedArea}
                          onChange={(e) => handleDraftChange('preservedArea', e.target.value)}
                        />
                      </div>

                      <div className="entr-field">
                        <label htmlFor="entr-preserved-issue">Preserved issue time</label>
                        <input
                          id="entr-preserved-issue"
                          type="text"
                          value={activeTranslation.preservedIssueTime}
                          onChange={(e) => handleDraftChange('preservedIssueTime', e.target.value)}
                        />
                      </div>

                      <div className="entr-field">
                        <label htmlFor="entr-preserved-expiry">Preserved expiry time</label>
                        <input
                          id="entr-preserved-expiry"
                          type="text"
                          value={activeTranslation.preservedExpiryTime}
                          onChange={(e) => handleDraftChange('preservedExpiryTime', e.target.value)}
                        />
                      </div>

                      <div className="entr-actions">
                        <button
                          type="button"
                          className="entr-btn"
                          onClick={handleSyncMetadataFromSource}
                        >
                          Sync metadata to source v{activeAdvisory.sourceRevision}
                        </button>
                      </div>
                    </article>
                  </div>

                  <h3>Preservation & omission checks</h3>
                  <ul className="entr-checklist" aria-label="Warning and metadata checks">
                    {readiness.parity.results.map((item) => (
                      <li
                        key={item.field}
                        className={`entr-check-item ${item.matches ? 'entr-check-item--pass' : 'entr-check-item--fail'}`}
                      >
                        <strong>{item.matches ? 'PASS' : 'MISMATCH'} — {item.label}:</strong>{' '}
                        {item.matches
                          ? item.expected
                          : `Expected "${item.expected}", found "${item.actual || 'empty'}"`}
                      </li>
                    ))}
                    {readiness.warnings.preserved.map((w) => (
                      <li key={w.id} className="entr-check-item entr-check-item--pass">
                        <strong>PASS — Warning preserved:</strong> {w.label}
                      </li>
                    ))}
                    {readiness.warnings.omitted.map((w) => (
                      <li key={w.id} className="entr-check-item entr-check-item--fail">
                        <strong>OMITTED WARNING ({w.severity}):</strong> {w.label} — {w.reason}
                      </li>
                    ))}
                  </ul>

                  <h3>Reviewer decision</h3>
                  {!readiness.canApprove && (
                    <div className="entr-banner entr-banner--stale" role="status">
                      <strong>Approval blocked until resolved:</strong>
                      <ul className="entr-diff-list">
                        {readiness.blockers.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <label className="entr-checkbox-row">
                    <input
                      type="checkbox"
                      checked={Boolean(activeTranslation.precedenceAcknowledged)}
                      onChange={(e) =>
                        handleDraftChange('precedenceAcknowledged', e.target.checked)
                      }
                    />
                    <span>
                      I confirm this translation is clearly marked as informational, never replaces
                      the authoritative official notice, and preserves authority, affected area,
                      issue time, expiry, and critical warnings.
                    </span>
                  </label>

                  <div className="entr-controls" style={{ marginTop: '0.85rem' }}>
                    <div className="entr-field">
                      <label htmlFor="entr-reviewer-role">Reviewer role (no personal names)</label>
                      <input
                        id="entr-reviewer-role"
                        type="text"
                        value={reviewerRole}
                        onChange={(e) => setReviewerRole(e.target.value)}
                      />
                    </div>
                    <div className="entr-field">
                      <label htmlFor="entr-review-note">Review note</label>
                      <input
                        id="entr-review-note"
                        type="text"
                        value={reviewNote}
                        onChange={(e) => setReviewNote(e.target.value)}
                        placeholder="Summarize verification or missing warnings"
                      />
                    </div>
                  </div>

                  <div className="entr-actions">
                    <button
                      type="button"
                      className="entr-btn"
                      onClick={() => handleTransition('human_review_required')}
                    >
                      Send for human review
                    </button>
                    <button
                      type="button"
                      className="entr-btn entr-btn--danger"
                      onClick={() => handleTransition('changes_requested')}
                    >
                      Request changes
                    </button>
                    <button
                      type="button"
                      className="entr-btn entr-btn--primary"
                      onClick={() => handleTransition('approved_for_sharing')}
                    >
                      Approve as human-reviewed
                    </button>
                    <button
                      type="button"
                      className="entr-btn"
                      onClick={() => handleTransition('superseded')}
                    >
                      Mark superseded
                    </button>
                  </div>
                </section>
              )}

              {activeTab === 'history' && activeAdvisory && activeTranslation && (
                <section
                  id="entr-tabpanel-history"
                  role="tabpanel"
                  aria-labelledby="entr-tab-history"
                  className="entr-panel"
                >
                  <h2>
                    Revision history: {activeAdvisory.code} ({selectedLangMeta.label})
                  </h2>
                  {activeTranslation.revisionHistory.length === 0 ? (
                    <EmptyState
                      title="No revisions logged yet"
                      message="Save a status change or sync metadata to record the first revision entry for this language."
                      compact
                    />
                  ) : (
                    <div className="entr-table-wrap">
                      <table className="entr-table">
                        <thead>
                          <tr>
                            <th scope="col">Rev</th>
                            <th scope="col">Timestamp</th>
                            <th scope="col">Source rev</th>
                            <th scope="col">Origin</th>
                            <th scope="col">Status</th>
                            <th scope="col">Role</th>
                            <th scope="col">Summary</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeTranslation.revisionHistory.map((item) => (
                            <tr key={`${item.rev}-${item.at}`}>
                              <td>v{item.rev}</td>
                              <td>{item.at}</td>
                              <td>v{item.sourceRev}</td>
                              <td>{ORIGIN_TYPES[item.origin] || item.origin}</td>
                              <td>{REVIEW_STATUSES[item.status]?.label || item.status}</td>
                              <td>{item.actorRole}</td>
                              <td>{item.note}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <div className="entr-actions">
                    <button type="button" className="entr-btn" onClick={handleExportCsv}>
                      Export review audit CSV
                    </button>
                  </div>
                </section>
              )}

              {activeTab === 'sources' && (
                <section
                  id="entr-tabpanel-sources"
                  role="tabpanel"
                  aria-labelledby="entr-tab-sources"
                  className="entr-panel"
                >
                  <h2>Official emergency sources & verification status</h2>
                  <div className="entr-table-wrap">
                    <table className="entr-table">
                      <thead>
                        <tr>
                          <th scope="col">Authority</th>
                          <th scope="col">Jurisdiction</th>
                          <th scope="col">Official URL</th>
                          <th scope="col">Last verified</th>
                          <th scope="col">Status</th>
                          <th scope="col">Ownership / scope</th>
                        </tr>
                      </thead>
                      <tbody>
                        {initialSources.map((src) => {
                          const health = evaluateSourceHealth(src, referenceIso);
                          return (
                            <tr key={src.id}>
                              <td>{src.agency}</td>
                              <td>{src.jurisdiction}</td>
                              <td>
                                {health.safeUrl ? (
                                  <a
                                    className="entr-link"
                                    href={health.safeUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    {health.safeUrl}
                                  </a>
                                ) : (
                                  'Blocked / invalid URL'
                                )}
                              </td>
                              <td>{src.lastVerifiedDate}</td>
                              <td>
                                <span className={getBadgeClass(health.status)}>
                                  {health.label}
                                </span>
                              </td>
                              <td>{src.scopeNote}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        <aside className="entr-storage-bar" aria-label="Browser storage and privacy controls">
          <label className="entr-checkbox-row">
            <input
              type="checkbox"
              checked={storageConsent}
              onChange={(e) => handleConsentToggle(e.target.checked)}
            />
            <span>
              Save review drafts locally in this browser only (no uploads, no account required).
            </span>
          </label>
          <button type="button" className="entr-btn" onClick={handleResetSamples}>
            Clear drafts & reset samples
          </button>
        </aside>
      </div>
    </main>
  );
}
