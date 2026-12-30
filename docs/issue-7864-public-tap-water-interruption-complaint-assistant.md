# Public Tap Water Interruption Notice and Complaint Assistant (`#7864`)

- **Issue:** `#7864` — Public tap water interruption notice and complaint assistant
- **Route:** `/learn/public-tap-water-interruption-complaint-assistant` (auto-discovered via [`src/learn/routes/public-tap-water-interruption-complaint-assistant.js`](../src/learn/routes/public-tap-water-interruption-complaint-assistant.js); zero edits to existing files)
- **Feature Module:** [`src/features/publicTapWaterInterruptionAssistant/`](../src/features/publicTapWaterInterruptionAssistant/)
- **Schema Version:** `1.0.0`
- **Last Verified Date:** `2026-12-30`

## Overview & Capabilities

A mobile-responsive, keyboard-accessible civic preparation guide enabling residents to:

1. **Select service area & detect mismatched jurisdictions** — matches State/UT, area type (metro water board, municipal ULB, rural Gram Panchayat/VWSC, cantonment/parastatal, or unsure), local body, and optional non-sensitive ward/corridor label. Flags state/authority, urban/rural, cantonment/city, and conflicting-city mismatches with one-click authority switching or explicit boundary-override acknowledgement.
2. **Document interruptions & review evidence prompts** — logs intermittent supply, complete outages, low pressure, post-repair non-restoration, or discolouration/odour (triggering immediate `112`/public-health safety guidance). Includes required/recommended evidence prompts, date/time validation, and an optional multi-day supply-slot log.
3. **Follow verified authority routing & escalation steps** — displays plain-language escalation ladders (local depot/engineer → zonal/district office → state grievance portal → RTI / CPGRAMS where applicable) alongside HTTPS `.gov.in` / `.nic.in` source URLs, `lastVerifiedDate`, and freshness badges.
4. **Handle unavailable, outdated, missing-date & unlisted data honestly** — disables broken/unsafe URLs, marks sources older than 90 days as outdated, flags missing verification dates, labels jurisdiction-specific utilities requiring manual confirmation, and avoids inventing helplines, fees, SLAs, or deep portal paths.
5. **Export redacted drafts safely** — copy to clipboard, download `.txt`, formula-safe `.csv`, `.json`, or print summary. All free text is scrubbed for Aadhaar, PAN, phone, email, OTP/PIN/password, UPI/IFSC, consumer/meter IDs, and door/flat numbers; docket IDs are masked to trailing characters.

## Explicit Non-Claims & Privacy Safeguards

- **Draft only:** Does NOT submit complaints, dispatch water tankers, query live supply status, or guarantee restoration timelines/outcomes.
- **Data minimization:** Photo/file uploads are intentionally disabled to avoid ingesting EXIF GPS data or personal documents.
- **Opt-in local storage:** Disabled by default (`chs_public_tap_water_interruption_assistant_v1`). When enabled, payloads are stripped of forbidden keys, scrubbed, and docket references masked; a reset control deletes saved data immediately.

## Official Government Sources Referenced (`lastVerifiedDate: 2026-12-30`)

- **National:** `https://pgportal.gov.in`, `https://jalshakti-ddws.gov.in`, `https://jaljeevanmission.gov.in`, `https://mohua.gov.in`, `https://igod.gov.in`, `https://services.india.gov.in`, `https://rtionline.gov.in`
- **Delhi:** `https://delhijalboard.delhi.gov.in`, `https://pgms.delhi.gov.in`
- **Karnataka:** `https://cms.bwssb.gov.in`, `https://ipgrs.karnataka.gov.in`
- **Tamil Nadu:** `https://www.chennaimetrowater.tn.gov.in`, `https://cms-cmwssb.tn.gov.in`
- **Telangana:** `https://www.hyderabadwater.gov.in`, `https://prajavani.cgg.gov.in`
- **Maharashtra:** `https://portal.mcgm.gov.in`, `https://pmc.gov.in`, `https://aaplesarkar.mahaonline.gov.in`
- **Uttar Pradesh:** `https://lmc.up.nic.in`, `https://jansunwai.up.nic.in`, `https://jjm.up.gov.in`
- **Gujarat:** `https://ahmedabadcity.gov.in`

Clearly labelled synthetic QA fixtures (`src-edge-stale`, `src-edge-unavailable`, `src-edge-missing-date`) demonstrate outdated, unavailable, and undated handling without representing live government feeds.

## Files Added (14 New Files, 0 Existing Files Modified)

- `src/learn/routes/public-tap-water-interruption-complaint-assistant.js`
- `src/features/publicTapWaterInterruptionAssistant/schema.js`
- `src/features/publicTapWaterInterruptionAssistant/privacy.js`
- `src/features/publicTapWaterInterruptionAssistant/catalog.js`
- `src/features/publicTapWaterInterruptionAssistant/engine.js`
- `src/features/publicTapWaterInterruptionAssistant/storage.js`
- `src/features/publicTapWaterInterruptionAssistant/AssistantPanels.jsx`
- `src/features/publicTapWaterInterruptionAssistant/PublicTapWaterInterruptionAssistant.jsx`
- `src/features/publicTapWaterInterruptionAssistant/workspace.css`
- `src/features/publicTapWaterInterruptionAssistant/schemaAndPrivacy.test.js`
- `src/features/publicTapWaterInterruptionAssistant/engine.test.js`
- `src/features/publicTapWaterInterruptionAssistant/PublicTapWaterInterruptionAssistant.test.jsx`
- `src/features/publicTapWaterInterruptionAssistant/PublicTapWaterInterruptionAssistant.ssr.test.jsx`
- `docs/issue-7864-public-tap-water-interruption-complaint-assistant.md`

## Verification Commands

```bash
npx vitest run src/features/publicTapWaterInterruptionAssistant src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicTapWaterInterruptionAssistant src/learn/routes/public-tap-water-interruption-complaint-assistant.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicTapWaterInterruptionAssistant src/learn/routes/public-tap-water-interruption-complaint-assistant.js
npm run build
```
