# Public Employment Exchange Registration and Renewal Navigator (#7880)

## Route and implementation

The existing Learn route `/learn/employment-exchange-registration-renewal-mobile-correction` is the issue's public entry point. It loads the dedicated employment-exchange workspace for registration, renewal and profile maintenance.

## Coverage

- State-configurable registration and renewal preparation, profile/contact correction and certificate retrieval.
- Official-channel and jurisdiction checks; state-specific eligibility and renewal rules are not assumed to be uniform.
- Checklist progress, source metadata and freshness handling.
- Missing, expired or unverified links are flagged for confirmation instead of being replaced with guessed URLs.
- Privacy-aware local preparation and clear/export controls.

## Verification

- The existing workspace and engine tests cover the registration/renewal flow, form validation, local draft behavior, source freshness and error cases.
- `LearnRoutes.test.jsx` checks route uniqueness and catalogue link registration.

Issue: https://github.com/GoldRay19/Civic-Help-Setu/issues/7880
