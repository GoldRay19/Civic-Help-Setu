# Civic Grievance Redaction Assistant (#2800)

## Purpose
Prepare a privacy-reviewed text version of a grievance for a public transparency portal. The tool identifies common personal identifiers, allows manual term redaction, preserves a separate redacted draft and requires a human approval decision before publication preparation.

## Detection layers
- Deterministic patterns for Aadhaar-like grouped numbers, PAN-like identifiers, email addresses, Indian mobile numbers, IFSC-like codes, labelled account numbers and vehicle registration-like identifiers.
- Contextual patterns for names near complainant / applicant / witness labels, labelled addresses and labelled dates of birth.
- User-defined exact terms for names, locality fragments and other context-specific private information.
- Overlap resolution by documented priority, masked finding previews, offsets and confidence labels.
- A second scan on redacted output and a synthetic annotated-span evaluation utility.

The scanner is intentionally deterministic and explainable. It is not a machine-learning NER service and does not perform OCR.

## Local text intake
- Paste text or import plain-text `.txt` files up to 1 MB / 200,000 characters.
- PDF, images, scans and office documents are not inspected.
- Text is normalized before scanning.
- Source text, matched values, custom terms and redacted output remain in page memory only; no network upload or browser-storage persistence is performed.
- The in-memory session is automatically cleared after 24 hours or when the user clears the workspace.

## Source provenance
Each draft must link to a public source record with portal / authority, jurisdiction, source type, URL, effective dates, last-verified date and optional public reference / version. Overlapping source versions are flagged. Admin-only source-conflict decisions require a reason and are recorded.

## Human review and corrections
- Drafts contain redacted text and category counts, never original source text or detected raw values.
- An administrator must approve, reject or request corrections with a reason.
- Correction / appeal requests can identify missed private data, over-redaction or source corrections.
- Review notes reject common raw personal identifiers.
- Approval means “approved for publication preparation”; it does not publish to a portal.
- The final package is blocked until the source is current, all findings are reviewed, a human confirms the complete output, the checklist is complete, conflicts are resolved and the second scan finds no supported residual pattern.

## Audit export
The JSON audit export contains source provenance, decision metadata, category counts and timestamps. It excludes original text, detected values and redacted text. The separate publication package contains only redacted output and source / reviewer metadata.

## Authorization and backend boundary
The `grievanceRedaction.review` permission is admin-only. UI controls are role-gated and review / source-conflict / correction-resolution service functions independently call `requirePermission`.

This implementation is a browser-only prototype. Client-side role checks and in-memory audit entries are not server-side security or tamper-resistant records. A production public portal must enforce authorization, audit retention and publication on its backend.

## Navigation
Explore → Grievance Redaction Assistant, or visit `/learn/civic-grievance-redaction-assistant`.

## Tests
`npx vitest run src/features/nsoc26-2800-grievance-redaction`
