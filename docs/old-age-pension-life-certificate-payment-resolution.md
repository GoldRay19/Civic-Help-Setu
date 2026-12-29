# Old Age Pension Life Certificate and Payment Failure Resolution (`#7293`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/old-age-pension-life-certificate-payment-resolution`
  - Route registry: [`src/learn/routes/old-age-pension-life-certificate-payment-resolution.js`](../src/learn/routes/old-age-pension-life-certificate-payment-resolution.js) (auto-discovered by `src/learn/LearnRoutes.jsx`, leaving shared files such as `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` untouched).
- **Feature directory:** [`src/features/oldAgePensionResolution/`](../src/features/oldAgePensionResolution/)
  - `schema.js` — Strict calendar ISO date validation, status/kind/stage enums, and validators for route queries, source records, follow-up entries, and admin maintenance updates.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus additional redaction for Aadhaar VID, OTP/PIN/passwords, bank account numbers, IFSC codes, UPI handles, PPO/SPARSH/PFMS references, biometric claims, HTTPS-only URL enforcement, and CSV formula-injection neutralization.
  - `catalog.js` — Source-traceable catalog covering 5 pension scheme classes (`nsap_ignoaps`, `state_old_age`, `central_civil_cpao`, `defence_sparsh`, `epfo_eps95`), 10 states/UTs + generic fallback, 8 life-certificate submission channels & offline alternatives, 6 authentication failure scenarios, 6 payment delay/bank correction scenarios, dynamic document checklists, and transparent edge-case records (`stale`, `conflicting`, `expired`, `unavailable`).
  - `engine.js` — Pure deterministic logic for source-freshness checks (`>180 days`), jurisdiction-aware channel ranking and escalation routing (strictly separating Central `CPENGRAMS`, EPFO `EPFiGMS`, State portals/`CPGRAMS`, and bank-side `RBI CMS` with its 30-day wait rule), redacted draft generation, CSV/JSON exports, and local administrator maintenance overrides + audit logging.
  - `storage.js` — Offline-first `localStorage` persistence with pre-save redaction, schema validation, corrupt-JSON recovery, and in-memory SSR fallback.
  - `translations.js` — Bilingual (`en`, `hi`) interface strings and plain-language glossary.
  - `ResolutionPanels.jsx` — Accessible panels for source provenance cards, auth/bank troubleshooting, checklist & draft builder, follow-up tracker, escalation ladder, sources directory, local admin content-maintenance workbench, and glossary.
  - `OldAgePensionResolution.jsx` — Responsive, keyboard-accessible (`role="tablist"`, `ArrowLeft`/`ArrowRight`/`Home`/`End`) workspace reusing `StandardPageHeader` and `AsyncStatePanel`.
  - `workspace.css` — Mobile-first styles with 44px minimum touch targets, `:focus-visible` outlines, non-color-only status badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Safeguards
1. **Independent informational platform:** Civic Help Setu is not affiliated with any government department, bank, NPCI, PFMS, or ombudsman. Nothing entered here is submitted externally, and no outcome or payment release is guaranteed.
2. **No live status integration:** This tool does not query live Jeevan Pramaan, PFMS, NPCI BASE, or state pension databases. Users are directed to verify live status directly on official `.gov.in` / `.nic.in` portals.
3. **No invented fees, top-ups, or SLAs:** Only verified facts are stated directly (e.g., IGNOAPS central share ₹200/month for 60–79 and ₹500/month for 80+, DoPPW Central Civil windows of 1 Nov–30 Nov / 1 Oct–30 Nov for 80+, EPS-95 rolling 12-month validity, RBI Integrated Ombudsman bank-first 30-day rule and helpline `14448`). Unverified state top-ups, doorstep fees, and SLAs are explicitly marked *"Not verified — confirm with official authority"*.
4. **Strict jurisdiction separation:** `CPENGRAMS` is routed only to Central/Defence pensioners, `EPFiGMS` only to EPS-95, state portals/`CPGRAMS` to state social-security/NSAP schemes, and `RBI CMS` to regulated-bank deficiencies.
5. **Privacy minimization:** Aadhaar, VID, biometrics, OTP/PIN/passwords, full bank account numbers, IFSC, UPI, phone, email, PAN, and PPO/grievance IDs are never required and are automatically redacted before local storage or export.
6. **Transparent edge cases:** `src-up-sspy` carries `lastVerifiedDate: '2026-04-12'` (`stale` >180 days relative to `2026-12-29`). Three explicitly labeled `illustrative_edge_case` records (`src-edge-conflicting-window`, `src-edge-expired-camp`, `src-edge-unavailable-portal`) demonstrate honest handling of conflicting, expired, and missing official notices.

