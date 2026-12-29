# Higher Education Fee Refund & Institutional Grievance Pathway (`#7497`)

## Route & Conflict-Free Registration
- **Route URL:** `/learn/higher-education-fee-refund-grievance-pathway`
- **Auto-discovered route file:** [`src/learn/routes/higher-education-fee-refund-grievance-pathway.js`](../src/learn/routes/higher-education-fee-refund-grievance-pathway.js)
  - Discovered automatically by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`.
  - **Zero edits** were required to `src/App.jsx`, `package.json`, `Navbar.jsx`, or any unrelated feature.
- **Related Civic Help Setu routes (cross-linked, not duplicated):**
  - `/university-grievance-ombudsperson`
  - `/guides/student-exam-fee-refund`
  - `/learn/competitive-exam-fee-payment-failure-duplicate-refund`
  - `/provenance`

## Governance, Provenance & Separation Boundaries
- **Informational-only invariant:** Every local planning case and community report enforces `officiallyConfirmed === false`. `checkRolePermission(roleId, 'canIssueOfficialDecision')` always returns `allowed: false`.
- **Unverified community reports are strictly separated:** Stored in a separate `communityReports` collection with `isOfficial: false` and `verificationStatus: 'unverified_community_report'`, rendered inside a dedicated dashed-border tab (`Community Reports (Unverified)`), and never merged into official sources, refund slabs, authority chains, or checklists.
- **No fabricated certainty:** Conflicting regulator circulars (`src_aicte_aph_refund`), superseded circulars (`src_ugc_legacy_2018`), stale state sources (`src_mh_cet_fra`, `src_mh_mahadbt`), and missing session schedules (`src_tn_dote_missing`) are explicitly flagged and block premature `escalation_ready` transitions.
- **Privacy-by-design:** Allowlists HTTPS official hosts only, blocks passwords/OTPs/card secrets/document-upload prompts, validates masked references (`PREFIX-CODE-YYYY-NN`), auto-redacts common PII (Aadhaar, PAN, phone, email, IFSC, bank ref, enrollment/roll number, DOB), strips prototype-pollution keys on JSON parse, and neutralizes CSV formula injection (CWE-1236).

## Module Layout
| File | Responsibility |
| --- | --- |
| `src/learn/routes/higher-education-fee-refund-grievance-pathway.js` | Auto-discovered route definition for `/learn/higher-education-fee-refund-grievance-pathway`. |
| `src/features/higherEduFeeRefundPathway/schema.js` | 8 workflow stages, transition matrix, 8 issue types, 6 simulated RBAC roles, freshness/certainty/review enums, and validators. |
| `src/features/higherEduFeeRefundPathway/privacy.js` | Official HTTPS host allowlist, secret/upload blocker, PII redaction, masked-ref validator, prototype-pollution stripping, and CWE-1236 CSV neutralization. |
| `src/features/higherEduFeeRefundPathway/catalog.js` | Official source provenance catalog, 6 regulator/state jurisdiction profiles with authority chains, issue checklists, RACI matrix, cross-links, 4 illustrative demo cases, and separate unverified community reports. |
| `src/features/higherEduFeeRefundPathway/engine.js` | Freshness evaluator, jurisdiction override resolver, certainty derivation, informational refund-window slab estimator, readiness blockers, separation-of-duties ambiguity hold lifecycle, snapshot diff/restore, safe intake/community builders, filters, metrics, and JSON/CSV exports. |
| `src/features/higherEduFeeRefundPathway/storage.js` | Versioned browser `localStorage` (`chs.higher_edu_fee_refund_pathway.v1`) with strict schema validation, corrupt-payload recovery, and memory fallback. |
| `src/features/higherEduFeeRefundPathway/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy. |
| `src/features/higherEduFeeRefundPathway/PathwayPanels.jsx` | Accessible panels for Case Queue, Pathway & Review, Sources & Config, Community Reports (Unverified), Versions & RACI, and New Draft (Privacy). |
| `src/features/higherEduFeeRefundPathway/HigherEduFeeRefundPathway.jsx` | Main workspace reusing `StandardPageHeader` and `LoadingState`/`ErrorState` with keyboard tablist navigation, simulated role switcher, offline banner, compact print toggle, and safe exports. |
| `src/features/higherEduFeeRefundPathway/workspace.css` | Responsive mobile-first styles with high-contrast `:focus-visible`, `prefers-reduced-motion`, and `@media print`. |

## Manual Verification Steps
1. Run `npm run dev` and open `/learn/higher-education-fee-refund-grievance-pathway`.
2. Confirm the **Informational Guidance Only** and **Privacy-by-Design** banners appear beneath the header alongside `Storage: localStorage`.
3. **Case Queue**: Filter by certainty state **Missing or Incomplete Official Rules** and verify `HFR-TND-2026-03` appears with an explicit warning badge.
4. **Pathway & Review**:
   - Open `HFR-AIC-2026-02`, switch **Simulated Role** to **Policy & Source Verifier**, enter an 8+ character resolution note, and click **Resolve ambiguity hold** — verify the **Separation of duties violation** alert appears.
   - Switch to **Grievance Compliance Reviewer** and resolve the hold — verify the success banner and new version entry.
   - Adjust dates in the **Illustrative refund-window estimator** and confirm output always states unconfirmed / illustrative only.
5. **Sources & Config**: Confirm every external link uses an allowlisted HTTPS domain and freshness/review badges appear for `Current`, `Stale`, `Conflicting Guidance`, `Superseded Circular`, and `Missing Official Source`. Test saving and reverting a local jurisdiction override as **Policy & Source Verifier**.
6. **Community Reports (Unverified)**: Confirm every item carries `UNVERIFIED — NOT OFFICIAL`, lives inside a dashed-border panel separated from official guidance, and auto-redacts PII on submission.
7. **Versions & RACI**: Verify immutable audit trail entries, snapshot diff summary, non-destructive **Restore as new draft**, and external-only official decision row in the RACI matrix.
8. **New Draft (Privacy)**: Confirm secret/upload phrases (e.g., `OTP`) are blocked and PII (e.g., email/phone) is auto-redacted both in preview and saved state.
9. **Accessibility & Resilience**: Navigate tabs with `ArrowLeft`/`ArrowRight`/`Home`/`End`, switch to **हिन्दी**, toggle **Compact print**, download safe JSON/CSV exports, and confirm `/learn` lists the tool.
