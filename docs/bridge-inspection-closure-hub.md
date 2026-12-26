# Bridge Inspection Closure Notice & Alternative Crossing Information Hub (#6229)

Route: `/learn/bridge-inspection-closure-hub`  
Route registry file: `src/learn/routes/bridge-inspection-closure-hub.js` (auto-discovered by `src/learn/LearnRoutes.jsx`)

## Purpose

Provide a plain-language, accessible public information hub for bridge inspection notices, vehicle-mode traffic restrictions, authority-approved alternative crossings, walking/mobility-aid guidance, conflict alerts, and timestamped notice histories.

## Data Provenance & Illustrative Sample Policy

- All bundled sample records in `src/features/bridgeInspectionClosureHub/catalog.js` are explicitly marked `isIllustrativeSample: true` and surfaced in the UI with a prominent demonstration banner.
- Every record requires explicit provenance metadata:
  - `jurisdiction`
  - `issuingAuthority` and `roadAuthorities` (supports multi-agency corridors)
  - `officialNoticeRef`
  - `officialSourceUrl` (validated HTTPS only; unavailable records render an explicit `source_unavailable` state instead of inventing a URL)
  - `publicationDate`, `effectiveFrom`, `effectiveTo` (nullable for open-ended orders), and `lastVerifiedDate`
- Top-level portal links reference only verified public portals already maintained in Civic Help Setu (`https://112.gov.in/`, `https://morth.nic.in/`, `https://nhai.gov.in/`).
- No local phone numbers, deep-link PDF URLs, legal outcomes, or official status claims are fabricated.

## Structural Safety & Privacy Redaction Policy

Implemented in `src/features/bridgeInspectionClosureHub/privacy.js`:

- Public notice text and user-entered local editorial notes automatically redact:
  - **Personal information**: Aadhaar-like 12-digit numbers, PAN strings, email addresses, mobile numbers, and vehicle registration numbers.
  - **Sensitive structural vulnerability details**: crack/spalling measurements and coordinates, tendon/cable/bearing failure descriptions, internal NDT defect IDs, collapse/failure load thresholds, element-level defect descriptions, and security/barricade bypass details.
- Local editorial review flags are saved only in browser `localStorage` under `civic_help_setu.bridge_closure_editorial_flags.v1` and are never transmitted to any government office or remote server.

## Approved Detour Rule

- Only detours with `approvalStatus === 'approved_by_authority'`, a responsible `publishedBy` agency, and route summary text appear in the **Authority-approved alternative crossings** section.
- Informal or unpublished routes (`approvalStatus === 'not_published'`) are filtered out and replaced with an explicit "No authority-published detour available" warning.
- Previously approved detours replaced by an amended notice remain clearly separated under **Previous (superseded) detour routes** labeled **Superseded — do not use**.

## Editorial Review Responsibilities & Conflict Resolution

1. **Automatic conflict detection** (`detectNoticeConflicts` in `bridgeEngine.js`) compares notices on the same `bridgeId` with overlapping effective periods and no explicit `supersedesNoticeId` link. It flags:
   - Status contradictions (e.g., `active` / `phased` / `extended` vs `reopened` / `cancelled`)
   - Vehicle-mode contradictions (e.g., `allowed` vs `prohibited`)
   - Multi-agency detour mismatches
2. **When a conflict appears**:
   - Editors must verify the latest gazette/portal order directly from each involved agency (highway authority, PWD, municipal bridge cell, traffic police).
   - Confirm which notice formally supersedes the other, then record `supersedesNoticeId`, update the superseded notice to `status: 'superseded'`, and append a timestamped entry to `history[]`.
3. **Staleness monitoring**:
   - Default threshold: `14` days (`DEFAULT_STALE_AFTER_DAYS`) relative to the reference date.
   - Re-verify active, phased, extended, and amended notices on a weekly cadence during active closures; mark terminal records (`reopened`, `cancelled`, `superseded`) appropriately so they remain searchable in notice history without cluttering active warnings.

## Maintenance & Verification

Run the focused test suite and repository checks after updating notices or translations:

```bash
npx vitest run src/features/bridgeInspectionClosureHub src/learn/LearnRoutes.test.jsx
npm run lint:security
npx eslint src/features/bridgeInspectionClosureHub src/learn/routes/bridge-inspection-closure-hub.js
npm run build
```

## Updating Sources Checklist

- Confirm official HTTPS URL returns HTTP 200 and points to the issuing agency's notice or official portal.
- Do not paste raw structural inspection defect tables, photos, or engineering coordinates.
- Record `publicationDate`, `effectiveFrom`, `effectiveTo` (or `null`), and today's ISO date in `lastVerifiedDate`.
- Leave any unconfirmed vehicle mode or accessibility item as `not_specified` / `Not confirmed in notice`.
- Add a new timestamped entry to `history[]` instead of overwriting prior milestones.
- Verify narrow-screen layout, keyboard navigation, schematic map `aria-live` readout, and print preview before merging.
