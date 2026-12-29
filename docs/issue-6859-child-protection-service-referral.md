# Child Protection Service Referral and Case-Safe Follow-Up Directory

Issues: #6859 (baseline module) and #6879 (comprehensive jurisdiction-aware workflow & case-safe follow-up directory)

## Purpose and Scope

This module helps residents, trusted adults, and frontline helpers:

1. Identify the right public child protection authority across **central**, **state/UT**, **district**, and **local-body** variations without applying one jurisdiction's rules universally.
2. Follow clear, emergency-first, non-graphic decision points (`112` / `1098` first), official referral stages, plain-language status explanations, and safe escalation paths.
3. Prepare case-safe, non-identifying documentation and follow-up checklists while preventing sensitive submissions from entering public views.
4. Inspect official source provenance at the point of use — issuing authority, verified HTTPS URL, last-verified date, applicable geography, rule/notice version, and freshness status (`active`, `stale`, `conflicting`, `incomplete`, `unavailable`, `expired`, `unverified`, `superseded`).
5. Understand transparent gaps where official portals are transitioning, conflicting, HTTPS-unverified, unavailable in a central feed, or require qualified legal review.

**Scope boundary:** Civic Help Setu is an information and navigation aid only. It is **not** a government service, legal determination, emergency dispatch system, mandatory-reporting ruling, or guarantee of eligibility or outcome.

## Entry Points

- **Standalone Learn route:** `/learn/child-protection-service-referral` (auto-discovered via `src/learn/routes/child-protection-service-referral.js`; zero edits to `src/App.jsx`)
- **International Support Hub journey:** `src/data/international-support/issue-6859-child-protection-service-referral.js` (embeds `src/features/childProtectionServiceReferral/Workspace.jsx` with `embedded={true}` so the page retains a single `<h1>` and preserves all legacy `#6859` exports with PII redaction)
- **Companion existing guides (unchanged):**
  - `/learn/child-care-institution-safeguarding-portal`
  - `/learn/child-sponsorship-educational-continuity-navigator`

## Jurisdiction Variations & Authority Matrix

| Tier | Representative Authority | Scope & Statutory Notes |
|---|---|---|
| Local / Field | Ward / Block / Gram Panchayat Child Protection Committee (VLCPC/BLCPC), Anganwadi / School Focal Point, Railway Child Help Desk | Early non-identifying community referral handover, transit protection linkage (RPF/GRP), and directing urgent concerns to `1098`/`112`, SJPU, or CWC. |
| District | Child Welfare Committee (CWC), District Child Protection Unit (DCPU), Special Juvenile Police Unit (SJPU), District Magistrate (DM/ADM), DLSA | CWC issues care & protection orders; DCPU coordinates Mission Vatsalya support; SJPU handles child-friendly police procedures; DM/ADM exercises statutory oversight & Sec 61 adoption orders; DLSA offers free legal aid. |
| State / UT | State WCD / Social Defence Department, State Child Protection Society (SCPS), SCPCR, Divisional Commissioner | State JJ Rules, Mission Vatsalya implementation, 1098 WCD Control Room integration, institutional inspections, rights-violation inquiries, and Sec 61 adoption appeals (Divisional Commissioner within 30 days). |
| Central / National | MWCD, Mission Vatsalya, ERSS-112, NCPCR (`e-BaalNidan` / POCSO e-Box), CARA, I4C (`cybercrime.gov.in`), NALSA (`15100`) | National standards, unified emergency routing, online child-exploitation reporting, inter-state/cross-border adoption regulation, and statutory rights monitoring. |

Pre-loaded profiles cover **Maharashtra**, **Delhi (NCT)**, **Karnataka** (flagged `incomplete` due to unverified HTTPS parity), **Kerala**, **Tamil Nadu** (CPIMMS reference flagged `unverified`), **Uttar Pradesh**, **Central / National**, and an **Other State / UT / District (Rules Not Pre-Loaded)** fallback that assumes zero local bench schedules, phone numbers, or forms. Users also select a local-body setting (`Urban Municipal / Ward`, `Rural Gram Panchayat / Block`, `Railway Station / Transit Hub`, `School / Hostel / CCI`, `Online / Digital`, or `Unsure`).

## Transparent Handling of Conflicting, Superseded, Incomplete & Unavailable Information

- **Helpline & portal transition (`superseded` / `stale`):** Under the **Mission Vatsalya Guidelines (2022)**, Child Helpline `1098` transitioned from the earlier Childline India Foundation partner-NGO model toward State/District WCD Control Rooms integrated with ERSS-`112`. Standalone `trackchild.gov.in` and legacy `wcd.nic.in` references are preserved transparently as `stale`/`superseded` with replacement links to `https://missionvatsalya.wcd.gov.in/` and `https://wcd.gov.in/`.
- **Rule-version conflict (`conflicting`):** Pre-September 2022 handbooks still cite Civil Courts for adoption orders. Under the **Juvenile Justice (Care and Protection of Children) Amendment Act, 2021** (effective `2022-09-01`) and Model Amendment Rules (2022), Section 61 places adoption orders with the **District Magistrate (DM/ADM)** (2-month *in-camera* timeline; appeal to Divisional Commissioner within 30 days). Selecting the adoption/DM oversight pathway triggers this conflict notice inline.
- **Legal-review gap (`incomplete`):** Mandatory-reporting obligations under POCSO / JJ Act depend on role and facts and have **not** received qualified legal review inside Civic Help Setu. The guide explicitly marks this boundary as `incomplete` and instructs helpers to consult SJPU, CWC, DLSA, or legal counsel without delaying immediate child safety.
- **Unverified / unavailable sources (`incomplete`, `unverified`, `unavailable`):**
  - Karnataka DWCD's legacy HTTP endpoint (`dwcd.kar.nic.in:8080`) is intentionally **not** linked over insecure HTTP and is flagged `incomplete` until a canonical HTTPS URL is confirmed.
  - Tamil Nadu's `dsdcpimms.tn.gov.in` portal reference is marked `unverified`.
  - Rotating district CWC bench schedules, SJPU station phones, and VLCPC/BLCPC rosters are explicitly flagged `unavailable` rather than hardcoded stale data.

