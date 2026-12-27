import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ContributorBadgeShowcase, {
  ContributorBadgeRow,
  ContributorBadgeDetailModal
} from './ContributorBadgeShowcase';
import ContributorBadgeEmblem from './ContributorBadgeEmblem';
import { BADGE_DEFINITIONS, RANK_BADGE_DEFINITIONS } from '../../services/contributorBadgeService';

describe('ContributorBadgeEmblem', () => {
  it('renders distinct accessible emblem shapes across compact and large sizes', () => {
    const firstHtml = renderToStaticMarkup(
      <ContributorBadgeEmblem badge={BADGE_DEFINITIONS.FIRST_MERGED_PR} status="earned" size="xs" />
    );
    expect(firstHtml).toContain('role="img"');
    expect(firstHtml).toContain('aria-label="First Voyage — Milestone badge, earned"');
    expect(firstHtml).toContain('data-badge-shape="medallion"');
    expect(firstHtml).toContain('viewBox="0 0 64 64"');

    const lockedHtml = renderToStaticMarkup(
      <ContributorBadgeEmblem badge={BADGE_DEFINITIONS.TEST_GUARDIAN} status="locked" size="lg" />
    );
    expect(lockedHtml).toContain('aria-label="Test Guardian — Milestone badge, locked"');
    expect(lockedHtml).toContain('data-badge-shape="shield"');
    expect(lockedHtml).toContain('data-badge-status="locked"');

    const rankHtml = renderToStaticMarkup(
      <ContributorBadgeEmblem badge={RANK_BADGE_DEFINITIONS.RANK_FELLOW} status="earned" size="md" />
    );
    expect(rankHtml).toContain('aria-label="Civic Fellow — Rank badge, earned"');
    expect(rankHtml).toContain('data-badge-shape="crest-crown"');
  });

  it('marks decorative emblems hidden when paired with visible text labels', () => {
    const html = renderToStaticMarkup(
      <ContributorBadgeEmblem badge={BADGE_DEFINITIONS.DOC_STEWARD} status="earned" size="sm" decorative />
    );
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('role="img"');
  });
});

describe('ContributorBadgeRow', () => {
  it('displays rank and milestone badges separately without conflating them', () => {
    const html = renderToStaticMarkup(
      <ContributorBadgeRow
        username="asha_dev"
        rank={{ badgeId: 'RANK_BUILDER', totalScore: 95 }}
        milestones={[
          {
            badgeId: 'FIRST_MERGED_PR',
            awardedAt: Date.UTC(2026, 0, 5),
            explanation: 'Earned after landing 1 merged pull request.'
          },
          {
            badgeId: 'DOC_STEWARD',
            awardedAt: Date.UTC(2026, 1, 10)
          }
        ]}
      />
    );

    expect(html).toContain('Rank');
    expect(html).toContain('Builder');
    expect(html).toContain('Milestones');
    expect(html).toContain('First Voyage milestone badge');
    expect(html).toContain('Documentation Steward milestone badge');
  });

  it('renders nothing when no rank or earned milestones are provided', () => {
    const html = renderToStaticMarkup(
      <ContributorBadgeRow username="newbie" rank={null} milestones={[]} />
    );
    expect(html).toBe('');
  });
});

describe('ContributorBadgeShowcase', () => {
  const earnedMilestones = [
    {
      badgeId: 'FIRST_MERGED_PR',
      awardedAt: Date.UTC(2026, 2, 12),
      explanation: 'Earned after landing 2 verified merged pull requests.',
      evidence: {
        prNumber: 412,
        digest: 'dig_1234abcd',
        qualifyingLinks: [
          { label: 'PR #412', url: 'https://github.com/GoldRay19/Civic-Help-Setu/pull/412' },
          { label: 'Unsafe link', url: 'javascript:alert(1)' }
        ]
      }
    },
    {
      badgeId: 'BUG_SQUASHER',
      revoked: true,
      tombstone: {
        reason: 'Qualifying bugfix PR #501 was reverted',
        revokedAt: Date.UTC(2026, 3, 2),
        revertedPrNumber: 501
      }
    }
  ];

  it('renders separate Achievement Milestones and Contributor Ranks sections with earned, locked, and revoked states', () => {
    const html = renderToStaticMarkup(
      <ContributorBadgeShowcase
        username="asha_dev"
        earnedMilestones={earnedMilestones}
        currentRank={{ badgeId: 'RANK_APPRENTICE', totalScore: 48 }}
        progressByBadge={{ DOC_STEWARD: { current: 2, target: 3 } }}
      />
    );

    expect(html).toContain('Achievement Milestones');
    expect(html).toContain('Contributor Ranks');
    expect(html).toContain('Current Rank');
    expect(html).toContain('Earned');
    expect(html).toContain('Locked');
    expect(html).toContain('Revoked');
    expect(html).toContain('2/3');
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('No private review activity or personal data');
    expect(html).toContain('Request a correction on GitHub');
  });

  it('renders accessible detail modal with earning date, safe links, evidence digest, and correction path', () => {
    const html = renderToStaticMarkup(
      <ContributorBadgeDetailModal
        username="asha_dev"
        item={{
          badgeId: 'FIRST_MERGED_PR',
          status: 'earned',
          awardedAt: Date.UTC(2026, 2, 12),
          explanation: 'Earned after landing 2 verified merged pull requests.',
          evidence: {
            prNumber: 412,
            digest: 'dig_1234abcd',
            qualifyingLinks: [
              { label: 'PR #412', url: 'https://github.com/GoldRay19/Civic-Help-Setu/pull/412' },
              { label: 'Unsafe link', url: 'javascript:alert(1)' }
            ]
          },
          definition: BADGE_DEFINITIONS.FIRST_MERGED_PR
        }}
        onClose={() => {}}
      />
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('Mar 12, 2026');
    expect(html).toContain('dig_1234abcd');
    expect(html).toContain('https://github.com/GoldRay19/Civic-Help-Setu/pull/412');
    expect(html).not.toContain('javascript:alert(1)');
    expect(html).toContain('Report an error');
  });

  it('renders revocation tombstone notice in detail modal for revoked badges', () => {
    const html = renderToStaticMarkup(
      <ContributorBadgeDetailModal
        username="asha_dev"
        item={{
          badgeId: 'BUG_SQUASHER',
          status: 'revoked',
          tombstone: {
            reason: 'Qualifying bugfix PR #501 was reverted',
            revokedAt: Date.UTC(2026, 3, 2),
            revertedPrNumber: 501
          },
          evidence: { qualifyingLinks: [] },
          definition: BADGE_DEFINITIONS.BUG_SQUASHER
        }}
        onClose={() => {}}
      />
    );

    expect(html).toContain('Revocation notice');
    expect(html).toContain('Qualifying bugfix PR #501 was reverted');
    expect(html).toContain('Apr 2, 2026');
    expect(html).toContain('PR #501');
  });
});
