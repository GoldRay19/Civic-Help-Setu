# Public University Migration Certificate Application Guide (#7877)

## Route and implementation

The Learn route `/learn/public-university-migration-certificate-checklist` is the issue's public entry point and loads the existing university migration certificate workspace.

## Coverage

- University-specific authority and procedure checks; no uniform national document, fee or deadline rule is assumed.
- Document readiness and application preparation, including unresolved or conflicting requirements.
- Official source links and last-verified metadata.
- Follow-up guidance for delayed applications and clear separation between a submitted request, approval and certificate dispatch.
- Privacy-conscious preparation; users are not asked to provide credentials, OTPs or unnecessary identity/payment details.

## Verification

- Existing workspace and feature tests cover migration-certificate preparation, validation, source handling and failure states.
- `LearnRoutes.test.jsx` checks unique route registration and catalogue links.

Issue: https://github.com/GoldRay19/Civic-Help-Setu/issues/7877
