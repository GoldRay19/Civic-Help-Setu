# Consumer Commission E-Filing Readiness and Case Progress Assistant

Issues: #6860 (baseline module) and #6880 (comprehensive jurisdiction-aware workflow & case progress assistant)

## Purpose and Scope

This module helps residents:

1. Identify the competent authority across **central**, **state**, **district**, and **local-body** variations without applying one jurisdiction's rules universally.
2. Estimate the indicative pecuniary forum and baseline statutory limitation window under the Consumer Protection Act, 2019 (CPA 2019) and Jurisdiction Rules 2021 (`G.S.R. 912(E)`), while explicitly flagging conflicting Rule 7 fee headings from the 2020 CDRC Rules.
3. Prepare a structured, defect-prevention document checklist for e-Jagriti filing and track the 10 standard commission process stages and portal status meanings.
4. Inspect official source metadata at the point of use (issuing authority, HTTPS URL, last-verified date, applicable geography, rule/notice version, and freshness status including `active`, `stale`, `conflicting`, `incomplete`, `unavailable`, `expired`, `unverified`, and `superseded`).
5. Minimize personal-data collection, redact detected sensitive patterns, and keep sensitive fields out of public-safe summaries.

**Scope boundary:** Civic Help Setu is an information and navigation aid only. It is **not** a government service, e-filing portal, legal determination, emergency dispatch system, or guarantee of eligibility, maintainability, or outcome.

## Entry Points

- **Standalone Learn route:** `/learn/consumer-commission-efiling-assistant` (auto-discovered via `src/learn/routes/consumer-commission-efiling-assistant.js`; zero edits to `src/App.jsx`)
- **International Support Hub journey:** `src/data/international-support/issue-6860-consumer-commission-efiling-assistant.js` (embeds `src/features/consumerCommissionEfilingAssistant/Workspace.jsx` with `embedded={true}` so the page keeps a single `<h1>` and preserves all legacy exports with PII redaction)
- **Companion existing guides (unchanged):**
  - `/learn/consumer-complaint-evidence-preparation`
  - `/learn/district-consumer-commission-case-status`

## Jurisdiction Variations and Authority Matrix

| Tier | Representative Authority | Scope & Statutory Notes |
|---|---|---|
| Local / Field | Ward / Block Consumer Helpdesk, Municipal Grievance Cell, District Facilitation Counter, DLSA Front Office | Frontline orientation, local utility/civic intake, notarisation/translation logistics, and free legal-aid eligibility screening via DLSA. |
| District | District Consumer Disputes Redressal Commission (DCDRC) | Original claims where actual consideration **paid** is ≤ ₹50 lakh (Sec 34 CPA 2019 + `G.S.R. 912(E)`), Consumer Mediation Cell (Sec 74), review (Sec 40), execution (Secs 71–72). |
| State | State Consumer Disputes Redressal Commission (SCDRC) & State Consumer Affairs Dept. | Original claims > ₹50 lakh to ≤ ₹2 crore, District appeals within **45 days** (Sec 41; 50% statutory deposit if ordered to pay), revision petitions, and regional/circuit bench circulars. |
| National | NCDRC, Department of Consumer Affairs (`e-Jagriti`), NCH (`1915`), CCPA | NCDRC handles claims > ₹2 crore and State appeals within **30 days** (Sec 51); `e-Jagriti` powers unified e-filing/tracking; NCH handles pre-litigation complaints (does **not** pause Sec 69 limitation); CCPA handles class-wide unfair trade practices. |

Pre-loaded profiles cover Maharashtra, Delhi (NCT), Karnataka, Kerala, Uttar Pradesh, Tamil Nadu, Central/National (NCDRC), and an `Other State / UT / District (Rules Not Pre-Loaded)` fallback that assumes zero local hard-copy counts, counter timings, or bench rules.

## Transparent Handling of Conflicting, Superseded, Incomplete & Unavailable Info

- **Portal transition (`superseded` / `stale`):** `e-Jagriti` (`https://e-jagriti.gov.in/`, launched `2025-01-01`) unified `e-Daakhil` (`edaakhil.nic.in`), `CONFONET` (`confonet.nic.in`), `OCMS`, and `NCDRC CMS`. Baseline #6860 previously pointed to `edaakhil.nic.in`; legacy portals are now transparently labeled `superseded`/`stale` with direct replacement pointers to `e-Jagriti`.
- **Rule-version conflict (`conflicting`):** Rule 7 of the 2020 CDRC Rules groups fee slabs under pre-2021 headings (District up to ₹1 Cr, State ₹1–10 Cr, National > ₹10 Cr), whereas `G.S.R. 912(E)` (effective `2021-12-30`) revised jurisdiction to ≤ ₹50 lakh / ₹50 lakh–₹2 crore / > ₹2 crore. Whenever a user enters consideration paid in the ₹50L–₹1Cr or ₹2Cr–₹10Cr bands, the UI surfaces an explicit conflict warning to confirm payable fees directly inside `e-Jagriti` or with the registry.
- **Incomplete / unverified / unavailable state links:** Several legacy state commission websites use HTTP-only or shifting URLs. Rather than inventing unverified HTTPS URLs, `catalog.js` flags those entries explicitly as `incomplete`, `unverified`, or `unavailable` and points residents to `e-Jagriti` and their Commission registry.

