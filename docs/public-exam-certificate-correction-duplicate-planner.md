# Public Examination Certificate Correction & Duplicate Issuance Planner (`#7498`)

## Route & Conflict-Free Registration
- **Route URL:** `/learn/public-exam-certificate-correction-duplicate-planner`
- **Auto-discovered route file:** [`src/learn/routes/public-exam-certificate-correction-duplicate-planner.js`](../src/learn/routes/public-exam-certificate-correction-duplicate-planner.js)
  - Discovered automatically by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`.
  - **Zero edits** were required to `src/App.jsx`, `package.json`, or any unrelated feature.
- **Related Civic Help Setu routes (cross-linked, not duplicated):**
  - `/learn/academic-transcript-duplicate-marksheet-request-guide`
  - `/learn/public-university-degree-verification-transcript-tracker`
  - `/learn/government-exam-photo-signature-defect-correction`
  - `/learn/government-school-transfer-certificate-checklist`
  - `/provenance`

## Governance, Provenance & Separation Boundaries
- **Informational-only invariant:** Every planning case and community report enforces `officiallyConfirmed === false`. `checkRolePermission(roleId, 'canIssueOfficialDecision')` always returns `allowed: false`.
- **Unverified community reports are strictly separated:** Stored in a separate `communityReports` collection with `isOfficial: false`, rendered in a dedicated dashed-border tab (`Community Reports (Unverified)`), and never merged into official checklists, authority chains, fees, or processing timelines.
- **No fabricated certainty:** Conflicting circulars (`src_cbse_correction_bye_laws`), superseded notices (`src_cbse_circular_legacy_2018`), stale sources (`src_upmsp_portal`), and incomplete rule schedules (`src_tn_dge_missing`) are explicitly flagged and block checklist readiness transitions.
- **Privacy-by-design:** Rejects credential/upload prompts, validates masked references (`PREFIX-BOARD-YYYY-XX`), auto-redacts Aadhaar/PAN/phone/email/DOB/roll-number patterns, uses allowlisted HTTPS official hosts only, and neutralizes CSV formula injection (CWE-1236).

## Module Layout
| File | Responsibility |
| --- | --- |
| `src/learn/routes/public-exam-certificate-correction-duplicate-planner.js` | Conflict-free auto-discovered route entry. |
| `src/features/publicExamCertificatePlanner/schema.js` | 8 workflow stages, transition matrix, 8 request types, 6 RBAC roles, ambiguity/freshness/uncertainty/community enums, and validators. |
| `src/features/publicExamCertificatePlanner/privacy.js` | HTTPS official-host allowlist, credential/upload blocker, PII detection & redaction, masked ref validator, prototype-pollution stripping, and CWE-1236 CSV neutralization. |
| `src/features/publicExamCertificatePlanner/catalog.js` | Official-source provenance catalog, 6 board/jurisdiction profiles with authority chains, request checklists, RACI matrix, related internal links, 4 fictional cases, and separate unverified community reports. |
| `src/features/publicExamCertificatePlanner/engine.js` | Freshness evaluator, jurisdiction override resolver, uncertainty derivation, readiness blockers, separation-of-duties ambiguity lifecycle, snapshot diff/restore, safe intake & community builders, filtering, metrics, and safe JSON/CSV exports. |
| `src/features/publicExamCertificatePlanner/storage.js` | Versioned browser `localStorage` (`chs.public_exam_certificate_planner.v1`) with strict schema re-validation, corrupt-payload recovery, and memory fallback. |
| `src/features/publicExamCertificatePlanner/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy. |
| `src/features/publicExamCertificatePlanner/PlannerPanels.jsx` | Accessible panels for Case Queue, Review & Authority, Sources & Config, Community Reports (Unverified), Versions & RACI, and New Draft (Privacy). |
| `src/features/publicExamCertificatePlanner/PublicExamCertificatePlanner.jsx` | Main workspace reusing `StandardPageHeader` and `AsyncStatePanel` with keyboard tablist navigation, simulated role switcher, offline banner, loading/error/retry states, compact print toggle, and safe exports. |
| `src/features/publicExamCertificatePlanner/workspace.css` | Responsive mobile-first CSS with high-contrast `:focus-visible`, `prefers-reduced-motion`, and `@media print`. |

## Manual Verification Steps
1. Run `npm run dev` and open `/learn/public-exam-certificate-correction-duplicate-planner`.
2. Confirm the **Informational Guidance** and **Privacy-by-Design** banners appear beneath the header and `Storage: localStorage` is displayed.
3. **Case Queue**: Filter by certainty state (`Missing or Incomplete Board Rules`) and verify `PEC-TNDG-2026-03` appears with an explicit warning badge.
4. **Review & Authority**:
   - Open `PEC-CBSE-2026-01`, switch Simulated Role to **Policy & Source Verifier**, and attempt to resolve the ambiguity hold raised by that same role — confirm the **Separation of duties** error appears.
   - Switch role to **Records & Compliance Reviewer** and resolve with an 8+ character note — confirm a new version entry is recorded.
5. **Sources & Config**: Confirm official links use HTTPS allowlisted domains with visible published/checked dates and freshness badges (`Current`, `Stale`, `Conflicting Guidance`, `Superseded Circular`, `Missing Official Source`). Test saving and reverting a local override as **Policy & Source Verifier**.
6. **Community Reports (Unverified)**: Confirm every item displays `UNVERIFIED — NOT OFFICIAL`, is visually separated from official sources, and auto-redacts PII on submission.
7. **Versions & RACI**: Verify immutable audit entries, snapshot diff comparison, non-destructive **Restore as new draft**, and RACI marking official board decision as external.
8. **New Draft (Privacy)**: Try entering a password/upload phrase (blocked) and a phone/roll number (auto-redacted preview & redacted on save).
9. **Accessibility & Resilience**: Navigate tabs using `ArrowLeft`/`ArrowRight`/`Home`/`End`, switch language to **हिन्दी**, toggle **Compact print**, test safe JSON/CSV downloads, and verify `/learn` lists the tool.
