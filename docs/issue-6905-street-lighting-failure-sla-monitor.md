# Issue #6905: Street Lighting Failure Mapping and Ward-Level Repair SLA Monitor

## Overview

A jurisdiction-aware civic workflow helping residents identify the correct public authority for street lighting failures, understand repair SLAs, and follow official escalation paths. This is an information and navigation aid only — not a government service, legal determination, emergency dispatch system, or guarantee of eligibility or outcome.

## Data Flow

1. **Catalog lookup** — The user selects a maintaining authority area (e.g., Mumbai municipal, Chennai municipal, Kerala panchayat, Delhi licensee, national programme).
2. **Guidance rendering** — Based on the selected area, the component displays:
   - The authoritative body responsible for street lighting in that jurisdiction
   - The geographic scope of maintenance
   - Official source documents with freshness indicators (Checked/Outdated/Incomplete/Conflicting/Unavailable)
   - Published repair target hours (where verified)
3. **Event recording** — Users record observed faults, complaint acknowledgements, inspections, and repairs with Indian Standard Time dates and evidence types.
4. **SLA comparison** — The timeline compares recorded complaint acknowledgement times against published repair targets, showing:
   - "Within published target window"
   - "Published target elapsed · follow up with the authority"
   - "No verified standing repair target"
   - "Repair reported or light observed working · check the official response"
5. **Private plan generation** — A downloadable text summary is generated containing the ward, fault, official sources, and status — no personal data or location coordinates are included.

## Source Maintenance

Each area's source documents are tracked with a `last-verified` date. The `sourceState()` function in `monitor.js` evaluates freshness based on:
- Whether the source URL uses HTTPS
- Whether required fields (title, version, note, checked date) are present
- Whether the hostname is in the allowed list of official domains
- Whether the source was last checked more than 90 days ago (marked "Outdated")

If a source is marked "Outdated", "Conflicting", "Incomplete", or "Unavailable", a disclaimer appears: *"Confirm current information with the authority before relying on a target."*

## Correction Reporting

To report incorrect or outdated information, use the [GitHub issue tracker](https://github.com/GoldRay19/Civic-Help-Setu/issues/new?template=incorrect_information.md), omitting any personal details.

## Jurisdiction Variations

| Area | Level | Authority | Scope | Sample SLA |
|------|-------|-----------|-------|-----------|
| Mumbai | Local body | Brihanmumbai Municipal Corporation | BMC-maintained street light poles within Mumbai | 24 hours (FAQ) |
| Chennai | Local body | Greater Chennai Corporation | Streetlights maintained by GCC within corporation limits | No standing SLA; 48-hour rectification instruction for zone inspections |
| Kuzhuppilly (Kerala) | District / local | Kuzhuppilly Grama Panchayat | Panchayat services in Kuzhuppilly, Kerala | No repair target verified |
| Delhi | State / regulated utility | Delhi Power Department licensee | Only streetlights maintained by a Delhi licensee | 72 hours (Citizen Charter) |
| India (national) | Central guidance | Local asset owner to be confirmed | Programme context only | No national repair target assumed |

## Official Links & Freshness

At point of use, each area displays:
- Source title and URL (opening in a new tab)
- Issuing authority
- Version/edition notice
- Last-checked date and freshness state
- "Open official source →" link (only when state is "Checked")
- If not "Checked", a status prompt: *"Confirm current information with the authority before relying on a target."*

## Privacy & Data Safeguards

- No location coordinates, photographs, or personal details are collected or stored.
- All selections remain on the current page until explicitly reset or the page is reloaded.
- The downloaded private plan text contains only the ward, fault type, official source states, and event timestamps in IST.
- The application does not submit complaints to any government body; it guides users to the responsible authority's official channel.

## Testing

Tests cover:
- **Jurisdiction variations** — Each area (mumbai, chennai, panchayat, delhi, national) produces correct authority, scope, and SLA values.
- **Edge cases** — Invalid area selection, missing ward codes, unavailable sources, outdated freshness states.
- **Privacy safeguards** — No personal data in downloaded plans; events stay in-memory only; offline mode preserves loaded guidance without re-fetching.

## Running Tests

```bash
# Unit tests for the journey metadata
npx vitest run src/data/international-support/issue-6905-street-lighting-failure-sla-monitor.test.jsx

# Component and utility tests
npx vitest run src/features/streetLightingWardSla/
```

## Learn Route

The learn route at `src/learn/routes/street-lighting-ward-sla.js` provides additional context on the workflow, jurisdiction mapping, and how to interpret SLA comparisons.