import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Clock,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  EyeOff,
} from 'lucide-react';
import {
  METRIC_DEFINITIONS,
  PORTFOLIO_FILTERS,
  PORTFOLIO_REPO_URL,
  PORTFOLIO_SORT_OPTIONS,
  fetchContributorPortfolios,
  filterContributors,
  formatLastUpdated,
  loadVisibilityPreferences,
  sortContributors,
} from '../../services/contributorPortfolioService';
import { VISIBILITY_OPTIONS } from '../../services/contributionPassportService';
import ContributorCard from './ContributorCard';
import './ContributorCard.css';

function SkeletonCard() {
  return (
    <div className="cps-skeleton-card" aria-hidden="true">
      <div className="cps-skeleton-row">
        <div className="cps-skeleton-circle cps-shimmer" />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <div className="cps-skeleton-line cps-shimmer" style={{ width: '65%' }} />
          <div className="cps-skeleton-line cps-shimmer" style={{ width: '40%' }} />
        </div>
      </div>
      <div className="cps-skeleton-line cps-shimmer" style={{ width: '48%' }} />
      <div className="cps-skeleton-box cps-shimmer" />
      <div className="cps-skeleton-line cps-shimmer" style={{ width: '88%' }} />
    </div>
  );
}

export default function ContributorPortfolioShowcase({
  customFetcher = null,
  initialData = null,
  showDirectoryLink = true,
}) {
  const [loading, setLoading] = useState(!initialData);
  const [result, setResult] = useState(
    initialData || {
      status: 'idle',
      contributors: [],
      lastUpdatedAt: null,
      isStale: false,
      detailsAvailable: false,
    }
  );
  const [activeFilter, setActiveFilter] = useState('all');
  const [sortBy, setSortBy] = useState('alphabetical_asc');
  const [searchQuery, setSearchQuery] = useState('');

  const loadPortfolios = useCallback(async (forceRefresh = false, isActive = () => true) => {
    if (isActive()) setLoading(true);
    try {
      const prefs = loadVisibilityPreferences();
      const response = customFetcher
        ? await customFetcher({ forceRefresh, preferences: prefs })
        : await fetchContributorPortfolios({ forceRefresh, preferences: prefs });

      if (!isActive()) return;
      setResult({
        status: response?.status || 'unavailable',
        contributors: Array.isArray(response?.contributors) ? response.contributors : [],
        lastUpdatedAt: response?.lastUpdatedAt || null,
        isStale: Boolean(response?.isStale),
        detailsAvailable: Boolean(response?.detailsAvailable),
        warningMessage: response?.warningMessage || null,
        errorMessage: response?.errorMessage || null,
      });
    } catch (err) {
      if (!isActive()) return;
      setResult({
        status: 'unavailable',
        contributors: [],
        lastUpdatedAt: null,
        isStale: false,
        detailsAvailable: false,
        errorMessage: err?.message || 'Unable to load contributor portfolios right now.',
      });
    } finally {
      if (isActive()) setLoading(false);
    }
  }, [customFetcher]);

  useEffect(() => {
    if (initialData) return undefined;
    let active = true;
    loadPortfolios(false, () => active);
    return () => {
      active = false;
    };
  }, [initialData, loadPortfolios]);

  const hiddenCount = useMemo(() => (
    (result.contributors || []).filter(
      (c) => c && c.visibility !== VISIBILITY_OPTIONS.PUBLIC
    ).length
  ), [result.contributors]);

  const visibleContributors = useMemo(() => {
    const filtered = filterContributors(result.contributors || [], activeFilter, searchQuery);
    return sortContributors(filtered, sortBy);
  }, [result.contributors, activeFilter, searchQuery, sortBy]);

  const isUnavailable = !loading && result.status === 'unavailable';
  const isStale = !loading && (result.status === 'stale' || result.isStale);
  const isEmptyDirectory = !loading && !isUnavailable && (result.contributors || []).length === 0;
  const hasFiltersActive = activeFilter !== 'all' || Boolean(searchQuery.trim());

  const clearFilters = () => {
    setActiveFilter('all');
    setSearchQuery('');
  };

  return (
    <section className="cps-section" aria-label="Public contributor cards and portfolios">
      <div className="cps-header">
        <div className="cps-heading">
          <span className="cc-eyebrow">
            <Sparkles size={14} aria-hidden="true" />
            <span>Community Showcase</span>
          </span>
          <h2>Contributor Cards &amp; Public Portfolios</h2>
          <p>
            Every verified contribution matters — code, reviews, documentation, accessibility,
            and issue triage stand side by side with no harsh leaderboard.
          </p>
        </div>

        <div className="cps-header-actions">
          <button
            type="button"
            className="cc-btn cc-btn-secondary"
            onClick={() => loadPortfolios(true)}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? 'cc-spin' : ''} aria-hidden="true" />
            <span>{loading ? 'Refreshing…' : 'Refresh data'}</span>
          </button>

          {showDirectoryLink && (
            <Link to="/contributors" className="cc-btn cc-btn-primary">
              <span>Full Directory</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      {/* Status & Last Updated Meta Bar */}
      <div className="cps-meta-bar">
        <span className="cps-timestamp">
          <Clock size={14} aria-hidden="true" />
          {loading
            ? 'Checking verified public GitHub records…'
            : result.lastUpdatedAt
              ? `Last updated: ${formatLastUpdated(result.lastUpdatedAt)}${isStale ? ' (stale snapshot)' : ''}`
              : 'Live GitHub snapshot timestamp unavailable'}
        </span>

        {hiddenCount > 0 && (
          <span className="cps-timestamp">
            <EyeOff size={14} aria-hidden="true" />
            {hiddenCount} hidden by local visibility preference
          </span>
        )}
      </div>

      {/* Stale Data Banner */}
      {isStale && (
        <div className="cps-banner cps-banner-warn" role="status">
          <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Showing cached contributor snapshot (stale data)</strong>
            <span>
              {result.warningMessage || 'Live GitHub data could not be refreshed right now.'}
              {result.lastUpdatedAt ? ` Last verified update: ${formatLastUpdated(result.lastUpdatedAt)}.` : ''}
            </span>
          </div>
        </div>
      )}

      {/* Detailed Activity Partial Warning */}
      {!loading && !isUnavailable && !isStale && result.warningMessage && (
        <div className="cps-banner cps-banner-warn" role="status">
          <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Partial GitHub data available</strong>
            <span>{result.warningMessage}</span>
          </div>
        </div>
      )}

      {/* Neutral Filter & Sort Controls */}
      <div className="cps-controls">
        <div
          className="cps-filter-row"
          role="group"
          aria-label="Filter contributors by contribution area"
        >
          {PORTFOLIO_FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              className="cps-filter-chip"
              aria-pressed={activeFilter === filter.id}
              onClick={() => setActiveFilter(filter.id)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="cps-search-sort-row">
          <div className="cps-search-wrap">
            <Search size={15} className="cps-search-icon" aria-hidden="true" />
            <label htmlFor="cps-search-input" className="sr-only">
              Search contributors by username, opted-in name, or badge
            </label>
            <input
              id="cps-search-input"
              type="search"
              className="cps-search-input"
              placeholder="Search username or earned badge…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="cps-sort-wrap">
            <label htmlFor="cps-sort-select">Sort by</label>
            <select
              id="cps-sort-select"
              className="cps-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              {PORTFOLIO_SORT_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Expandable Metric Definitions */}
      <details className="cps-legend">
        <summary>What each metric counts (verified definitions)</summary>
        <dl className="cps-legend-grid">
          {Object.values(METRIC_DEFINITIONS).map((def) => (
            <div className="cps-legend-item" key={def.id}>
              <dt>{def.label}</dt>
              <dd>{def.description}</dd>
            </div>
          ))}
        </dl>
      </details>

      {/* Screen-reader live result summary */}
      <div className="sr-only" role="status" aria-live="polite">
        {loading
          ? 'Loading contributor portfolios.'
          : isUnavailable
            ? 'GitHub contributor data is currently unavailable.'
            : `Showing ${visibleContributors.length} contributor ${visibleContributors.length === 1 ? 'card' : 'cards'}.`}
      </div>

      {/* Loading State */}
      {loading && (
        <div className="cps-grid" role="status" aria-label="Loading contributor cards">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {/* Unavailable State */}
      {isUnavailable && (
        <div className="cps-banner cps-banner-error" role="alert">
          <AlertTriangle size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>GitHub contributor data is temporarily unavailable</strong>
            <span>
              {result.errorMessage || 'We could not reach GitHub’s public API. No placeholder profiles are shown.'}
            </span>
            <div className="cps-banner-actions">
              <button
                type="button"
                className="cc-btn cc-btn-secondary"
                onClick={() => loadPortfolios(true)}
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>Try again</span>
              </button>
              <a
                href={`${PORTFOLIO_REPO_URL}/graphs/contributors`}
                target="_blank"
                rel="noopener noreferrer"
                className="cc-btn cc-btn-secondary"
              >
                <span>Open GitHub contributor graph</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Empty Directory State */}
      {isEmptyDirectory && (
        <div className="cps-empty-state" role="status">
          <Users size={30} aria-hidden="true" />
          <h3>No verified contributors found yet</h3>
          <p>
            Public contributor records will appear here once GitHub reports verified activity
            for this repository.
          </p>
          <a
            href={`${PORTFOLIO_REPO_URL}/contribute`}
            target="_blank"
            rel="noopener noreferrer"
            className="cc-btn cc-btn-primary"
          >
            <span>Explore ways to contribute</span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </div>
      )}

      {/* Filtered Empty State */}
      {!loading && !isUnavailable && !isEmptyDirectory && visibleContributors.length === 0 && (
        <div className="cps-empty-state" role="status">
          <Users size={30} aria-hidden="true" />
          <h3>No contributors match this view</h3>
          <p>
            {hasFiltersActive
              ? 'Try clearing your filter or search query to see all public contributors.'
              : 'All currently loaded contributor cards are hidden by local visibility preferences.'}
          </p>
          {hasFiltersActive && (
            <button type="button" className="cc-btn cc-btn-primary" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* Contributor Cards Grid */}
      {!loading && !isUnavailable && visibleContributors.length > 0 && (
        <div className="cps-grid">
          {visibleContributors.map((profile) => (
            <ContributorCard
              key={profile.id || profile.login}
              profile={profile}
              variant="directory"
            />
          ))}
        </div>
      )}
    </section>
  );
}
