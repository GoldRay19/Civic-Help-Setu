# Public Maternity Hospital Appointment and Referral Information Hub (#7862)

Route: `/learn/public-maternity-hospital-appointment-referral-hub`

## Scope
A verified, directory-style learning workflow that helps people locate authoritative public maternity care appointment portals, understand tiered NHM referral pathways (`Sub-Centre/AAM/PHC` -> `CHC/FRU` -> `District/Medical College Hospital`), review source verification dates and freshness warnings, access emergency/maternity helplines, and follow plain-language fallback steps when facility information is unavailable or outdated.

This tool is **not** a government portal, appointment booking engine, medical advice tool, or live hospital availability feed.

## Authoritative Sources & Verification Date
Reviewed on `2026-12-30` (see `src/features/publicMaternityHospitalHub/catalog.js` for per-entry basis and limitations):

- **ORS / e-Hospital (`https://ors.gov.in/`)** — Central online OPD booking for participating government hospitals
- **eSanjeevani (`https://esanjeevani.mohfw.gov.in/`)** — Non-emergency national telemedicine service
- **ABDM Health Facility Registry (`https://facility.abdm.gov.in/`)** — Registered facility repository (ABHA optional; never required for emergencies)
- **MoHFW (`https://www.mohfw.gov.in/`)** & **NHM (`https://www.nhm.gov.in/`)** — National guidelines and maternal programme frameworks
- **myScheme (MoHFW schemes)** — `PMSMA`, `JSSK`, `JSY`, `SUMAN`
- **NHSRC LaQshya (`https://qps.nhsrcindia.org/laqshya`)** — Explicitly labeled as MoHFW's technical support agency (`.org`, not `.gov.in`)
- **CPGRAMS (`https://pgportal.gov.in/`)** — Central ministry/hospital grievance escalation
- **Verified State Health Portals** — Delhi (`health.delhi.gov.in`), Maharashtra (`arogya.maharashtra.gov.in`), Kerala (`ehealth.kerala.gov.in`, `arogyakeralam.gov.in`), Tamil Nadu (`picme.tn.gov.in`)
- **Explicit Coverage Gaps** — Other States/UTs and live OPD/bed counts are listed openly as `unavailable` with no invented facility timings, addresses, or phone numbers.

## Privacy & Safety Guardrails
- No personal, financial, or clinical data is collected or transmitted.
- `localStorage` stores **only** non-sensitive checklist item IDs after explicit user interaction, with graceful degradation if storage is blocked or unavailable.
- Optional verification notes are validated in memory only: Aadhaar/ABHA/PAN/mobile/email/health-record IDs and credentials are rejected before generating a brief, and unsupported guarantee phrasing triggers a caution.
- Official links are checked against a strict HTTPS allowlist (`isSafeOfficialUrl`), and helpline `tel:` links are sanitized to digits/plus (`sanitizeTelHref`).

## Accessibility & Responsive Behaviour
- Mobile-first layout supporting dark and light themes, `>= 44px` touch targets, URL wrapping (`overflow-wrap: anywhere`), high-contrast `:focus-visible` outlines, skip link, ARIA live announcements, full keyboard navigation on the tablist (`ArrowLeft`, `ArrowRight`, `Home`, `End`), non-color-only freshness badges, `prefers-reduced-motion` support, and print styles.

## Running Tests
```bash
npx vitest run src/features/publicMaternityHospitalHub/
```
