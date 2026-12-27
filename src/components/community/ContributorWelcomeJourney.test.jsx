import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ContributorWelcomeJourney from './ContributorWelcomeJourney';
import {
  ONBOARDING_STORAGE_KEY,
  REPO_BASE_URL,
  saveOnboardingState,
  createDefaultOnboardingState,
  dismissOnboarding,
  completeOnboarding,
  updateOnboardingProfile,
  processContributorEvents,
  acknowledgeCelebration,
} from '../../services/contributorOnboardingService';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    clear: () => map.clear(),
  };
}

describe('ContributorWelcomeJourney Component (#6560)', () => {
  it('renders a personalized welcome panel and one-time celebration after first verified contribution', () => {
    const storage = createMemoryStorage();
    const events = [
      {
        eventId: 'evt_merge_1',
        milestoneType: 'first_merged_pr',
        username: 'ananya-dev',
        timestamp: '2026-12-27T08:00:00Z',
        referenceNumber: 6500,
        title: 'Improve docs clarity',
        url: `${REPO_BASE_URL}/pull/6500`,
      },
      {
        eventId: 'evt_merge_1',
        milestoneType: 'first_merged_pr',
        username: 'ananya-dev',
        timestamp: '2026-12-27T08:00:00Z',
        referenceNumber: 6500,
        title: 'Improve docs clarity',
        url: `${REPO_BASE_URL}/pull/6500`,
      },
    ];

    const html = renderToStaticMarkup(
      <ContributorWelcomeJourney username="ananya-dev" initialEvents={events} storage={storage} />
    );

    expect(html).toContain('PERSONALIZED WELCOME JOURNEY');
    expect(html).toContain('Welcome to Civic Help Setu, @ananya-dev!');
    expect(html).toContain('Welcome aboard — your first contribution is merged!');
    expect(html).toContain('First verified contribution recorded');
    expect(html).toContain('Privacy: PRIVATE');
    expect(html).toContain(`href="${REPO_BASE_URL}/pull/6500"`);
    expect(html).toContain('rel="noopener noreferrer"');

    const saved = JSON.parse(storage.getItem(ONBOARDING_STORAGE_KEY));
    expect(saved.processedEventIds).toEqual(['evt_merge_1']);
    expect(Object.keys(saved.triggeredMilestones)).toEqual(['first_merged_pr']);
  });

  it('explains recognition ranks, badge catalogue, and certificate eligibility in plain language', () => {
    const html = renderToStaticMarkup(
      <ContributorWelcomeJourney storage={createMemoryStorage()} defaultTab="recognition" />
    );

    expect(html).toContain('How Civic Help Setu Recognizes Work');
    expect(html).toContain('Initiate');
    expect(html).toContain('Apprentice');
    expect(html).toContain('Builder');
    expect(html).toContain('Core Steward');
    expect(html).toContain('Fellow');

    expect(html).toContain('First Voyage');
    expect(html).toContain('Documentation Steward');
    expect(html).toContain('Accessibility Advocate');
    expect(html).toContain('Test Guardian');
    expect(html).toContain('Security Sentinel');

    expect(html).toContain('Certificate Eligibility');
    expect(html).toContain('informational');
  });

  it('renders accessible tabs, live regions, and non-blocking controls', () => {
    const html = renderToStaticMarkup(
      <ContributorWelcomeJourney storage={createMemoryStorage()} />
    );

    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('Dismiss for now');
    expect(html).toContain('Complete onboarding');
    expect(html).toContain('no requirement to compete');
  });

  it('renders optional incomplete profile form with conservative privacy defaults', () => {
    const storage = createMemoryStorage();
    let state = createDefaultOnboardingState('kabir-dev');
    state = updateOnboardingProfile(state, { displayName: 'Kabir' });
    saveOnboardingState(state, { storage });

    const html = renderToStaticMarkup(
      <ContributorWelcomeJourney storage={storage} defaultTab="profile" />
    );

    expect(html).toContain('Optional Profile &amp; Conservative Privacy');
    expect(html).toContain('Optional profile: 1/3 filled');
    expect(html).toContain('Private (Recommended default)');
    expect(html).toContain('Skip for now');
    expect(html).toContain('Save preferences');
    expect(html).toContain('value="PRIVATE"');
    expect(html).toContain('checked=""');
  });

  it('renders compact non-blocking revisit banner when onboarding is dismissed', () => {
    const storage = createMemoryStorage();
    const state = dismissOnboarding(createDefaultOnboardingState('neha-dev'), '2026-12-26T00:00:00Z');
    saveOnboardingState(state, { storage });

    const html = renderToStaticMarkup(<ContributorWelcomeJourney storage={storage} />);

    expect(html).toContain('Contributor onboarding is paused');
    expect(html).toContain('Revisit onboarding');
    expect(html).not.toContain('role="tablist"');
  });

  it('respects returning users who completed onboarding and acknowledged celebrations', () => {
    const storage = createMemoryStorage();
    let state = createDefaultOnboardingState('rohan-dev');
    state = updateOnboardingProfile(state, { displayName: 'Rohan', interests: ['testing'] });
    state = processContributorEvents(state, [
      {
        eventId: 'evt_review_1',
        milestoneType: 'first_review',
        username: 'rohan-dev',
        timestamp: '2026-12-25T10:00:00Z',
        referenceNumber: 412,
        title: 'Review test suite',
        url: `${REPO_BASE_URL}/pull/412`,
      },
    ]).state;
    state = acknowledgeCelebration(state, 'first_review');
    state = completeOnboarding(state, '2026-12-26T10:00:00Z');
    saveOnboardingState(state, { storage });

    const html = renderToStaticMarkup(<ContributorWelcomeJourney storage={storage} />);

    expect(html).toContain('Welcome back, Rohan');
    expect(html).toContain('1 first-time milestone celebrated so far.');
    expect(html).toContain('Revisit welcome guide');
    expect(html).toContain('Edit optional profile');
    expect(html).not.toContain('Got it');
  });

  it('links beginner-friendly next steps to real open GitHub issues even when live data is unavailable', () => {
    const storage = createMemoryStorage();
    const html = renderToStaticMarkup(
      <ContributorWelcomeJourney storage={storage} defaultTab="next-steps" />
    );

    expect(html).toContain('Documentation');
    expect(html).toContain('Testing');
    expect(html).toContain('Accessibility');
    expect(html).toContain('Design');
    expect(html).toContain('Code');
    expect(html).toContain(`${REPO_BASE_URL}/issues?q=is%3Aissue+is%3Aopen+label%3Adocumentation`);
    expect(html).toContain(`${REPO_BASE_URL}/issues?q=is%3Aissue+is%3Aopen+label%3Atesting`);
    expect(html).toContain(`${REPO_BASE_URL}/issues?q=is%3Aissue+is%3Aopen+label%3Aaccessibility`);
    expect(html).toContain(`${REPO_BASE_URL}/issues?q=is%3Aissue+is%3Aopen+label%3Aui`);
    expect(html).toContain(`${REPO_BASE_URL}/issues?q=is%3Aissue+is%3Aopen+label%3Aenhancement`);
  });

  it('renders first issue, first review, and first merged milestones with warm non-competitive copy', () => {
    const storage = createMemoryStorage();
    const processed = processContributorEvents(createDefaultOnboardingState('dev-1'), [
      {
        eventId: 'evt_i_1',
        milestoneType: 'first_issue',
        username: 'dev-1',
        timestamp: '2026-12-25T10:00:00Z',
        referenceNumber: 21,
        url: `${REPO_BASE_URL}/issues/21`,
      },
    ]);
    saveOnboardingState(processed.state, { storage });

    const html = renderToStaticMarkup(
      <ContributorWelcomeJourney storage={storage} defaultTab="milestones" />
    );

    expect(html).toContain('First Issue');
    expect(html).toContain('First Review');
    expect(html).toContain('First Merged Contribution');
    expect(html).toContain('Celebrated');
    expect(html).toContain('Whenever ready');
    expect(html).toContain('Check Your Public GitHub Milestones');
    expect(html).toContain('Duplicate events are safely ignored');
  });

  it('never re-shows celebration banner on revisit after it was acknowledged', () => {
    const storage = createMemoryStorage();
    let state = processContributorEvents(createDefaultOnboardingState('dev-2'), [
      {
        eventId: 'evt_pr_9',
        milestoneType: 'first_merged_pr',
        username: 'dev-2',
        timestamp: '2026-12-25T10:00:00Z',
        referenceNumber: 90,
      },
    ]).state;
    state = acknowledgeCelebration(state, 'first_merged_pr');
    saveOnboardingState(state, { storage });

    const html = renderToStaticMarkup(<ContributorWelcomeJourney storage={storage} />);

    expect(html).toContain('First verified contribution recorded');
    expect(html).not.toContain('Got it');
  });
});
