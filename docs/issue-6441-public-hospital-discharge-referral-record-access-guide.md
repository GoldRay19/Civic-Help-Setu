# Public Hospital Patient Discharge Summary, Referral & Record Access Guide (`#6441`)

- **Issue:** `#6441` — `[NSOC26][level3][feature] Public Hospital Patient Discharge Summary, Referral and Record Access Guide`
- **Route:** `/learn/public-hospital-discharge-referral-record-access-guide` (auto-discovered via [`src/learn/routes/public-hospital-discharge-referral-record-access-guide.js`](../src/learn/routes/public-hospital-discharge-referral-record-access-guide.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `Admin.jsx`, or `api/[...path].js`)
- **Feature Module:** [`src/features/publicHospitalDischargeRecordAccess/`](../src/features/publicHospitalDischargeRecordAccess/)
- **Schema Version:** `1.0.0` (forward migration from `0.9.0` without inventing missing URLs, dates, or statuses)

## Scope & Out-of-Scope Guarantees

This patient-facing guide helps citizens navigate **4 public hospital record workflows** without collecting clinical records:

1. **Discharge Summaries** (ward handover at release and MRD duplicates post-discharge, plus death-summary context)
2. **Investigation Reports** (lab/pathology/microbiology/radiology written reports vs. films/CDs and official ORS portal access for participating hospitals)
3. **Referral & Transfer Notes** (active clinical handover vs. retrospective MRD copies between sending and receiving hospitals)
4. **Correction of Demographic Errors** (clerical addendum/erratum preserving the original audit trail vs. clinical opinions requiring medical review, plus ABHA/UIDAI sync context)

**Explicit out-of-scope boundaries:**
- **Not a government portal / no application submission:** Does not submit record requests, file grievances, or fetch live hospital statuses.
- **No clinical record collection:** Never asks for or accepts diagnoses, lab values, prescriptions, or document/image uploads. Detected clinical text and personal identifiers are masked before local save or export.
- **No legal/eligibility verification:** Requester roles (`patient_self`, `minor_parent_guardian`, `authorized_representative`, `deceased_next_of_kin`) always carry `assumesAuthority: false`. Grievance links note jurisdiction/scope caveats without certifying RTI, NMC, NHRC, or Consumer Helpline eligibility.
- **Not for emergency medical decisions:** Prominent emergency disclaimer redirects urgent care needs to emergency services or treating clinical staff.

## Relation to Existing Routes (Untouched)

Existing routes remain unchanged and are cross-linked in the guide footer:
- `/learn/public-hospital-medical-record-guide` — earlier copy-request checklist and delay tracker.
- `/learn/discharge-continuity-simulator` — fictional post-discharge logistics simulator.
- `/learn/government-hospital-patient-referral-transfer` — referral/transfer preparation helper.
- `/learn/ayushman-bharat-health-card-name-correction` — ABHA/health-card name correction workflow.

## Official Government & Statutory Sources Referenced

All live source entries use verified HTTPS `.gov.in`, `.nic.in`, or allowlisted `nmc.org.in` URLs with visible jurisdiction, scope caveats, and last-verified dates:

| Authority | Jurisdiction | Portal URL | Last Verified |
| --- | --- | --- | --- |
| National Medical Commission (IMC Ethics Reg. 1.3.1, 1.3.2 & 7.2) | India (national professional regulation) | `https://www.nmc.org.in/rules-regulations/code-of-medical-ethics-regulations-2002/` | `2026-12-29` |
| NMC 2023 Abeyance Notification | India (national professional regulation) | `https://www.nmc.org.in/ActivitiWebClient/open/getDocument?path=%2FDocuments%2FPublic%2FPortal%2FLatestNews%2F248297.pdf` | `2026-12-29` |
| MoHFW Charter of Patients’ Rights & Responsibilities | India (charter; state adoption varies) | `https://clinicalestablishments.mohfw.gov.in/sites/default/files/2023-06/3181.pdf` | `2026-12-29` |
| MoHFW Clinical Establishments Act, 2010 Portal | India (adopting states/UTs) | `https://clinicalestablishments.mohfw.gov.in` | `2026-12-29` |
| Ministry of Health & Family Welfare (MoHFW) | All India | `https://mohfw.gov.in` | `2026-12-29` |
| NHRC (Helpline `14433`) | All India | `https://nhrc.nic.in` | `2026-12-29` |
| ORS Patient Portal (Lab Reports) | India (participating hospitals) | `https://ors.gov.in` | `2026-12-29` |
| NIC e-Hospital HMIS Portal | India (onboarded facilities) | `https://ehospital.nic.in` | `2026-12-29` |
| ABDM (`1800-11-4477`) & ABHA Portal | All India (voluntary) | `https://abdm.gov.in`, `https://abha.abdm.gov.in` | `2026-12-29` |
| MeitY — DPDP Act, 2023 | India (check commencement/Rules) | `https://www.meity.gov.in` | `2026-12-29` |
| RTI Online (Sec. 19(1) First Appeal / Sec. 8(1)(j) caveat) | Central public authorities | `https://rtionline.gov.in` | `2026-12-29` |
| CPGRAMS | Central ministries/hospitals | `https://pgportal.gov.in` | `2026-12-29` |
| Ayushman Bharat PM-JAY (`14555`) | Empanelled PM-JAY cases only | `https://pmjay.gov.in` | `2026-12-29` |
| National Consumer Helpline (`1915`) | All India (paid-service caveat) | `https://consumerhelpline.gov.in` | `2026-12-29` |
| Maharashtra Public Health Dept. | Maharashtra | `https://phd.maharashtra.gov.in` | `2026-12-29` |
| Karnataka Health & Family Welfare | Karnataka | `https://karunadu.karnataka.gov.in/hfw` | `2026-12-29` |
| Tamil Nadu Health & Family Welfare | Tamil Nadu | `https://tnhealth.tn.gov.in` | `2026-12-29` |
| Kerala DHS & e-Health Portal | Kerala | `https://dhs.kerala.gov.in`, `https://ehealth.kerala.gov.in` | `2026-12-29` |
| Delhi Health & Family Welfare (GNCTD) | NCT of Delhi | `https://health.delhi.gov.in` | `2026-12-29` |
| UP Jansunwai (IGRS) | Uttar Pradesh | `https://jansunwai.up.nic.in` | `2026-12-29` |
| Rajasthan Rajswasthya & Sampark (`181`) | Rajasthan | `https://rajswasthya.nic.in`, `https://sampark.rajasthan.gov.in` | `2026-12-29` |

## Source-Health Precedence & Demo Records

`evaluateSourceHealth()` enforces strict precedence:
1. `missing_provenance` — missing valid HTTPS official URL, valid `lastVerifiedDate`, or jurisdiction (links suppressed in UI).
2. `conflicting` — conflicting official disclosures shown side-by-side without guessing a winner.
3. `unavailable` — source flagged unavailable/withdrawn.
4. `stale` — `lastVerifiedDate` older than 90 days.
5. `review_due_soon` — 61–90 days old or future-dated clock skew.
6. `healthy` — verified within 0–60 days.

Four synthetic demonstration snapshots (`isHealthStateDemo: true`) illustrate `stale`, `unavailable`, `conflicting`, and `missing_provenance` rendering without misrepresenting live government portals as offline.

## Privacy & Sample Data Policy

- **Zero real personal information:** District profiles marked `isSyntheticSample: true` and `SYNTHETIC_SAMPLE_SCENARIOS` use fictional labels (`DEMO-WARD-A`, `Sample District Hospital (Fictional)`), zero phone numbers, zero emails, and zero real clinical data.
- **Automatic scrubbing (`privacy.js`):** Detects and redacts credentials/OTPs/tokens, emails, Indian mobile numbers, 12-digit Aadhaar-like and 14-digit ABHA-like IDs, PAN, UHID/MRN/IPD/OPD numbers, person/family name cues, and common clinical free-text cues (diagnoses, lab values, medications). Blocks base64/file uploads and prohibited clinical payload keys.
- **Session-only & clear controls:** Users can disable browser storage (`localStorage` key `civicbridge_public_hospital_discharge_guide_v1`) or delete all saved drafts with one click.
- **Safe exports:** Printable outlines use `[FILL OFFLINE]` placeholders and redact identifiers by default; CSV exports neutralize formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Verification Commands

```bash
npx vitest run src/features/publicHospitalDischargeRecordAccess/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicHospitalDischargeRecordAccess/ src/learn/routes/public-hospital-discharge-referral-record-access-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicHospitalDischargeRecordAccess/ src/learn/routes/public-hospital-discharge-referral-record-access-guide.js
npm run contracts:check
npm run build
```
