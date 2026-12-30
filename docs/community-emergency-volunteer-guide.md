# Community Emergency Volunteer Registration and Credential Verification Guide (`#8046`)

## Purpose & Scope
Provides a plain-language, keyboard-accessible, low-bandwidth workflow for residents exploring recognised government or authorised relief volunteer pathways in India. It explains official registration routes, identity verification, safeguarding rules, role boundaries, expired/unverified claim checks, and privacy-safe document preparation without creating public volunteer rosters or exposing personal contacts.

## Route & Conflict-Free Integration
- **Site navigation route:** `/nsoc26-guides/community-emergency-volunteer-guide` (auto-discovered via [`src/pages/NSOC26GuideCatalogue.jsx`](../src/pages/NSOC26GuideCatalogue.jsx), already linked as **Guide** in `src/components/Navbar.jsx`).
- **Guide manifest:** [`src/data/nsoc26-guides/community-emergency-volunteer-guide.js`](../src/data/nsoc26-guides/community-emergency-volunteer-guide.js)
- **Catalogue wrapper:** [`src/components/nsoc26-guides/CommunityEmergencyVolunteerGuide.jsx`](../src/components/nsoc26-guides/CommunityEmergencyVolunteerGuide.jsx)
- **Feature module:** [`src/features/communityEmergencyVolunteerGuide/`](../src/features/communityEmergencyVolunteerGuide/)
  - `catalog.js` — Official portal sources, recognised programmes, clearly labelled illustrative expired/unverified examples, role boundaries, safeguarding requirements, document prep checklist, and accessibility notes.
  - `engine.js` — Pure URL allowlist validation, freshness/expiry evaluation, claim checker, filtering, note redaction (reusing `src/utils/dataMinimization.js` and `src/utils/safeContent.js`), health summary, and redacted brief generation.
  - `CommunityEmergencyVolunteerGuide.jsx` — Tabbed responsive workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first, low-bandwidth CSS with `:focus-visible`, ≥44px touch targets, non-color-only badges, `prefers-reduced-motion`, and print styles.
  - `engine.test.js` & `CommunityEmergencyVolunteerGuide.test.jsx` — Unit and UI tests covering workflows, validation, redaction, and failure states.

## Source Ownership & Update Process
Every authoritative portal record in `catalog.js` requires:
- `authority` and `owner` — responsible government department or statutory humanitarian body.
- `jurisdiction` — geographic and institutional scope.
- `url` — HTTPS URL matching `OFFICIAL_HOST_ALLOWLIST` (`ndma.gov.in`, `aapdamitra.ndma.gov.in`, `civildefencevolunteers.gov.in`, `dgfscdhg.gov.in`, `citizen.indianredcross.org`, `indianredcross.org`, `mybharat.gov.in`, `nss.gov.in`, `services.india.gov.in`, `india.gov.in`).
- `lastVerified` — strict ISO calendar date (`YYYY-MM-DD`). Records older than `reviewCadenceDays` (default: 90 days) automatically trigger the **stale-data** warning notice.
- `availabilityStatus` — `'reachable'` or `'unavailable'`. Unavailable sources prevent approval/open-intake claims.
- `uncertaintyNote` — explicit scope limit (for example, local district batch dates or branch acceptance rules not covered by this static guide).

**Update steps:**
1. Open the official portal directly and confirm HTTPS host, ownership, and scheme scope.
2. Update `lastVerified`, `availabilityStatus`, and `uncertaintyNote` in `src/features/communityEmergencyVolunteerGuide/catalog.js` (and `GUIDE_META.referenceDate` when performing a full catalogue review).
3. Never add personal phone numbers, personal emails, volunteer rosters, or unverified intake timelines.
4. Run `engine.test.js` and `CommunityEmergencyVolunteerGuide.test.jsx` to verify URL allowlisting, freshness checks, expiry handling, and privacy invariants.

## Privacy & Limitations
- **No public volunteer rosters or personal contacts:** Zero personal data is bundled, persisted to `localStorage`, or transmitted over the network.
- **Session-only document prep:** Checklist ticks and optional scratch notes stay in React component memory and are automatically scrubbed with `redactPrepNotes()` (removing phones, emails, Aadhaar, PAN, voter/passport IDs, OTPs, IFSC codes, account-length numbers, coordinates, secrets, and HTML tags) before preview, copy, or `.txt` download.
- **Not a live verification service:** This guide does not register volunteers, issue responder credentials, verify individual ID cards in real time, or confirm active district training seats.
- **Illustrative test records:** Entries with `dataKind: 'illustrative_example'` (expired 2023–2024 cohort, unverified social-media badge, and unreachable local feed) are intentionally labelled examples used to demonstrate and test expiry, unsupported-claim, stale-data, and unavailable-source handling—they are not live government closure notices.

## Verification Commands
```bash
npx vitest run src/features/communityEmergencyVolunteerGuide/engine.test.js src/features/communityEmergencyVolunteerGuide/CommunityEmergencyVolunteerGuide.test.jsx
npx eslint src/features/communityEmergencyVolunteerGuide src/data/nsoc26-guides/community-emergency-volunteer-guide.js src/components/nsoc26-guides/CommunityEmergencyVolunteerGuide.jsx
npm run build
```
