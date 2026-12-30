# Emergency Help Desk Multilingual Interpretation Access Directory (`#8045`)

## Route & Architecture
- **Auto-discovered route:** `/learn/emergency-help-desk-multilingual-directory`
  - Registry file: [`src/learn/routes/emergency-help-desk-multilingual-directory.js`](../src/learn/routes/emergency-help-desk-multilingual-directory.js) (auto-loaded by `src/learn/LearnRoutes.jsx`, leaving `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` untouched).
- **Feature directory:** [`src/features/emergencyInterpretationDirectory/`](../src/features/emergencyInterpretationDirectory/)
  - `catalog.js` — Official government source links (`dataKind: 'official_reference'`), multilingual language index (English, Hindi, Bengali, Odia, Malayalam, Assamese, Tamil, Telugu, Marathi, Kannada, and Indian Sign Language / ISL) with native scripts and transliteration aliases, emergency control room/help desk entries with explicit `unconfirmed` interpretation flags, and clearly labeled `illustrative_demo` records for conflicting-contact, stale, incomplete, and unavailable-source scenarios.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` to strip HTML/control chars, mask phone/landline/toll-free numbers, emails/UPI handles, Aadhaar/PAN/UDID/ABHA IDs, OTPs, and notice/memo reference codes (`ERSS-`, `DEOC-`, `SEOC-`, `SDMA-`, `DDMA-`, `CORR-`, etc.), and strip URL query/fragment params.
  - `schema.js` — Strict calendar ISO date checks, official source validation, desk record validation (channel types, language overlap/codes, confirmation status, text-alternative URLs, conflicting contact variants), correction draft validation, and full dataset integrity verification.
  - `engine.js` — Pure transliteration/diacritic-tolerant language-first search (`normalizeSearchText`, `foldTransliteration`, `matchLanguageCodes`), freshness SLA evaluation (including stale linked-source propagation), conflicting-contact detector, direct text-alternative checker for voice channels, multi-facet filtering/sorting, plain-text low-bandwidth brief builder, and checksummed local correction packet generator (`submissionState: 'NOT_SUBMITTED_LOCAL_ONLY'`).
  - `storage.js` — Offline-first `localStorage` draft store with mandatory pre-save privacy redaction and safe in-memory fallback (SSR/private mode/quota errors).
  - `CorrectionWorkflow.jsx` — Accessible local-only correction workflow with live redaction preview, masked reference preview, inline `aria-invalid`/`aria-describedby` errors, and official escalation links (`pgportal.gov.in`).
  - `EmergencyInterpretationDirectory.jsx` — Responsive, keyboard-accessible, low-bandwidth directory reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), plus explicit stale-data and unavailable-source states.
  - `workspace.css` — Scoped `.eid-*` styles with light/dark CSS variables, `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, mobile layout, and `@media print`.

## Official Sources & Ownership
| Source | Owning Authority | Jurisdiction | URL | Last Verified |
| --- | --- | --- | --- | --- |
| ERSS 112 — Emergency Response Support System | Ministry of Home Affairs (MHA) & State/UT PSAPs | National (India) | `https://112.gov.in/` | 2026-12-30 |
| National Disaster Management Authority (NDMA) | NDMA, Government of India | National (India) | `https://ndma.gov.in/` | 2026-12-30 |
| SACHET — Common Alerting Protocol (CAP) Portal | NDMA / State Disaster Management Authorities | National (India) | `https://sachet.ndma.gov.in/` | 2026-12-30 |
| MHA Disaster Management Division (NDM India) | Ministry of Home Affairs | National (India) | `https://ndmindia.mha.gov.in/` | 2026-12-30 |
| National Disaster Response Force (NDRF) | NDRF, MHA | National (India) | `https://ndrf.gov.in/` | 2026-12-30 |
| ISLRTC | DEPwD, Ministry of Social Justice & Empowerment | National (India) | `https://islrtc.nic.in/` | 2026-12-30 |
| DEPwD — Harmonised Accessibility Guidelines (2021) | DEPwD, Ministry of Social Justice & Empowerment | National (India) | `https://depwd.gov.in/en/document/harmonised-guidelines-standards-for-universal-accessibility-in-india-2021/` | 2026-12-30 |
| Tele MANAS (14416) | Ministry of Health & Family Welfare (MoHFW) | National (India) | `https://telemanas.mohfw.gov.in/` | 2026-12-30 |
| Ministry of Women & Child Development (181 / 1098) | MWCD, Government of India | National (India) | `https://wcd.gov.in/` | 2026-12-30 |
| Odisha SDMA (OSDMA) — Emergency Contacts | Odisha SDMA | State — Odisha | `https://www.osdma.org/emergency-contacts/` | 2026-12-30 |
| Kerala SDMA (KSDMA) | Kerala SDMA | State — Kerala | `https://sdma.kerala.gov.in/` | 2026-12-30 |
| Assam SDMA (ASDMA) | Assam SDMA | State — Assam | `https://asdma.assam.gov.in/` | 2026-12-30 |
| CPGRAMS Public Grievance Portal | DARPG, Government of India | National (India) | `https://pgportal.gov.in/` | 2026-12-30 |
| National Portal of India — States & UTs | National Informatics Centre (NIC) | National (India) | `https://www.india.gov.in/official-website-states-and-union-territories` | 2026-12-30 |
| Archived Emergency Communication Bulletin (stale demo) | Illustrative sample | National (India) | `https://ndma.gov.in/` | 2026-03-10 |

