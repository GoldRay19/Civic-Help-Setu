# Public Environmental Consent Hearing Document Version and Compliance Comparison Explorer (#5505)

## Existing Route and Conflict-Free Scope

Issue `#5505` extends and hardens the existing `environmental-consent-hearing-explorer`
learning workspace (`src/learn/routes/environmental-consent-hearing-explorer.js` and
`src/features/environmentalConsentExplorer/`), originally scaffolded under `#5485`.
It reuses the single auto-discovered `/learn/environmental-consent-hearing-explorer` route
without modifying shared app shell files (`src/App.jsx`, `src/components/Navbar.jsx`,
`src/data/services.js`) or `.gravitas/contract.json`, preventing merge conflicts.

## Implemented Capabilities

1. **Strict Document Linking & Namesake Disambiguation (`compareEngine.js`, `ConsentHearingExplorer.jsx`)**:
   - Links hearing notices, public submissions, consent orders, and compliance reports strictly by
     canonical `projectId`, issuing `authority`, `location`, and `docketNumber`.
   - Keeps similarly named projects (e.g., Phase I vs Phase II in the same district) strictly
     separated with explicit disambiguation alerts, and holds out mismatched-metadata or orphan
     documents instead of silently merging them.
   - Exposes filtering across authority, location, document type, lifecycle status, and
     publication date range plus chronological sorting and version-lineage jump controls.

2. **Reordered-Page & Renumbered-Condition Version Comparison (`compareEngine.js`)**:
   - Aligns sections across document versions using normalized section ID, full heading,
     prefix-stripped heading (for renumbered conditions), and word-overlap fallback.
   - Classifies reordered pages as `moved` or `moved_modified` rather than false
     `removed` + `added` pairs, while preserving both base and target document IDs, versions,
     page numbers, section IDs, publication dates, retrieval timestamps, and original links.
   - Provides inline word-diff and side-by-side comparison views, plain-language summaries,
     print styles, and plain-text `.txt` summary downloads retaining original source URLs.

3. **Non-Inference & Lifecycle Distinction**:
   - Explicitly states throughout UI, summaries, and exports that automated text differences,
     OCR alerts, and missing annexure/link flags never prove legal compliance or non-compliance.
   - Distinguishes `draft`, `final`, `amended`, and `superseded` records with visual symbols,
     descriptions, and version-lineage links.

4. **Scanned PDF & OCR Uncertainty Labelling**:
   - Labels scanned PDFs with OCR engine and confidence percentage, highlights uncertain pages
     and spans, detects look-alike digit/letter tokens (`4O`, `7.l5`, `l20`, `1,O00`,
     `\uFFFD`, `[illegible]`), and flags pure OCR-lookalike diffs (`ocrOnlySuspected`) so scan
     artifacts are never treated as amendments or non-compliance.

5. **Traceable Issue Register & Privacy Guards**:
   - Tracks public questions, proponent commitments, authority commitments, and consent
     conditions back to exact `documentId`, `version`, `page`, `sectionId`, lifecycle badge,
     and official record link, with optional linked response references.
   - Uses `sanitizePlainText` and `detectSensitivePii` to prevent accidental entry of personal
     email addresses, phone numbers, Aadhaar/VID numbers, or PAN identifiers in local session notes.

6. **Missing Annexures & Official Link Audits**:
   - Extracts `Annexure`, `Annex.`, `Appendix`, `Schedule`, and `Exhibit` references from both
     metadata and inline text and flags missing project attachments.
   - Audits official links and provenance URLs using `safeHttpUrl` (`src/utils/safeContent.js`) to
     flag HTTP 404/410 broken links, timeouts, insecure HTTP, stale check timestamps, and blocked
     unsafe URLs (`javascript:`, `ftp:`, `data:`, embedded credentials).
