import { useState, useMemo, useEffect, useRef } from 'react';
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Filter,
  HelpCircle,
  Lock,
  ShieldAlert,
  Sparkles,
  X,
  RotateCcw
} from 'lucide-react';
import ContributorBadgeEmblem from './ContributorBadgeEmblem';
import {
  DEFAULT_REPO_URL,
  getAllBadgeCatalogue,
  getBadgeDefinition,
  getRankBadgeForTier,
  formatEarnedDate,
  validateContributionUrl,
  createCorrectionRequestPayload
} from '../../services/contributorBadgeService';
import './ContributorBadgeShowcase.css';

function normalizeGrantEntry(entry, badgeTypeFallback = 'milestone') {
  if (!entry) return null;
  if (typeof entry === 'string') {
    const def = getBadgeDefinition(entry);
    if (!def) return null;
    return {
      badgeId: def.id,
      badgeType: def.badgeType || badgeTypeFallback,
      status: 'earned',
      awardedAt: null,
      explanation: def.description,
      evidence: { qualifyingLinks: [] },
      definition: def
    };
  }

  const badgeId = entry.badgeId || entry.id;
  const def = entry.definition || getBadgeDefinition(badgeId) || (entry.tier ? getRankBadgeForTier(entry.tier) : null);
  if (!def) return null;

  const isRevoked = entry.revoked === true || entry.status === 'revoked';
  const status = isRevoked ? 'revoked' : (entry.status === 'locked' ? 'locked' : 'earned');

  const safeLinks = Array.isArray(entry.evidence?.qualifyingLinks)
    ? entry.evidence.qualifyingLinks
        .map((link) => {
          const url = validateContributionUrl(link?.url);
          if (!url) return null;
          return {
            label: typeof link.label === 'string' && link.label.trim()
              ? link.label.trim()
              : 'Verified contribution',
            url
          };
        })
        .filter(Boolean)
    : [];

  return {
    badgeId: def.id,
    badgeType: def.badgeType || entry.badgeType || badgeTypeFallback,
    status,
    username: entry.username || '',
    awardedAt: entry.awardedAt ?? null,
    totalScore: entry.totalScore ?? null,
    explanation: entry.explanation || def.description,
    tombstone: entry.tombstone || null,
    evidence: {
      prNumber: entry.evidence?.prNumber ?? null,
      commitSha: entry.evidence?.commitSha ?? null,
      digest: entry.evidence?.digest ?? null,
      qualifyingLinks: safeLinks
    },
    definition: def
  };
}

/**
 * Accessible detail modal for inspecting a badge's meaning, criteria,
 * earning date, safe contribution links, and correction request path.
 */
