# Industrial Hazard Incident Reporting and Public Safety Information Hub

Issues #6864, #6884, and #6924

## Purpose and entry points

Residents can identify an official starting point across Central, State, District, and Local levels, understand reporting stages and safe escalation options, and prepare a privacy-safe factual checklist. The workspace is available at `/learn/industrial-hazard-incident-reporting` and in International Support under the existing industrial hazard journey.

**Scope:** Information and navigation aid only. Civic Help Setu does not receive reports, dispatch responders, deliver or approve any government service, make legal determinations, or guarantee an outcome.

For immediate danger or uncertainty, the workspace directs users to emergency services on **112** in India and SACHET public alerts (`https://sachet.ndma.gov.in/`). Do not approach or handle unknown material. Users outside India should use their local emergency service.


## Data flow and jurisdiction model

The browser accepts fixed choices for safety, state, concern and reporting stage. The routing table in `catalog.js` maps supported states to official starting points. Maharashtra includes pollution, industrial safety and district coordination references, with a Mumbai municipal disaster management page for the selected municipal area. Tamil Nadu includes a pollution complaint help desk and industrial safety help desk, Delhi a workplace safety directorate, Uttar Pradesh a district coordination reference, Madhya Pradesh and Karnataka district-level pollution control board references. Other combinations fall back to the national government directory. A directory entry is a starting point, and the responsible local office must be confirmed.


```text
Fixed user choices (urgency, state/UT, concern, stage, optional local area)
  -> validateChoices()
  -> resolveGuide(values, referenceDate, sources, conflicts)
       -> sourceState() & sourceFreshnessMeta() (HTTPS + host allowlist + date + conflict checks)
       -> 4-tier governance matrix (Central / State / District / Local)
       -> stage status guide, concern-specific document prep, escalation options, data notices
  -> In-memory UI rendering + optional user-controlled download/print/copy
```

- **Central / Union:** MHA Dial 112 (`mha.gov.in`), NDMA SACHET (`sachet.ndma.gov.in`), CPCB SPCB/PCC directory (`cpcb.gov.in/spcbs-pccs`), DARPG CPGRAMS (`pgportal.gov.in`), and the National Portal of India directory (`india.gov.in/directory`).
- **State / UT:** Maharashtra (`mpcb.gov.in`, `labour.maharashtra.gov.in`), Tamil Nadu (`tnpcb.gov.in`), Delhi (`dpcc.delhigovt.nic.in`, `labour.delhi.gov.in`), Uttar Pradesh (`uppcb.up.gov.in`), Gujarat (`gpcb.gujarat.gov.in`), and Karnataka (`kspcb.karnataka.gov.in`).
- **District:** Maharashtra SDMA DDMA overview (`sdma.maharashtra.gov.in`) and Uttar Pradesh SDMA DDMA overview (`sdma.up.gov.in`); other regions fall back to the national directory to avoid inventing district contacts.
- **Local body:** Brihanmumbai Municipal Corporation disaster management page (`dm.mcgm.gov.in`) for the Mumbai municipal area; other local bodies vary and residents are advised to verify their ward office or Gram Panchayat.

## Freshness, incomplete, conflicting, and outdated data

Each source records `title`, `authority`, `level`, `geography`, HTTPS `url`, `published` (null when unstated), `verified` (YYYY-MM-DD), `version`, and `ruleVersion` (`IH-2026.2`).

- **Verified (`verified`):** Passes HTTPS, hostname allowlist, metadata, date, and conflict checks within 180 days. Active link shown at point of use.
- **Re-verify soon (`isNearStale`):** Verified between 150 and 180 days ago; shows a proactive reminder without falsifying the verification date.
- **Outdated (`stale`):** Verified more than 180 days ago (for example, `kspcb` recorded as `2026-05-12`). Active link is disabled and replaced with a plain-text URL and outdated warning so users re-verify directly before relying.
- **Conflicting (`conflicting`):** Set via `source.conflicting: true` or passed in `conflicts`. Active link is withheld and conflict context is shown.
- **Unverified / unavailable (`unverified`, `unavailable`):** Failed URL/host/date/geography check or unmapped jurisdiction. Active link is withheld; falls back transparently to the official national directory without inventing a local contact.
- **Incomplete (`incomplete`):** Missing or invalid required choices display field-level errors and move focus to the first invalid control.

## Privacy and sensitive submission protection

- Selections, checklist progress, and correction-note choices live strictly in React component memory and are cleared on refresh.
- The dedicated hub has **no** free-text fields, file uploads, personal identifier inputs, analytics, server submissions, `localStorage`, or `sessionStorage`.
- `buildChecklist()` ignores arbitrary extra properties on `values`. `redactSensitiveText()` redacts email, Indian mobile number, Aadhaar-like 12-digit, and PAN patterns before any string leaves `buildCorrectionReport()`.
- Downloads, prints, and clipboard copies are initiated explicitly by the user and stay under user control.
- The surrounding International Support journey wrapper has separate optional controls that warn against sensitive data.

## Source maintenance

1. Open each official HTTPS page directly and confirm authority, geography, URL, and published date/version.
2. Update `verified` in `src/features/industrialHazardSafetyHub/catalog.js` **only** after verifying the live page; never bump dates without checking.
3. Bump `RULE_VERSION` when routing rules, governance tier descriptions, or checklist semantics change.
4. Set `conflicting: true` (and optional `conflictReason`) on a source under review to withhold its link until reconciled.
5. Run the focused tests, lint, security lint, and build before opening a PR.

## Correction reporting

Residents and maintainers can use the in-page **Report an incorrect, broken, outdated, or conflicting source** panel to generate a privacy-safe correction note containing only allowlisted public source metadata (`sourceId`, authority, level, jurisdiction, public URL if valid HTTPS, last-verified date, freshness status, rule version, and issue type) and submit it on the GitHub issue tracker (`https://github.com/GoldRay19/Civic-Help-Setu/issues`). Never attach personal records, witness details, exact addresses, or incident evidence to a public issue.

## Verification

```bash
npx vitest run src/features/industrialHazardSafetyHub src/data/international-support/issue-6864-industrial-hazard-safety-hub.test.jsx
npx eslint src/features/industrialHazardSafetyHub
npm run lint:security
npm run build
```

Manual checks: verify immediate danger/uncertainty shows 112 without collecting details; compare Maharashtra (Mumbai vs other/unknown), Tamil Nadu, Delhi, Uttar Pradesh, Gujarat, Karnataka (stale warning), and Other/unknown; confirm Central/State/District/Local cards, rule version, and freshness badges render cleanly on mobile and desktop; check keyboard focus, offline/online banners, checklist download/print, and the correction note generator.
