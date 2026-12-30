# Public Ration Card Member Addition and Deletion Guide (#7888)

## Route and implementation

The existing Learn route `/learn/ration-card-member-addition-deletion-guide` is the issue's public entry point. It loads the dedicated `ration-card-member-addition-deletion-guide` workspace and its feature-specific data and pure engine.

## Coverage

- Separate preparation guidance for household member addition and deletion.
- Jurisdiction and authority checks before relying on a document list; no single national checklist is presented as universally mandatory.
- Searchable, grouped checklist with progress tracking.
- HTTPS source register with authority, jurisdiction, publication date and last-verified date; stale, unverified and superseded records remain distinguishable.
- Local-only draft, clear/export actions and CSV formula-prefix protection.
- Plain-language reminder to verify current state/UT rules with the issuing food and civil supplies authority.

## Verification

- `engine.test.js` covers checklist filtering/progress, HTTPS source validation, source freshness, safe draft recovery, CSV export escaping and non-official summary generation.
- The Learn route registry test checks that the route remains unique and appears in the catalogue.

Issue: https://github.com/GoldRay19/Civic-Help-Setu/issues/7888
