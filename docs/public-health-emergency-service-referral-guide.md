# Public Health Emergency Essential Service Referral Guide (`#8055`)

## Route & Isolated Architecture
- **Auto-discovered route:** `/learn/public-health-emergency-service-referral-guide`
  - Registry file: [`src/learn/routes/public-health-emergency-service-referral-guide.js`](../src/learn/routes/public-health-emergency-service-referral-guide.js) (auto-loaded by `src/learn/LearnRoutes.jsx` and listed automatically on `/learn`, keeping shared files like `src/App.jsx` and `src/components/Navbar.jsx` untouched).
- **Feature directory:** [`src/features/publicHealthEmergencyReferralGuide/`](../src/features/publicHealthEmergencyReferralGuide/)
  - `catalog.js` — Official Government of India and State Government portal references, verified national statutory offline helplines, state/district scope profiles (`Kerala`, `Tamil Nadu`, `Odisha`), four support categories (`government_info`, `essential_supply`, `public_facility`, `social_welfare`), advisory change chain (`v1` archived → `v2` current), and plain-language glossary.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` for URL stripping, `tel:` validation, automatic PII/ID redaction, and non-storing health-data entry warnings.
  - `engine.js` — Pure freshness SLA logic (`14` days active advisories, `90` days statutory references, stale linked-source propagation), unavailable-source detection, state/district jurisdiction-mismatch checks, advisory change-log generation, low-bandwidth plain-text offline contact sheet builder, and local-only outdated-notice validation.
  - `PublicHealthEmergencyReferralGuide.jsx` — Responsive, low-bandwidth, keyboard-accessible UI reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Scoped `.pherg-*` stylesheet with light/dark theme variables, `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, mobile layout, and `@media print`.

## Source Ownership & Official References
| Source | Owner | Jurisdiction | Official URL | Last Verified |
| --- | --- | --- | --- | --- |
| MoHFW | Government of India — MoHFW | National | `https://mohfw.gov.in/` | 2026-12-30 |
| NCDC | MoHFW — NCDC | National | `https://ncdc.mohfw.gov.in/` | 2026-12-30 |
| IHIP / IDSP | MoHFW — IDSP | National | `https://ihip.mohfw.gov.in/` | 2026-12-30 |
| SACHET | National Disaster Management Authority (NDMA) | National | `https://sachet.ndma.gov.in/` | 2026-12-30 |
| PIB | Ministry of Information & Broadcasting | National | `https://pib.gov.in/` | 2026-12-30 |
| NFSA | Dept. of Food & Public Distribution | National | `https://nfsa.gov.in/` | 2026-12-30 |
| Ayushman Bharat PM-JAY | National Health Authority (NHA) | National (state adoption varies) | `https://pmjay.gov.in/` | 2026-12-30 |
| Tele-MANAS | MoHFW — Government of India | National | `https://telemanas.mohfw.gov.in/` | 2026-12-30 |
| DHS Kerala | Government of Kerala | State — Kerala | `https://dhs.kerala.gov.in/` | 2026-12-30 |
| TN Health & Family Welfare | Government of Tamil Nadu | State — Tamil Nadu | `https://tnhealth.tn.gov.in/` | 2026-12-30 |
| Odisha Health & Family Welfare | Government of Odisha | State — Odisha | `https://health.odisha.gov.in/` | 2026-12-30 |

## Update & Review Process
1. Re-verify each official URL directly in a browser before updating `lastVerifiedDate` in `catalog.js`.
2. When an official advisory changes, **do not overwrite** the older notice in place without audit history: mark the prior record `noticeStatus: 'archived'`, set `supersededById` and `archivedDate`, add the new record with `supersedesId` and incremented `advisoryVersion`, and describe the change in `changeSummary`.
3. Keep active advisory verification within **14 days** and statutory portal references within **90 days**. Records older than the SLA automatically show a stale-verification warning.
4. Keep unavailable or disconnected district feeds explicitly marked `availability: 'unavailable'` so the UI displays fallback links instead of guessing data.
5. Re-run the verification commands below after any content update.

## Privacy, Non-Diagnosis & Known Limitations
- **Not medical advice:** Never diagnoses users, triages symptoms, or recommends treatment.
- **Zero symptom or test-result collection:** Search inputs and local outdated-notice checks warn users against entering clinical information, and the local-only form rejects inputs containing symptom/test-result terms while redacting phone numbers, emails, Aadhaar/PAN, OTPs, and health card IDs.
- **No backend submission:** Prepared outdated-notice reminders remain local on screen (`NOT_SUBMITTED_LOCAL_ONLY`) and are never transmitted to Civic Help Setu or government servers.
- **No invented local details:** District control room numbers, facility bed counts, medicine/ration stocks, and turnaround timelines are intentionally excluded. Always confirm local availability on the official state portal or directly with the district office.
- **Demo lifecycle records:** Two entries (`rec-mohfw-info-v1`, `rec-odisha-supply-unavailable`, plus stale-date demo `rec-odisha-facility-stale`) are explicitly labeled `illustrative_notice_state` so stale, archived, and unavailable-source UX states remain testable without fabricating live notices.

## Verification Commands
```bash
npx vitest run src/features/publicHealthEmergencyReferralGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicHealthEmergencyReferralGuide src/learn/routes/public-health-emergency-service-referral-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicHealthEmergencyReferralGuide src/learn/routes/public-health-emergency-service-referral-guide.js
npm run build
```
