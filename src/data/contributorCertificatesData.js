/**
 * Synthetic Sample Contributor Certificates Ledger (#6556)
 *
 * Uses clearly synthetic demo accounts so no real contributor's record or legal
 * name is invented. Maintainers replace or hydrate this registry from verified
 * paginated GitHub contribution exports during issuance cycles.
 */

import {
  CERTIFICATE_STATUS,
  ContributorCertificateRegistry,
  DISPLAY_PREFERENCES,
  DEFAULT_CYCLE_ID
} from '../services/contributorCertificateService.js';

export const SAMPLE_CONTRIBUTION_SIGNALS = Object.freeze([
  Object.freeze({
    githubUsername: 'sample-outstanding-dev',
    mergedFeaturePRs: 7,
    mergedBugfixPRs: 3,
    mergedDocPRs: 2,
    reviewsConducted: 5,
    testsAdded: 3,
    issuesTriaged: 3,
    rawCommits: 96,
    verifiedBadges: ['FIRST_MERGED_PR', 'TEST_GUARDIAN', 'SECURITY_SENTINEL']
  }),
  Object.freeze({
    githubUsername: 'sample-core-reviewer',
    mergedFeaturePRs: 4,
    mergedBugfixPRs: 2,
    mergedDocPRs: 1,
    reviewsConducted: 4,
    testsAdded: 2,
    issuesTriaged: 1,
    rawCommits: 42,
    verifiedBadges: ['FIRST_MERGED_PR', 'ACCESSIBILITY_ADVOCATE']
  }),
  Object.freeze({
    githubUsername: 'sample-active-builder',
    mergedFeaturePRs: 2,
    mergedBugfixPRs: 1,
    mergedDocPRs: 1,
    reviewsConducted: 1,
    testsAdded: 1,
    issuesTriaged: 0,
    rawCommits: 18,
    verifiedBadges: ['FIRST_MERGED_PR', 'DOC_STEWARD']
  }),
  Object.freeze({
    githubUsername: 'sample-first-contributor',
    mergedFeaturePRs: 0,
    mergedBugfixPRs: 1,
    mergedDocPRs: 1,
    reviewsConducted: 0,
    testsAdded: 0,
    issuesTriaged: 1,
    rawCommits: 4,
    verifiedBadges: ['FIRST_MERGED_PR']
  })
]);

export function createSampleCertificateRegistry() {
  const registry = new ContributorCertificateRegistry();

  registry.issueCertificate(SAMPLE_CONTRIBUTION_SIGNALS[0], {
    cycleId: DEFAULT_CYCLE_ID,
    issueDate: '2026-12-15',
    verifiedBadges: SAMPLE_CONTRIBUTION_SIGNALS[0].verifiedBadges,
    randomHexGenerator: () => 'A1B2C3D4',
    timestamp: '2026-12-15T10:00:00.000Z',
    actor: 'maintainer-demo'
  });

  registry.issueCertificate(SAMPLE_CONTRIBUTION_SIGNALS[1], {
    cycleId: DEFAULT_CYCLE_ID,
    issueDate: '2026-12-16',
    displayPreference: DISPLAY_PREFERENCES.CUSTOM_NAME,
    preferredDisplayName: 'Asha Example (Opt-In Display Name)',
    consentToPublishName: true,
    verifiedBadges: SAMPLE_CONTRIBUTION_SIGNALS[1].verifiedBadges,
    randomHexGenerator: () => 'E5F60718',
    timestamp: '2026-12-16T11:30:00.000Z',
    actor: 'maintainer-demo'
  });

  // Active certificate superseded by a corrected replacement (demonstrates immutable audit trail)
  const originalActive = registry.issueCertificate(
    {
      githubUsername: 'sample-active-builder',
      mergedFeaturePRs: 1,
      mergedBugfixPRs: 0,
      mergedDocPRs: 1
    },
    {
      cycleId: DEFAULT_CYCLE_ID,
      issueDate: '2026-12-10',
      randomHexGenerator: () => '11223344',
      timestamp: '2026-12-10T09:00:00.000Z',
      actor: 'maintainer-demo'
    }
  );

  registry.reissueCertificate(originalActive.certificateId, SAMPLE_CONTRIBUTION_SIGNALS[2], {
    reason: 'Corrected merged PR tally after delayed review attribution.',
    issueDate: '2026-12-18',
    verifiedBadges: SAMPLE_CONTRIBUTION_SIGNALS[2].verifiedBadges,
    randomHexGenerator: () => '55667788',
    timestamp: '2026-12-18T14:20:00.000Z',
    actor: 'maintainer-demo'
  });

  // Valid Contributor-tier certificate
  registry.issueCertificate(SAMPLE_CONTRIBUTION_SIGNALS[3], {
    cycleId: DEFAULT_CYCLE_ID,
    issueDate: '2026-12-19',
    verifiedBadges: SAMPLE_CONTRIBUTION_SIGNALS[3].verifiedBadges,
    randomHexGenerator: () => '99AABBCC',
    timestamp: '2026-12-19T12:00:00.000Z',
    actor: 'maintainer-demo'
  });

  // Revoked certificate example (demonstrates tombstone verification)
  const revokedSample = registry.issueCertificate(
    {
      githubUsername: 'sample-revoked-demo',
      mergedFeaturePRs: 1
    },
    {
      cycleId: DEFAULT_CYCLE_ID,
      issueDate: '2026-12-05',
      randomHexGenerator: () => 'DEAD0001',
      timestamp: '2026-12-05T08:00:00.000Z',
      actor: 'maintainer-demo'
    }
  );

  registry.revokeCertificate(revokedSample.certificateId, {
    reason: 'Demonstration tombstone: underlying pull request was reverted after review.',
    actor: 'maintainer-demo',
    timestamp: '2026-12-12T16:45:00.000Z'
  });

  return registry;
}

export const DEMO_CERTIFICATE_IDS = Object.freeze({
  VALID_OUTSTANDING: 'CHS-CERT-2026-A1B2C3D4',
  VALID_CORE: 'CHS-CERT-2026-E5F60718',
  SUPERSEDED_ORIGINAL: 'CHS-CERT-2026-11223344',
  VALID_ACTIVE_REPLACEMENT: 'CHS-CERT-2026-55667788',
  VALID_CONTRIBUTOR: 'CHS-CERT-2026-99AABBCC',
  REVOKED: 'CHS-CERT-2026-DEAD0001',
  UNKNOWN: 'CHS-CERT-2026-0000FFFF'
});

export const EXAMPLE_STATUS_LABELS = Object.freeze({
  [CERTIFICATE_STATUS.VALID]: 'Valid',
  [CERTIFICATE_STATUS.REVOKED]: 'Revoked',
  [CERTIFICATE_STATUS.SUPERSEDED]: 'Superseded',
  [CERTIFICATE_STATUS.DRAFT]: 'Preview Draft'
});
