# Public Bicycle Sharing Dock Availability and Safety Defect Reporting Map (`#6108`)

## Route & Architecture
- **Auto-discovered route:** `/learn/public-bicycle-sharing-dock-map`
  - Registry file: [`src/learn/routes/public-bicycle-sharing-dock-map.js`](../src/learn/routes/public-bicycle-sharing-dock-map.js) (loaded automatically by `src/learn/LearnRoutes.jsx`, avoiding edits to `src/App.jsx`, `Navbar.jsx`, or `Services.jsx`).
  - Distinct from campus-only student schemes (`/guides/student-campus-bicycle-mobility`, `#4800`) and student free-bicycle ownership schemes (`#2461`, `#2481–#2484`).
- **Feature directory:** [`src/features/publicBicycleSharingMap/`](../src/features/publicBicycleSharingMap/)
  - `catalog.js` — Verified official portal references (`official_reference`), jurisdiction-separated rule entries (`national`, `state`, `district`, `municipal`, `agency`), illustrative dock records (`illustrative_demo`, no live availability feed), demo defect logs, citizen journey steps, evidence checklist, and escalation channels.
  - `translations.js` — Multilingual-ready UI strings (`en`, `hi`) and plain-language glossary separating verified terms from general civic guidance.
  - `privacy.js` — Data-minimization and automatic redaction reusing `src/utils/dataMinimization.js` and `src/utils/safeContent.js` (OTPs, passwords/PINs, bank accounts, IFSC, UPI, cards, Aadhaar, PAN, phones, emails, tokens, vehicle plates).
  - `schema.js` — Strict provenance, ISO date, URL, live-feed prohibition, dock capacity, rule amendment, and defect draft validators.
  - `engine.js` — Pure freshness/staleness (>180 days), jurisdiction grouping, filtering, duplicate dock/defect detection, role-permission guard (`resident` vs `reviewer`), immutable change history, and printable redacted summary builder.
  - `storage.js` — Offline-first `localStorage` draft recovery with safe in-memory fallback and pre-save redaction.
  - `DockSchematicMap.jsx` — Low-bandwidth, zero-external-tile SVG schematic map with keyboard-navigable pins and non-color-only status glyphs.
  - `CitizenJourney.jsx` — Guided 5-step defect journey, required-vs-optional evidence checklist, duplicate check, redaction notices, and printable summary.
  - `PublicBicycleSharingMap.jsx` — Main accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive styling supporting dark/light themes, `:focus-visible`, `prefers-reduced-motion`, and `@media print`.

## Data Provenance & Safety Rules
### Official Portal References (`dataKind: 'official_reference'`)
| Reference | Issuing Authority | Source URL | Last Verified |
| --- | --- | --- | --- |
| Ministry of Housing and Urban Affairs (MoHUA) | MoHUA | `https://mohua.gov.in` | 2026-12-27 |
| Smart Cities Mission | Smart Cities Mission, MoHUA | `https://smartcities.gov.in` | 2026-12-27 |
| Institute of Urban Transport (India) | IUT India | `https://www.iutindia.org` | 2026-12-27 |
| Indian Roads Congress | IRC | `https://www.irc.nic.in` | 2026-12-27 |
| Ministry of Road Transport and Highways | MoRTH | `https://morth.nic.in` | 2026-12-27 |
| CPGRAMS Public Grievance Portal | DARPG | `https://pgportal.gov.in` | 2026-12-27 |

### Illustrative Demonstration Records (`dataKind: 'illustrative_demo'`)
All dock coordinates, rack counts, sample defects, and state/district/municipal/agency rule placeholders are **illustrative demo records** exercising:
- `verified`, `stale` (>180 days), `incomplete` (missing capacity / citation), `conflicting` (overlapping hours notices), `unavailable` (unreachable upstream PDF), and `superseded` (`v1` -> `v2` chain) states.
- **No live availability feed is connected.** Live bike counts, fees, deadlines, phone numbers, emails, and guaranteed SLAs are never fabricated.
- **User-entered notes are never displayed as official case status.**

## Maintenance & Review Procedures
1. **Freshness review (every 180 days):** Inspect live official URLs before updating `lastVerifiedAt`. Do not bulk-bump dates.
2. **Superseding records:** Never overwrite archived entries; mark the old version `verificationStatus: 'superseded'` with `supersededById` and link the replacement via `supersedesId` and `amendmentHistory`.
3. **Permissions:** Only `reviewer` role accounts may append official verification updates or change review flags; `resident` users can only create local unverified drafts.
4. **Adding locales:** Add a new locale object matching `TRANSLATIONS.en` in `translations.js` and add its entry to `SUPPORTED_LOCALES` and `PBS_GLOSSARY`.
5. **Privacy check:** Confirm `privacyAndSchema.test.js` passes so fixtures contain zero real personal data or credentials.

## Verification Commands
```bash
npx vitest run src/features/publicBicycleSharingMap src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicBicycleSharingMap src/learn/routes/public-bicycle-sharing-dock-map.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicBicycleSharingMap src/learn/routes/public-bicycle-sharing-dock-map.js
```
