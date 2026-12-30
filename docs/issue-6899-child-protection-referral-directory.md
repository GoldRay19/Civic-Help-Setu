# Child Protection Service Referral and Case-Safe Follow-Up Directory (#6899 / #6919)

Route: `/learn/child-protection-referral-directory`  
Route registry file: `src/learn/routes/child-protection-referral-directory.js` (auto-discovered by `src/learn/LearnRoutes.jsx`)

Issues: #6899 (4-tier directory and Section 74 workflow) and #6919 (hardened area-type filtering, spaced-phone and minor-identity redaction, escalation point-of-use freshness badges, blocked-storage feedback, and mobile responsiveness).

## Scope and Non-Goals

This module is an **information and navigation aid only**. It is **not**:

- a government service, portal, or filing desk;
- a legal determination or mandatory-reporting legal opinion;
- an emergency dispatch system (always dial **112** for immediate danger or **1098** for Child Helpline under Mission Vatsalya);
- a guarantee of eligibility, order, sponsorship, or outcome;
- a public missing-child board or citizen case bulletin board (strictly prohibited under **Section 74 of the Juvenile Justice (Care and Protection of Children) Act, 2015**).

## Architecture & File Inventory

| File | Responsibility |
| --- | --- |
| `src/learn/routes/child-protection-referral-directory.js` | Zero-conflict route definition auto-discovered by `LearnRoutes.jsx`. |
| `src/features/childProtectionReferralDirectory/schema.js` | Constants, ISO date & HTTPS/gov-domain URL validators, provenance schema validator, and freshness evaluator. |
| `src/features/childProtectionReferralDirectory/privacy.js` | Section 74 minor-identity & PII detector/redactor, public-display gate, follow-up & correction draft validators, and sanitized export builder. |
| `src/features/childProtectionReferralDirectory/catalog.js` | Canonical central framework, 6 State/UT profiles, 4-tier directory records (with explicit `active`, `stale`, `outdated`, `conflicting`, `incomplete`, and `unavailable` edge cases), decision questions, process stages, status explanations, checklist items, and escalation ladder. |
| `src/features/childProtectionReferralDirectory/engine.js` | Conflict grouping, freshness enrichment, jurisdiction resolution, guided workflow routing, tailored checklist builder, and multi-facet search/filtering. |
| `src/features/childProtectionReferralDirectory/storage.js` | Strictly opt-in `localStorage` persistence (zero writes on initial render, safe recovery from corrupt/blocked storage, PII scrubbing, instant wipe). |
| `src/features/childProtectionReferralDirectory/WorkspacePanels.jsx` | Accessible panels (`EmergencySafetyBanner`, `FreshnessBadge`, `SourceProvenanceCard`, `GuidedWorkflowPanel`, `DirectoryExplorerPanel`, `ChecklistAndStagesPanel`, `FollowUpTrackerPanel`, `EscalationAndSourcesPanel`). |
| `src/features/childProtectionReferralDirectory/ChildProtectionReferralDirectory.jsx` | Top-level accessible shell, WAI-ARIA tabs with roving keyboard navigation, and `loading`/`error`/`offline`/`empty`/`validation` states. |
| `src/features/childProtectionReferralDirectory/workspace.css` | Responsive, mobile-first high-contrast CSS (`cprd-` prefix), `:focus-visible` outlines, reduced-motion support, and print styles. |

## Data Flow & Privacy Boundaries

All workflow interaction executes **100% locally in the user's browser**. Nothing entered by a user is sent to Civic Help Setu servers or displayed publicly.

```mermaid
flowchart TD
    A["Static Catalog (catalog.js)\nPublic .gov.in / .nic.in metadata only"] --> B["Freshness & Conflict Engine (engine.js)"]
    B --> C["Public-Display Gate\n(filterPubliclySafeRecords)"]
    C --> D["4-Tier Directory & Guided Workflow UI"]

    U["User Input\n(Follow-up reminder or Correction draft)"] --> G["Privacy & Section 74 Guard (privacy.js)\nBlocks Aadhaar, PAN, phone, email, address,\ncredentials & minor-identity cues"]
    G -- "Sensitive pattern detected" --> R["Blocked with role='alert' error\nRaw sensitive text never echoed"]
    G -- "Clean & non-identifying" --> P["Private Session State\n(visibility: private_review_only /\nsession_only_private; publicDisplayAllowed: false)"]
    P --> E["Optional Opt-In Local Storage\n(OFF by default; wiped on Clear All)"]
    P --> X["Sanitized Summary Export\n(defense-in-depth redaction)"]
```

Key privacy guarantees:

