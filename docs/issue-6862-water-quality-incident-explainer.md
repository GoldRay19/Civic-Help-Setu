# Public Water Quality Incident Reporting and Laboratory Result Explainer

Issues: #6862 (baseline module), #6882 (full jurisdiction-aware workflow & lab result explainer), #6902 (edge-case, routing, privacy, and accessibility hardening review), and #6922 (lab-qualifier safety, packet PII redaction, key uniqueness, and error-ARIA hardening)

## Purpose and Scope

This module helps residents:

1. Identify the competent public authority across central, state/UT, district, municipal, and rural panchayat boundaries.
2. Interpret individual drinking-water laboratory readings against **BIS IS 10500:2012** acceptable and permissible reference limits (with explicit unit, qualifier, sample-type, date, and accreditation caveats).
3. Prepare a minimal, privacy-safe evidence checklist and session-only packet.
4. Inspect official source metadata, freshness indicators, and safe handling for incomplete, conflicting, expired, or unavailable official information.

**Scope disclaimer:** Civic Help Setu is an information and navigation aid only. It is **not** a government service, complaint submission gateway, legal determination, emergency dispatch system, medical advice tool, or guarantee of eligibility, testing, or outcome. For acute illness, chemical/fuel odour, or severe sewage backflow in India, stop ingesting the tap water and contact **112** (or local health services) and your water supplier directly.

## Entry Points

- **Standalone Learn route:** `/learn/water-quality-incident-explainer` (registered in `src/learn/routes/water-quality-incident-explainer.js`; no changes required in `src/App.jsx`)
- **International Support Hub journey:** `src/data/international-support/issue-6862-water-quality-incident-explainer.js` (embeds `src/features/waterQualityIncidentExplainer/Workspace.jsx` and preserves legacy exported helpers for backwards compatibility)

## Jurisdiction Variations and Multi-Authority Matrix

Rules, helplines, and portals vary by geography and urban/rural governance. `resolveJurisdictionRouting()` in `src/features/waterQualityIncidentExplainer/engine.js` never applies one city's or state's utility rules universally:

| Tier | Representative Authority | Geographic Scope & Notes |
|---|---|---|
| Local / Field (Urban) | DJB (Delhi), BMC (Mumbai), BWSSB (Bengaluru), CMWSSB (Chennai), or local fallback | Municipal links appear **only** when the user confirms they lie inside that utility's service boundary (e.g., BMC is never applied to Pune, Nagpur, or rural Maharashtra). |
| Local / Field (Rural) | Gram Panchayat / VWSC / Block PHED office | Rural selections surface JJM-WQMIS public reports and JJM WQMS Framework guidance alongside state/district notes. |
| District | District Collector / DM / DC & District Health Officer / District Lab | Inter-department coordination, repeat testing oversight, illness-cluster escalation, and record review. No unverified district SLA days are hardcoded. |
| State / UT | KWA (Kerala), PHED (Rajasthan), or SPCB/PCC via CPCB directory | Unlisted states/UTs (`other`) return an honest `unavailable` routing status with official national fallback links rather than substituting another state's board. |
| Central / National | Ministry of Jal Shakti (DDWS / DoWR), JJM-WQMIS, CPCB, BIS, NABL, CPGRAMS, National Portal of India | Standards context, rural monitoring portal, ambient pollution oversight, lab accreditation verification, and central grievance escalation/fallback. |

## Laboratory Result Explainer Boundaries

Implemented in `explainLabParameter()` (`src/features/waterQualityIncidentExplainer/engine.js`) using **BIS IS 10500:2012** parameters in `catalog.js` (`pH`, `Turbidity`, `TDS`, `Total Hardness`, `Nitrate`, `Fluoride`, `Iron`, `Arsenic`, `Free Residual Chlorine`, `E. coli`, `Total Coliform`):

