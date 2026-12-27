import { describe, it, expect, vi } from 'vitest';
import {
  CERTIFICATE_STATUS,
  DISPLAY_PREFERENCES,
  DISPUTE_STATUS,
  NON_ACCREDITATION_NOTICE,
  ContributorCertificateRegistry,
  createCertificatePreview,
  generateCertificateId,
  isValidCertificateIdFormat,
  resolveCertificateEligibility,
  resolveDisplayName
} from './contributorCertificateService.js';
import {
  fetchAllContributorsPaginated,
  fetchAllMergedPullRequests,
  parseNextLinkUrl
} from './githubContributorsService.js';

describe('contributorCertificateService', () => {
  describe('rank boundaries and eligibility rules', () => {
    it('rejects raw commit counts alone without verified merged PRs or approved signals', () => {
      const result = resolveCertificateEligibility({
        githubUsername: 'raw-committer',
        rawCommits: 500,
        mergedFeaturePRs: 0,
        mergedBugfixPRs: 0,
        mergedDocPRs: 0,
        approvedParticipationSignals: 0
      });

      expect(result.eligible).toBe(false);
      expect(result.tier).toBeNull();
      expect(result.reason).toContain('Raw commit count (500) alone does not qualify');
    });

    it('excludes automated bots from certificates', () => {
      const result = resolveCertificateEligibility({
        githubUsername: 'dependabot[bot]',
        mergedFeaturePRs: 40
      });

      expect(result.eligible).toBe(false);
      expect(result.excludedAsBot).toBe(true);
      expect(result.tier).toBeNull();
    });

    it('rejects contributors whose spam penalties reduce score below 1', () => {
      const result = resolveCertificateEligibility({
        githubUsername: 'penalized-user',
        mergedDocPRs: 1, // 10 pts
        spamOrInvalidPRs: 2 // -60 pts -> floored at 0
      });

      expect(result.eligible).toBe(false);
      expect(result.score).toBe(0);
    });

    it('resolves exact tier boundaries accurately across all four tiers', () => {
      // Contributor: 1 merged doc PR = 10 pts
      const contributor = resolveCertificateEligibility({
        githubUsername: 'tier-contributor',
        mergedDocPRs: 1
      });
      expect(contributor.eligible).toBe(true);
      expect(contributor.score).toBe(10);
      expect(contributor.tier.id).toBe('contributor');

      // Contributor via approved participation signal (no merged PR)
      const signalContributor = resolveCertificateEligibility({
        githubUsername: 'signal-helper',
        issuesTriaged: 2, // 10 pts
        approvedParticipationSignals: 1
      });
      expect(signalContributor.eligible).toBe(true);
      expect(signalContributor.tier.id).toBe('contributor');

      // Boundary 74 pts -> still Contributor
      const border74 = resolveCertificateEligibility({
        githubUsername: 'border-74',
        mergedBugfixPRs: 3, // 54
        mergedDocPRs: 2 // 20 => 74
      });
      expect(border74.score).toBe(74);
      expect(border74.tier.id).toBe('contributor');

      // Boundary 75 pts with 2+ merged PRs -> Active Contributor
      const border75 = resolveCertificateEligibility({
        githubUsername: 'border-75',
        mergedFeaturePRs: 3 // 75 pts, 3 merged PRs
      });
      expect(border75.score).toBe(75);
      expect(border75.tier.id).toBe('active-contributor');

      // Boundary 149 pts -> still Active Contributor
      const border149 = resolveCertificateEligibility({
        githubUsername: 'border-149',
        mergedFeaturePRs: 3, // 75
        mergedBugfixPRs: 2, // 36 (111)
        mergedDocPRs: 3, // 30 (141)
        reviewsConducted: 1 // 8 (149)
      });
      expect(border149.score).toBe(149);
      expect(border149.tier.id).toBe('active-contributor');

      // Boundary 150 pts with 4+ merged PRs -> Core Contributor
      const border150 = resolveCertificateEligibility({
        githubUsername: 'border-150',
        mergedFeaturePRs: 6 // 150 pts, 6 merged PRs
      });
      expect(border150.score).toBe(150);
      expect(border150.tier.id).toBe('core-contributor');

      // Boundary 300 pts with 6+ merged PRs -> Outstanding Contributor
      const border300 = resolveCertificateEligibility({
        githubUsername: 'border-300',
        mergedFeaturePRs: 12 // 300 pts, 12 merged PRs
      });
      expect(border300.score).toBe(300);
      expect(border300.tier.id).toBe('outstanding-contributor');
    });

    it('enforces merged PR gate and explains transparently why a higher tier is held back', () => {
      const highScoreFewPRs = resolveCertificateEligibility({
        githubUsername: 'test-heavy-dev',
        mergedFeaturePRs: 1, // 25 pts, 1 merged PR
        testsAdded: 10 // 150 pts -> total 175 pts
      });

      expect(highScoreFewPRs.eligible).toBe(true);
      expect(highScoreFewPRs.score).toBe(175);
      expect(highScoreFewPRs.tier.id).toBe('contributor');
      expect(highScoreFewPRs.reason).toContain('are required for that tier');
    });
  });

  describe('privacy choices and preview before publication', () => {
    it('defaults to public GitHub username and never infers legal names', () => {
      const display = resolveDisplayName({
        githubUsername: '@alice-civic',
        preferredDisplayName: 'Alice Legal Name',
        displayPreference: DISPLAY_PREFERENCES.LEGAL_NAME,
        consentToPublishName: false
      });

      expect(display.displayName).toBe('@alice-civic');
      expect(display.legalNamePublished).toBe(false);
    });

    it('publishes opt-in display name only when explicit consent is granted', () => {
      const display = resolveDisplayName({
        githubUsername: 'alice-civic',
        preferredDisplayName: 'Alice C.',
        displayPreference: DISPLAY_PREFERENCES.CUSTOM_NAME,
        consentToPublishName: true
      });

      expect(display.displayName).toBe('Alice C.');
      expect(display.displaySource).toBe(DISPLAY_PREFERENCES.CUSTOM_NAME);
      expect(display.legalNamePublished).toBe(false);
    });

    it('rejects email-shaped strings as public display names', () => {
      const display = resolveDisplayName({
        githubUsername: 'alice-civic',
        preferredDisplayName: 'alice@example.com',
        displayPreference: DISPLAY_PREFERENCES.CUSTOM_NAME,
        consentToPublishName: true
      });

      expect(display.displayName).toBe('@alice-civic');
    });

    it('builds a DRAFT preview without mutating the registry', () => {
      const registry = new ContributorCertificateRegistry();
      const { eligible, preview } = createCertificatePreview(
        { githubUsername: 'preview-user', mergedFeaturePRs: 2 },
        { issueDate: '2026-12-27' }
      );

      expect(eligible).toBe(true);
      expect(preview.status).toBe(CERTIFICATE_STATUS.DRAFT);
      expect(registry.listPublicCertificates()).toHaveLength(0);
    });
  });

  describe('unique IDs, duplicate issuance, verification, re-issuance, and revocation', () => {
    it('generates unique certificate IDs and retries on collisions', () => {
      const existing = new Set(['CHS-CERT-2026-AAAAAAAA']);
      const values = ['AAAAAAAA', 'BBBBBBBB'];
      let idx = 0;

      const id = generateCertificateId({
        year: 2026,
        existingIds: existing,
        randomHexGenerator: () => values[idx++]
      });

      expect(id).toBe('CHS-CERT-2026-BBBBBBBB');
      expect(isValidCertificateIdFormat(id)).toBe(true);
    });

    it('prevents duplicate active issuance for the same contributor and cycle', () => {
      const registry = new ContributorCertificateRegistry();
      const issued = registry.issueCertificate(
        { githubUsername: 'dup-user', mergedFeaturePRs: 2 },
        { cycleId: 'NSOC26', randomHexGenerator: () => '1234ABCD' }
      );

      expect(issued.status).toBe(CERTIFICATE_STATUS.VALID);
      expect(() =>
        registry.issueCertificate(
          { githubUsername: 'DUP-USER', mergedFeaturePRs: 3 },
          { cycleId: 'NSOC26' }
        )
      ).toThrow(/Duplicate issuance prevented/);
    });

    it('strips private fields from public verification and ledger exports', () => {
      const registry = new ContributorCertificateRegistry();
      const issued = registry.issueCertificate(
        {
          githubUsername: 'privacy-user',
          mergedFeaturePRs: 2,
          email: 'secret@example.com',
          privateActivity: 'internal-note'
        },
        { issueDate: '2026-12-20', randomHexGenerator: () => 'CAFEBABE' }
      );

      const verified = registry.verifyCertificate(issued.certificateId);
      expect(verified.verificationStatus).toBe('VALID');
      expect(verified.certificate.nonAccreditationNotice).toBe(NON_ACCREDITATION_NOTICE);
      expect(verified.certificate).not.toHaveProperty('email');
      expect(verified.certificate).not.toHaveProperty('privateActivity');

      const ledgerJson = JSON.stringify(registry.exportPublicLedger());
      expect(ledgerJson).not.toContain('secret@example.com');
      expect(ledgerJson).not.toContain('internal-note');
    });

    it('supports correction and re-issuance without silently altering the original certificate', () => {
      const registry = new ContributorCertificateRegistry();
      const original = registry.issueCertificate(
        { githubUsername: 'fixed-user', mergedFeaturePRs: 1 },
        { issueDate: '2026-12-10', randomHexGenerator: () => 'AAAA1111' }
      );

      const { original: superseded, replacement } = registry.reissueCertificate(
        original.certificateId,
        { githubUsername: 'fixed-user', mergedFeaturePRs: 4 },
        {
          reason: 'Updated after verifying 3 additional merged PRs.',
          issueDate: '2026-12-18',
          randomHexGenerator: () => 'BBBB2222'
        }
      );

      expect(superseded.status).toBe(CERTIFICATE_STATUS.SUPERSEDED);
      expect(superseded.supersededBy).toBe(replacement.certificateId);
      expect(superseded.rankLabel).toBe('Contributor'); // immutable original rank preserved
      expect(superseded.digest).toBe(original.digest); // immutable digest preserved

      expect(replacement.status).toBe(CERTIFICATE_STATUS.VALID);
      expect(replacement.rankLabel).toBe('Active Contributor');
      expect(replacement.supersedes).toBe(original.certificateId);

      const checkOld = registry.verifyCertificate(original.certificateId);
      expect(checkOld.verificationStatus).toBe('SUPERSEDED');
      expect(checkOld.auditSummary.map((a) => a.action)).toEqual(['ISSUED', 'SUPERSEDED']);

      const checkNew = registry.verifyCertificate(replacement.certificateId);
      expect(checkNew.verificationStatus).toBe('VALID');
    });

    it('distinguishes valid, revoked, and unknown certificates clearly', () => {
      const registry = new ContributorCertificateRegistry();
      const issued = registry.issueCertificate(
        { githubUsername: 'revokable-user', mergedFeaturePRs: 2 },
        { issueDate: '2026-12-10', randomHexGenerator: () => 'DEAD1234' }
      );

      const revoked = registry.revokeCertificate(issued.certificateId, {
        reason: 'Underlying pull request was reverted.',
        actor: 'maintainer-audit',
        timestamp: '2026-12-12T10:00:00.000Z'
      });
      expect(revoked.status).toBe(CERTIFICATE_STATUS.REVOKED);

      const verifyRevoked = registry.verifyCertificate(issued.certificateId);
      expect(verifyRevoked.verificationStatus).toBe('REVOKED');
      expect(verifyRevoked.certificate.revocationReason).toContain('reverted');

      const verifyUnknown = registry.verifyCertificate('CHS-CERT-2026-00000000');
      expect(verifyUnknown.verificationStatus).toBe('UNKNOWN');
      expect(verifyUnknown.certificate).toBeNull();

      const verifyMalformed = registry.verifyCertificate('NOT-A-VALID-ID');
      expect(verifyMalformed.verificationStatus).toBe('UNKNOWN');
    });

    it('records and transitions manual review disputes safely', () => {
      const registry = new ContributorCertificateRegistry();
      const dispute = registry.submitDispute({
        githubUsername: 'alice-dev',
        reason: 'Merged PR #4201 in docs was omitted from the cycle snapshot.',
        evidenceLinks: [
          'https://github.com/GoldRay19/Civic-Help-Setu/pull/4201',
          'https://evil.example.com/phish'
        ]
      });

      expect(dispute.status).toBe(DISPUTE_STATUS.OPEN);
      expect(dispute.evidenceLinks).toEqual([
        'https://github.com/GoldRay19/Civic-Help-Setu/pull/4201'
      ]);

      const resolved = registry.updateDisputeStatus(dispute.disputeId, {
        status: DISPUTE_STATUS.RESOLVED,
        resolutionNote: 'Verified PR #4201 and scheduled re-issuance.'
      });
      expect(resolved.status).toBe(DISPUTE_STATUS.RESOLVED);
    });

    it('batch evaluates all contributors and flags bots and duplicates', () => {
      const registry = new ContributorCertificateRegistry();
      const summary = registry.batchEvaluateContributors([
        { githubUsername: 'human-1', mergedFeaturePRs: 2 },
        { githubUsername: 'HUMAN-1', mergedFeaturePRs: 2 }, // duplicate
        { githubUsername: 'dependabot[bot]', mergedFeaturePRs: 10 },
        { githubUsername: 'raw-only', rawCommits: 50 }
      ]);

      expect(summary.totalProcessed).toBe(3);
      expect(summary.eligible).toHaveLength(1);
      expect(summary.ineligible).toHaveLength(1);
      expect(summary.botsExcluded).toHaveLength(1);
      expect(summary.duplicatesSkipped).toHaveLength(1);
    });
  });

  describe('GitHub pagination and rate-limit completeness', () => {
    it('parses only https://api.github.com rel="next" links', () => {
      expect(
        parseNextLinkUrl('<https://api.github.com/repos/a/b/contributors?per_page=100&page=2>; rel="next"')
      ).toBe('https://api.github.com/repos/a/b/contributors?per_page=100&page=2');

      expect(parseNextLinkUrl('<https://evil.example.com/steal>; rel="next"')).toBeNull();
    });

    it('paginates across multiple pages and deduplicates without skipping contributors', async () => {
      const page1 = [
        { id: 1, login: 'alice', avatar_url: '', html_url: 'https://github.com/alice', contributions: 10 },
        { id: 2, login: 'dependabot[bot]', avatar_url: '', html_url: 'https://github.com/apps/dependabot', contributions: 50 }
      ];
      const page2 = [
        { id: 1, login: 'alice', avatar_url: '', html_url: 'https://github.com/alice', contributions: 10 }, // duplicate
        { id: 3, login: 'bharat', avatar_url: '', html_url: 'https://github.com/bharat', contributions: 4 }
      ];

      const fetchImpl = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Map([
            ['x-ratelimit-remaining', '58'],
            ['link', '<https://api.github.com/repos/GoldRay19/Civic-Help-Setu/contributors?per_page=2&page=2>; rel="next"']
          ]),
          json: async () => page1
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Map([
            ['x-ratelimit-remaining', '57'],
            ['link', '<https://api.github.com/repos/GoldRay19/Civic-Help-Setu/contributors?per_page=2&page=1>; rel="prev"']
          ]),
          json: async () => page2
        });

      const result = await fetchAllContributorsPaginated({
        fetchImpl,
        perPage: 2,
        excludeBots: true
      });

      expect(result.status).toBe('success');
      expect(result.incomplete).toBe(false);
      expect(result.pagesFetched).toBe(2);
      expect(result.contributors.map((c) => c.login)).toEqual(['alice', 'bharat']);
    });

    it('reports incomplete status when interrupted by GitHub API rate limits', async () => {
      const fetchImpl = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Map([
            ['x-ratelimit-remaining', '1'],
            ['link', '<https://api.github.com/repos/GoldRay19/Civic-Help-Setu/contributors?per_page=1&page=2>; rel="next"']
          ]),
          json: async () => [
            { id: 1, login: 'alice', avatar_url: '', html_url: 'https://github.com/alice', contributions: 10 }
          ]
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 403,
          headers: new Map([['x-ratelimit-remaining', '0']])
        });

      const result = await fetchAllContributorsPaginated({ fetchImpl, perPage: 1 });
      expect(result.status).toBe('rate_limited');
      expect(result.incomplete).toBe(true);
      expect(result.nextPage).toBe(2);
      expect(result.contributors).toHaveLength(1);
    });

    it('fetches only merged pull requests across pages', async () => {
      const fetchImpl = vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Map([['x-ratelimit-remaining', '50']]),
        json: async () => [
          {
            number: 10,
            title: 'Merged PR',
            user: { login: 'alice' },
            merged_at: '2026-12-01T10:00:00Z',
            labels: [{ name: 'enhancement' }],
            html_url: 'https://github.com/GoldRay19/Civic-Help-Setu/pull/10'
          },
          {
            number: 11,
            title: 'Closed without merge',
            user: { login: 'bob' },
            merged_at: null,
            labels: [],
            html_url: 'https://github.com/GoldRay19/Civic-Help-Setu/pull/11'
          }
        ]
      });

      const res = await fetchAllMergedPullRequests({ fetchImpl, perPage: 10 });
      expect(res.status).toBe('success');
      expect(res.pullRequests).toHaveLength(1);
      expect(res.pullRequests[0].number).toBe(10);
      expect(res.pullRequests[0].labels).toEqual(['enhancement']);
    });
  });
});