## Source Ownership, Update Process & Freshness SLAs
- **Ownership:** Civic Help Setu does **not** operate emergency control rooms or employ interpreters. Primary factual authority stays with MHA/ERSS, NDMA/SACHET, DEPwD, DARPG, central ministries, and the respective State/District Disaster Management Authorities (SDMA / DEOC).
- **Review windows:**
  - Help desk / control room operational entries: aging after **14 days**, stale after **30 days**.
  - Statutory/policy reference portals: aging after half SLA, stale after **30–180 days** (`freshnessSlaDays`, with a 90-day review target for national frameworks).
- **Update process:**
  1. Reviewers or local officials prepare a privacy-redacted correction draft in the **Correction Workflow** tab (stored locally only as `NOT_SUBMITTED_LOCAL_ONLY`).
  2. Maintainers verify the cited official government circular URL (never relying on unverified social posts or private numbers) before updating `lastVerifiedAt`.
  3. Conflicting notices remain side-by-side under `status: 'conflicting'` with `contactVariants` and dates until reconciled by an official notice.
  4. Unconfirmed interpreter staffing, dialect coverage, or ISL video relay stays marked `interpretationStatus: 'unconfirmed'` (or `not_published`) with affected languages in `unconfirmedLanguages`.
  5. PR updates `catalog.js`, advances `lastVerifiedAt` only for re-checked entries, and passes schema/privacy/UI/SSR tests plus lint and build checks.

## Limitations & Privacy Safeguards
- **No invented coverage:** Per-language live interpreter staffing for national/state short codes (`112`, `14416`, `181`, `1098`, `1070`, `1077`) is explicitly marked `unconfirmed` or `not_published` where the cited portal does not publish a verified roster or shift SLA.
- **ISLRTC scope:** Listed strictly as a statutory ISL reference/training body — not a 24×7 emergency dispatch desk.
- **No dispatch or live APIs:** Does not dispatch emergency calls, SMS, or rescue requests, and does not query live government control-room APIs.
- **No server submission:** Correction drafts stay strictly in browser `localStorage` (with in-memory fallback) after automatic redaction (`submissionState: 'NOT_SUBMITTED_LOCAL_ONLY'`). No caller names, personal phone numbers, Aadhaar/PAN/UDID/ABHA IDs, medical details, or live emergency reports should be entered.
- **Illustrative records:** Conflicting-contact, stale, incomplete, and unavailable-source records carry `dataKind: 'illustrative_demo'` and contain zero invented private numbers.
- **Transliteration & low-bandwidth design:** Folding covers common Romanized spellings and native scripts for the 11 listed languages (less common dialects may still need manual English/ISO selection), with a pure HTML/CSS/text UI and no external fonts, background images, or heavy animations.

## Verification Commands
```bash
npx vitest run src/features/emergencyInterpretationDirectory src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyInterpretationDirectory src/learn/routes/emergency-help-desk-multilingual-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyInterpretationDirectory src/learn/routes/emergency-help-desk-multilingual-directory.js
npm run build