import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Flag,
  GitCommit,
  GitPullRequest,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  ArrowUpRight,
  AlertCircle,
  FileCode2,
} from 'lucide-react';
import {
  METRIC_DEFINITIONS,
  PORTFOLIO_DIRECTORY_BADGE_LIMIT,
  buildPortfolioMarkdown,
  buildPortfolioShareUrl,
  formatLastUpdated,
  generateSocialPreviewSvg,
  getInitials,
  isSafeGitHubUrl,
} from '../../services/contributorPortfolioService';
import { VISIBILITY_OPTIONS } from '../../services/contributionPassportService';
import './ContributorCard.css';

const BADGE_ICON_MAP = {
  Flag,
  BookOpen,
  Eye,
  ShieldCheck,
  Lock,
};

function getAvatarTone(login = '') {
  let hash = 0;
  for (let i = 0; i < login.length; i += 1) {
    hash = (hash * 31 + login.charCodeAt(i)) % 360;
  }
  return hash;
}

function ContributorAvatar({ avatarUrl, label, login, size = 'md' }) {
  const [failed, setFailed] = useState(false);
  const showFallback = !avatarUrl || failed;
  const tone = useMemo(() => getAvatarTone(login), [login]);

  if (showFallback) {
    return (
      <div
        className={`cc-avatar cc-avatar-fallback cc-avatar-${size}`}
        style={{ '--cc-avatar-hue': tone }}
        role="img"
        aria-label={`${label} initials avatar`}
      >
        <span aria-hidden="true">{getInitials(label || login)}</span>
      </div>
    );
  }

  return (
    <img
      src={avatarUrl}
      alt={`${label}'s GitHub avatar`}
      className={`cc-avatar cc-avatar-${size}`}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

function BadgePill({ badge, detailed = false }) {
  const Icon = BADGE_ICON_MAP[badge.icon] || Award;
  return (
    <li className={`cc-badge-pill cc-badge-${String(badge.category || 'general').toLowerCase()}`}>
      <Icon size={detailed ? 15 : 13} aria-hidden="true" />
      <div className="cc-badge-text">
        <span className="cc-badge-name">{badge.name}</span>
        {detailed && badge.description && (
          <span className="cc-badge-desc">{badge.description}</span>
        )}
        {detailed && badge.evidenceUrl && (
          <a
            href={badge.evidenceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="cc-badge-evidence"
          >
            Evidence {badge.evidenceNumber ? `#${badge.evidenceNumber}` : 'link'}
            <ExternalLink size={11} aria-hidden="true" />
          </a>
        )}
        {detailed && badge.evidenceDigest && (
          <span className="cc-badge-digest" title="Verification digest">
            Digest: <code>{badge.evidenceDigest}</code>
          </span>
        )}
      </div>
    </li>
  );
}

function MetricValue({ value, metricDef, compact = false }) {
  const isAvailable = typeof value === 'number';
  const display = isAvailable ? value.toLocaleString() : '—';
  const accessibleText = isAvailable
    ? `${metricDef.label}: ${value}. ${metricDef.description}`
    : `${metricDef.label}: unavailable from GitHub. ${metricDef.description}`;

  return (
    <div
      className={`cc-metric ${compact ? 'cc-metric-compact' : 'cc-metric-full'} ${!isAvailable ? 'cc-metric-unavailable' : ''}`}
      title={metricDef.description}
    >
      <dt className="cc-metric-label">{compact ? metricDef.shortLabel : metricDef.label}</dt>
      <dd className="cc-metric-value" aria-label={accessibleText}>
        {display}
      </dd>
      {!compact && <p className="cc-metric-desc">{metricDef.description}</p>}
    </div>
  );
}

function HighlightItem({ item }) {
  const isPR = item.kind === 'pr';
  const Icon = isPR ? GitPullRequest : AlertCircle;
  const tagLabel = isPR ? 'Merged PR' : 'Accepted Issue';
  const safeHref = isSafeGitHubUrl(item.url) ? item.url : null;

  return (
    <li className="cc-highlight-item">
      <Icon size={14} className={`cc-highlight-icon ${isPR ? 'is-pr' : 'is-issue'}`} aria-hidden="true" />
      <div className="cc-highlight-body">
        {safeHref ? (
          <a
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="cc-highlight-link"
            title={item.title}
          >
            <span className="cc-highlight-title">{item.title}</span>
            <ExternalLink size={12} aria-hidden="true" className="cc-highlight-ext" />
          </a>
        ) : (
          <span className="cc-highlight-title" title={item.title}>{item.title}</span>
        )}
        <span className="cc-highlight-meta">
          {tagLabel}
          {item.number ? ` #${item.number}` : ''}
          {item.date ? ` · ${item.date.slice(0, 10)}` : ''}
        </span>
      </div>
    </li>
  );
}

function SocialPreviewCard({ profile, shareUrl }) {
  const [statusMessage, setStatusMessage] = useState('');
  const [copiedType, setCopiedType] = useState('');

  const svgMarkup = useMemo(() => generateSocialPreviewSvg(profile), [profile]);
  const svgDataUrl = useMemo(() => {
    if (!svgMarkup) return null;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
  }, [svgMarkup]);

  if (!profile || profile.visibility === VISIBILITY_OPTIONS.PRIVATE || !svgMarkup) {
    return (
      <div className="cc-social-private" role="status">
        <Lock size={20} aria-hidden="true" />
        <p>Social preview cards are disabled while this profile is set to Private.</p>
      </div>
    );
  }

  const announce = (msg, key = '') => {
    setStatusMessage(msg);
    setCopiedType(key);
    if (key) {
      window.setTimeout(() => setCopiedType(''), 2200);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      announce('Portfolio link copied to clipboard.', 'link');
    } catch {
      announce('Could not access clipboard. Copy the URL from the address bar.');
    }
  };

  const handleCopyMarkdown = async () => {
    const md = buildPortfolioMarkdown(profile, shareUrl);
    try {
      await navigator.clipboard.writeText(md);
      announce('Markdown summary copied to clipboard.', 'markdown');
    } catch {
      announce('Could not copy markdown summary.');
    }
  };

  const handleDownloadSvg = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `civic-help-setu-${profile.login}-card.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    announce('SVG preview image downloaded.');
  };

  const handleDownloadPng = () => {
    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 630;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        announce('PNG export is not supported in this browser.');
        return;
      }
      ctx.drawImage(img, 0, 0, 1200, 630);
      canvas.toBlob((blob) => {
        if (!blob) {
          announce('Could not generate PNG image.');
          return;
        }
        const pngUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `civic-help-setu-${profile.login}-card.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(pngUrl);
        announce('PNG preview image downloaded.');
      }, 'image/png');
    };
    img.onerror = () => announce('Could not render PNG preview image.');
    img.src = svgDataUrl;
  };

  return (
    <article className="cc-card cc-card-social" aria-label={`Shareable social preview card for ${profile.publicLabel}`}>
      <div className="cc-social-header">
        <div>
          <span className="cc-eyebrow">
            <ImageIcon size={14} aria-hidden="true" />
            <span>Shareable Social Preview</span>
          </span>
          <h3>Ready for LinkedIn, GitHub README, or social posts</h3>
        </div>
      </div>

      <div className="cc-social-frame">
        <img
          src={svgDataUrl}
          alt={`Social preview card showing verified contributions for ${profile.publicLabel}`}
          className="cc-social-image"
          width="1200"
          height="630"
        />
      </div>

      <div className="cc-social-url-row">
        <label htmlFor={`cc-share-url-${profile.login}`} className="sr-only">
          Stable public portfolio URL
        </label>
        <input
          id={`cc-share-url-${profile.login}`}
          type="text"
          readOnly
          value={shareUrl}
          className="cc-share-url-input"
          onFocus={(e) => e.target.select()}
        />
        <button type="button" className="cc-btn cc-btn-primary" onClick={handleCopyLink}>
          {copiedType === 'link' ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          <span>{copiedType === 'link' ? 'Copied' : 'Copy link'}</span>
        </button>
      </div>

      <div className="cc-social-actions">
        <button type="button" className="cc-btn cc-btn-secondary" onClick={handleDownloadPng}>
          <Download size={15} aria-hidden="true" />
          <span>Download PNG</span>
        </button>
        <button type="button" className="cc-btn cc-btn-secondary" onClick={handleDownloadSvg}>
          <FileCode2 size={15} aria-hidden="true" />
          <span>Download SVG</span>
        </button>
        <button type="button" className="cc-btn cc-btn-secondary" onClick={handleCopyMarkdown}>
          {copiedType === 'markdown' ? <Check size={15} aria-hidden="true" /> : <MessageSquare size={15} aria-hidden="true" />}
          <span>{copiedType === 'markdown' ? 'Copied MD' : 'Copy Markdown'}</span>
        </button>
      </div>

      <div className="sr-only" aria-live="polite" role="status">
        {statusMessage}
      </div>
    </article>
  );
}

