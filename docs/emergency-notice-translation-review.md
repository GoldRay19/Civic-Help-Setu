# Emergency Notice Translation & Plain-Language Review Workspace (#8050)

## Route

- **Auto-discovered Learn route:** `/learn/emergency-notice-translation-review`
- **Route descriptor:** `src/learn/routes/emergency-notice-translation-review.js`
- **Feature directory:** `src/features/emergencyNoticeTranslationReview/`

The feature integrates with `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js', { eager: true })` so shared files (`App.jsx`, global navigation menus, `package.json`) remain untouched and conflict-free.

## Purpose & Safeguards

This workspace supports translating official emergency advisories into plain language across **Plain English**, **Hindi**, **Marathi**, **Tamil**, **Bengali**, and **Odia** while preserving:

1. **Issuing authority**
2. **Affected area**
3. **Issue time**
4. **Expiry time**
5. **Critical safety warnings** (negations, peak-hour windows, hazard cues)

Mandatory guardrails:

- **Original-notice precedence:** A non-dismissible banner states that the officially published advisory always prevails over any translation or plain-language summary.
- **Machine drafts require human review:** Translations tagged `machine_draft` display a prominent warning badge and cannot transition to `approved_for_sharing`.
- **Omitted-warning detection:** `detectOmittedWarnings()` flags missing language-specific safety cues and numeric/time-window tokens (e.g., `12:00`, `15:00`, parked-vehicle warnings, downed power-line warnings).
- **Stale translation & revised source tracking:** Translations created against an older `sourceRevision` are flagged `stale_source_revised`, displaying a sentence-level diff between the previous and current source notice and blocking approval until re-reviewed and re-synced.
- **State coverage:** Includes `loading`, `empty`, `stale-data`, `error` (with bounded retry), and `unavailable-source` states using `src/components/common/AsyncStatePanel.jsx`.
- **Privacy & link safety:** No file uploads, no account required, zero `localStorage` writes before explicit consent, automatic PII redaction (Aadhaar-like numbers, PAN, email, phone, UPI, OTP/tokens, bank/IFSC, labeled personal names), strict HTTPS `.gov.in` official host allowlist, and CWE-1236 CSV formula neutralization.

## Source Ownership & Update Process

| Source ID | Authority | Jurisdiction | Official URL |
| --- | --- | --- | --- |
| `imd-mausam` | India Meteorological Department (IMD) | Central — National Weather Bulletins | `https://mausam.imd.gov.in/` |
| `ndma-portal` | National Disaster Management Authority (NDMA) | Central — National Disaster Guidance | `https://ndma.gov.in/` |
| `cwc-alerts` | Central Water Commission (CWC) | Central — River Basin Flood Advisories | `https://cwc.gov.in/alerts` |
| `incois-ocean` | INCOIS | Central — Coastal & Ocean Advisories | `https://incois.gov.in/` |
| `asdma-assam` | Assam SDMA (ASDMA) | State — Assam (snapshot unavailable) | `https://asdma.assam.gov.in/` |
| `ndrf-portal` | National Disaster Response Force (NDRF) | Central — Response Safety Guidance | `https://ndrf.gov.in/` |

### Update workflow

1. Verify advisory updates directly on the issuing authority's official `.gov.in` portal.
2. Confirm domain ownership before adding any new host to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js`.
3. Update `OFFICIAL_SOURCES` in `catalog.js` with exact `lastVerifiedDate`, `jurisdiction`, and `declaredStatus`.
4. Bump `sourceRevision` (preserving `previousSourceText` and `sourceRevisionNote`) when an official advisory changes so existing translations are marked stale for human re-review.
5. Run unit tests, ESLint, security lint, and production build before opening a pull request.

## Limitations

- All sample advisories in `catalog.js` are **illustrative demonstration fixtures**, not live official alerts.
- No live IMD, NDMA, CWC, INCOIS, or state SDMA API feeds are connected.
- Automated omitted-warning checks are cue-based and assist human reviewers; they do **not** guarantee semantic or legal equivalence across languages.
- This workspace intentionally avoids inventing local helpline numbers, shelter capacities, or response timelines.
