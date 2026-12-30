# Agricultural Soil Health Card Correction and Support Guide (#7882)

## Route and implementation

Adds the Learn route `/learn/soil-health-card-correction-support`, reusing the existing `SoilHealthCardCorrectionWorkspace` rather than duplicating its record-correction and retest-planning logic.

## Workflow coverage

- Separates a soil-card data correction from a concern about test results or a request for a fresh sample.
- Prompts for state, district, block and village context to identify the relevant agriculture office; no private land identifiers are required.
- Guides users to confirm the current correction form, supporting records, authorised sampling process and laboratory with the local agriculture authority.
- Tracks checklist progress, acknowledgement and updated card status.
- Provides official national starting points for the Soil Health Card portal and India Services portal; state/local authority details must be confirmed for the user's area.
- Warns against entering Aadhaar, OTPs, passwords, bank credentials or identity-document copies.

## Verification

- The shared Learn route registry test checks unique route paths, loader functions and catalogue links.
- The existing workspace includes a local preparation/export flow and an explicit privacy notice.

Issue: https://github.com/GoldRay19/Civic-Help-Setu/issues/7882
