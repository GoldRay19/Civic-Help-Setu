# Civic Service Content Ownership & Multi-Review Publishing Workflow (`#7509`)

## Route & Conflict-Free Registration
- **URL:** `/learn/civic-service-content-ownership-publishing-workflow`
- **Auto-discovered route file:** [`src/learn/routes/civic-service-content-ownership-publishing-workflow.js`](../src/learn/routes/civic-service-content-ownership-publishing-workflow.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`. **Zero edits** are required to `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, or shared locale files.
- **Related Civic Help Setu workflows (cross-linked, not duplicated):**
  - `/provenance` — Lineage & Provenance Explorer
  - `/public-notice-translation-review` — Public Notice Translation Review
  - `/learn/social-audit-finding-follow-up-corrective-action-register` — Social Audit Finding Follow-Up Register
  - `/learn/rti-application-transfer-first-appeal-checklist` — RTI Application Transfer & First Appeal Checklist

## Scope & Informational-Only Boundary
This feature is strictly an **informational content-governance workspace**. It explicitly separates informational guidance from official government actions and does **not**:
- submit applications, grievances, or statutory filings,
- issue official decisions, approvals, eligibility determinations, or legal advice, or
- request, accept, or retain passwords, OTPs, API keys, Aadhaar/PAN, or sensitive citizen case details.

## Architecture Notes

### Module Layout
| File | Responsibility |
| --- | --- |
| `src/learn/routes/civic-service-content-ownership-publishing-workflow.js` | Conflict-free auto-discovered route entry. |
| `src/features/civicContentOwnershipWorkflow/schema.js` | Workflow stage enums, 6 RBAC role definitions, transition matrix, review gates, ambiguity enums, and structural validators. |
| `src/features/civicContentOwnershipWorkflow/privacy.js` | Allowlisted HTTPS-only official URL validation, PII/credential detection & redaction, credential-prompt blocker, masked handle validator, and CWE-1236 CSV neutralization. |
| `src/features/civicContentOwnershipWorkflow/catalog.js` | Default jurisdiction configuration profiles (`central`, `state`, `district`, `local_body`), RACI authority matrix, related route cross-links, and 7 illustrative civic service records spanning all workflow stages & uncertainty states. |
| `src/features/civicContentOwnershipWorkflow/engine.js` | Deterministic source freshness evaluator, record uncertainty derivation, separation-of-duties (SoD) checker, readiness/blocker analyzer, transition engine, ambiguity workflow, version diff builder, non-destructive rollback drafts, correction draft builder, and safe exports. |
| `src/features/civicContentOwnershipWorkflow/storage.js` | Versioned browser `localStorage` (`chs.civic_content_ownership_workflow.v1`) with strict schema re-validation, corrupt-payload recovery, and SSR/private-mode memory fallback. |
| `src/features/civicContentOwnershipWorkflow/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy. |
| `src/features/civicContentOwnershipWorkflow/WorkflowPanels.jsx` | Accessible panels for Workflow Queue, Review & Ambiguity Workbench, Versions & Audit Trail, Ownership & Policy Matrix, and New Draft & Privacy Intake. |
| `src/features/civicContentOwnershipWorkflow/CivicContentOwnershipWorkflow.jsx` | Main workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with keyboard tablist navigation, role-perspective switcher, offline banner, loading/error/retry states, compact print toggle, and live announcements. |
| `src/features/civicContentOwnershipWorkflow/workspace.css` | Mobile-first responsive CSS with high-contrast `:focus-visible`, `prefers-reduced-motion`, and `@media print`. |

### Workflow State Machine
```mermaid
flowchart LR
  draft["Draft"] --> in_source_review["Source Verification"]
  in_source_review --> in_domain_review["Domain Review"]
  in_domain_review --> in_accessibility_legal_review["A11y & Legal Check"]
  in_accessibility_legal_review --> ready_for_publish["Ready for Publish"]
  ready_for_publish --> published["Published (Informational)"]
  in_source_review --> ambiguity_hold["Ambiguity Hold"]
  in_domain_review --> ambiguity_hold
  in_accessibility_legal_review --> ambiguity_hold
  ready_for_publish --> ambiguity_hold
  ambiguity_hold --> in_source_review
  ambiguity_hold --> in_domain_review
  in_source_review --> changes_requested["Changes Requested"]
  in_domain_review --> changes_requested
  in_accessibility_legal_review --> changes_requested
  ready_for_publish --> changes_requested
  changes_requested --> draft
  changes_requested --> in_source_review
  published --> suspended_stale["Suspended (Stale/Disputed)"]
  published --> draft
  published --> superseded["Superseded"]
  published --> archived["Archived"]
  suspended_stale --> in_source_review
  suspended_stale --> draft
```

### Roles, Authority & Separation of Duties (SoD)
1. **Contributor / Drafter (`contributor_drafter`, Level 1):** Prepares drafts and attaches candidate official HTTPS URLs. Cannot approve any gate or publish.
2. **Content Owner / Steward (`content_owner`, Level 2):** Owns record accuracy across its lifecycle, responds to feedback, and tracks review SLAs. Cannot approve gates on records they own.
3. **Official Source Verifier (`source_verifier`, Level 3):** Verifies allowlisted `.gov.in`/`.nic.in` links, circular dates, rule versions, and offline fallbacks. Blocked from verifying self-authored/owned records.
4. **Domain & Jurisdiction Reviewer (`domain_reviewer`, Level 3):** Checks jurisdiction boundaries, eligibility phrasing, and conflicting circulars. Blocked from self-review.
5. **Accessibility & Legal Meaning Reviewer (`accessibility_legal_reviewer`, Level 4):** Confirms plain language, privacy-by-design, disclaimers, and bilingual legal fidelity.
6. **Publishing Approver / Steward (`publishing_approver`, Level 5):** Executes final publication sign-off, accepts documented unresolved caveats with a visible public disclaimer, suspends stale guidance, or initiates rollback/archival.

### Privacy-by-Design Data Flow
- All state lives strictly in browser `localStorage` (`chs.civic_content_ownership_workflow.v1`) with an in-memory fallback for SSR or private browsing. Zero network requests or telemetry payloads are emitted.
- Actor identities use **masked role handles** (`DRAFT-01`, `OWN-02`, `REV-SRC-03`, `REV-DOM-04`, `REV-A11Y-05`, `PUB-06`), never personal names or emails.
- `redactSensitiveText()` automatically scrubs Aadhaar-like numbers, PAN, email, UPI, phone numbers, 5+ decimal GPS coordinates, passwords/OTPs/API keys, bank/IFSC identifiers, raw case IDs, and labeled personal names.
- `containsCredentialRequestPrompt()` blocks draft or review text that asks citizens to enter passwords, OTPs, PINs, or login credentials.
- `exportAuditLogAsCsv()` applies CWE-1236 formula neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Configuration Guidance

### Jurisdiction Profiles (`catalog.js` & Policy Tab)
| Tier | Default Cadence | Min Distinct Reviewers | Bilingual Check | Offline Fallback |
| --- | ---: | ---: | :---: | :---: |
| `central` | 90 days | 3 | Recommended/Enabled | Required |
| `state` | 90 days | 3 | Recommended/Enabled | Required |
| `district` | 60 days | 2 | Recommended/Enabled | Required |
| `local_body` | 45 days | 2 | Optional | Required |

- Cadence bounds enforced by `validateJurisdictionConfig()`: **14–365 days**.
- Minimum distinct reviewer quorum bounds: **2–4 handles**.
- Freshness thresholds (`schema.js`):
  - **Verified:** `<= 90` days old with published & effective dates present
  - **Aging:** `91–180` days old (caution banner shown)
  - **Stale:** `> 180` days old (publication blocker; triggers suspension guidance)
  - **Incomplete:** missing `publishedDate`, `effectiveDate`, or `lastVerifiedDate`
  - **Conflicting / Unavailable:** explicit uncertainty flags with offline fallback notice

### Official Source Host Allowlist (`privacy.js`)
Only HTTPS URLs matching `ALLOWED_OFFICIAL_HOSTS` (or their subdomains) are accepted. Add new official `.gov.in` / `.nic.in` hosts explicitly in `ALLOWED_OFFICIAL_HOSTS` after manual verification. HTTP, embedded credentials, `localhost`, IP literals, URL shorteners, and arbitrary third-party domains are rejected.

## Manual Verification Steps
1. Open `/learn/civic-service-content-ownership-publishing-workflow` and verify the prominent **Informational Guidance Only — Not an Official Decision or Submission** notice, single `<h1>`, KPI strip, official HTTPS links, source dates, and uncertainty badges (`Aging`, `Conflicting`, `Stale`, `Dates Incomplete`).
2. Use keyboard navigation (`ArrowRight`, `ArrowLeft`, `Home`, `End`) across all five tabs and confirm focus outlines and `aria-selected` updates work smoothly.
3. Open `STA-MH-204` or `CEN-NFS-307` in **Review & Ambiguity**:
   - Switch role to **Content Owner (`OWN-02`)** and verify approval buttons are disabled.
   - Switch to **Source Verifier (`REV-SRC-03`)** with handle `DRAFT-11` on `STA-MH-204` and confirm separation-of-duties blocks self-approval.
   - Raise a **blocking** ambiguity flag on `MUN-CRS-512` with auto-hold checked and confirm the record moves to `ambiguity_hold` and publication is blocked.
   - Verify only **Publishing Approver** can select **Accept w/ Public Disclaimer** and that the disclaimer updates visibly.
4. Open **Versions & Audit**, compare two versions in the diff selector, trigger a **Non-Destructive Rollback Draft** (as Owner or Approver), and verify prior version history stays intact while review gates reset to `pending`.
5. Preview **JSON**, **CSV**, and **TXT** exports and confirm `transmitted: false` and quoted formula-safe CSV cells.
6. Open **Ownership & Policy**, inspect the 6 roles, RACI matrix, transition table, and adjust a jurisdiction cadence outside `14–365` days to verify validation feedback.
7. Open **New Draft & Privacy**:
   - Try saving an empty form, an `http://` or non-allowlisted URL, and text containing `enter your password` to confirm hard validation blocking.
   - Paste sample sensitive tokens (e.g., phone or email) and verify the live privacy warning and auto-redaction on save.
   - Generate a **Source / Ownership Correction Draft** and confirm `transmitted: false`.
8. Switch language to **Hindi**, toggle **Compact Print View**, reload offline (DevTools Offline), and verify cached records remain readable with the offline notice.

## Automated Verification Commands
```bash
npx vitest run src/features/civicContentOwnershipWorkflow src/learn/LearnRoutes.test.jsx
npx eslint src/features/civicContentOwnershipWorkflow src/learn/routes/civic-service-content-ownership-publishing-workflow.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/civicContentOwnershipWorkflow src/learn/routes/civic-service-content-ownership-publishing-workflow.js
npm run build
```
