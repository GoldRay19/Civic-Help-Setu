# Public Government Pension Family Benefit Transition and Document Readiness Planner (#5233)

## 1. Scope & Relationship to Existing Modules

Issue `#5233` delivers an end-to-end **Public Government Pension Family Benefit Transition and Document Readiness Planner** mounted at `/pension-family-transition` (aliases `/services/pension-family-transition`, `/learn/5233-public-government-pension-family-benefit-transition`).

Existing Civic Help Setu pension and bereavement workflows remain preserved and separate without overlap:
- `/learn/family-transition` (`#5466`): Social-welfare death claim & EPFO Form 20 practice navigator.
- `/bereavement-planner` (`#4896`): Municipal funeral and bereavement checklist planner.
- `/pension-life-certificate` & `/learn/pension-life-certificate-recovery-guide` (`#1401`, `#5504`): Living-pensioner annual Digital Life Certificate submission & failure recovery.
- `/pension-family-transition` (`#5233`): Comprehensive versioned family pension transition planner separating **(1) Death Notification & Pension Stoppage**, **(2) Family Pension / Survivor Benefit Claim**, **(3) Bank Account Closure / Joint Conversion (RBI rules)**, and **(4) Lifetime Arrears & Payment Follow-Up** across Central Civil (CPAO/DoPPW), Defence (PCDA/SPARSH), EPFO (EPS-95 Form 10D / Form 20 / Form 5IF), NPS/PFRDA, State Treasuries (MH, DL, KA, TN, UP), and Banking PDAs.

## 2. Safety & Non-Goals

- **No legal heirship or eligibility determination:** Civic Help Setu never adjudicates legal heirship, succession priority, family pension entitlement, or benefit share. Users asking legal heirship or eligibility questions are routed to the competent Pension Sanctioning Authority, Tehsildar / District Magistrate / Civil Court, and NALSA / District Legal Services Authority (`15100`).
- **Strict workflow separation:** Family benefit claims and bank account closure / conversion steps are explicitly separated with ordering safeguards (confirming lifetime arrears and joint-account conversion before closing any account).
- **Zero sensitive data collection:** Inputs, private notes, reminders, local evidence metadata, and API routes block Aadhaar/VID, PAN, PPO/UAN/PRAN/death-certificate IDs, bank account numbers, IFSC codes, phone numbers, email addresses, OTPs, PINs, passwords, and raw uploaded file bytes.
- **No fabricated datasets or official filing claims:** All primary source links point strictly to verified `.gov.in` / `.nic.in` / `.org.in` / `.rbi.org.in` portals. District treasury directories without verified machine-readable feeds are not fabricated. Civic Help Setu never claims to file a death notification, claim, or grievance with any government or bank system.
- **Redacted exports:** Plain-text checklist exports and JSON backup exports redact identifiers via defense-in-depth scrubbing and exclude private scratch notes and unverified community observations.

## 3. Data Ownership & Source-Review Cadence

- **Data Ownership:** Civic Help Setu Pension & Social Security Maintainers (`src/features/5233-public-government-pension-family-benefit-transition/catalog.js`, `schemaVersion: 1`, `catalogVersion: 2026.12.5233`).
- **Source-Review Cadence (`FRESHNESS_WINDOWS_DAYS`):**
  - `family_pension_pathway`, `death_notification_channel`, `bank_account_closure_rule`, `amendment_notice`: **90 days**
  - `payment_followup_notice`: **60 days**
  - `community_observation`: **30 days**
  - Records missing `lastVerifiedDate`, holding future verification dates, holding invalid calendar dates, or exceeding their review cadence are automatically flagged stale and downgraded from current verified evidence.

## 4. Moderation Responsibilities & Audit Trail

- Public observation / source-correction / duplicate-link intake (`POST /api/pension-family-transition/observations`) enforces rate limiting (`12 req / 60s`), `24 KB` payload caps, single-flight deduplication, strict PII rejection (`400`), real calendar date checks, and self-duplicate / cross-jurisdiction rejection.
- Staff endpoints (`GET /queue`, `GET /audit`, `POST /records`, `POST /moderate`) enforce verified Clerk JWT authentication (`defaultVerifyApprovalActor`), require `reviewer`, `inspector`, or `admin` role, restrict writes to matching actor jurisdiction (`403` on cross-jurisdiction writes), enforce optimistic concurrency (`409` on `expectedVersion` mismatch), and log append-only entries to `pensionFamilyTransitionAudit`.
- Superseding a record links `supersededById` and `supersedesId` and appends chronological version history without deleting earlier versions.

## 5. Known Limitations

- Cannot verify live PPO status, bank account freeze/nomination status, or SPARSH/CPAO/EPFO/Treasury claim progress.
- Local file checks (`.jpg`, `.png`, `.webp`, `.pdf` ≤ 5 MB) strip EXIF/ancillary metadata in the browser and log local metadata only; files are never uploaded or stored on Civic Help Setu servers.
- Unverified community observations remain strictly isolated from verified official authority records until approved by a jurisdiction-authorized reviewer.

## 6. Migration & Rollback Steps

- **Browser Storage (`chs_pension_family_transition_v1`):** Versioned via `STORAGE_SCHEMA_VERSION = 1` and registered in `STORAGE_INVENTORY_ALLOWLIST` with `consentRequired: true`. Withdrawing consent or clicking **Purge local drafts** removes the scoped browser data immediately.
- **Server / Catalog Rollback:** Because `pensionFamilyTransitionRecords` preserves `history` and `supersedesId` / `supersededById` links, reviewers can supersede an erroneous update cleanly without data loss. Feature rollback requires only reverting the route mount in `src/App.jsx`, `api/[...path].js`, `src/components/Navbar.jsx`, `src/pages/Services.jsx`, `src/components/RouteMetadata.jsx`, `src/utils/diagnostics.js`, `src/services/sensitiveStorageGuardService.js`, `src/learn/routes/5233-public-government-pension-family-benefit-transition.js`, and `firebase/firestore.rules`.
