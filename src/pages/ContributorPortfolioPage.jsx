import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  EyeOff,
  Loader2,
  RefreshCw,
  Shield,
  Users,
} from 'lucide-react';
import {
  PORTFOLIO_REPO_URL,
  applyVisibilityPreference,
  buildPortfolioShareUrl,
  fetchContributorPortfolios,
  getVisibilityPreference,
  loadVisibilityPreferences,
  saveVisibilityPreference,
} from '../services/contributorPortfolioService';
import { VISIBILITY_OPTIONS } from '../services/contributionPassportService';
import ContributorCard from '../components/community/ContributorCard';
import ContributorPortfolioShowcase from '../components/community/ContributorPortfolioShowcase';
import '../components/community/ContributorCard.css';

function upsertMeta(selector, attrName, attrVal, content) {
  let tag = document.head.querySelector(selector);
  const created = !tag;
  const previous = tag ? tag.getAttribute('content') : null;
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrVal);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
  return () => {
    if (created && tag.parentNode) {
      tag.parentNode.removeChild(tag);
    } else if (!created && previous !== null) {
      tag.setAttribute('content', previous);
    }
  };
}

export default function ContributorPortfolioPage({
  customFetcher = null,
  initialData = null,
}) {
  const { username } = useParams();
  const decodedUsername = username ? decodeURIComponent(username).trim() : '';

  const [loading, setLoading] = useState(Boolean(decodedUsername) && !initialData);
  const [result, setResult] = useState(
    initialData || {
      status: 'idle',
      contributors: [],
      lastUpdatedAt: null,
      isStale: false,
    }
  );
  const [prefsMap, setPrefsMap] = useState(() => loadVisibilityPreferences());
  const [prefMessage, setPrefMessage] = useState('');

  const loadData = useCallback(async (forceRefresh = false, isActive = () => true) => {
    if (!decodedUsername) return;
    if (isActive()) setLoading(true);
    try {
      const latestPrefs = loadVisibilityPreferences();
      const response = customFetcher
        ? await customFetcher({ forceRefresh, preferences: latestPrefs })
        : await fetchContributorPortfolios({ forceRefresh, preferences: latestPrefs });

      if (!isActive()) return;
      setPrefsMap(latestPrefs);
      setResult({
        status: response?.status || 'unavailable',
        contributors: Array.isArray(response?.contributors) ? response.contributors : [],
        lastUpdatedAt: response?.lastUpdatedAt || null,
        isStale: Boolean(response?.isStale),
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
        errorMessage: err?.message || 'Unable to load contributor portfolio.',
      });
    } finally {
      if (isActive()) setLoading(false);
    }
  }, [customFetcher, decodedUsername]);

  useEffect(() => {
    if (!decodedUsername || initialData) return undefined;
    let active = true;
    loadData(false, () => active);
    return () => {
      active = false;
    };
  }, [decodedUsername, initialData, loadData]);

  const rawProfile = useMemo(() => {
    if (!decodedUsername) return null;
    const target = decodedUsername.toLowerCase();
    return (result.contributors || []).find(
      (entry) => entry && String(entry.login || '').toLowerCase() === target
    ) || null;
  }, [decodedUsername, result.contributors]);

  const currentPref = useMemo(
    () => getVisibilityPreference(decodedUsername, prefsMap),
    [decodedUsername, prefsMap]
  );

  const profile = useMemo(() => {
    if (!rawProfile) return null;
    return applyVisibilityPreference(rawProfile, currentPref);
  }, [rawProfile, currentPref]);

  const shareUrl = useMemo(
    () => (decodedUsername ? buildPortfolioShareUrl(decodedUsername) : ''),
    [decodedUsername]
  );

  // Sync document metadata for link previews without leaking private profiles
  useEffect(() => {
    if (!decodedUsername) {
      const prevTitle = document.title;
      document.title = 'Contributors | Civic Help Setu';
      return () => {
        document.title = prevTitle;
      };
    }

    if (!profile || profile.visibility === VISIBILITY_OPTIONS.PRIVATE) return undefined;

    const prevTitle = document.title;
    const titleText = `${profile.publicLabel} — Contributor Portfolio | Civic Help Setu`;
    const descText = profile.tierVerified && profile.tierLabel
      ? `Verified ${profile.tierLabel} contributor portfolio for ${profile.publicLabel} on Civic Help Setu.`
      : `Public GitHub contributor portfolio for ${profile.publicLabel} on Civic Help Setu.`;

    document.title = titleText;
    const undoTitle = upsertMeta('meta[property="og:title"]', 'property', 'og:title', titleText);
    const undoDesc = upsertMeta('meta[property="og:description"]', 'property', 'og:description', descText);
    const undoUrl = upsertMeta('meta[property="og:url"]', 'property', 'og:url', shareUrl);

    return () => {
      document.title = prevTitle;
      undoTitle();
      undoDesc();
      undoUrl();
    };
  }, [decodedUsername, profile, shareUrl]);

  const handlePrefChange = (patch) => {
    const updated = saveVisibilityPreference(decodedUsername, {
      ...currentPref,
      ...patch,
    });
    if (updated) {
      setPrefsMap((prev) => ({
        ...prev,
        [decodedUsername.toLowerCase()]: updated,
      }));
      setPrefMessage('Visibility preference saved locally in this browser.');
    }
  };

  // Directory index mode: /contributors
  if (!decodedUsername) {
    return (
      <main className="cpp-page">
        <Link to="/open-source" className="cpp-breadcrumb">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to Open Source Hub</span>
        </Link>
        <ContributorPortfolioShowcase
          customFetcher={customFetcher}
          initialData={initialData}
          showDirectoryLink={false}
        />
      </main>
    );
  }

  return (
    <main className="cpp-page">
      <Link to="/contributors" className="cpp-breadcrumb">
        <ArrowLeft size={16} aria-hidden="true" />
        <span>All Contributor Portfolios</span>
      </Link>

      {loading && (
        <div className="cps-empty-state" role="status">
          <Loader2 size={28} className="cc-spin" aria-hidden="true" />
          <h3>Loading contributor portfolio…</h3>
          <p>Fetching verified public records from GitHub for @{decodedUsername}.</p>
        </div>
      )}

      {!loading && result.status === 'stale' && profile && profile.visibility !== VISIBILITY_OPTIONS.PRIVATE && (
        <div className="cps-banner cps-banner-warn" role="status">
          <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Viewing cached snapshot (stale data)</strong>
            <span>{result.warningMessage || 'Live GitHub data could not be refreshed right now.'}</span>
          </div>
        </div>
      )}

      {!loading && result.status === 'unavailable' && (
        <div className="cps-banner cps-banner-error" role="alert">
          <AlertTriangle size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>GitHub contributor data is temporarily unavailable</strong>
            <span>
              {result.errorMessage || 'Could not verify contributor details right now. No placeholder profile is displayed.'}
            </span>
            <div className="cps-banner-actions">
              <button
                type="button"
                className="cc-btn cc-btn-secondary"
                onClick={() => loadData(true)}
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
                <span>View on GitHub</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      )}

      {!loading && result.status !== 'unavailable' && !profile && (
        <div className="cps-empty-state" role="status">
          <Users size={30} aria-hidden="true" />
          <h1>Portfolio not found</h1>
          <p>
            No verified public contribution record was found for <strong>@{decodedUsername}</strong> in
            the loaded repository snapshot.
          </p>
          <a
            href={`https://github.com/${encodeURIComponent(decodedUsername)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="cc-btn cc-btn-secondary"
          >
            <span>Check GitHub profile</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>
      )}

      {!loading && profile && profile.visibility === VISIBILITY_OPTIONS.PRIVATE && (
        <section className="cps-empty-state" role="status" aria-label="Private contributor portfolio">
          <EyeOff size={32} aria-hidden="true" />
          <h1>Profile hidden from public showcase</h1>
          <p>
            <strong>@{profile.login}</strong> is opted out of public portfolio display under
            current visibility preferences. No metrics, highlights, or social preview image are shown.
          </p>
          <button
            type="button"
            className="cc-btn cc-btn-primary"
            onClick={() => handlePrefChange({ visibility: VISIBILITY_OPTIONS.PUBLIC })}
          >
            Restore public visibility (this browser)
          </button>
        </section>
      )}

      {!loading && profile && profile.visibility !== VISIBILITY_OPTIONS.PRIVATE && (
        <div className="cpp-two-col">
          <ContributorCard profile={profile} variant="profile" shareUrl={shareUrl} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', minWidth: 0 }}>
            <ContributorCard profile={profile} variant="social" shareUrl={shareUrl} />

            <section className="cpp-prefs-card" aria-label="Portfolio visibility preferences">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Shield size={17} aria-hidden="true" />
                <h2>Visibility &amp; privacy preferences</h2>
              </div>
              <p className="cpp-prefs-note">
                Choose how this portfolio appears on this device. Preferences are saved locally in
                your browser because Civic Help Setu has no central database.
              </p>

              <label className="cpp-pref-field" htmlFor="cpp-visibility-select">
                <span>Profile visibility</span>
                <select
                  id="cpp-visibility-select"
                  className="cps-sort-select"
                  value={currentPref.visibility}
                  onChange={(e) => handlePrefChange({ visibility: e.target.value })}
                >
                  <option value={VISIBILITY_OPTIONS.PUBLIC}>Public — listed in directory &amp; shareable</option>
                  <option value={VISIBILITY_OPTIONS.UNLISTED}>Unlisted — hidden from directory, link works</option>
                  <option value={VISIBILITY_OPTIONS.PRIVATE}>Private — opted out of showcase &amp; preview</option>
                </select>
              </label>

              <label className="cpp-pref-checkbox">
                <input
                  type="checkbox"
                  checked={Boolean(currentPref.showDisplayName)}
                  onChange={(e) => handlePrefChange({ showDisplayName: e.target.checked })}
                />
                <span>Show opted-in display name instead of only GitHub @username</span>
              </label>

              <label className="cpp-pref-checkbox">
                <input
                  type="checkbox"
                  checked={currentPref.showBio !== false}
                  onChange={(e) => handlePrefChange({ showBio: e.target.checked })}
                />
                <span>Include public bio text when available</span>
              </label>

              <div className="sr-only" role="status" aria-live="polite">
                {prefMessage}
              </div>
              {prefMessage && (
                <p className="cpp-prefs-note" style={{ color: '#34d399' }}>
                  {prefMessage}
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
