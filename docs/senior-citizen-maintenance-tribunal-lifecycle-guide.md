# Senior Citizen Maintenance Tribunal Case Lifecycle Guide (`#7292`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/senior-citizen-maintenance-tribunal-lifecycle-guide`
  - Registry file: [`src/learn/routes/senior-citizen-maintenance-tribunal-lifecycle-guide.js`](../src/learn/routes/senior-citizen-maintenance-tribunal-lifecycle-guide.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js', { eager: true })` — zero edits required to `src/App.jsx` or any shared registry.
  - Does not collide with the existing `/guides/senior-citizen-maintenance-tribunal` page.

## Module Structure
Under `src/features/seniorCitizenTribunalLifecycleGuide/`:
- `schema.js` — Strict calendar date validation (`YYYY-MM-DD`), source status enums, and intake/diary/admin validation rules.
- `privacy.js` — Automatic client-side redaction of Aadhaar, PAN, IFSC, phone numbers, email addresses, and long numeric IDs, plus `http:`/`https:` URL safety sanitization.
- `catalog.js` — Statutory provisions of the Maintenance and Welfare of Parents and Senior Citizens Act, 2007 (Act 56 of 2007), Legal Services Authorities Act, 1987 Section 12, Elderline 14567, state/UT rule profiles (Maharashtra, Delhi GNCTD, Karnataka, Tamil Nadu, Kerala, Uttar Pradesh, West Bengal, Rajasthan, Gujarat, plus transparent central fallback), 6 lifecycle stages, document checklist, accessible forms tips, and glossary.
- `engine.js` — Pure, testable logic for source freshness auditing (`>180 days` stale detection, conflicting/unavailable/missing metadata handling), jurisdiction-aware routing, indicative statutory window calculations (`90 + 30` days under Section 5(4), `60` days under Section 16(1)), checklist progress, privacy-safe JSON export, and administrator draft validation.
- `storage.js` — Offline-first `localStorage` persistence with pre-save PII redaction and safe in-memory fallback.
- `translations.js` — Plain-language bilingual UI strings (`en`, `hi`).
- `GuidePanels.jsx` — Accessible sub-panels for lifecycle stages, forms & representative support, document checklist & export, statutory window calculator & local diary, and official sources directory.
- `AdminMaintenancePanel.jsx` — Maintainer governance workflow showing freshness counts and validating local-only, PR-ready JSON source patches without mutating live data.
- `SeniorCitizenTribunalLifecycleGuide.jsx` — Main responsive, keyboard-accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
- `workspace.css` — Mobile-first stylesheet with `:focus-visible`, 44px minimum touch targets, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Limitations
1. **Independent informational platform:** Civic Help Setu is not affiliated with any central or state government department, Maintenance Tribunal, Appellate Tribunal, or Legal Services Authority. It never submits applications, offers legal advice, predicts outcomes, or shows live case status.
2. **No fabricated filing fees or unverified URLs:** Every state profile marks filing fees as *"Not verified in this dataset — confirm..."*. Where a state portal URL could not be reliably verified (e.g., Uttar Pradesh), `url` is left blank with `dataStatus: 'unavailable'` rather than guessed.
3. **Divergent High Court interpretations flagged transparently:**
   - **Section 16(1) appeals:** Bare Act text refers to *"any senior citizen or a parent"*. Divergent High Court rulings on whether children/relatives can appeal are marked `dataStatus: 'conflicting'` (`dataKind: 'illustrative_edge_case'`).
   - **Section 17 legal representation:** Bare Act restriction on advocates is flagged as `dataStatus: 'conflicting'` due to varying High Court interpretations across states.
4. **Central Act monetary cap:** Section 9(2) specifies ₹10,000/month. Proposed amendment bills are **not** assumed enacted — users are instructed to check the Official Gazette and applicable State Rules.
5. **Stale-source transparency demonstration:** Kerala (`src-kl-sjd`) carries `lastVerifiedDate: '2026-03-15'` to visibly demonstrate the `>180 days` stale warning relative to `2026-12-29`.
6. **Indicative timelines only:** The 90+30 day disposal calculator (counted from service of notice) and 60-day appeal calculator (counted from order date) do not account for public holidays, condonation of delay, or tribunal adjournments.
7. **Admin view is local-only:** The Administrator Maintenance tab validates JSON drafts locally inside the browser; it does not write to any backend or live catalog.

## Content-Update & Maintenance Process
1. Review official URLs, state rules, fee exemptions, and statutory amendments every **90–180 days**.
2. Use **Tab 7 (Admin Maintenance)** to audit freshness counts and validate a proposed source record as a PR-ready JSON snippet (automatically redacting accidental PII).
3. Update `OFFICIAL_SOURCES`, `STATE_PROFILES`, and `GUIDE_META.ruleVersion` / `lastReviewedDate` in `src/features/seniorCitizenTribunalLifecycleGuide/catalog.js` via Pull Request review.
4. If a link moves, conflicts, or goes offline, set `dataStatus` to `'stale'`, `'conflicting'`, `'expired'`, or `'unavailable'` instead of silently deleting caveats or guessing replacement URLs.
5. Re-run the verification commands below before merging.

## Official Sources Reviewed (`2026-12-29`)
- Maintenance and Welfare of Parents and Senior Citizens Act, 2007 (India Code): `https://www.indiacode.nic.in/`
- Ministry of Social Justice and Empowerment: `https://socialjustice.gov.in/`
- Department of Social Justice and Empowerment / Elderline 14567: `https://dosje.gov.in/`
- National Legal Services Authority (NALSA, Helpline 15100): `https://nalsa.gov.in/`
- State Departments: Maharashtra (`https://sjsa.maharashtra.gov.in/`), Delhi GNCTD (`https://socialwelfare.delhigovt.nic.in/`), Karnataka (`https://dwcd.karnataka.gov.in/`), Tamil Nadu (`https://www.tn.gov.in/`), Kerala (`https://sjd.kerala.gov.in/`, flagged stale), Rajasthan (`https://sje.rajasthan.gov.in/`), Gujarat (`https://sje.gujarat.gov.in/`), West Bengal (`https://wb.gov.in/`), Uttar Pradesh (left blank / `unavailable`).

## Verification Commands
```bash
npx vitest run src/features/seniorCitizenTribunalLifecycleGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/seniorCitizenTribunalLifecycleGuide src/learn/routes/senior-citizen-maintenance-tribunal-lifecycle-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/seniorCitizenTribunalLifecycleGuide src/learn/routes/senior-citizen-maintenance-tribunal-lifecycle-guide.js
npm run build
```