## Data Flow and Privacy Safeguards

All state lives strictly in temporary browser memory for the current session:

```text
User inputs (jurisdiction, optional amount/dates, checklist, optional notes)
        │
        ▼
In-memory React state (no API calls, no cookies, no localStorage/sessionStorage, no telemetry)
        │
        ├──► detectSensitiveData() / redactSensitiveText()
        │         Masks OTPs, passwords, tokens, Aadhaar, PAN, passport,
        │         email, phone, UPI IDs, IFSC, card/bank digits, labeled
        │         case/diary/docket/account IDs, and party/address labels
        │
        ├──► Session-only personal packet (copy / .txt download / print)
        │         Still redacts detected sensitive patterns; never uploaded
        │
        └──► Public-safe preview (sanitizePublicRecord)
                  Drops forbidden keys (complainantName, caseReference,
                  privateNotes, evidenceNotes, etc.) before rendering
```

Every external link passes through `safeOfficialHttpsUrl()` requiring `https:`, zero embedded credentials, and an exact hostname match against `ALLOWED_OFFICIAL_HOSTS`.

## Accessibility, Responsive Design & UI States

- Single `<h1>` standalone (demoted to `<h2>` when embedded in `InternationalSupportHub`).
- Skip link, semantic `<header>`, `<nav>`, `<main>`, `<fieldset>/<legend>`, explicit `<label>` associations, `aria-current="step"`, `aria-pressed`, `aria-invalid`, `aria-describedby`, `role="progressbar"`, `role="status"`, and `role="alert"`.
- Keyboard arrow-key navigation across stepper tabs, visible `:focus-visible` outlines, high-contrast colors, mobile/desktop responsive CSS grid, `prefers-reduced-motion`, and print stylesheet.
- Implemented and tested states: **validation**, **loading** (freshness re-check / `initialLoading`), **empty** (checklist, status decoder, and source filters), **offline** (`navigator.onLine` + `online`/`offline` listeners), and **error** (ErrorBoundary + recoverable runtime error notice + clipboard/download fallbacks).

## Source Maintenance

All official sources live in `src/features/consumerCommissionEfilingAssistant/catalog.js` (`SOURCE_CATALOG`).

- **Review cadence:** Re-verify every `active` source at least once every **180 days** (`STALE_AFTER_DAYS = 180`). Sources older than 180 days automatically degrade to `stale`; sources older than **365 days** (`EXPIRE_AFTER_DAYS = 365`) automatically degrade to `expired` via `evaluateSourceFreshness()`.
- **Update procedure:**
  1. Confirm the updated URL (HTTPS only on `.gov.in` / `.nic.in`), issuing authority, applicable geography, and rule/notice version on the issuing authority's website.
  2. Never delete a widely cited legacy URL silently — mark it `superseded` or `stale` with `replacementUrl` so residents spot outdated guides.
  3. Update `lastVerified` (`YYYY-MM-DD`) and `ruleVersion`, add/adjust tests in `engineAndPrivacy.test.js`, and run the verification suite.

## How Users Report Incorrect Information

1. Open **Step 6 (Packet & Report)** in the tool.
2. Select the affected official source and describe what appears incorrect, outdated, conflicting, or broken — **without** entering personal names, addresses, case/diary numbers, Aadhaar, PAN, bank details, or credentials.
3. Click **Copy report template** (automatically passed through `redactSensitiveText()`).
4. Click **Open GitHub issue form** (`https://github.com/GoldRay19/Civic-Help-Setu/issues/new`), paste the redacted template, and include the official `.gov.in` / `.nic.in` replacement URL if known.

## Automated Testing

Run targeted tests with:

```bash
npx vitest run \
  src/features/consumerCommissionEfilingAssistant/engineAndPrivacy.test.js \
  src/features/consumerCommissionEfilingAssistant/ConsumerCommissionEfilingAssistant.test.jsx \
  src/features/consumerCommissionEfilingAssistant/ConsumerCommissionEfilingAssistant.ssr.test.jsx \
  src/data/international-support/issue-6860-consumer-commission-efiling-assistant.test.jsx \
  src/learn/LearnRoutes.test.jsx
```
