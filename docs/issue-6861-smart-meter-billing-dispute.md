# Electricity Smart Meter Dispute and Billing Anomaly Investigation

Issues: #6861 (baseline module), #6881 (full jurisdiction-aware workflow & billing anomaly investigation), #6901 (provenance visibility, expiry validation, privacy hardening, and accessibility refinement), and #6921 (date/metadata integrity hardening, zero-unit anomaly handling, URL credential & query-param privacy checks, Tab 4 focus/linked-source hygiene, and theme contrast polish)

## Purpose and Scope

This module helps residents:

1. Identify the competent public authority across central, state, district/circle, and municipal local-body electricity jurisdictions (without assuming one jurisdiction's timelines, fees, or forums apply universally).
2. Run a transparent, optional billing anomaly arithmetic cross-check (current billed units vs 6-cycle average, reading delta × multiplying factor, billing days, rollover/replacement, estimated bill, prepaid, and solar net-metering caveats).
3. Check statutory exclusion boundaries (such as Electricity Act Section 126 unauthorized-use assessments and Section 135 theft proceedings, which generally fall outside ordinary CGRF jurisdiction).
4. Prepare a minimal, privacy-safe evidence checklist and session-only packet with a redacted public-view safeguard preview.
5. Inspect official source metadata, freshness indicators, and safe handling for incomplete, conflicting, stale, expired, unverified, or unavailable official information.

**Scope boundary:** Civic Help Setu is an information and navigation aid only. It is **not** a government service, utility complaint gateway, legal determination, certified meter accuracy test, emergency dispatch system, or guarantee of eligibility, disconnection stay, or refund. For live electrical hazards, sparking, shock, or fire emergencies, contact **112** and your electricity utility emergency helpline directly.

## Entry Points

- **Standalone Learn route:** `/learn/electricity-smart-meter-dispute` (registered via `src/learn/routes/electricity-smart-meter-dispute.js`; no modifications to `src/App.jsx`)
- **International Support Hub journey:** `src/data/international-support/issue-6861-smart-meter-billing-dispute.js` (embeds `src/features/electricitySmartMeterDispute/Workspace.jsx` and preserves legacy exports with PII redaction)
- **Companion worksheet (unchanged):** `/learn/smart-meter-reconciliation` (`src/features/smartMeter`) remains available separately for multi-month arithmetic reading reconciliation.

## Jurisdiction Variations and Authority Matrix

Rules, helplines, Ombudsman benches, and appeal windows vary by state, district/circle, and distribution licensee (including municipal undertakings and rural franchisees). `resolveJurisdictionRouting()` in `src/features/electricitySmartMeterDispute/engine.js` supports:

| Tier | Representative Authority | Scope & Notes |
|---|---|---|
| Local / Field | Subdivision / Section Office, Ward Office, BEST Undertaking (Mumbai), NDMC (Delhi), MSEDCL ICRS, TPDDL, BESCOM, UPPCL 1912, TNPDCL | Initial complaint intake, docket generation, physical inspection, reading verification, and meter-test requests. |
| District | Circle / Zonal Consumer Grievance Redressal Forum (CGRF) | Established under Section 42(5) of the Electricity Act, 2003 (generally excludes Sections 126/135 penal/theft notices). |
| State | SERCs (MERC, DERC, KERC, UPERC, TNERC, GERC) & Electricity Ombudsman | Supply Codes, approved third-party meter labs, and Section 42(6) appeals (e.g., verify district mapping under `MERC/EO/2026/0225`; confirm 30- vs 60-day state windows). |
| National | Ministry of Power (India), CEA, National Consumer Helpline | National framework (Electricity (Rights of Consumers) Rules, 2020 & notified amendments), technical metering standards, and consumer assistance reference. |

Built-in profiles:
- `mh-msedcl` — Maharashtra · MSEDCL (circle/district mapping reminder under `MERC/EO/2026/0225`)
- `mh-best` — Maharashtra · Mumbai · BEST Undertaking (municipal local body)
- `dl-tpddl` — Delhi · North & North-West · TPDDL
- `dl-ndmc` — Delhi · NDMC Area (municipal local body, helpline 1533)
- `ka-bescom` — Karnataka · BESCOM
- `up-uppcl` — Uttar Pradesh · UPPCL (MVVNL / PVVNL / DVVNL / PuVVNL)
- `tn-tnpdcl` — Tamil Nadu · TNPDCL (formerly TANGEDCO; flags legacy CCMS URL as stale)
- `gj-guvnl` — Gujarat · GUVNL regional DISCOMs (DGVCL / MGVCL / UGVCL / PGVCL)
- `other-unconfirmed` — Other State / UT / Franchisee / Unconfirmed Licensee (zero assumed timelines or fees)

## Data Flow and Privacy Safeguards

All state stays strictly inside temporary browser memory during the current session:

```text
User Inputs (Jurisdiction, optional non-sensitive figures, checklist, notes)
        │
        ▼
In-Memory React State (no server calls, no localStorage/sessionStorage, no telemetry)
        │
        ├──► detectSensitiveData() / redactSensitiveText()
        │         Masks OTPs (including space-separated digits & Bearer/API secrets),
        │         passwords, Aadhaar, PAN (bare uppercase & labeled lowercase), passport,
        │         phone (contiguous, grouped, +91, and leading 0), email, UPI IDs
        │         (case-insensitive), IFSC, 13–19 digit card/bank numbers (checked before
        │         12-digit Aadhaar), and labeled DISCOM/meter IDs (Consumer, CA, K,
        │         Service Connection, Meter Serial, IVRS, USC, RR, BP)
        │
        ├──► Private Session Packet (optional copy / .txt download / print)
        │         Redacts detected sensitive patterns, records a redaction notice
        │         when triggered, includes full source provenance (authority, geography,
        │         published date, last-verified date, version), and warns user visibly
        │
        └──► Public-View Safeguard Preview (sanitizePublicRecord())
                  Explicitly strips referenceId, privateNotes, summaryNotes,
                  districtOrCircle, meterReadings, billAmounts, consumerNumber/No,
                  caNumber, kNumber, serviceNumber, accountId, bankAccount,
                  cardNumber, meterSerial, phone, email, upi, ifsc, aadhaar, pan,
                  passport, otp, password, and prototype keys
```

- **External URL hygiene:** `safeOfficialHttpsUrl()` allows only credential-free `https://` URLs on default ports whose lowercase hostname exactly matches `ALLOWED_OFFICIAL_HOSTS` (no wildcards or third-party aggregators).
- **Shareable link hygiene:** `safeShareableOfficialUrl()` strips URL fragments and removes non-canonical query parameters (retaining only `Lang`, `lang`, and `uiActionName` when their values match a strict token pattern).
- **URL credential & identifier scanning:** `hasEmbeddedUrlCredentials()` and `detectSensitiveData()` also inspect the source-correction URL field so embedded `user:pass@` credentials or sensitive query parameters trigger live warnings and `redacted: true` notices instead of silent stripping.
- **Point-of-use provenance & warnings:** Each `SourceCard` visibly displays issuing authority, tier, geography, rule/notice version, canonical `Source URL` (or withheld notice), published date, effective/expiry dates (when set), and last-verified date. Live sensitive-data warnings appear inline on Tab 1 (district/circle/ward), Tab 3 (packet form), and Tab 4 (source-correction form, including the URL field).
- **Sensitive submissions:** Public-view previews and source-correction drafts never expose private complaint references, notes, raw bill figures, or personal identifiers. Non-allowlisted URLs pasted into correction drafts are withheld with an explicit explanation.

## Source Metadata, Freshness Policy, and Maintenance

Every entry in `SOURCE_CATALOG` (`src/features/electricitySmartMeterDispute/catalog.js`) records:

- `title`, `authority`, `tier`, `geography`, `recordType`
- `url` (validated against `ALLOWED_OFFICIAL_HOSTS`, or `null` when unavailable/unverified)
- `publishedDate`, `effectiveDate`, and optional `expiresOn` (`null` / omitted when not explicitly stated on the official page)
- `lastVerifiedDate` (`YYYY-MM-DD`) and `reviewAfterDays`
- `ruleVersion` (rule/notice/directory version or migration note)
- `status` (`active`, `stale`, `conflicting`, `expired`, `unverified`, or `unavailable`)

Freshness evaluation (`evaluateSourceFreshness()`):

- **`active`**: Valid allowlisted HTTPS URL, valid calendar dates, `publishedDate <= lastVerifiedDate`, checked within `reviewAfterDays` (default 180 days). Direct link rendered.
- **`stale`**: Review window exceeded (e.g., legacy `ccms.tangedco.org` post-restructuring to TNPDCL). Link remains visible with a prominent re-verification warning.
- **`conflicting`**: Draft-vs-notified ambiguity or conflicting official guidance (e.g., the proposed 5× / 1/5th automatic anomaly review amendment vs currently notified Gazette/SERC rules). Clickable action link withheld pending verification.
- **`expired`**: Superseded notice (e.g., earlier MERC Pune Ombudsman appointment letters withdrawn by `MERC/EO/2026/0225`) or optional `expiresOn` earlier than the reference date. Clickable action link withheld.
- **`unverified` / `unavailable`**: Missing/invalid metadata (including invalid `effectiveDate`/`expiresOn`/`reviewAfterDays`, `expiresOn < publishedDate`, `expiresOn < effectiveDate`, or future `effectiveDate` not yet in force), non-allowlisted or custom-port URL, or unmonitored portal availability. Clickable action link withheld and fallback guidance shown. Metadata integrity issues are also appended to `reason` for `conflicting`, `expired`, and `unavailable` entries so corrupt dates are never hidden.

**Maintainer update workflow:**

1. Open the official government/regulator portal directly and confirm the issuing authority, active notice/version, territorial mapping, and helpline.
2. Update `lastVerifiedDate` only after verifying the live page; keep `publishedDate` as `null` unless a clear publication date is published. (Baseline `lastVerifiedDate` values were not bumped during the `#6901` or `#6921` reviews because live external government portals were not re-fetched in those passes.)
3. Mark disputed/draft rules as `conflicting`, superseded notices as `expired`, and broken/maintenance portals as `unavailable` with an explanatory note.
4. Keep `ALLOWED_OFFICIAL_HOSTS` minimal and exact; never add wildcard or third-party blog domains.
5. Run `validateSourceCatalog()` and the test suite after any edit.

## Reporting Incorrect Information

Open **4. Sources & Report Error** and click **Report outdated / wrong info** on any card (or fill out the form directly) to generate a privacy-safe correction draft (`buildCorrectionReportDraft`). Paste only the draft into the repository issue tracker after checking it contains:

- Source ID / title and public official URL (non-allowlisted URLs are withheld with a notice)
- Applicable geography, rule/notice version, last-verified date, and current source status
- Description of the broken link, wrong jurisdiction, outdated notice, conflicting rule, or accessibility issue

Do **not** attach electricity bills, meter photos, consumer numbers, complaint receipts, phone numbers, emails, Aadhaar/PAN, OTPs, or private addresses. Detected sensitive patterns are automatically flagged live and masked before the draft is displayed. Clicking **Report outdated / wrong info** (or **Draft correction notice**) on any source card moves keyboard focus directly to the correction form's source title field — including when already viewing Tab 4 — and shows a **Clear linked source** chip so stale source metadata is never paired with a different manual report. Editing any correction form field clears the previous generated draft so outdated output is not shown as current.

## Accessibility and UI States

- **Keyboard & assistive technology:** Skip link, semantic landmarks, WAI-ARIA `tablist` with roving `tabIndex` and `ArrowLeft`/`ArrowRight`/`Home`/`End` navigation, `<fieldset>`/`<legend>`, `<table caption>` with `scope="col"`/`scope="row"`, `aria-invalid`/`aria-describedby` on invalid fields and live sensitive-data alerts, focus handoff from source cards to the correction form (from any tab) and to the required stage field on packet validation error, visible `:focus-visible` outlines, dark and light theme contrast tokens (including light-mode primary button and skip-link contrast), `prefers-reduced-motion`, and live status/alert announcements (`role="status"` / `role="alert"`).
- **Responsive & print layouts:** Mobile-first grid layout down to narrow viewports, `overflow-wrap: anywhere` for long official URLs, keyboard-focusable horizontally scrollable authority table wrapper, and print styles.
- **Required states:** Inline validation, `aria-busy` loading refresh state with visible notice across tabs (`initialLoading` + Refresh button), empty states (unentered anomaly figures, incomplete single meter reading hint, ungenerated packet, zero matching source filters), offline banner via `useSyncExternalStore` on `navigator.onLine` (clearing on `online`), and error handling (`SmartMeterErrorBoundary`, `initialError` retry banner, and clipboard-unavailable manual copy fallback).

## Verification Commands

```bash
npm test -- src/features/electricitySmartMeterDispute src/data/international-support/issue-6861-smart-meter-billing-dispute.test.jsx src/learn/LearnRoutes.test.jsx src/pages/InternationalSupportHub.test.jsx
npx eslint src/features/electricitySmartMeterDispute src/data/international-support/issue-6861-smart-meter-billing-dispute.js src/data/international-support/issue-6861-smart-meter-billing-dispute.test.jsx src/learn/routes/electricity-smart-meter-dispute.js
npm run lint:security
npm run build
```
