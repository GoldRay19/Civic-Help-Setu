# Circular translation review

Open Public Notice Translation Review at `/public-notice-translation-review` and choose **Review circulars**. The existing notice ID proposal form remains separate. This panel handles selected English excerpts with independent Hindi and Marathi drafts. The two archived events are separate publications, each starting at registry version 1.

Civic Help Setu is an information and navigation aid only. It does not deliver or approve government services, make legal determinations, dispatch emergencies, or guarantee outcomes.

## Jurisdiction model and guided flow

The workflow supports four jurisdiction levels plus an unsure option so residents can confirm the correct issuing authority before acting:

- **Central government** — statutory boards, central ministries, and Gazette of India publications. Bundled CBSE circulars (`Acad-34/2025`, `Acad-46/2024`) are central and cover CBSE-affiliated schools only.
- **State or union territory** — state departments and State Gazette notifications; rules and official-language precedence vary by state.
- **District or subdivision** — Collectorate, District Magistrate, SDM, and district NIC (`.nic.in`) orders adapting rules to local windows.
- **Local body** — municipal corporations, municipalities, town panchayats, and gram panchayats covering specific wards or villages.

When a resident selects a jurisdiction level that differs from the opened notice, the panel displays a mismatch warning rather than implying coverage. Guided stage choices cover document preparation, line-by-line comparison, version/amendment verification, and safe escalation.

## Data flow and privacy minimization

- **Guided authority, stage, and document checklist:** kept strictly in React component memory. Never written to `localStorage`, `sessionStorage`, or sent to a server.
- **Personal note selections:** only predefined enum note labels are stored in tab-scoped `sessionStorage`, keyed by circular ID, registry version, and draft language. Clear the review before sharing a device.
- **Free-text / personal data:** there are no file uploads or inputs for Aadhaar, PAN, phone numbers, addresses, or case/receipt numbers.
- **Editorial draft download:** gated by the existing `civictranslationmemory.review` permission in both the interface and `reviewPacket()`. Downloading includes only allowlisted public notice metadata and predefined notes; it never modifies the public catalogue.
- **External links:** rendered only when online, validated as official HTTPS `.gov.in` or `.nic.in` URLs (without credentials or non-default ports), and opened with `rel="noopener noreferrer"`. Links for `unavailable` records are suppressed while keeping the plain URL visible for auditability.
- **Publication:** only reviewed repository pull requests update published records.

## Sources and editorial control

- [CBSE Acad-34/2025](https://cbseacademic.nic.in/web_material/Circulars/2025/34_Circular_2025.pdf) and [CBSE Acad-46/2024](https://cbseacademic.nic.in/web_material/Circulars/2024/46_Circular_2024.pdf) supply the audience, subject and workshop excerpts. Only the English source was checked. The glossary is editorial guidance. For example, the Hindi draft uses a word for camps where the glossary suggests workshops.
- Every record exposes its **authority**, **jurisdiction level**, **geography**, **official source URL**, **last-verified UTC timestamp**, **freshness rating**, **published rule version** (`ruleVersion`, distinct from the internal snapshot `version`), and **status explanation**.
- **Freshness thresholds:** `Recent` (0–30 days), `Review due` (31–90 days), `Outdated` (more than 90 days, adds `stale` flag), and `Unknown` (invalid or future timestamp, adds `stale` flag).
- **Statuses:** `verified`, `unverified`, `incomplete`, `unavailable`, `conflicting`, `superseded`, and `stale`. Any non-`verified` flag or clause-level warning blocks selecting **Meaning matches**.
- **Versioning:** append a new snapshot in `records.js` under the same ID with an incrementing positive integer `version`, monotonically non-decreasing `checked` UTC timestamp, and explicit change `reason`. Keep earlier snapshots intact so `compareVersions()` surfaces field-level diffs (`status`, `last-verified date`, `rule version`, `source URL`, `clause text or draft`). Use `ruleVersion` only for an official published identifier, never the snapshot number.
- **Adding another jurisdiction:** supply `jurisdictionLevel` (`central`, `state`, `district`, or `local`), `geography`, official HTTPS `.gov.in`/`.nic.in` URL, `authority`, and `ruleVersion` (if published). Each clause needs a unique key, English excerpt, and glossary term. Missing translations trigger an incomplete-translation warning.
- Glossary matching uses normalized whole words and compares ASCII numbers. Inflections and different numeral systems need human review.
- No server migrations or new dependencies. Change the storage prefix if note semantics change. Revert the feature commit to roll back.

## Correction reporting

Report discrepancies using the project's **Incorrect Information** issue template with only public metadata: circular ID, registry version, clause key, language, jurisdiction, official URL, and description of the mismatch. Omit personal information, receipts, and private notice scans.

Maintainers should compare the official PDF or gazette notice, check for later amendments with the issuing authority, obtain independent bilingual review, append a dated version in `records.js` with the rationale, and document the change in a reviewed pull request. Git supplies attribution and the change timeline.

## Verification

Run Vitest against `src/components/circularReview` and `src/pages/NoticeTranslationReviewPage.test.jsx`. Verify:

- Keyboard navigation: open with Enter, tab through jurisdiction, stage, checklist, language, official link, status guide, and notes.
- Jurisdiction variations: mismatch warning when selected level differs from notice level; `unsure` guidance explains how to verify authority.
- Data states: loading, empty, error, offline (link suppression and warning), `unavailable`, `conflicting`, `incomplete`, `superseded`, and `stale` (> 90 days).
- Privacy: guided selections leave no `localStorage`/`sessionStorage` entries; clearing removes saved note choices.
- Responsive & print preview: check narrow mobile and desktop widths, and verify print preview includes authority, geography, rule version, freshness, and source URL while excluding surrounding form data.