export function ContributorBadgeDetailModal({
  item,
  username = '',
  repoUrl = DEFAULT_REPO_URL,
  onClose
}) {
  const closeBtnRef = useRef(null);
  const openerRef = useRef(null);

  useEffect(() => {
    if (!item) return undefined;
    openerRef.current = document.activeElement;
    closeBtnRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (openerRef.current && typeof openerRef.current.focus === 'function') {
        openerRef.current.focus();
      }
    };
  }, [item, onClose]);

  if (!item || !item.definition) return null;

  const { definition, status, awardedAt, explanation, evidence, totalScore, tombstone } = item;
  const isRank = definition.badgeType === 'rank';
  const isEarned = status === 'earned';
  const isRevoked = status === 'revoked';

  const correction = createCorrectionRequestPayload({
    username: item.username || username,
    badgeId: definition.id,
    issueType: isEarned ? 'incorrect_award' : 'missing_badge',
    prNumbers: evidence?.prNumber ? [evidence.prNumber] : [],
    repoUrl
  });

  const safeLinks = Array.isArray(evidence?.qualifyingLinks)
    ? evidence.qualifyingLinks.filter((l) => validateContributionUrl(l?.url, repoUrl))
    : [];

  return (
    <div
      className="cbs-modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className="cbs-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cbs-modal-title"
        aria-describedby="cbs-modal-meaning"
      >
        <button
          ref={closeBtnRef}
          type="button"
          className="cbs-modal-close"
          onClick={onClose}
          aria-label="Close badge details"
        >
          <X size={18} aria-hidden="true" />
        </button>

        <div className="cbs-modal-hero">
          <ContributorBadgeEmblem badge={definition} status={status} size="xl" />
          <div className="cbs-modal-heading">
            <div className="cbs-modal-pills">
              <span className={`cbs-type-pill ${isRank ? 'is-rank' : 'is-milestone'}`}>
                {isRank ? 'Contributor Rank' : 'Achievement Milestone'}
              </span>
              <span className={`cbs-status-pill is-${status}`}>
                {isEarned && <CheckCircle2 size={12} aria-hidden="true" />}
                {status === 'locked' && <Lock size={12} aria-hidden="true" />}
                {isRevoked && <ShieldAlert size={12} aria-hidden="true" />}
                <span>{isEarned ? 'Earned' : isRevoked ? 'Revoked' : 'Locked'}</span>
              </span>
            </div>
            <h3 id="cbs-modal-title" className="cbs-modal-title">{definition.name}</h3>
            <p className="cbs-modal-category">{definition.categoryLabel}</p>
          </div>
        </div>

        <p id="cbs-modal-meaning" className="cbs-modal-meaning">{definition.meaning}</p>

        {isEarned && (
          <div className="cbs-modal-section cbs-earned-box">
            <h4>How this was earned</h4>
            <p>{explanation}</p>
            <dl className="cbs-meta-grid">
              <div>
                <dt>Earning date</dt>
                <dd>{awardedAt ? formatEarnedDate(awardedAt) : (isRank ? 'Current standing' : 'Date unavailable')}</dd>
              </div>
              {isRank && totalScore !== null && totalScore !== undefined && (
                <div>
                  <dt>Weighted score</dt>
                  <dd>{totalScore} pts</dd>
                </div>
              )}
              {evidence?.digest && (
                <div>
                  <dt>Evidence digest</dt>
                  <dd><code>{evidence.digest}</code></dd>
                </div>
              )}
            </dl>
          </div>
        )}

        {isRevoked && tombstone && (
          <div className="cbs-modal-section cbs-revoked-box" role="note">
            <h4>Revocation notice</h4>
            <p>{tombstone.reason}</p>
            <p className="cbs-revoked-date">
              Recorded: {formatEarnedDate(tombstone.revokedAt)}
              {tombstone.revertedPrNumber ? ` · PR #${tombstone.revertedPrNumber}` : ''}
            </p>
          </div>
        )}

        <div className="cbs-modal-section">
          <h4>Eligibility criteria</h4>
          <p className="cbs-criteria-summary">{definition.criteriaSummary}</p>
          <ul className="cbs-rules-list">
            {(definition.eligibilityRules || []).map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          {!isEarned && (
            <p className="cbs-how-to-earn">
              <strong>How to earn:</strong> {definition.howToEarn}
            </p>
          )}
          {isRank && definition.distinctionNote && (
            <p className="cbs-distinction-note">{definition.distinctionNote}</p>
          )}
        </div>

        {safeLinks.length > 0 && (
          <div className="cbs-modal-section">
            <h4>Qualifying contributions</h4>
            <ul className="cbs-links-list">
              {safeLinks.map((link) => (
                <li key={link.url}>
                  <a href={link.url} target="_blank" rel="noopener noreferrer">
                    <span>{link.label}</span>
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="cbs-modal-footer">
          <span className="cbs-privacy-note">
            Public activity only — no personal data or private reviews are shown.
          </span>
          <a
            className="cbs-correction-link"
            href={correction.issueUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <HelpCircle size={14} aria-hidden="true" />
            <span>{isEarned ? 'Report an error' : 'Missing this badge? Request review'}</span>
          </a>
        </div>
      </div>
    </div>
  );
}

/**
 * Compact badge row for contributor profile cards, keeping rank and milestones separate.
 */
export function ContributorBadgeRow({
  rank = null,
  milestones = [],
  username = '',
  maxMilestones = 5,
  onSelectBadge
}) {
  const rankItem = useMemo(() => {
    if (!rank) return null;
    if (typeof rank === 'string') {
      const def = getBadgeDefinition(rank) || getRankBadgeForTier(rank);
      return normalizeGrantEntry({ badgeId: def.id, status: 'earned' }, 'rank');
    }
    return normalizeGrantEntry(rank, 'rank');
  }, [rank]);

  const milestoneItems = useMemo(() => {
    if (!Array.isArray(milestones)) return [];
    return milestones
      .map((entry) => normalizeGrantEntry(entry, 'milestone'))
      .filter((item) => item && item.badgeType === 'milestone' && item.status === 'earned');
  }, [milestones]);

  if (!rankItem && milestoneItems.length === 0) return null;

  const visibleMilestones = milestoneItems.slice(0, maxMilestones);
  const overflowCount = Math.max(0, milestoneItems.length - visibleMilestones.length);

  return (
    <div className="cbr-container" aria-label={`Badges for ${username || 'contributor'}`}>
      {rankItem && (
        <div className="cbr-group cbr-rank-group">
          <span className="cbr-label">Rank</span>
          <button
            type="button"
            className="cbr-rank-pill"
            onClick={() => onSelectBadge?.(rankItem, username)}
            aria-label={`Rank badge: ${rankItem.definition.name}. View details.`}
            title={`Rank: ${rankItem.definition.name} (${rankItem.definition.criteriaSummary})`}
          >
            <ContributorBadgeEmblem badge={rankItem.definition} status="earned" size="xs" decorative />
            <span>{rankItem.definition.name}</span>
          </button>
        </div>
      )}

      {visibleMilestones.length > 0 && (
        <div className="cbr-group cbr-milestone-group">
          <span className="cbr-label">Milestones</span>
          <div className="cbr-emblems" role="list" aria-label="Earned milestone badges">
            {visibleMilestones.map((item) => (
              <button
                key={item.badgeId}
                type="button"
                role="listitem"
                className="cbr-badge-btn"
                onClick={() => onSelectBadge?.(item, username)}
                aria-label={`${item.definition.name} milestone badge${item.awardedAt ? `, earned ${formatEarnedDate(item.awardedAt)}` : ''}. View details.`}
                title={`${item.definition.name} — ${item.definition.criteriaSummary}`}
              >
                <ContributorBadgeEmblem badge={item.definition} status="earned" size="sm" decorative />
              </button>
            ))}
            {overflowCount > 0 && (
              <span className="cbr-overflow" aria-label={`${overflowCount} more milestone badges`}>
                +{overflowCount}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Full Contributor Badge Gallery showcasing Achievement Milestones and Contributor Ranks
 * separately with earned/locked/revoked states, filters, tooltips, and detail dialog.
 */
export default function ContributorBadgeShowcase({
  earnedMilestones = [],
  currentRank = null,
  progressByBadge = {},
  username = '',
  repoUrl = DEFAULT_REPO_URL,
  title = 'Badge Showcase & Achievement Gallery',
  showFilters = true
}) {
  const [typeFilter, setTypeFilter] = useState('all'); // all | milestone | rank
  const [statusFilter, setStatusFilter] = useState('all'); // all | earned | locked
  const [selectedItem, setSelectedItem] = useState(null);

  const catalogue = useMemo(() => getAllBadgeCatalogue(), []);

  const earnedMap = useMemo(() => {
    const map = new Map();
    if (!Array.isArray(earnedMilestones)) return map;
    for (const raw of earnedMilestones) {
      const normalized = normalizeGrantEntry(raw, 'milestone');
      if (normalized) map.set(normalized.badgeId, normalized);
    }
    return map;
  }, [earnedMilestones]);

  const activeRankItem = useMemo(() => {
    if (!currentRank) return null;
    if (typeof currentRank === 'string') {
      const def = getBadgeDefinition(currentRank) || getRankBadgeForTier(currentRank);
      return normalizeGrantEntry({ badgeId: def.id, status: 'earned' }, 'rank');
    }
    return normalizeGrantEntry(currentRank, 'rank');
  }, [currentRank]);

  const milestoneCards = useMemo(() => {
    return catalogue.milestones.map((def) => {
      const grant = earnedMap.get(def.id);
      if (grant) return { ...grant, definition: def };
      return {
        badgeId: def.id,
        badgeType: 'milestone',
        status: 'locked',
        awardedAt: null,
        explanation: def.howToEarn,
        evidence: { qualifyingLinks: [] },
        progress: progressByBadge[def.id] || null,
        definition: def
      };
    });
  }, [catalogue.milestones, earnedMap, progressByBadge]);

  const rankCards = useMemo(() => {
    return catalogue.ranks.map((def) => {
      const isCurrent = activeRankItem && activeRankItem.badgeId === def.id;
      const isAchieved = activeRankItem
        && activeRankItem.definition
        && def.rankOrder <= activeRankItem.definition.rankOrder;

      if (isCurrent) {
        return { ...activeRankItem, definition: def, isCurrent: true };
      }
      if (isAchieved) {
        return {
          badgeId: def.id,
          badgeType: 'rank',
          status: 'earned',
          awardedAt: null,
          totalScore: activeRankItem?.totalScore ?? null,
          explanation: `Passed ${def.name} standing (${def.criteriaSummary}).`,
          evidence: { qualifyingLinks: [] },
          definition: def,
          isCurrent: false
        };
      }
      return {
        badgeId: def.id,
        badgeType: 'rank',
        status: 'locked',
        awardedAt: null,
        explanation: def.howToEarn,
        evidence: { qualifyingLinks: [] },
        definition: def,
        isCurrent: false
      };
    });
  }, [catalogue.ranks, activeRankItem]);

  const filterByStatus = (items) => {
    if (statusFilter === 'all') return items;
    if (statusFilter === 'earned') return items.filter((item) => item.status === 'earned');
    return items.filter((item) => item.status !== 'earned');
  };

  const visibleMilestones = typeFilter === 'rank' ? [] : filterByStatus(milestoneCards);
  const visibleRanks = typeFilter === 'milestone' ? [] : filterByStatus(rankCards);

  const earnedMilestoneCount = milestoneCards.filter((c) => c.status === 'earned').length;
  const totalVisible = visibleMilestones.length + visibleRanks.length;

  const correctionLink = createCorrectionRequestPayload({
    username,
    issueType: 'missing_badge',
    repoUrl
  }).issueUrl;

  const resetFilters = () => {
    setTypeFilter('all');
    setStatusFilter('all');
  };

  const renderCard = (item) => {
    const { definition, status, awardedAt, progress, isCurrent } = item;
    const isEarned = status === 'earned';
    const isRevoked = status === 'revoked';
    const progressPct = progress && progress.target > 0
      ? Math.min(100, Math.round((progress.current / progress.target) * 100))
      : null;

    return (
      <article
        key={definition.id}
        className={`cbs-card is-${status} ${definition.badgeType === 'rank' ? 'is-rank' : 'is-milestone'} ${isCurrent ? 'is-current-rank' : ''}`}
        role="listitem"
      >
        <button
          type="button"
          className="cbs-card-trigger"
          onClick={() => setSelectedItem(item)}
          title={`${definition.name}: ${isEarned ? item.explanation : definition.howToEarn}`}
          aria-label={`${definition.name}, ${definition.badgeType === 'rank' ? 'rank badge' : 'milestone badge'}, ${status}${isEarned && awardedAt ? `, earned ${formatEarnedDate(awardedAt)}` : ''}. Open details.`}
        >
          <div className="cbs-card-top">
            <span className={`cbs-status-pill is-${status}`}>
              {isEarned && <CheckCircle2 size={11} aria-hidden="true" />}
              {status === 'locked' && <Lock size={11} aria-hidden="true" />}
              {isRevoked && <ShieldAlert size={11} aria-hidden="true" />}
              <span>{isCurrent ? 'Current Rank' : isEarned ? 'Earned' : isRevoked ? 'Revoked' : 'Locked'}</span>
            </span>
            <span className="cbs-category-tag">{definition.categoryLabel}</span>
          </div>

          <div className="cbs-emblem-stage">
            <ContributorBadgeEmblem badge={definition} status={status} size="lg" decorative />
          </div>

          <h4 className="cbs-card-name">{definition.name}</h4>
          <p className="cbs-card-criteria">{definition.criteriaSummary}</p>

          {isEarned && awardedAt && (
            <p className="cbs-card-date">Earned {formatEarnedDate(awardedAt)}</p>
          )}

          {!isEarned && progressPct !== null && (
            <div className="cbs-progress" aria-label={`Progress: ${progress.current} of ${progress.target}`}>
              <div className="cbs-progress-track">
                <div className="cbs-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
              <span className="cbs-progress-text">{progress.current}/{progress.target}</span>
            </div>
          )}

          <span className="cbs-card-cta">
            {isEarned ? 'View proof & details' : 'How to earn'}
          </span>
        </button>
      </article>
    );
  };

  return (
    <section className="cbs-section" aria-label="Contributor badge gallery">
      <header className="cbs-header">
        <div className="cbs-eyebrow">
          <Sparkles size={14} aria-hidden="true" />
          <span>BADGE SHOWCASE &amp; MILESTONES</span>
        </div>
        <h2 className="cbs-title">{title}</h2>
        <p className="cbs-subtitle">
          Achievement milestones celebrate specific verified contributions, while contributor ranks
          reflect cumulative weighted standing. Every award is reproducible from public project activity.
        </p>

        <div className="cbs-summary-strip">
          <span>
            <Award size={15} aria-hidden="true" />
            <strong>{earnedMilestoneCount}</strong> / {catalogue.milestones.length} Milestones earned
          </span>
          <span>
            <CheckCircle2 size={15} aria-hidden="true" />
            Current rank: <strong>{activeRankItem ? activeRankItem.definition.name : 'Not ranked yet'}</strong>
          </span>
        </div>

        {showFilters && (
          <div className="cbs-filters" role="toolbar" aria-label="Filter badge gallery">
            <div className="cbs-filter-group" role="radiogroup" aria-label="Badge type">
              <span className="cbs-filter-label">
                <Filter size={14} aria-hidden="true" />
                Type:
              </span>
              {[
                { id: 'all', label: 'All' },
                { id: 'milestone', label: 'Milestones' },
                { id: 'rank', label: 'Ranks' }
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={typeFilter === opt.id}
                  className={`cbs-filter-btn ${typeFilter === opt.id ? 'active' : ''}`}
                  onClick={() => setTypeFilter(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="cbs-filter-group" role="radiogroup" aria-label="Badge status">
              <span className="cbs-filter-label">Status:</span>
              {[
                { id: 'all', label: 'All' },
                { id: 'earned', label: 'Earned' },
                { id: 'locked', label: 'Locked' }
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={statusFilter === opt.id}
                  className={`cbs-filter-btn ${statusFilter === opt.id ? 'active' : ''}`}
                  onClick={() => setStatusFilter(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="sr-only" aria-live="polite" role="status">
          Showing {totalVisible} badges ({visibleMilestones.length} milestones, {visibleRanks.length} ranks).
        </div>
      </header>

      {totalVisible === 0 && (
        <div className="cbs-empty" role="status">
          <p>No badges match your current filter selection.</p>
          <button type="button" className="cbs-reset-btn" onClick={resetFilters}>
            <RotateCcw size={14} aria-hidden="true" />
            <span>Reset filters</span>
          </button>
        </div>
      )}

      {visibleMilestones.length > 0 && (
        <div className="cbs-group" aria-labelledby="cbs-milestones-heading">
          <div className="cbs-group-header">
            <h3 id="cbs-milestones-heading">Achievement Milestones</h3>
            <p>Earned independently for specific, verifiable contributions — never tied to popularity.</p>
          </div>
          <div className="cbs-grid" role="list">
            {visibleMilestones.map(renderCard)}
          </div>
        </div>
      )}

      {visibleRanks.length > 0 && (
        <div className="cbs-group" aria-labelledby="cbs-ranks-heading">
          <div className="cbs-group-header">
            <h3 id="cbs-ranks-heading">Contributor Ranks</h3>
            <p>Progressive standing tiers based on cumulative weighted points from public reviews, code, docs, tests, and triage.</p>
          </div>
          <div className="cbs-grid cbs-ranks-grid" role="list">
            {visibleRanks.map(renderCard)}
          </div>
        </div>
      )}

      <footer className="cbs-footer">
        <p>
          No private review activity or personal data is displayed. Missing or incorrect badge?{' '}
          <a href={correctionLink} target="_blank" rel="noopener noreferrer">
            Request a correction on GitHub
            <ExternalLink size={13} aria-hidden="true" />
          </a>
        </p>
      </footer>

      {selectedItem && (
        <ContributorBadgeDetailModal
          item={selectedItem}
          username={username}
          repoUrl={repoUrl}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </section>
  );
}
