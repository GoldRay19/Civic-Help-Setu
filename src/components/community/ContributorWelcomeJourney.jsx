import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Award,
  ShieldCheck,
  BookOpen,
  Code2,
  TestTube2,
  Accessibility,
  Palette,
  GitPullRequest,
  MessageSquareHeart,
  AlertCircle,
  CheckCircle2,
  Compass,
  ExternalLink,
  RefreshCw,
  UserCircle2,
  Lock,
  PartyPopper,
  ArrowUpRight,
  RotateCcw,
  X,
  Info,
  Loader2,
  Search,
} from 'lucide-react';

import {
  ONBOARDING_STATUSES,
  ONBOARDING_STEPS,
  INTEREST_AREAS,
  MILESTONE_DEFINITIONS,
  RECOGNITION_PILLARS,
  RANK_CRITERIA_GUIDE,
  BADGE_CATALOGUE_GUIDE,
  CERTIFICATE_ELIGIBILITY_GUIDE,
  VISIBILITY_CHOICES,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_BIO_LENGTH,
  REPO_BASE_URL,
  loadOnboardingState,
  saveOnboardingState,
  updateOnboardingProfile,
  markStepVisited,
  dismissOnboarding,
  revisitOnboarding,
  completeOnboarding,
  acknowledgeCelebration,
  processContributorEvents,
  buildWelcomeGreeting,
  getProfileCompletionSummary,
  getFallbackIssueLinks,
  fetchRecommendedIssues,
  fetchContributorPublicEvents,
  sanitizeGitHubUsername,
} from '../../services/contributorOnboardingService';

import './ContributorWelcomeJourney.css';

const INTEREST_ICONS = {
  documentation: BookOpen,
  testing: TestTube2,
  accessibility: Accessibility,
  design: Palette,
  code: Code2,
};

const MILESTONE_ICONS = {
  first_issue: AlertCircle,
  first_review: MessageSquareHeart,
  first_merged_pr: GitPullRequest,
};