## Content-Update & Administrator Maintenance Process
- **Review cadence:** Audit all official URLs, scheme rules, and verification windows every **90 days** (records older than **180 days** automatically surface a stale warning).
- **Local workbench (Tab 7 — Admin Maintenance):** Maintainers can inspect health counts (`verified`, `stale`, `conflicting`, `expired`, `unavailable`), test updates with strict validation (HTTPS URLs required for `verified`, conflict notes required for `conflicting`, expiry date cannot precede verification date), inspect the local audit log, restore the base catalog, and export a JSON review patch for Git/PR submission.
- **Handling uncertainty:** Never delete caveats or invent replacement links. Mark records `stale`, `conflicting`, `expired`, or `unavailable` until re-verified against an official circular.
- **After catalog updates:** Run the full verification commands below before opening a PR.

## Official Sources Referenced (`2026-12-29`)
- Central & Banking: NSAP (`https://nsap.nic.in/`), UMANG (`https://www.umang.gov.in/`), Jeevan Pramaan (`https://jeevanpramaan.gov.in/`), DoPPW (`https://doppw.gov.in/`), CPAO (`https://cpao.nic.in/`), SPARSH (`https://sparsh.defencepension.gov.in/`), EPFO (`https://www.epfindia.gov.in/`), EPFiGMS (`https://epfigms.gov.in/`), PFMS (`https://pfms.nic.in/`), NPCI BASE (`https://www.npci.org.in/`), UIDAI myAadhaar (`https://myaadhaar.uidai.gov.in/`), IPPB (`https://www.ippbonline.com/`), PSB Alliance (`https://www.doorsteppsba.com/`), CSC (`https://www.csc.gov.in/`), CPENGRAMS (`https://pgportal.gov.in/pension`), CPGRAMS (`https://pgportal.gov.in/`), RBI CMS (`https://cms.rbi.org.in/`).
- State/UT Portals: UP SSPY (`https://sspy-up.gov.in/`, flagged stale), UP Jansunwai (`https://jansunwai.up.nic.in/`), Maharashtra Aaple Sarkar (`https://aaplesarkar.mahaonline.gov.in/`), Karnataka Seva Sindhu (`https://sevasindhu.karnataka.gov.in/`), Karnataka IPGRS (`https://ipgrs.karnataka.gov.in/`), Rajasthan RajSSP (`https://ssp.rajasthan.gov.in/`), Bihar SSPMIS (`https://www.sspmis.bihar.gov.in/`), Tamil Nadu e-Sevai (`https://www.tnesevai.tn.gov.in/`), Tamil Nadu CM Cell (`https://cmcell.tn.gov.in/`), Odisha SSEPD (`https://ssepd.gov.in/`), West Bengal Jai Bangla (`https://jaibangla.wb.gov.in/`), Kerala LSGD (`https://welfarepension.lsgkerala.gov.in/DBTPensionersSearch.aspx`), Delhi Social Welfare (`https://socialwelfare.delhi.gov.in/social/financial-assistance-schemes`), Delhi PGMS (`https://pgms.delhi.gov.in/`).

## Verification Commands
```bash
npx vitest run src/features/oldAgePensionResolution src/learn/LearnRoutes.test.jsx
npx eslint src/features/oldAgePensionResolution src/learn/routes/old-age-pension-life-certificate-payment-resolution.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/oldAgePensionResolution src/learn/routes/old-age-pension-life-certificate-payment-resolution.js
npm run build
```
