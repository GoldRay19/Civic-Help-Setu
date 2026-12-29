# Women Support Service Jurisdiction and Confidentiality Navigator (`#7504`)

## Architecture Notes
- **Auto-discovered route:** `/learn/women-support-service-jurisdiction-confidentiality-navigator`
  - Route registry file: [`src/learn/routes/women-support-service-jurisdiction-confidentiality-navigator.js`](../src/learn/routes/women-support-service-jurisdiction-confidentiality-navigator.js)
  - Automatically registered by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`. No shared hot files (`App.jsx`, `Navbar.jsx`, `RouteMetadata.jsx`, `Services.jsx`, or `src/locales/*.json`) are modified.
- **Feature directory:** [`src/features/womenSupportJurisdictionNavigator/`](../src/features/womenSupportJurisdictionNavigator/)
  - `catalog.js` — Local, versioned configuration catalog containing:
    - Emergency helplines (`112`, `181`, `1098`, `1930`, `15100`, `14567`).
    - 5 authority tiers (`emergency`, `central`, `state`, `district`, `workplace_local`).
    - 4 user roles (`citizen_seeker`, `support_facilitator`, `reviewer_triage`, `statutory_authority`) and typed `AUTHORITY_RELATIONSHIPS` enforcing strict separation of duties and non-decision boundaries.
    - 7 workflow stages (`stage-safety` → `stage-jurisdiction` → `stage-confidentiality` → `stage-routing` → `stage-readiness` → `stage-ambiguity` → `stage-hygiene`).
    - 7 jurisdiction profiles including explicit governance edge cases: `delhi` (`[OUTDATED]`, >180 days old), `uttar_pradesh` (`[CONFLICT]`), and `other_state_ut` (`[INCOMPLETE]`).
    - Official HTTPS `.gov.in` / `.nic.in` sources (`wcd.gov.in`, `missionshakti.wcd.gov.in`, `wcd.nic.in`, `indiacode.nic.in`, `nalsa.gov.in`, `112.gov.in`, `cybercrime.gov.in`, `districts.ecourts.gov.in`, `india.gov.in`) plus one synthetic `illustrative_demo` `[UNAVAILABLE]` edge-case fixture (`example.gov.in`).
    - Confidentiality rules and disclosure matrix covering typical confidentiality, record access, consent requirements, statutory exceptions (including mandatory reporting under POCSO, life-safety dispatch, court-record notice, and PoSH Sec. 16), identity requirements, and retention uncertainty.
    - Readiness checklist templates (strictly non-identifying, zero uploads).
    - Ambiguity categories, severities, states, allowed transition matrix, `GUIDANCE_VERSION_HISTORY`, correction issue types, and plain-language glossary.
  - `privacy.js` — Reuses shared `src/utils/dataMinimization.js` (`redactPersonalData`, `redactSecrets`, `stripUrlForSharing`) and `src/utils/safeContent.js` (`safeHttpUrl`, `sanitizePlainText`). Blocks credential/upload/sensitive case keys (`password`, `otp`, `pin`, `token`, `file`, `upload`, `survivorName`, `abuserName`, `homeAddress`, `shelterAddress`, `gps`, `firNumber`, `cnrNumber`, `incidentNarrative`, `medicalRecord`, etc.), runs a non-echoing privacy scanner, and enforces strict official HTTPS `.gov.in` / `.nic.in` URL checks.
  - `schema.js` — Deterministic validators for ISO dates (`YYYY-MM-DD`), official source records, jurisdiction profiles, confidentiality rules, role governance invariants, workflow stages, ambiguity inputs, version history entries, and correction drafts.
  - `engine.js` — Pure logic for 180-day freshness evaluation, jurisdiction uncertainty evaluation, domain/nexus/urgency pathway routing, confidentiality overview, readiness checklist scoring, role-guarded ambiguity state-machine transitions (`officialDecisionEffect: 'none'`), append-only local revision history, source search/filtering/health counts, redacted `.txt`/`.json` export generation, and unsent local correction report drafts.
  - `storage.js` — Default **Session-Only** mode (writes zero bytes before opt-in), consent-gated `localStorage` persistence (`chs_women_support_jur_conf_nav_v1`), disallowed-key stripping and redaction prior to save, immediate **Quick Clear / Safe Exit** purge, and safe in-memory fallback when `localStorage` is unavailable or corrupted.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `NavigatorPanels.jsx` — Modular accessible UI panels (`StatusBadge`, `ProvenanceBox`, `JurisdictionSummaryCard`, `ConfidentialityMatrixPanel`, `AmbiguityReviewPanel`, `RolesAndAuthorityPanel`, `VersionHistoryPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `WomenSupportJurisdictionNavigator.jsx` — Responsive, keyboard-accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first CSS with non-color-only text status badges, `:focus-visible` outlines, `prefers-reduced-motion`, ≥44px touch targets, and `@media print` rules.

## Workflow Stages & Role Governance
1. **Safe Device & Privacy Entry** (`citizen_seeker`) — Emergency helplines, zero-credential disclaimer, session-only default.
2. **Jurisdiction & Location Nexus** (`citizen_seeker`) — State/UT profile, support domain, urgency, and location nexus (residence, workplace, transit, online, respondent area).
3. **Confidentiality & Disclosure Review** (`citizen_seeker`) — Consent vs. mandatory reporting, statutory exceptions, retention uncertainty.
4. **Authority Routing & Provenance** (`citizen_seeker`) — Ranked external authorities with official HTTPS `.gov.in` / `.nic.in` links and verification dates.
5. **Non-Identifying Readiness Checklist** (`support_facilitator`) — Offline preparation steps with zero uploads or personal data; redacted exports.
6. **Ambiguity Flagging & Reviewer Triage** (`reviewer_triage`) — Non-identifying conflict/staleness flags with role-guarded advisory transitions (`officialDecisionEffect: 'none'`).
7. **Version History, Purge & Safe Exit** (`reviewer_triage`) — Catalog changelog, append-only local revision log, unsent correction drafts, and Quick Clear purge.

### Authority Boundaries
- **Support Seeker / Citizen & Community Facilitator / PLV:** Read guidance, prepare non-identifying checklist, flag ambiguities. Cannot record reviewer triage or issue official decisions.
- **Governance Reviewer / Duty Counsel (Advisory Triage):** Can move ambiguity flags through advisory triage states. Zero official decision or filing power; cannot override statutory confidentiality.
- **External Statutory Authority (Police / PO / Magistrate / DLSA / ICC / LCC):** Sole bodies operating outside Civic Help Setu empowered to accept statutory filings, verify protected identities, enforce confidentiality orders, or issue decisions.

## Privacy-by-Design Guarantees
- No `<input type="file">`, no `<input type="password">`, and explicit rejection of credential/upload/sensitive case keys.
- Non-echoing privacy scanner blocks Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN/passwords, IFSC/UPI/account numbers, FIR/CNR/case refs, GPS pairs, labeled names/addresses, and embedded data URIs without echoing raw values.
- Zero server requests or network transmission; exports and correction drafts are strictly local.
- Default Session-Only mode writes zero bytes until explicit opt-in consent; **Quick Clear / Safe Exit** immediately clears localStorage and resets in-memory state.

## Configuration Guidance
1. **Updating Official Sources (`OFFICIAL_SOURCES` in `catalog.js`):**
   - Provide `id`, `title`, `authority`, official HTTPS `.gov.in` / `.nic.in` `sourceUrl`, ISO `lastVerifiedAt` (`YYYY-MM-DD`), `geography`, `ruleVersion`, `tier`, `freshnessState` (`verified`, `outdated`, `conflicting`, `incomplete`, `unavailable`), and `dataKind` (`official_reference` or `illustrative_demo`).
   - Any `verified` source older than **180 days** from `NAVIGATOR_META.referenceDate` is automatically promoted to `[OUTDATED]`.
2. **Handling Jurisdiction Ambiguity (`JURISDICTION_PROFILES` in `catalog.js`):**
   - Never fabricate state SOPs or retention timelines. Use `conflicting`, `incomplete`, or `unavailable` states with explicit `ambiguityFlag` notes.
   - Mark synthetic test records with `dataKind: 'illustrative_demo'`.
3. **Recording Releases (`GUIDANCE_VERSION_HISTORY` in `catalog.js`):**
   - Append a new entry specifying `id`, `version`, `releasedAt`, `authorRole`, `changeType`, `summary`, `affectedJurisdictions`, and valid `officialSourceIds`.
4. **Validating Edits:**
   - Run the Vitest suite (validates every catalog record via `schema.js`), ESLint, security lint, and production build.

## Manual Verification Steps
1. Open `/learn/women-support-service-jurisdiction-confidentiality-navigator` on desktop and mobile viewports.
2. Confirm a single `<h1>`, emergency helpline strip (`112`, `181`, `1098`, `1930`, `15100`), **Quick Clear / Safe Exit** button, `[INFO ONLY]` banner, language switcher (`English` / `हिन्दी`), and active role selector render without horizontal overflow.
3. Switch **State / UT Jurisdiction** to:
   - **NCT of Delhi** → confirm `[OUTDATED]` badge and >180-day re-verification warning appear.
   - **Uttar Pradesh** → confirm `[CONFLICT]` badge and conflicting circular warning appear.
   - **Other State / Union Territory** → confirm `[INCOMPLETE]` badge appears.
4. Navigate across all 8 tabs using keyboard arrows (`ArrowRight`, `ArrowLeft`, `Home`, `End`).
5. In **2. Confidentiality**, verify consent rules, statutory exceptions (including mandatory reporting and PoSH Sec. 16 / PWDVA Sec. 16), retention uncertainty notes, and official source dates are visible.
6. In **3. Readiness**, confirm there are no file upload inputs or password inputs, update item statuses, verify readiness KPI updates, and preview/download redacted `.txt` and `.json` guides.
7. In **4. Ambiguity Review**, try entering an Aadhaar/phone number or password → confirm non-echoing privacy error blocks it. Flag a clean non-identifying ambiguity. Try clicking a transition button as **Support Seeker** → confirm role guard blocks it. Switch **Active Role View** to **Reviewer (Advisory)** and transition status → confirm `official decision effect: none`.
8. In **5. Roles & Authority**, confirm only `External Statutory Authority` is marked `External Authority Only`.
9. In **6. Version History**, confirm catalog releases and append-only local session revisions appear.
10. In **7. Official Sources**, test search/tier/freshness/kind filters and confirm `[UNAVAILABLE]` + `[DEMO]` render cleanly for the synthetic fixture. Confirm links open HTTPS `.gov.in` / `.nic.in` URLs with `rel="noopener noreferrer"`.
11. Confirm clicking **Save Locally (Opt-In)** without checking consent fails safely; opt in and save, then click **Quick Clear / Safe Exit** and confirm local storage is purged and state resets.
12. Check print preview (`Ctrl/Cmd+P`) to confirm navigation chrome hides cleanly.

## Automated Verification Commands
```bash
npx vitest run src/features/womenSupportJurisdictionNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/womenSupportJurisdictionNavigator src/learn/routes/women-support-service-jurisdiction-confidentiality-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/womenSupportJurisdictionNavigator src/learn/routes/women-support-service-jurisdiction-confidentiality-navigator.js
npm run build
```
