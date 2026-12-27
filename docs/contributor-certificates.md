# Rank-Based Contributor Certificates and Verification (#6556)

## Overview
Civic Help Setu issues verifiable, rank-based contributor certificates tied to each contributor's public GitHub identity and verified contribution record.

> **Important Scope Notice:** Certificates recognize verified open-source contributions to Civic Help Setu. They are community project recognitions and are **not** government-accredited qualifications, academic degrees, or employment certifications.

---

## Rank Tiers & Thresholds

Certificate tiers map directly to the existing multi-signal ranking engine (`src/services/contributorRankingService.js`).

> **Note for Maintainers:** Threshold values and tier labels below are documented defaults flagged `pending_maintainer_finalization`. Review and confirm them prior to each formal issuance cycle.

| Certificate Tier | Score Range | Minimum Verified Merged PRs | Ranking Engine Mapping | Summary |
| :--- | :--- | :--- | :--- | :--- |
| **Contributor** | 1 – 74 pts | 1 merged PR **or** 1 approved participation signal | `INITIATE` / `APPRENTICE` | First verified merged PR or maintainer-approved contribution signal. |
| **Active Contributor** | 75 – 149 pts | 2 merged PRs | `BUILDER` | Multiple verified merged pull requests with quality/review signals. |
| **Core Contributor** | 150 – 299 pts | 4 merged PRs | `CORE_STEWARD` | Consistent delivery of verified features, reviews, tests, and stewardship. |
| **Outstanding Contributor** | 300+ pts | 6 merged PRs | `FELLOW` | Sustained, high-impact contributions shaping architecture and community growth. |

### Qualifying Signal Weights & Anti-Gaming Caps
Inherited from `SCORING_WEIGHTS` in `src/services/contributorRankingService.js`:
- Merged Feature PR: **+25 pts**
- Merged Bugfix PR: **+18 pts**
- Merged Documentation PR: **+10 pts** (capped at 50 pts)
- Constructive Code Review: **+8 pts** (capped at 80 pts)
- Test Suite Contribution: **+15 pts**
- Valid Issue Triage: **+5 pts** (capped at 30 pts)
- Spam / Invalid PR Penalty: **-30 pts** (total floored at 0)

Raw commit count **alone** never qualifies a contributor for a certificate.

---

## Privacy, Fairness & Trust Guarantees
- **GitHub Username Default:** Public certificates display `@<githubUsername>` by default.
- **Explicit Consent for Names:** Custom or legal names are never inferred and are only published when a contributor explicitly opts in with `consentToPublishName: true`.
- **No Private Data:** Email addresses, commit emails, private activity, phone numbers, and internal review notes are stripped from public certificates, verification responses, PDFs, and exported ledgers.
- **Bot Exclusion:** Automated accounts (`[bot]`, `dependabot`, `renovate`, `github-actions`, `allcontributors`) are excluded.
- **Pagination Completeness:** `fetchAllContributorsPaginated()` and `fetchAllMergedPullRequests()` follow GitHub `Link: <...>; rel="next"` headers across all pages (`per_page=100`), deduplicate records, and explicitly report `incomplete: true` if a rate limit interrupts collection so no contributor is silently skipped.

---

## Certificate Lifecycle & Auditable Status
Every certificate has a unique ID formatted as `CHS-CERT-YYYY-XXXXXXXX`, an issue date, a SHA-256 integrity digest over immutable fields, and an audit log:

1. **Preview (`DRAFT`):** `createCertificatePreview()` lets maintainers and contributors review rank, wording, and privacy choices before publishing.
2. **Issuance (`VALID`):** `issueCertificate()` prevents duplicate active certificates for the same `(githubUsername, cycleId)`.
3. **Correction / Re-issuance (`SUPERSEDED`):** `reissueCertificate()` **never silently edits** an issued certificate. It marks the original `SUPERSEDED` with a `supersededBy` link and audit entry, and issues a brand-new unique ID linked via `supersedes`.
4. **Revocation (`REVOKED`):** `revokeCertificate()` records a public revocation reason, actor, and timestamp as an immutable tombstone.
5. **Verification:** `/verify-certificate/:certificateId` strictly distinguishes `VALID`, `REVOKED`, `SUPERSEDED`, and `UNKNOWN`, returning only approved public metadata.

---

## Manual Review & Dispute Path
Contributors who believe a merged pull request, review, or approved participation signal was missed may submit a manual review request from `/contributor-certificates` (Disputes & Manual Review tab) using only their public GitHub username and public `https://github.com/...` links.

---

## Routes & Modules
- `/contributor-certificates` (alias `/certificates`): Preview, Rank Thresholds, Verification Lookup, and Disputes
- `/verify-certificate` & `/verify-certificate/:certificateId`: Public verification page with print-ready PDF download & browser printing
- `src/services/githubContributorsService.js`: Paginated GitHub contributors & merged PR fetchers
- `src/services/contributorCertificateService.js`: Eligibility, ID generation, privacy sanitizer, lifecycle registry, dispute tracking, ledger export
- `src/services/contributorCertificatePdf.js`: Dependency-free print-ready A4 landscape PDF 1.4 generator with vector QR code
- `src/components/certificates/ContributorCertificateCard.jsx`: Responsive, accessible, print-ready web certificate component

## Verification Commands
```bash
npx vitest run src/services/contributorCertificateService.test.js src/services/contributorCertificatePdf.test.js src/pages/ContributorCertificates.test.jsx
npm run lint:security
npm run build
```