- **Zero automatic storage writes**: `localStorage` is untouched until the user explicitly opts in, and disabling or clicking **Clear all local data** deletes all saved entries immediately.
- **Public-display gate**: `filterPubliclySafeRecords()` ensures records marked `publicDisplayAllowed: false` or `visibility: 'private_review_only'` never appear in the directory explorer or SSR output.
- **Defense-in-depth redaction**: Both `sanitizeStoredState()` and `buildSafeFollowUpSummary()` scan and drop/redact sensitive data patterns (including spaced/hyphenated Indian mobile numbers and minor-identity cues) across entry metadata and note fields.
- **Public helpline allowlist**: Official helplines (`112`, `1098`, `15100`, `181`, `1930`, `100`) are allowlisted so standard safety references are not falsely flagged as personal phone numbers.
- **Honest local wipe feedback**: `handleClearAll()` checks `clearAllLocalDirectoryState().ok` and warns users on shared devices if browser storage refuses removal.
- **Safe official links everywhere**: `sanitizeOfficialUrl()` guards emergency channels, State/UT portal links, directory entries, fallback links, and stage/escalation references so empty or non-HTTPS URLs never render as anchors.

## Source Provenance & Freshness Maintenance

Every directory record requires five core provenance fields:

1. `issuingAuthority` — official government body or statutory commission.
2. `sourceUrl` — valid HTTPS URL on an official `.gov.in` or `.nic.in` domain (no spaces, credentials, or `javascript:`/`http:` schemes).
3. `lastVerifiedDate` — real ISO `YYYY-MM-DD` date not in the future relative to the evaluation reference date.
4. `applicableGeography` — explicit tier and geographic scope (Central, State/UT, District, or Urban/Rural Local Body).
5. `ruleVersion` — circular, notification, or statutory reference version ID.

Freshness status evaluation (`evaluateSourceFreshness()` in `schema.js`):

| Status | Trigger Condition | User Guidance |
| --- | --- | --- |
| `active` | All provenance fields valid, official domain, verified within 90 days. | Still confirm active timings directly on the official portal. |
| `stale` | `lastVerifiedDate` is more than 90 days before the reference date. | Recheck directly on the linked official portal. |
| `outdated` | `supersededBy` is set or `validUntil` has passed. | Follow the linked replacement circular/notice instead. |
| `conflicting` | Two or more entries share a `conflictGroupId`. | Both entries render side by side; verify with the issuing authority. |
| `incomplete` | Missing/invalid provenance field, future date, or non-gov host. | Treat as unconfirmed and verify with the next higher tier. |
| `unavailable` | `availability === 'unavailable'`. | Statutory service remains active; use State/Central fallback or `1098`/`112`. |

### Maintenance Checklist (90-Day Review Cadence)

1. Check each `sourceUrl` in `catalog.js` directly against the live official `.gov.in` / `.nic.in` page (confirm HTTPS and no dead redirects).
2. Update `lastVerifiedDate` only for records actually re-checked; do not bulk-bump dates without verification.
3. When a State or Central circular replaces an older one, retain the old record with `supersededBy` pointing to the new record ID and add `supersedes` on the new record so audit history stays transparent.
4. If two official pages disagree (e.g., phased `1098`/`112` transition notices), assign the same `conflictGroupId` and a plain-language `conflictSummary` instead of silently hiding one source.
5. Never commit unverified phone numbers, personal names, home addresses, or private case details.
6. Re-run `npm test -- --run src/features/childProtectionReferralDirectory` and `npm run lint:security` after every catalog edit.

## Correction Reporting Workflow

Residents and maintainers can flag outdated links, conflicting notices, wrong jurisdictions, or incomplete provenance metadata without submitting any child or case data:

1. **In-app local draft**: Open **Escalation & Sources** (or click **Draft Source Correction for This Record** from any directory row). The validator enforces:
   - official HTTPS `.gov.in` / `.nic.in` evidence link (when provided);
   - minimum 15-character metadata summary;
   - strict Section 74 & PII screening (blocks child names/identifiers, phone numbers, emails, Aadhaar, PAN, bank codes, addresses, credentials).
   - Drafts remain `draft_local_only` / `private_review_only` and are never transmitted or added to the public directory.
2. **Publishing a verified correction**: Maintainers review the suggested official `.gov.in`/`.nic.in` link, verify provenance against the issuing authority's current circular, update `catalog.js` via a GitHub pull request referencing the issue/source version, and re-run the test suite.

## Accessibility & Offline Behavior

- Single `<h1>`, semantic landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`), skip link, `<fieldset>`/`<legend>`, and accessible table `<caption>` + `<th scope="col">`.
- WAI-ARIA `tablist` with roving keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`).
- Status badges combine text, Unicode symbol, and color (never color alone), including at point of use in the Escalation Ladder.
- Interactive Area Type filter (`Urban` / `Rural`) in the 4-tier directory explorer with quick reset when filters are active, plus empty-state fallback for empty checklists.
- Live character counters and `aria-describedby` error wiring across Follow-Up Log and Correction Draft forms.
- Full mobile stacking at narrow widths (safe down to 320px using `min(..., 100%)` CSS grids), 44px mobile touch targets, horizontally scrollable tables, visible `:focus-visible` outlines, `@media (prefers-reduced-motion: reduce)`, and print rules hiding interactive controls.
- Responds to browser `online` / `offline` events: bundled guidance, checklists, and session reminders remain available offline while clearly warning that external links cannot be re-verified.

## Verification Commands

```bash
npx vitest run src/features/childProtectionReferralDirectory
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/childProtectionReferralDirectory src/learn/routes/child-protection-referral-directory.js
npm run lint:security
npm run build
```