export default function ContributorCard({
  profile,
  variant = 'directory',
  shareUrl = '',
}) {
  const [badgesExpanded, setBadgesExpanded] = useState(false);

  if (!profile) return null;

  const resolvedShareUrl = shareUrl || buildPortfolioShareUrl(profile.login);

  if (variant === 'social') {
    return <SocialPreviewCard profile={profile} shareUrl={resolvedShareUrl} />;
  }

  const badges = Array.isArray(profile.earnedBadges) ? profile.earnedBadges : [];
  const highlights = Array.isArray(profile.highlights) ? profile.highlights : [];
  const isProfile = variant === 'profile';

  const visibleBadges = isProfile || badgesExpanded
    ? badges
    : badges.slice(0, PORTFOLIO_DIRECTORY_BADGE_LIMIT);
  const hiddenBadgeCount = Math.max(0, badges.length - visibleBadges.length);

  const compactMetrics = [
    METRIC_DEFINITIONS.mergedPRs,
    METRIC_DEFINITIONS.acceptedIssues,
    METRIC_DEFINITIONS.documentation,
    METRIC_DEFINITIONS.accessibility,
    METRIC_DEFINITIONS.reviews,
  ];

  const allMetrics = isProfile
    ? [...compactMetrics, METRIC_DEFINITIONS.commits]
    : compactMetrics;

  const primaryLabel = profile.displayName || `@${profile.login}`;
  const showHandleSubline = Boolean(profile.displayName);
  const safeProfileUrl = isSafeGitHubUrl(profile.profileUrl) ? profile.profileUrl : null;
  const visibleHighlights = isProfile ? highlights : highlights.slice(0, 2);

  return (
    <article
      className={`cc-card cc-card-${variant}`}
      aria-label={`Contributor card for ${primaryLabel}`}
    >
      <div className="cc-card-accent" aria-hidden="true" />

      <header className="cc-header">
        <ContributorAvatar
          avatarUrl={profile.avatarUrl}
          label={primaryLabel}
          login={profile.login}
          size={isProfile ? 'lg' : 'md'}
        />

        <div className="cc-identity">
          <div className="cc-name-row">
            {isProfile ? (
              <h1 className="cc-name" title={primaryLabel}>{primaryLabel}</h1>
            ) : (
              <h3 className="cc-name" title={primaryLabel}>{primaryLabel}</h3>
            )}
          </div>

          <div className="cc-handle-row">
            {safeProfileUrl ? (
              <a
                href={safeProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cc-handle"
                aria-label={`View GitHub profile for ${profile.login}`}
              >
                <span className="cc-handle-text">{showHandleSubline ? `@${profile.login}` : 'GitHub profile'}</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            ) : (
              <span className="cc-handle cc-handle-static">@{profile.login}</span>
            )}

            {profile.metrics?.commits !== null && profile.metrics?.commits !== undefined && !isProfile && (
              <span className="cc-commit-chip" title={METRIC_DEFINITIONS.commits.description}>
                <GitCommit size={12} aria-hidden="true" />
                {profile.metrics.commits.toLocaleString()}
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="cc-rank-row">
        {profile.tierVerified && profile.tierLabel ? (
          <span className="cc-rank-pill is-verified" title="Computed from verified public GitHub PR, issue, and review records">
            <Sparkles size={13} aria-hidden="true" />
            <span>{profile.tierLabel}</span>
            <span className="sr-only"> (verified rank)</span>
          </span>
        ) : (
          <span className="cc-rank-pill is-pending" title="Detailed PR, issue, and review activity has not yet been verified for rank calculation">
            <span>Rank pending verification</span>
          </span>
        )}
      </div>

      {profile.bio && (
        <p className={`cc-bio ${isProfile ? '' : 'cc-bio-clamp'}`}>{profile.bio}</p>
      )}

      {/* Earned badges */}
      {badges.length > 0 ? (
        <div className="cc-badges-section">
          <h4 className="cc-section-label">
            <Award size={13} aria-hidden="true" />
            <span>Earned badges ({badges.length})</span>
          </h4>
          <ul className={`cc-badge-list ${isProfile ? 'cc-badge-list-detailed' : ''}`} aria-label="Earned contributor badges">
            {visibleBadges.map((badge) => (
              <BadgePill key={badge.id} badge={badge} detailed={isProfile} />
            ))}
          </ul>
          {!isProfile && badges.length > PORTFOLIO_DIRECTORY_BADGE_LIMIT && (
            <button
              type="button"
              className="cc-badges-toggle"
              aria-expanded={badgesExpanded}
              onClick={() => setBadgesExpanded((prev) => !prev)}
            >
              {badgesExpanded ? 'Show fewer badges' : `+${hiddenBadgeCount} more badges`}
            </button>
          )}
        </div>
      ) : (
        isProfile && (
          <p className="cc-empty-inline">No verified badges earned yet.</p>
        )
      )}

      {/* Metrics grid */}
      <div className="cc-metrics-section">
        {isProfile && (
          <h2 className="cc-section-label">Verified contribution summary</h2>
        )}
        <dl className={`cc-metrics-grid ${isProfile ? 'cc-metrics-grid-profile' : ''}`}>
          {allMetrics.map((def) => (
            <MetricValue
              key={def.id}
              value={profile.metrics?.[def.id]}
              metricDef={def}
              compact={!isProfile}
            />
          ))}
        </dl>
      </div>

      {/* Highlights */}
      <div className="cc-highlights-section">
        {isProfile ? (
          <h2 className="cc-section-label">Contribution highlights</h2>
        ) : (
          <h4 className="cc-section-label">Recent highlights</h4>
        )}
        {visibleHighlights.length > 0 ? (
          <ul className="cc-highlight-list" aria-label="Verified contribution highlights">
            {visibleHighlights.map((item) => (
              <HighlightItem key={item.id} item={item} />
            ))}
          </ul>
        ) : (
          <p className="cc-empty-inline">
            {profile.metricsVerified
              ? 'No merged PR or accepted issue highlights recorded yet.'
              : 'Detailed highlights will appear once GitHub PR/issue data is available.'}
          </p>
        )}
      </div>

      {/* Footer */}
      <footer className="cc-footer">
        <span className="cc-updated">
          {profile.lastUpdatedAt
            ? `Updated ${formatLastUpdated(profile.lastUpdatedAt)}`
            : 'Public record'}
        </span>

        {!isProfile && (
          <Link
            to={`/contributors/${encodeURIComponent(profile.login)}`}
            className="cc-portfolio-link"
            aria-label={`Open public portfolio for ${primaryLabel}`}
          >
            <span>Portfolio</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        )}
      </footer>
    </article>
  );
}