export default function ContributorWelcomeJourney({
  username = '',
  initialEvents = null,
  issuesFetcher = null,
  eventsFetcher = null,
  storage = undefined,
  defaultTab = 'recognition',
}) {
  const headingId = useId();
  const statusId = useId();
  const tabRefs = useRef({});

  const [state, setState] = useState(() => {
    const loaded = loadOnboardingState({ storage, username });
    if (Array.isArray(initialEvents) && initialEvents.length > 0) {
      const processed = processContributorEvents(loaded, initialEvents);
      saveOnboardingState(processed.state, { storage });
      return processed.state;
    }
    return loaded;
  });

  const [activeTab, setActiveTab] = useState(() =>
    ONBOARDING_STEPS.some((s) => s.id === defaultTab) ? defaultTab : 'recognition'
  );
  const [liveMessage, setLiveMessage] = useState('');

  // Profile form draft synced from persisted state
  const [draftDisplayName, setDraftDisplayName] = useState(state.profile.displayName);
  const [draftBio, setDraftBio] = useState(state.profile.bio);
  const [draftInterests, setDraftInterests] = useState(state.profile.interests);
  const [draftVisibility, setDraftVisibility] = useState(state.profile.visibility);
  const [draftShowCount, setDraftShowCount] = useState(state.profile.showContributionCount);
  const [draftShowTimestamps, setDraftShowTimestamps] = useState(state.profile.showActivityTimestamps);
  const [draftAllowMentor, setDraftAllowMentor] = useState(state.profile.allowMentorSuggestions);

  // Live GitHub recommendations state
  const [issuesState, setIssuesState] = useState({
    loading: false,
    status: 'idle',
    issues: [],
    fallbackLinks: getFallbackIssueLinks(state.profile.interests),
    errorMessage: '',
    isCached: false,
  });

  // Optional GitHub username milestone lookup state
  const [lookupInput, setLookupInput] = useState(state.username || username || '');
  const [lookupState, setLookupState] = useState({
    loading: false,
    status: 'idle',
    message: '',
  });

  const persistState = useCallback(
    (nextState) => {
      setState(nextState);
      saveOnboardingState(nextState, { storage });
    },
    [storage]
  );

  // Process newly supplied initialEvents idempotently if prop changes
  useEffect(() => {
    if (!Array.isArray(initialEvents) || initialEvents.length === 0) return;
    setState((prev) => {
      const processed = processContributorEvents(prev, initialEvents);
      if (processed.newlyTriggeredMilestones.length === 0 && processed.state.updatedAt === prev.updatedAt) {
        return prev;
      }
      saveOnboardingState(processed.state, { storage });
      return processed.state;
    });
  }, [initialEvents, storage]);

  // Sync draft form whenever user revisits onboarding
  const syncDraftFromProfile = useCallback((profile) => {
    setDraftDisplayName(profile.displayName);
    setDraftBio(profile.bio);
    setDraftInterests(profile.interests);
    setDraftVisibility(profile.visibility);
    setDraftShowCount(profile.showContributionCount);
    setDraftShowTimestamps(profile.showActivityTimestamps);
    setDraftAllowMentor(profile.allowMentorSuggestions);
  }, []);

  const loadIssues = useCallback(
    async (selectedInterests, forceRefresh = false, isActive = () => true) => {
      if (isActive()) {
        setIssuesState((prev) => ({
          ...prev,
          loading: true,
          fallbackLinks: getFallbackIssueLinks(selectedInterests),
        }));
      }

      try {
        const result = issuesFetcher
          ? await issuesFetcher({ interests: selectedInterests, forceRefresh, storage })
          : await fetchRecommendedIssues({ interests: selectedInterests, forceRefresh, storage });

        if (!isActive()) return;

        setIssuesState({
          loading: false,
          status: result?.status || 'error',
          issues: Array.isArray(result?.issues) ? result.issues : [],
          fallbackLinks: Array.isArray(result?.fallbackLinks)
            ? result.fallbackLinks
            : getFallbackIssueLinks(selectedInterests),
          errorMessage: result?.errorMessage || '',
          isCached: Boolean(result?.isCached),
        });
      } catch (err) {
        if (!isActive()) return;
        setIssuesState({
          loading: false,
          status: 'error',
          issues: [],
          fallbackLinks: getFallbackIssueLinks(selectedInterests),
          errorMessage: err?.message || 'GitHub data is temporarily unavailable.',
          isCached: false,
        });
      }
    },
    [issuesFetcher, storage]
  );

  // Load recommended issues when Next Steps tab is active or saved interests change
  useEffect(() => {
    if (activeTab !== 'next-steps') return undefined;
    if (state.status === ONBOARDING_STATUSES.DISMISSED || state.status === ONBOARDING_STATUSES.COMPLETED) {
      return undefined;
    }

    let active = true;
    loadIssues(state.profile.interests, false, () => active);
    return () => {
      active = false;
    };
  }, [activeTab, state.profile.interests, state.status, loadIssues]);

  const greeting = useMemo(() => buildWelcomeGreeting(state), [state]);
  const profileSummary = useMemo(() => getProfileCompletionSummary(state.profile), [state.profile]);

  // First unseen milestone celebration banner (shown once until dismissed)
  const unseenCelebration = useMemo(() => {
    const order = ['first_merged_pr', 'first_review', 'first_issue'];
    for (const id of order) {
      if (state.triggeredMilestones[id] && !state.seenCelebrations.includes(id)) {
        return {
          definition: MILESTONE_DEFINITIONS[id],
          record: state.triggeredMilestones[id],
        };
      }
    }
    return null;
  }, [state.triggeredMilestones, state.seenCelebrations]);

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    const next = markStepVisited(state, tabId);
    persistState(next);
  };

  const handleTabKeyDown = (event, currentIndex) => {
    const lastIndex = ONBOARDING_STEPS.length - 1;
    let nextIndex = null;

    if (event.key === 'ArrowRight') {
      nextIndex = currentIndex === lastIndex ? 0 : currentIndex + 1;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = currentIndex === 0 ? lastIndex : currentIndex - 1;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = lastIndex;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const targetStep = ONBOARDING_STEPS[nextIndex];
      handleSelectTab(targetStep.id);
      tabRefs.current[targetStep.id]?.focus();
    }
  };

  const handleToggleDraftInterest = (interestId) => {
    setDraftInterests((prev) =>
      prev.includes(interestId)
        ? prev.filter((id) => id !== interestId)
        : [...prev, interestId]
    );
  };

  const handleQuickFilterInterest = (interestId) => {
    const current = state.profile.interests;
    const updatedInterests = current.includes(interestId)
      ? current.filter((id) => id !== interestId)
      : [...current, interestId];
    setDraftInterests(updatedInterests);
    const next = updateOnboardingProfile(state, { interests: updatedInterests });
    persistState(next);
    setLiveMessage(
      updatedInterests.length > 0
        ? `Updated recommendations for ${updatedInterests.length} selected interest${updatedInterests.length === 1 ? '' : 's'}.`
        : 'Showing beginner-friendly recommendations across all areas.'
    );
  };

  const handleSaveProfile = (event) => {
    event.preventDefault();
    const next = updateOnboardingProfile(state, {
      displayName: draftDisplayName,
      bio: draftBio,
      interests: draftInterests,
      visibility: draftVisibility,
      showContributionCount: draftShowCount,
      showActivityTimestamps: draftShowTimestamps,
      allowMentorSuggestions: draftAllowMentor,
    });
    const withStep = markStepVisited(next, 'profile');
    persistState(withStep);
    syncDraftFromProfile(withStep.profile);
    setLiveMessage('Your optional profile and privacy preferences were saved locally.');
  };

  const handleSkipProfile = () => {
    const next = markStepVisited(state, 'profile');
    persistState(next);
    setActiveTab('next-steps');
    setLiveMessage('Skipped optional profile setup. You can update it anytime.');
  };

  const handleDismiss = () => {
    const next = dismissOnboarding(state);
    persistState(next);
    setLiveMessage('Onboarding dismissed. You can revisit it anytime.');
  };

  const handleRevisit = (targetTab = 'recognition') => {
    const next = revisitOnboarding(state);
    persistState(next);
    syncDraftFromProfile(next.profile);
    setActiveTab(targetTab);
    setLiveMessage('Welcome back to your contributor onboarding guide.');
  };

  const handleComplete = () => {
    const next = completeOnboarding(state);
    persistState(next);
    setLiveMessage('Onboarding marked complete. Revisit anytime whenever you like.');
  };

  const handleAcknowledgeCelebration = (milestoneId) => {
    const next = acknowledgeCelebration(state, milestoneId);
    persistState(next);
    setLiveMessage('Milestone celebration acknowledged.');
  };

  const handleLookupActivity = async (event) => {
    event.preventDefault();
    const cleanHandle = sanitizeGitHubUsername(lookupInput);
    if (!cleanHandle) {
      setLookupState({
        loading: false,
        status: 'error',
        message: 'Please enter a valid GitHub username (letters, numbers, or hyphens).',
      });
      return;
    }

    setLookupState({ loading: true, status: 'loading', message: '' });

    try {
      const response = eventsFetcher
        ? await eventsFetcher({ username: cleanHandle, storage })
        : await fetchContributorPublicEvents({ username: cleanHandle, storage });

      if (response.status === 'success' && Array.isArray(response.events) && response.events.length > 0) {
        const processed = processContributorEvents(
          { ...state, username: cleanHandle },
          response.events
        );
        persistState(processed.state);

        if (processed.newlyTriggeredMilestones.length > 0) {
          setLookupState({
            loading: false,
            status: 'success',
            message: `Found ${processed.newlyTriggeredMilestones.length} new verified milestone${processed.newlyTriggeredMilestones.length === 1 ? '' : 's'} for @${cleanHandle}!`,
          });
        } else if (processed.duplicateCount > 0) {
          setLookupState({
            loading: false,
            status: 'success',
            message: `Activity for @${cleanHandle} is already up to date. Duplicate events were safely ignored.`,
          });
        } else {
          setLookupState({
            loading: false,
            status: 'empty',
            message: `No new Civic Help Setu milestones were found for @${cleanHandle} yet.`,
          });
        }
      } else {
        setLookupState({
          loading: false,
          status: response.status || 'empty',
          message:
            response.errorMessage ||
            `No public Civic Help Setu contribution events found for @${cleanHandle} right now.`,
        });
      }
    } catch (err) {
      setLookupState({
        loading: false,
        status: 'error',
        message: err?.message || 'Unable to reach GitHub right now. Please try again later.',
      });
    }
  };

  // Compact non-blocking bar when dismissed
  if (state.status === ONBOARDING_STATUSES.DISMISSED) {
    return (
      <section className="cwj-section cwj-collapsed" aria-labelledby={headingId}>
        <div className="cwj-collapsed-inner">
          <div className="cwj-collapsed-copy">
            <Sparkles size={18} aria-hidden="true" className="cwj-collapsed-icon" />
            <div>
              <h2 id={headingId} className="cwj-collapsed-title">
                Contributor onboarding is paused
              </h2>
              <p className="cwj-collapsed-subtitle">
                Everything here is optional and never blocks contributing. Revisit whenever you are ready.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="cwj-btn cwj-btn-secondary"
            onClick={() => handleRevisit('recognition')}
          >
            <RotateCcw size={15} aria-hidden="true" />
            Revisit onboarding
          </button>
        </div>

        <p id={statusId} className="cwj-sr-only" role="status" aria-live="polite">
          {liveMessage}
        </p>
      </section>
    );
  }

  // Calm completion card for returning users who finished onboarding
  if (state.status === ONBOARDING_STATUSES.COMPLETED) {
    const milestoneCount = Object.keys(state.triggeredMilestones).length;
    return (
      <section className="cwj-section cwj-collapsed cwj-completed" aria-labelledby={headingId}>
        <div className="cwj-collapsed-inner">
          <div className="cwj-collapsed-copy">
            <CheckCircle2 size={20} aria-hidden="true" className="cwj-completed-icon" />
            <div>
              <h2 id={headingId} className="cwj-collapsed-title">
                {state.profile.displayName
                  ? `Welcome back, ${state.profile.displayName}`
                  : state.username
                    ? `Welcome back, @${state.username}`
                    : 'Welcome back! Onboarding completed'}
              </h2>
              <p className="cwj-collapsed-subtitle">
                {milestoneCount > 0
                  ? `${milestoneCount} first-time milestone${milestoneCount === 1 ? '' : 's'} celebrated so far.`
                  : 'Your welcome guide is saved here whenever you want a refresher.'}
                {' '}Privacy mode: <strong>{state.profile.visibility}</strong>.
              </p>
            </div>
          </div>

          <div className="cwj-collapsed-actions">
            <button
              type="button"
              className="cwj-btn cwj-btn-secondary"
              onClick={() => handleRevisit('profile')}
            >
              <UserCircle2 size={15} aria-hidden="true" />
              Edit optional profile
            </button>
            <button
              type="button"
              className="cwj-btn cwj-btn-primary"
              onClick={() => handleRevisit('next-steps')}
            >
              <Compass size={15} aria-hidden="true" />
              Revisit welcome guide
            </button>
          </div>
        </div>

        <p id={statusId} className="cwj-sr-only" role="status" aria-live="polite">
          {liveMessage}
        </p>
      </section>
    );
  }

  return (
    <section className="cwj-section" aria-labelledby={headingId}>
      <div className="cwj-card">
        {/* Header / Personalized Welcome */}
        <header className="cwj-header">
          <div className="cwj-header-copy">
            <div className="cwj-eyebrow">
              <Sparkles size={14} aria-hidden="true" />
              <span>
                {state.firstVerifiedContribution
                  ? 'PERSONALIZED WELCOME JOURNEY'
                  : 'CONTRIBUTOR WELCOME & RECOGNITION GUIDE'}
              </span>
            </div>

            <h2 id={headingId} className="cwj-title">
              {greeting.headline}
            </h2>

            <p className="cwj-subtitle">{greeting.subtitle}</p>

            <div className="cwj-meta-row">
              <span className="cwj-meta-pill">
                <Lock size={13} aria-hidden="true" />
                Privacy: {state.profile.visibility}
              </span>
              {state.firstVerifiedContribution ? (
                <span className="cwj-meta-pill cwj-meta-pill-success">
                  <CheckCircle2 size={13} aria-hidden="true" />
                  First verified contribution recorded
                </span>
              ) : (
                <span className="cwj-meta-pill">
                  <Info size={13} aria-hidden="true" />
                  Unlocks after your first verified contribution
                </span>
              )}
              {profileSummary.isIncomplete && (
                <span className="cwj-meta-pill">
                  Optional profile: {profileSummary.completedOptionalCount}/{profileSummary.totalOptionalCount} filled
                </span>
              )}
            </div>
          </div>

          <div className="cwj-header-actions">
            <button
              type="button"
              className="cwj-btn cwj-btn-ghost"
              onClick={handleDismiss}
            >
              <X size={15} aria-hidden="true" />
              Dismiss for now
            </button>
            <button
              type="button"
              className="cwj-btn cwj-btn-primary"
              onClick={handleComplete}
            >
              <CheckCircle2 size={15} aria-hidden="true" />
              Complete onboarding
            </button>
          </div>
        </header>

        {/* One-time milestone celebration banner (warm, non-competitive) */}
        {unseenCelebration && (
          <div className="cwj-celebration" role="status" aria-live="polite">
            <div className="cwj-celebration-icon" aria-hidden="true">
              <PartyPopper size={22} />
            </div>
            <div className="cwj-celebration-body">
              <h3>{unseenCelebration.definition.celebrationHeadline}</h3>
              <p>{unseenCelebration.definition.description}</p>
              <p className="cwj-celebration-gentle">{unseenCelebration.definition.gentleNote}</p>
              {unseenCelebration.record.url && (
                <a
                  href={unseenCelebration.record.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cwj-inline-link"
                >
                  View contribution
                  {unseenCelebration.record.referenceNumber
                    ? ` #${unseenCelebration.record.referenceNumber}`
                    : ''}
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
              )}
            </div>
            <button
              type="button"
              className="cwj-btn cwj-btn-secondary cwj-celebration-dismiss"
              onClick={() => handleAcknowledgeCelebration(unseenCelebration.definition.id)}
            >
              Got it
            </button>
          </div>
        )}

        {/* Calm non-competitive reassurance */}
        <p className="cwj-reassurance">
          Take things at your own pace. There is no requirement to compete or maintain streaks —
          thoughtful documentation, tests, accessibility audits, designs, reviews, and code are all
          valued here.
        </p>

        {/* Accessible Tabs */}
        <div
          className="cwj-tablist"
          role="tablist"
          aria-label="Contributor onboarding sections"
        >
          {ONBOARDING_STEPS.map((step, index) => {
            const isSelected = activeTab === step.id;
            const visited = state.visitedSteps.includes(step.id);
            return (
              <button
                key={step.id}
                ref={(el) => {
                  tabRefs.current[step.id] = el;
                }}
                type="button"
                role="tab"
                id={`cwj-tab-${step.id}`}
                aria-selected={isSelected}
                aria-controls={`cwj-panel-${step.id}`}
                tabIndex={isSelected ? 0 : -1}
                className={`cwj-tab ${isSelected ? 'is-active' : ''}`}
                onClick={() => handleSelectTab(step.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                <span>{step.label}</span>
                {visited && (
                  <CheckCircle2
                    size={14}
                    aria-hidden="true"
                    className="cwj-tab-visited"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: Recognition Guide */}
        <div
          role="tabpanel"
          id="cwj-panel-recognition"
          aria-labelledby="cwj-tab-recognition"
          hidden={activeTab !== 'recognition'}
          className="cwj-panel"
        >
          <div className="cwj-subgrid">
            <div className="cwj-block">
              <div className="cwj-block-head">
                <Award size={18} aria-hidden="true" />
                <h3>How Civic Help Setu Recognizes Work</h3>
              </div>
              <p className="cwj-body-text">
                Recognition reflects verified public-good work across multiple disciplines — not just
                line counts or speed. Automated bots are excluded, and points for repetitive micro-edits
                are gently capped to keep things fair.
              </p>
              <div className="cwj-pillar-list">
                {RECOGNITION_PILLARS.map((pillar) => (
                  <article key={pillar.id} className="cwj-pillar-item">
                    <h4>{pillar.title}</h4>
                    <p>{pillar.summary}</p>
                  </article>
                ))}
              </div>
            </div>

            <div className="cwj-block">
              <div className="cwj-block-head">
                <Compass size={18} aria-hidden="true" />
                <h3>Contributor Ranks (Plain Language)</h3>
              </div>
              <p className="cwj-body-text">
                Ranks simply describe your growing familiarity with the project — never a race against
                others.
              </p>
              <ul className="cwj-rank-list">
                {RANK_CRITERIA_GUIDE.map((rank) => (
                  <li key={rank.tier} className="cwj-rank-item">
                    <div className="cwj-rank-top">
                      <strong>{rank.label}</strong>
                      <span className="cwj-points-badge">{rank.pointsRange}</span>
                    </div>
                    <p>{rank.plainExplanation}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="cwj-block cwj-block-spaced">
            <div className="cwj-block-head">
              <ShieldCheck size={18} aria-hidden="true" />
              <h3>Evidence-Based Badge Catalogue</h3>
            </div>
            <p className="cwj-body-text">
              Every badge links back to real, verifiable repository activity so your achievements stay
              trustworthy and meaningful.
            </p>
            <div className="cwj-badge-grid">
              {BADGE_CATALOGUE_GUIDE.map((badge) => (
                <article key={badge.id} className="cwj-badge-card">
                  <span className="cwj-badge-category">{badge.category}</span>
                  <h4>{badge.name}</h4>
                  <p>{badge.howToEarn}</p>
                </article>
              ))}
            </div>
          </div>

          <div className="cwj-block cwj-block-spaced cwj-certificate-box">
            <div className="cwj-block-head">
              <Award size={18} aria-hidden="true" />
              <h3>Certificate Eligibility</h3>
            </div>
            <p className="cwj-body-text">{CERTIFICATE_ELIGIBILITY_GUIDE.summary}</p>
            <ul className="cwj-check-list">
              {CERTIFICATE_ELIGIBILITY_GUIDE.criteria.map((criterion) => (
                <li key={criterion}>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>{criterion}</span>
                </li>
              ))}
            </ul>
            <p className="cwj-disclaimer">{CERTIFICATE_ELIGIBILITY_GUIDE.disclaimer}</p>
          </div>
        </div>

        {/* TAB 2: Optional Profile Setup */}
        <div
          role="tabpanel"
          id="cwj-panel-profile"
          aria-labelledby="cwj-tab-profile"
          hidden={activeTab !== 'profile'}
          className="cwj-panel"
        >
          <form className="cwj-form" onSubmit={handleSaveProfile} noValidate>
            <div className="cwj-form-intro">
              <h3>Optional Profile &amp; Conservative Privacy</h3>
              <p>
                Every field below is optional and stored locally in your browser unless you choose
                otherwise. Your profile starts <strong>Private</strong> with public sharing toggles
                turned off.
              </p>
            </div>

            <div className="cwj-form-grid">
              <div className="cwj-field">
                <label htmlFor="cwj-display-name">Display name (optional)</label>
                <input
                  id="cwj-display-name"
                  type="text"
                  maxLength={MAX_DISPLAY_NAME_LENGTH}
                  value={draftDisplayName}
                  onChange={(e) => setDraftDisplayName(e.target.value)}
                  placeholder="How you would like to be greeted"
                />
                <span className="cwj-field-hint">
                  {draftDisplayName.length}/{MAX_DISPLAY_NAME_LENGTH} characters
                </span>
              </div>

              <div className="cwj-field">
                <label htmlFor="cwj-bio">Short bio (optional)</label>
                <textarea
                  id="cwj-bio"
                  rows={3}
                  maxLength={MAX_BIO_LENGTH}
                  value={draftBio}
                  onChange={(e) => setDraftBio(e.target.value)}
                  placeholder="Share what civic topics or skills excite you (avoid personal contact info)"
                />
                <span className="cwj-field-hint">
                  {draftBio.length}/{MAX_BIO_LENGTH} characters
                </span>
              </div>
            </div>

            <fieldset className="cwj-fieldset">
              <legend>Contribution interests (optional)</legend>
              <p className="cwj-field-hint">
                Pick any areas you would like beginner-friendly recommendations for.
              </p>
              <div className="cwj-interest-grid">
                {INTEREST_AREAS.map((area) => {
                  const Icon = INTEREST_ICONS[area.id] || Code2;
                  const checked = draftInterests.includes(area.id);
                  return (
                    <label
                      key={area.id}
                      className={`cwj-interest-option ${checked ? 'is-selected' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleDraftInterest(area.id)}
                      />
                      <Icon size={17} aria-hidden="true" />
                      <span>
                        <strong>{area.label}</strong>
                        <small>{area.shortDescription}</small>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="cwj-fieldset">
              <legend>Visibility preference</legend>
              <div className="cwj-radio-list">
                {VISIBILITY_CHOICES.map((choice) => (
                  <label
                    key={choice.value}
                    className={`cwj-radio-option ${draftVisibility === choice.value ? 'is-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="cwj-visibility"
                      value={choice.value}
                      checked={draftVisibility === choice.value}
                      onChange={() => setDraftVisibility(choice.value)}
                    />
                    <span>
                      <strong>{choice.label}</strong>
                      <small>{choice.description}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="cwj-fieldset">
              <legend>Additional privacy controls (all off by default)</legend>
              <div className="cwj-toggle-list">
                <label className="cwj-toggle-option">
                  <input
                    type="checkbox"
                    checked={draftShowCount}
                    onChange={(e) => setDraftShowCount(e.target.checked)}
                  />
                  <span>Show my contribution counts when displaying my profile</span>
                </label>
                <label className="cwj-toggle-option">
                  <input
                    type="checkbox"
                    checked={draftShowTimestamps}
                    onChange={(e) => setDraftShowTimestamps(e.target.checked)}
                  />
                  <span>Show activity timestamps on shared summaries</span>
                </label>
                <label className="cwj-toggle-option">
                  <input
                    type="checkbox"
                    checked={draftAllowMentor}
                    onChange={(e) => setDraftAllowMentor(e.target.checked)}
                  />
                  <span>Opt in to beginner-friendly mentorship check-in suggestions</span>
                </label>
              </div>
            </fieldset>

            <div className="cwj-form-actions">
              <button type="submit" className="cwj-btn cwj-btn-primary">
                <CheckCircle2 size={15} aria-hidden="true" />
                Save preferences
              </button>
              <button
                type="button"
                className="cwj-btn cwj-btn-secondary"
                onClick={handleSkipProfile}
              >
                Skip for now
              </button>
            </div>
          </form>
        </div>

        {/* TAB 3: Recommended Beginner-Friendly Next Steps */}
        <div
          role="tabpanel"
          id="cwj-panel-next-steps"
          aria-labelledby="cwj-tab-next-steps"
          hidden={activeTab !== 'next-steps'}
          className="cwj-panel"
        >
          <div className="cwj-next-header">
            <div>
              <h3>Beginner-Friendly Next Steps</h3>
              <p className="cwj-body-text">
                Select one or more interests to find real, open, appropriately labelled tasks in{' '}
                <strong>GoldRay19/Civic-Help-Setu</strong>.
              </p>
            </div>

            <button
              type="button"
              className="cwj-btn cwj-btn-secondary"
              onClick={() => loadIssues(state.profile.interests, true)}
              disabled={issuesState.loading}
            >
              <RefreshCw
                size={15}
                aria-hidden="true"
                className={issuesState.loading ? 'cwj-spin' : ''}
              />
              {issuesState.loading ? 'Refreshing' : 'Refresh tasks'}
            </button>
          </div>

          <div
            className="cwj-chip-row"
            role="group"
            aria-label="Filter recommended tasks by interest"
          >
            {INTEREST_AREAS.map((area) => {
              const Icon = INTEREST_ICONS[area.id] || Code2;
              const selected = state.profile.interests.includes(area.id);
              return (
                <button
                  key={area.id}
                  type="button"
                  aria-pressed={selected}
                  className={`cwj-chip ${selected ? 'is-selected' : ''}`}
                  onClick={() => handleQuickFilterInterest(area.id)}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span>{area.label}</span>
                </button>
              );
            })}
          </div>

          {/* Live GitHub Issues */}
          {issuesState.loading && (
            <div className="cwj-state-box" role="status">
              <Loader2 size={20} aria-hidden="true" className="cwj-spin" />
              <p>Loading open labelled tasks from GitHub...</p>
            </div>
          )}

          {!issuesState.loading && issuesState.status === 'success' && issuesState.issues.length > 0 && (
            <div className="cwj-issue-grid">
              {issuesState.issues.map((issue) => (
                <article key={issue.id} className="cwj-issue-card">
                  <div className="cwj-issue-top">
                    <span className="cwj-issue-number">#{issue.number}</span>
                    {issue.isBeginnerFriendly && (
                      <span className="cwj-beginner-pill">Beginner-friendly</span>
                    )}
                  </div>
                  <h4>
                    <a href={issue.url} target="_blank" rel="noopener noreferrer">
                      {issue.title}
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </a>
                  </h4>
                  {issue.labels.length > 0 && (
                    <div className="cwj-label-row">
                      {issue.labels.map((label) => (
                        <span key={label} className="cwj-label-tag">
                          {label}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}

          {!issuesState.loading && issuesState.status !== 'success' && (
            <div className="cwj-fallback-notice" role="status">
              <AlertCircle size={18} aria-hidden="true" />
              <div>
                <strong>
                  {issuesState.status === 'rate_limited'
                    ? 'GitHub rate limit reached'
                    : issuesState.status === 'empty'
                      ? 'No matching live issues returned right now'
                      : 'Live GitHub data is currently unavailable'}
                </strong>
                <p>
                  {issuesState.errorMessage ||
                    'You can still browse real, open, labelled tasks directly on GitHub below.'}
                </p>
              </div>
            </div>
          )}

          {/* Always-available real open GitHub issue links by interest */}
          <div className="cwj-block cwj-block-spaced">
            <h4 className="cwj-subheading">Explore Open Issues by Interest</h4>
            <div className="cwj-pathway-grid">
              {issuesState.fallbackLinks.map((link) => {
                const Icon = INTEREST_ICONS[link.interestId] || Code2;
                return (
                  <article key={link.interestId} className="cwj-pathway-card">
                    <div className="cwj-pathway-top">
                      <Icon size={18} aria-hidden="true" />
                      <h5>{link.label}</h5>
                    </div>
                    <p>{link.description}</p>
                    <ul className="cwj-starter-list">
                      {link.starterSteps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ul>
                    <div className="cwj-pathway-links">
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cwj-inline-link"
                      >
                        Browse open {link.label.toLowerCase()} issues
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                      <a
                        href={`${REPO_BASE_URL}/tree/main/${link.repoPath}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cwj-inline-link cwj-inline-link-muted"
                      >
                        Explore {link.repoPath}/
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>

        {/* TAB 4: First-Time Milestones */}
        <div
          role="tabpanel"
          id="cwj-panel-milestones"
          aria-labelledby="cwj-tab-milestones"
          hidden={activeTab !== 'milestones'}
          className="cwj-panel"
        >
          <div className="cwj-block">
            <div className="cwj-block-head">
              <PartyPopper size={18} aria-hidden="true" />
              <h3>Your First-Time Milestones</h3>
            </div>
            <p className="cwj-body-text">
              Each milestone triggers once and is safe against duplicate GitHub events. No deadlines,
              no rankings — just quiet appreciation for meaningful steps.
            </p>

            <div className="cwj-milestone-grid">
              {Object.values(MILESTONE_DEFINITIONS).map((milestone) => {
                const Icon = MILESTONE_ICONS[milestone.id] || Sparkles;
                const record = state.triggeredMilestones[milestone.id];
                const unlocked = Boolean(record);

                return (
                  <article
                    key={milestone.id}
                    className={`cwj-milestone-card ${unlocked ? 'is-unlocked' : ''}`}
                  >
                    <div className="cwj-milestone-top">
                      <div className="cwj-milestone-icon" aria-hidden="true">
                        <Icon size={19} />
                      </div>
                      <span className={`cwj-milestone-status ${unlocked ? 'is-unlocked' : ''}`}>
                        {unlocked ? 'Celebrated' : 'Whenever ready'}
                      </span>
                    </div>
                    <h4>{milestone.title}</h4>
                    <p>{unlocked ? milestone.celebrationHeadline : milestone.description}</p>
                    <p className="cwj-milestone-note">{milestone.gentleNote}</p>
                    {unlocked && record.url && (
                      <a
                        href={record.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cwj-inline-link"
                      >
                        View verified event
                        {record.referenceNumber ? ` #${record.referenceNumber}` : ''}
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          </div>

          <form className="cwj-lookup-form" onSubmit={handleLookupActivity} noValidate>
            <div className="cwj-lookup-copy">
              <h4>Check Your Public GitHub Milestones (optional)</h4>
              <p>
                Enter your GitHub username to check public Civic Help Setu events for your first
                issue, review, or merged contribution. Duplicate events are safely ignored.
              </p>
            </div>
            <div className="cwj-lookup-controls">
              <label htmlFor="cwj-github-username" className="cwj-sr-only">
                GitHub username
              </label>
              <input
                id="cwj-github-username"
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="e.g. octocat"
                autoComplete="username"
              />
              <button
                type="submit"
                className="cwj-btn cwj-btn-secondary"
                disabled={lookupState.loading}
              >
                {lookupState.loading ? (
                  <Loader2 size={15} aria-hidden="true" className="cwj-spin" />
                ) : (
                  <Search size={15} aria-hidden="true" />
                )}
                {lookupState.loading ? 'Checking' : 'Check activity'}
              </button>
            </div>
            {lookupState.message && (
              <p
                className={`cwj-lookup-feedback ${lookupState.status === 'success' ? 'is-success' : ''}`}
                role="status"
                aria-live="polite"
              >
                {lookupState.message}
              </p>
            )}
          </form>
        </div>

        {/* Accessible live announcement region */}
        <p id={statusId} className="cwj-sr-only" role="status" aria-live="polite">
          {liveMessage}
        </p>
      </div>
    </section>
  );
}