## Data Flow & Privacy Safeguards (JJ Act Section 74)

Section 74 of the Juvenile Justice (Care and Protection of Children) Act, 2015 prohibits disclosing the name, photograph, address, school, or identifying details of a child in need of care and protection or in conflict with law in any public media or platform.

```text
User selections & optional non-identifying notes
        │
        ▼
In-memory React state ONLY (no server calls, no cookies, no localStorage/sessionStorage, no telemetry)
        │
        ├──► detectSensitiveData() / redactSensitiveText() / validateMaskedReference()
        │         Detects and masks credentials, OTPs, Aadhaar, PAN, passport, IFSC,
        │         email, UPI IDs, phone/landline numbers, honorific names, long IDs,
        │         and labeled child/school/address/case-ID fields
        │
        ├──► Session-only personal packet (copy / .txt download / print)
        │         Redacted before output; stays strictly on the user's device
        │
        └──► Public-safe preview (sanitizePublicRecord)
                  Recursively drops FORBIDDEN_PUBLIC_KEYS (childName, schoolName,
                  homeAddress, maskedReference, localDistrictNote, nonIdentifyingSummary,
                  summaryNotes, etc.) before rendering
```

Every external official link passes through `safeOfficialHttpsUrl()`, enforcing `https:`, zero embedded credentials, and exact hostname matching against `ALLOWED_OFFICIAL_HOSTS`.

## Accessibility, Responsive Design & UI States

- Single `<h1>` standalone (demoted to `<h2>` when embedded in `InternationalSupportHub`).
- Skip link, semantic `<header>`, `<nav>`, `<main>`, `<fieldset>/<legend>`, explicit `<label>` associations, `role="tablist"` with ArrowLeft/ArrowRight/Home/End keyboard navigation, `aria-selected`, `aria-invalid`, `aria-describedby`, `role="progressbar"`, `role="status"`, and `role="alert"`.
- Mobile-first single-column layout scaling to responsive desktop grids, visible `:focus-visible` outlines, high-contrast color tokens, `prefers-reduced-motion` support, and clean print styles.
- Implemented and tested states: **validation**, **loading** (freshness re-check / `initialLoading`), **empty** (checklist, status decoder, and source filters), **offline** (`navigator.onLine` + `online`/`offline` listeners), and **error** (ErrorBoundary + recoverable runtime error banner + clipboard/download fallback notices).

## Source Maintenance

All official source records live in `src/features/childProtectionServiceReferral/catalog.js` (`SOURCE_CATALOG`).

- **Review cadence:** Re-verify every `active` source at least once every **180 days** (`STALE_AFTER_DAYS = 180`). Sources older than 180 days automatically degrade to `stale`; sources older than **365 days** (`EXPIRE_AFTER_DAYS = 365`) automatically degrade to `expired` via `evaluateSourceFreshness()`.
- **Update procedure:**
  1. Confirm the live URL (HTTPS only on `.gov.in` / `.nic.in`), issuing authority, applicable geography, and rule/notice version on the issuing authority's website.
  2. Never silently delete a widely cited legacy URL — mark it `superseded` or `stale` with `replacementUrl` so users recognise outdated references.
  3. Update `lastVerified` (`YYYY-MM-DD`), `ruleVersion`, and `ALLOWED_OFFICIAL_HOSTS` if a new official hostname is verified.
  4. Re-run the full verification test suite below.

## How Users Report Incorrect Information

1. Open **Step 6 (Follow-Up & Report)** in the directory.
2. Select the affected official source and issue type (`outdated`, `conflicting`, `broken`, or `incomplete`).
3. Describe the gap **without** entering child names, photos, addresses, schools, phone numbers, Aadhaar/PAN, or incident narratives (the generator automatically passes text through `redactSensitiveText()`).
4. Click **Copy report template**, then click **Open GitHub issue form** (`https://github.com/GoldRay19/Civic-Help-Setu/issues/new`), paste the redacted report, and include an official `.gov.in` / `.nic.in` replacement URL if known.

## Automated Testing

- `src/features/childProtectionServiceReferral/engineAndPrivacy.test.js`
- `src/features/childProtectionServiceReferral/ChildProtectionServiceReferral.test.jsx`
- `src/features/childProtectionServiceReferral/ChildProtectionServiceReferral.ssr.test.jsx`
- `src/data/international-support/issue-6859-child-protection-service-referral.test.jsx`
- `src/learn/LearnRoutes.test.jsx`
- `src/pages/InternationalSupportHub.test.jsx`
