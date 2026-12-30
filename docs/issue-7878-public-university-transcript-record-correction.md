# Public University Transcript Request and Academic Record Correction Guide (#7878)

## Route and implementation

The existing Learn route `/learn/academic-transcript-duplicate-marksheet-request-guide` now explicitly covers public university transcript requests and academic-record corrections. It reuses the tested academic-transcript preparation workspace.

## Coverage

- Identifies the institution or examination authority that issued the record.
- Separates transcript requests, duplicate records and corrections to name, subject or marks data.
- Requires institution-specific application, document, fee and delivery rules to be verified from current official notices.
- Tracks acknowledgement, collection/dispatch and follow-up for unresolved discrepancies.
- Avoids collecting student identifiers, marks, transcript copies, identity documents or account credentials.

## Verification

- Existing feature engine tests cover checklist filtering/progress, HTTPS source validation, source freshness, safe draft recovery, CSV export and non-official summary generation.
- The Learn route registry test checks route uniqueness and catalogue links.

Issue: https://github.com/GoldRay19/Civic-Help-Setu/issues/7878