- **Never declares water "safe to drink":** A reading within an acceptable limit is always labeled as a single-parameter check only.
- **No-relaxation rules enforced:** `pH`, `Nitrate`, `Iron`, `E. coli`, and `Total Coliform` never permit relaxation beyond the acceptable limit; `Free Residual Chlorine` (`>= 0.2 mg/L`) applies only when water is chlorinated. Note: BIS IS 10500:2012 has issued amendments (for example affecting parameters such as Iron and Arsenic); maintainers should verify current limits directly on `www.bis.gov.in` before updating `BIS_PARAMETERS`.
- **Ambiguity & unit safeguards:** Missing readings, unparseable values (including thousands-comma strings with guidance and non-finite numeric literals), negative numbers or impossible `<0` microbial, chlorine, and upper-bound parameter qualifiers, missing units, mismatched units (such as `µg/L` vs `mg/L` or `ppm` vs `mg/L` without silent conversion), `BDL` without detection limits, and ambiguous qualifiers (e.g. `< 0.5` when the limit is `0.3 mg/L`, or `>= 5` at a permissible cap of `5 NTU`) return `insufficient_or_ambiguous`.
- **Context caveats:** Flags unknown/storage-tank sample points, Field Test Kit (FTK) screening results, unverified labs, missing dates, invalid dates, future dates, and samples older than 90 days.

## Data Flow and Privacy Safeguards

1. **Client-side only:** All routing selections, lab readings, checklist ticks, incident fields, and source-correction drafts remain strictly inside React component memory for the active page view.
2. **Zero persistence or network upload:** The module writes zero cookies, zero `localStorage` or `sessionStorage` entries, zero analytics events, and makes zero outbound API/form submissions. Reloading or clicking **Reset all** clears all session state (routing selections, lab readings, checklist ticks, incident packet, source filters, and correction drafts).
3. **Personal-data minimization & detection:** `detectSensitiveData()` checks each user input field independently (avoiding cross-field false positives) across Tab 2 `rawValue` and Tab 3 `generalArea`, `referenceId`, `sampleDate`, and `factualSummary` for possible Aadhaar, PAN, phone numbers (including leading-`0` Indian mobile format), email addresses, bank IFSC codes, OTP/password/PIN/account mentions, passport-shaped strings, and exact house/flat address patterns. Both `buildPrivateSessionPacket()` (including accidental sensitive patterns pasted into lab readings or units) and `buildCorrectionReportDraft()` redact detected patterns and emit a redaction notice, and `buildPrivateSessionPacket()` preserves lab caveats and withholds URLs for sources whose `freshness.linkAllowed` is `false`.
4. **Public-view isolation:** `sanitizePublicSummaryRecord()` explicitly discards free-text notes, `generalArea`, `referenceId`, `sampleDate`, `factualSummary`, raw lab readings, and personal identifiers, applies defense-in-depth redaction on string fields, coerces summary counts to finite non-negative integers, and normalizes `routingMatchStatus`. The **3. Evidence & Privacy Packet** tab shows the private session packet (with stale-packet warning whenever inputs change after generation) side-by-side with the redacted public-view safeguard preview so sensitive submissions can never appear in public views.
5. **External URL hygiene:** `safeOfficialHttpsUrl()` permits only `https://` URLs with no embedded credentials on `ALLOWED_OFFICIAL_HOSTS`. `safeShareableOfficialUrl()` removes URL fragments and strips non-canonical query parameters (preserving only `PRID`, `lang`, `reg`, and `NavigationTarget`).

## Source Metadata, Freshness Policy, and Maintenance

Every entry in `SOURCE_CATALOG` (`src/features/waterQualityIncidentExplainer/catalog.js`) records:

- `title`, `authority`, `tier`, and `geography`
- `url` (validated against `ALLOWED_OFFICIAL_HOSTS`)
- `publishedDate` (`null` when no canonical publication date is published — never fabricated)
- `lastVerifiedDate` (`YYYY-MM-DD`)
- `ruleVersion` (portal, manual, or guideline version reference)
- `status` (`active`, `stale`, `conflicting`, `expired`, `unverified`, or `unavailable`)

Freshness rules (`evaluateSourceFreshness()`):

