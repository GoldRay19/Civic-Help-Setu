/**
 * @file StateSchemeSourceComparison.jsx
 * @description Main accessible, responsive component comparing official eligibility
 * criteria across selected state schemes with source links, verification/revision
 * dates, conflict warnings, missing-source handling, and a chronological change log (#7898).
 *
 * Safeguards:
 *  - Independent informational guidance only; never guarantees or decides eligibility.
 *  - Collects zero personal/applicant data (only scheme selections, boolean review ticks,
 *    and optional local-only non-PII source update notes).
 *  - Handles loading, empty, error/retry, corrupt-catalog, offline, and blocked-storage states.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, RotateCcw, ShieldAlert, WifiOff } from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA, SCHEME_CATALOG } from './catalog.js';
import {
  CHECKLIST_STORAGE_KEY,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_THRESHOLD_DAYS,
  MAX_SELECTED_SCHEMES,
  MIN_SELECTED_SCHEMES,
  PLAIN_LANGUAGE_STEPS,
  SAFEGUARD_NOTICES,
} from './schema.js';
import { buildComparisonMatrix, validateCatalog } from './engine.js';
import {
  ChangeLogPanel,
  ComparisonMatrixPanel,
  ReviewStepsAndDraftPanel,
  SourcesRegistryPanel,
} from './ComparisonPanels.jsx';
import './workspace.css';

const DEFAULT_SELECTED_IDS = Object.freeze([
  'mh-majhi-ladki-bahin',
  'ka-gruha-lakshmi',
  'tn-kmut',
]);

const TABS = Object.freeze([
  { id: 'compare', label: 'Compare criteria' },
  { id: 'changelog', label: 'Change log' },
  { id: 'sources', label: 'Official sources' },
  { id: 'steps', label: 'Plain-language steps' },
]);

function readSavedChecks() {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return { checks: {}, message: '' };
    }
    const raw = window.sessionStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return { checks: {}, message: '' };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { checks: {}, message: '' };
    }
    const validIds = new Set(PLAIN_LANGUAGE_STEPS.map((s) => s.id));
    const cleaned = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (validIds.has(key) && typeof value === 'boolean') cleaned[key] = value;
    }
    return { checks: cleaned, message: '' };
  } catch {
    return {
      checks: {},
      message: 'Session storage unavailable. Ticks stay only while this view remains open.',
    };
  }
}

export default function StateSchemeSourceComparison({
  catalog = SCHEME_CATALOG,
  initialSelectedIds = DEFAULT_SELECTED_IDS,
  initialTab = 'compare',
  initialLoadState = 'ready',
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleThresholdDays = DEFAULT_STALE_THRESHOLD_DAYS,
  simulateOffline = false,
  simulateLoadError = false,
}) {
  const safeInitialTab = TABS.some((t) => t.id === initialTab) ? initialTab : 'compare';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [draftUpdates, setDraftUpdates] = useState([]);

  const [browserOffline, setBrowserOffline] = useState(() => {
    if (simulateOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const initialCatalog = useMemo(
    () => validateCatalog(catalog, { referenceDate, staleThresholdDays }),
    [catalog, referenceDate, staleThresholdDays],
  );

  const [selectedIds, setSelectedIds] = useState(() => {
    const validIds = new Set(initialCatalog.schemes.map((s) => s.id));
    const filtered = (Array.isArray(initialSelectedIds) ? initialSelectedIds : [])
      .filter((id) => validIds.has(id))
      .slice(0, MAX_SELECTED_SCHEMES);
    return filtered;
  });

  const [checkState, setCheckState] = useState(() => readSavedChecks());
  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;
  const effectiveLoadState =
    simulateLoadError && retryCount === 0
      ? 'error'
      : !initialCatalog.ok && loadState === 'ready'
        ? 'error'
        : loadState;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setBrowserOffline(false);
    const onOffline = () => setBrowserOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const matrix = useMemo(
    () =>
      buildComparisonMatrix(catalog, selectedIds, {
        referenceDate,
        staleThresholdDays,
      }),
    [catalog, selectedIds, referenceDate, staleThresholdDays],
  );

  const persistChecks = (nextChecks, announcement) => {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        if (Object.keys(nextChecks).length > 0) {
          window.sessionStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(nextChecks));
        } else {
          window.sessionStorage.removeItem(CHECKLIST_STORAGE_KEY);
        }
        setCheckState({
          checks: nextChecks,
          message: Object.keys(nextChecks).length > 0 ? 'Saved in this tab.' : 'Checklist cleared.',
        });
      } else {
        setCheckState({
          checks: nextChecks,
          message: 'Session storage unavailable. Ticks stay only while this view remains open.',
        });
      }
    } catch {
      setCheckState({
        checks: nextChecks,
        message: 'Session storage unavailable. Ticks stay only while this view remains open.',
      });
    }
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleToggleScheme = (schemeId) => {
    setSelectedIds((prev) => {
      const exists = prev.includes(schemeId);
      if (exists) {
        const next = prev.filter((id) => id !== schemeId);
        setLiveAnnouncement(`Removed scheme from comparison. ${next.length} selected.`);
        return next;
      }
      if (prev.length >= MAX_SELECTED_SCHEMES) {
        setLiveAnnouncement(`Maximum of ${MAX_SELECTED_SCHEMES} schemes can be compared at once.`);
        return prev;
      }
      const next = [...prev, schemeId];
      setLiveAnnouncement(`Added scheme to comparison. ${next.length} selected.`);
      return next;
    });
  };

  const handleResetSelection = () => {
    const validIds = new Set(initialCatalog.schemes.map((s) => s.id));
    const defaults = DEFAULT_SELECTED_IDS.filter((id) => validIds.has(id));
    const next =
      defaults.length >= MIN_SELECTED_SCHEMES
        ? defaults
        : initialCatalog.schemes.slice(0, MIN_SELECTED_SCHEMES).map((s) => s.id);
    setSelectedIds(next);
    setLiveAnnouncement('Reset selected schemes to default comparison.');
  };

  const handleClearSelection = () => {
    setSelectedIds([]);
    setLiveAnnouncement('Cleared all selected schemes.');
  };

  const handleToggleCheck = (stepId) => {
    const next = { ...checkState.checks, [stepId]: !checkState.checks[stepId] };
    persistChecks(next, 'Updated review checklist.');
  };

  const handleClearChecks = () => {
    persistChecks({}, 'Cleared review checklist.');
  };

  const handleAddDraftUpdate = (draft) => {
    setDraftUpdates((prev) => [draft, ...prev]);
    setLiveAnnouncement(`Recorded unofficial local source note for ${draft.schemeName}.`);
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    setLoadState('ready');
    setLiveAnnouncement('Reloaded scheme source comparison catalog.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const target = TABS[nextIndex];
      setActiveTab(target.id);
      const node = tabRefs.current[target.id];
      if (node && typeof node.focus === 'function') node.focus();
    }
  };

  const availableSchemes = initialCatalog.schemes;

  return (
    <main className="ssc-workspace" id="main-content">
      <div className="ssc-container">
        <a href="#ssc-main-panels" className="ssc-skip-link">
          Skip to comparison results
        </a>

        <StandardPageHeader
          eyebrow="State Eligibility Provenance"
          badgeText="Informational only · No decision"
          badgeType="warning"
          align="left"
          maxWidth="820px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'State Scheme Source Comparison' },
          ]}
          title="State Scheme Eligibility Source Comparison & Change Log"
          subtitle="Compare published eligibility criteria side by side across Indian state schemes with official .gov.in source links, revision history, conflict warnings, and missing-source checks."
        >
          <span className="ssc-meta-pill">
            Reference date: <code>{referenceDate}</code> · Stale after {staleThresholdDays} days ·
            Review cadence: {CATALOG_METADATA.reviewCadenceDays} days
          </span>
        </StandardPageHeader>

        <section className="ssc-notices" aria-label="Scope, jurisdiction, and privacy safeguards">
          <div className="ssc-alert ssc-alert--info" role="note">
            <strong>Independent source comparison</strong>
            <p>{SAFEGUARD_NOTICES.independence}</p>
          </div>
          <div className="ssc-alert ssc-alert--warning" role="note">
            <strong>Jurisdiction &amp; privacy boundaries</strong>
            <p>{SAFEGUARD_NOTICES.boundary}</p>
            <p>{SAFEGUARD_NOTICES.privacy}</p>
          </div>
        </section>

        {isOffline && (
          <div className="ssc-alert ssc-alert--warning" role="status" aria-live="polite">
            <div className="ssc-alert__title">
              <WifiOff size={16} aria-hidden="true" />
              <strong>Offline mode</strong>
            </div>
            <p>
              External official government links may be unavailable while offline. Only locally
              bundled snapshots are shown.
            </p>
          </div>
        )}

        <div className="ssc-sr-only" role="status" aria-live="polite">
          {liveAnnouncement}
        </div>

        {effectiveLoadState === 'loading' ? (
          <LoadingState
            title="Loading scheme sources"
            message="Validating official source links, revision dates, and conflict flags..."
          />
        ) : effectiveLoadState === 'error' ? (
          <ErrorState
            title="Unable to load scheme comparison catalog"
            message={
              !initialCatalog.ok
                ? initialCatalog.error
                : 'The source comparison records could not be loaded right now.'
            }
            errorCode="SSC-CATALOG-LOAD"
            onRetry={handleRetry}
            retryCount={retryCount}
            maxRetries={3}
            fallbackContent={
              <p className="ssc-cell__note">
                Fallback: Check your state Women and Child Development Department portal or visit an
                authorised local service centre to confirm published scheme criteria.
              </p>
            }
          />
        ) : effectiveLoadState === 'empty' ? (
          <EmptyState
            title="No state schemes available"
            message="There are no validated state scheme source records to compare right now."
            actionLabel="Reload default catalog"
            onAction={handleRetry}
            provenanceNote="No unsupported criteria are generated when source records are unavailable."
          />
        ) : (
          <>
            <fieldset className="ssc-selector">
              <legend>
                1. Choose {MIN_SELECTED_SCHEMES} to {MAX_SELECTED_SCHEMES} state schemes (
                {selectedIds.length} of {MAX_SELECTED_SCHEMES} selected)
              </legend>
              <div className="ssc-selector__grid">
                {availableSchemes.map((scheme) => {
                  const checked = selectedIds.includes(scheme.id);
                  const disableNew = !checked && selectedIds.length >= MAX_SELECTED_SCHEMES;
                  const hasConflict = scheme.conflicts.length > 0;
                  const hasStale = scheme.sources.some((s) => s.effectiveStatus === 'stale');
                  const hasUnavailable = scheme.sources.some(
                    (s) => s.effectiveStatus === 'unavailable' || s.effectiveStatus === 'missing',
                  );
                  return (
                    <label
                      key={scheme.id}
                      className={`ssc-scheme-option${checked ? ' ssc-scheme-option--selected' : ''}${disableNew ? ' ssc-scheme-option--disabled' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disableNew}
                        onChange={() => handleToggleScheme(scheme.id)}
                      />
                      <span className="ssc-scheme-option__body">
                        <span className="ssc-scheme-option__jurisdiction">
                          {scheme.jurisdictionLabel}
                        </span>
                        <span className="ssc-scheme-option__name">{scheme.name}</span>
                        <span className="ssc-scheme-option__flags">
                          {hasConflict && (
                            <span className="ssc-row-flag ssc-row-flag--danger">Conflict</span>
                          )}
                          {hasStale && (
                            <span className="ssc-row-flag ssc-row-flag--warning">Stale source</span>
                          )}
                          {hasUnavailable && (
                            <span className="ssc-row-flag ssc-row-flag--warning">Missing doc</span>
                          )}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="ssc-selector__actions">
                <button
                  type="button"
                  className="ssc-btn ssc-btn--secondary"
                  onClick={handleResetSelection}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Reset selection</span>
                </button>
                <button
                  type="button"
                  className="ssc-btn ssc-btn--secondary"
                  onClick={handleClearSelection}
                >
                  Clear selection
                </button>
              </div>
            </fieldset>

            {matrix.hasEnough && (
              <section
                className="ssc-guardrail"
                role="status"
                aria-live="polite"
                aria-label="Unsupported eligibility conclusion safeguard"
              >
                <div className="ssc-alert__title">
                  {matrix.conflicts.length > 0 ? (
                    <ShieldAlert size={18} aria-hidden="true" />
                  ) : (
                    <AlertTriangle size={18} aria-hidden="true" />
                  )}
                  <strong>No eligibility conclusion issued</strong>
                </div>
                <p>{matrix.decisionRefusalReason}</p>
                <ul className="ssc-summary-counts">
                  <li>
                    <strong>{matrix.conflicts.length}</strong> conflict(s)
                  </li>
                  <li>
                    <strong>{matrix.counts.missing + matrix.counts.unavailable}</strong> missing /
                    unavailable
                  </li>
                  <li>
                    <strong>{matrix.counts.stale}</strong> stale / invalid date
                  </li>
                  <li>
                    <strong>{matrix.counts.unverified}</strong> unverified
                  </li>
                </ul>
              </section>
            )}

            <nav className="ssc-tablist-wrap" aria-label="Comparison sections">
              <div
                role="tablist"
                className="ssc-tablist"
                aria-label="State scheme comparison views"
              >
                {TABS.map((tab, index) => {
                  const selected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        tabRefs.current[tab.id] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`ssc-tab-${tab.id}`}
                      aria-selected={selected}
                      aria-controls={`ssc-panel-${tab.id}`}
                      tabIndex={selected ? 0 : -1}
                      className={`ssc-tab${selected ? ' ssc-tab--active' : ''}`}
                      onClick={() => setActiveTab(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </nav>

            <div id="ssc-main-panels">
              <section
                role="tabpanel"
                id={`ssc-panel-${activeTab}`}
                aria-labelledby={`ssc-tab-${activeTab}`}
                className="ssc-tabpanel"
              >
                {!matrix.hasEnough && activeTab !== 'steps' ? (
                  <EmptyState
                    title={`Select at least ${MIN_SELECTED_SCHEMES} state schemes`}
                    message={`Choose ${MIN_SELECTED_SCHEMES} to ${MAX_SELECTED_SCHEMES} schemes above to compare their official eligibility sources, revision dates, and conflict flags.`}
                    actionLabel="Load default comparison"
                    onAction={handleResetSelection}
                    provenanceNote="No criteria are shown until at least two schemes are chosen."
                  />
                ) : activeTab === 'compare' ? (
                  <ComparisonMatrixPanel matrix={matrix} isOffline={isOffline} />
                ) : activeTab === 'changelog' ? (
                  <ChangeLogPanel
                    changeLogs={matrix.changeLogs}
                    draftUpdates={draftUpdates}
                    isOffline={isOffline}
                  />
                ) : activeTab === 'sources' ? (
                  <SourcesRegistryPanel
                    selectedSchemes={matrix.selectedSchemes}
                    isOffline={isOffline}
                  />
                ) : (
                  <ReviewStepsAndDraftPanel
                    selectedSchemes={
                      matrix.selectedSchemes.length > 0
                        ? matrix.selectedSchemes
                        : availableSchemes
                    }
                    checks={checkState.checks}
                    storageMessage={checkState.message}
                    onToggleCheck={handleToggleCheck}
                    onClearChecks={handleClearChecks}
                    onAddDraftUpdate={handleAddDraftUpdate}
                    referenceDate={referenceDate}
                  />
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
