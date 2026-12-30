# District Legal Aid Eligibility and Application Preparation Guide (#7890)

## User-facing route

`/learn/district-legal-aid-application-preparation` is registered through the existing `src/learn/routes/*.js` auto-discovery mechanism. It opens the tested Public Legal Aid Tracker workflow rather than creating a second, conflicting legal-aid eligibility engine.

## Coverage

The shared workflow provides:

- Central, state, district and local legal-services authority navigation, including NALSA/SLSA/DLSA and local legal-services pathways.
- Section 12 eligibility categories with an explicit "unsure" path; it does not make an eligibility decision or promise acceptance.
- Matter-aware document preparation, appointment and submission preparation, and follow-up milestones.
- Official source provenance and freshness states, including outdated, incomplete, conflicting and unavailable information.
- Accessible keyboard-operated tabs, responsive panels, offline indication and English/Hindi interface copy.
- Consent-gated local drafts, privacy checks/redaction, and local export/clear controls.

## Accuracy and safety boundaries

This is an information and preparation aid, not a government application portal, legal representative, emergency service, or substitute for advice from a qualified legal professional. The competent legal services authority must confirm current eligibility, jurisdiction, documents, deadlines and appointment arrangements. No local fee, response time, lawyer assignment or outcome is inferred when an authoritative source does not publish it.

The workflow avoids requiring case numbers, full identity numbers, passwords, OTPs, bank information or confidential documents. Users should not enter privileged or sensitive case details into preparation notes.

## Implementation and verification

- Reuses `src/features/publicLegalAidTracker/`, whose engine, privacy, storage and interactive workflow tests cover the underlying user journey.
- Adds a dedicated route entry only; shared application routing and unrelated guide modules are untouched.
- `src/learn/LearnRoutes.test.jsx` automatically checks that discovered route paths are unique, have loaders and appear as working index links.
- The existing `PublicLegalAidTracker.test.jsx` covers jurisdiction changes, keyboard tab navigation, offline state, source filtering, consent-gated storage, redaction, correction validation and language switching.

Issue: https://github.com/GoldRay19/Civic-Help-Setu/issues/7890
