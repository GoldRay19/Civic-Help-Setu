# Public Cremation Ground Environmental Compliance and Emission Monitoring Disclosure (`#6475`)

## Route & Conflict-Free Registration
- **URL:** `/learn/cremation-ground-emission-monitoring-disclosure`
- **Auto-discovered route file:** [`src/learn/routes/cremation-ground-emission-monitoring-disclosure.js`](../src/learn/routes/cremation-ground-emission-monitoring-disclosure.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` (**zero edits** to `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or shared locale JSON files).
- **Cross-links to existing Civic Help Setu guides (no duplication):**
  - `/learn/crematorium-cemetery-environmental-compliance-directory` (`#6222`)
  - `/learn/district-cremation-burial-service-standards-monitor` (`#5455`)
  - `/learn/cremation-burial-ground-grievance-contacts`
  - `/learn/district-air-pollution-industrial-complaint-tracker` (`#6480`)

## Module Structure
| File | Responsibility |
| --- | --- |
| `src/learn/routes/cremation-ground-emission-monitoring-disclosure.js` | Conflict-free route entry loaded by `LearnRoutes.jsx`. |
| `src/features/cremationEmissionMonitoringDisclosure/catalog.js` | Allowlisted official `.gov.in` / `.nic.in` hosts, central verified references (reusing `CREMATORIUM_ENVIRONMENTAL_SOURCES`), state/UT/district/department profiles, 5-step complaint & RTI escalation process, and privacy-safe illustrative sample facility disclosures. |
| `src/features/cremationEmissionMonitoringDisclosure/privacy.js` | HTTPS-only allowlisted URL validator, PII & sensitive data detection/redaction (Aadhaar, PAN, phone, email, UPI, IFSC, OTP/PIN, precise GPS, labeled deceased/family/complainant names), masked reference validator, and CWE-1236 CSV formula neutralization. |
| `src/features/cremationEmissionMonitoringDisclosure/engine.js` | Freshness/staleness/availability evaluation (`>90d` aging, `>180d` stale), strict neutral-no-verdict summarizer, multi-filter search, dated document chronology builder, jurisdiction-aware routing plan, reference log validator, and JSON/CSV/TXT exports. |
| `src/features/cremationEmissionMonitoringDisclosure/storage.js` | Versioned browser `localStorage` persistence with corrupt-JSON recovery and SSR/private-mode memory fallback. |
| `src/features/cremationEmissionMonitoringDisclosure/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy and glossary explaining permissions, monitoring records, corrective notices, historical proposals, and RTI. |
| `src/features/cremationEmissionMonitoringDisclosure/CremationEmissionDisclosure.jsx` | Responsive, WCAG-accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with keyboard tablist navigation, low-bandwidth/print view, and loading/empty/error/retry states. |
| `src/features/cremationEmissionMonitoringDisclosure/ReferenceLogPanel.jsx` | Local-only masked reference log strictly separating `user_entered` (`officiallyConfirmed: false`) notes and `illustrative_sample` entries from official government records. |
| `src/features/cremationEmissionMonitoringDisclosure/workspace.css` | Mobile-first responsive CSS with high-contrast `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, and `@media print`. |

## Privacy & Non-Impersonation Safeguards
- **No unsupported compliance verdicts:** Displays metadata, dates, issuing authorities, and source availability only. Never certifies compliance or alleges violations. Missing, stale, or unavailable links are explicitly labeled as disclosure/access gaps rather than wrongdoing.
- **No official submission claim:** States clearly on screen and in every export that Civic Help Setu cannot file applications/complaints, verify eligibility, or check live official status.
- **Privacy-safe local references:** Requires masked codes (e.g., `MPCB-****-402`), rejects raw long digit strings, and automatically redacts personal identifiers (including deceased/family/complainant names) before local storage.
- **Sample data provenance:** All facility cards in `ILLUSTRATIVE_SAMPLE_DISCLOSURES` are synthetic placeholders using `example.gov.in` links and labeled `isIllustrativeSample: true`, `officiallyConfirmed: false`.

## Official Source Freshness & Verification Cadence
Re-verify official `.gov.in` / `.nic.in` links at least every **180 days** (`STALE_AFTER_DAYS` in `catalog.js`).
- **Central verified references:** CPCB SPCB/PCC Directory, MoEFCC Rules & Regulations index, MoEFCC CPCB overview, PRANA, PARIVESH, e-Gazette of India, India Code, CPGRAMS, RTI Online, NGT.
- **Historical (non-binding):** CPCB Annual Report 2015–16 Technical Proposal for Green Crematorium (labeled historical context only).
- **Jurisdiction edge cases surfaced visibly:** Delhi NCT (`conflicting` / overlapping agency notice with CAQM), Rajasthan (`aging`), Uttar Pradesh (`stale` >180 days), and fallback `Other State / UT` (`incomplete` / directs to CPCB directory).

## Verification
```bash
npx vitest run src/features/cremationEmissionMonitoringDisclosure src/learn/LearnRoutes.test.jsx
npx eslint src/features/cremationEmissionMonitoringDisclosure src/learn/routes/cremation-ground-emission-monitoring-disclosure.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/cremationEmissionMonitoringDisclosure src/learn/routes/cremation-ground-emission-monitoring-disclosure.js
npm run build
```
