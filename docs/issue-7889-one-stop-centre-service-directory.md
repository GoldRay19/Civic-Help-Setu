# One-Stop Centre Service Availability and Accessibility Directory (#7889)

## Route and implementation

The Learn route `/learn/district-one-stop-centre` presents the One Stop Centre directory and referral workflow through the existing `src/features/oneStopCentre/OneStopCentreHub.jsx` module. The module loads its directory asynchronously, validates directory data, and exposes a retryable error state rather than silently showing incomplete records.

## Coverage

- Service and support categories, state/district selection, and referral preparation.
- Directory-backed information and source references; missing directory data is handled as unavailable rather than guessed.
- Accessible form labels, validation feedback, keyboard-operable controls, focus movement to generated guidance, and responsive layout.
- Explicit distinction between a listed service and confirmed real-time availability. Users are instructed to contact the centre before travel.
- The workflow does not request case narratives, identity numbers, OTPs or confidential documents.

## Verification

- Existing `OneStopCentreHub.test.jsx` covers loading, retry/error handling and the main directory workflow.
- Existing `guide.test.js` covers referral-choice validation and routing helpers.
- `LearnRoutes.test.jsx` automatically verifies unique discovered route paths and catalogue links.

Issue: https://github.com/GoldRay19/Civic-Help-Setu/issues/7889