- **`active`**: Valid HTTPS allowlisted URL, valid calendar dates, `publishedDate <= lastVerifiedDate`, checked within 180 days.
- **`stale`**: Checked more than 180 days ago. Link remains visible with a prominent re-verification warning.
- **`conflicting`, `expired`, `unverified`, `unavailable`**: Clickable action links are withheld and the reason plus official national fallback links are shown instead. When a real catalog record for a matched local authority carries `conflicting`, `expired`, or all-`unavailable`/`unverified` status, `resolveJurisdictionRouting()` automatically degrades `routingStatus` (not only during demo simulation), flags mismatched cross-state `localBodyId` values, warns when rural area type is paired with a strictly urban municipal utility, and flags stale local authority sources.
- Date and schema integrity checks mark invalid calendar dates (e.g., `2026-02-30`), future `lastVerifiedDate`, `publishedDate > lastVerifiedDate`, or unrecognized `status` values as `unverified`. `validateSourceCatalog()` also enforces required `tier` and valid `status` membership.

**Maintainer update workflow:**

1. Open each official government URL directly and confirm the issuing authority, active notice/version, helpline, and geographic boundary.
2. Update `lastVerifiedDate` only after verifying the live page; keep `publishedDate` as `null` unless the page displays an unambiguous publication date.
3. Flag disputed or outdated entries with `status: 'conflicting'` (and `conflictNote`) or `status: 'expired'` (and `expiredNote`) until confirmed.
4. Keep `ALLOWED_OFFICIAL_HOSTS` minimal and exact; never add wildcard or third-party domains.
5. Note: Catalog entries currently retain `lastVerifiedDate: '2026-12-28'` aligned with baseline `#6862` (live external government portals were not re-fetched during `#6902` or `#6922` hardening). Maintainers should re-check live government portals and BIS amendments before bumping dates.
6. Re-run the automated tests and `validateSourceCatalog()` checks after any edit.

## Reporting Incorrect Information

Users can open **4. Sources & Report Error** to generate a privacy-safe source-correction draft (`buildCorrectionReportDraft`) for submission on the repository issue tracker. Include only:

- The source entry title/ID and public official URL
- Applicable geography and rule/notice version
- Description of the broken link, wrong jurisdiction, outdated notice, conflicting official guidance, lab limit discrepancy, or accessibility issue

Any accidental sensitive patterns pasted into the description or geography fields are automatically masked as `[REDACTED]` and flagged to the user. Never attach Aadhaar/PAN details, complaint receipts, phone numbers, emails, private addresses, or personal lab reports.

## Accessibility and UI States

- **Keyboard & assistive technology:** Semantic landmarks, skip link, WAI-ARIA `tablist` with roving `tabIndex` and `ArrowLeft`/`ArrowRight`/`Home`/`End` navigation, `<fieldset>`/`<legend>`, `<table caption>` with `scope="col"`, visible `:focus-visible` outlines, WCAG-aligned dark and light theme contrast, `prefers-reduced-motion`, per-field `aria-invalid`/`aria-describedby` error linkage (cleared on edit) including Tab 4 source-correction category validation, monotonic lab row keys after deletions, and live announcements (`role="status"` / `role="alert"`).
- **Responsive layout:** Mobile-first grid layout from narrow viewports through desktop, with horizontally scrollable lab comparison table wrapper (`tabIndex={0}`) and print styles.
- **Required states:** Inline validation, `aria-busy` loading refresh state, empty states (lab table, filtered source registry, ungenerated packet), offline banner driven by `navigator.onLine` + `online`/`offline` events via `useSyncExternalStore`, and error handling (ErrorBoundary, `initialError`/retry banner, clipboard-unavailable manual copy fallback).

## Automated Verification

```bash
npm test -- src/features/waterQualityIncidentExplainer src/data/international-support/issue-6862-water-quality-incident-explainer.test.jsx src/learn/LearnRoutes.test.jsx src/pages/InternationalSupportHub.test.jsx
```

Also run scoped lint, security lint, and production build checks after changes:

```bash
npx eslint src/features/waterQualityIncidentExplainer src/data/international-support/issue-6862-water-quality-incident-explainer.js src/data/international-support/issue-6862-water-quality-incident-explainer.test.jsx src/learn/routes/water-quality-incident-explainer.js
npm run lint:security
npm run build
```
