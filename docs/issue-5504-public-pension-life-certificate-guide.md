# Public Pension Life Certificate Submission Channel and Failure Recovery Guide (#5504)

## Existing route and scope

Issue `#5504` extends and hardens the existing `pension-life-certificate-recovery-guide`
learning route (`src/learn/routes/pension-life-certificate-recovery-guide.js` and
`src/features/pensionLifeCertificateGuide/`), originally scaffolded under `#5484`.
It intentionally reuses the single auto-discovered route instead of registering a
duplicate page or modifying shared app shell files.

The guide helps pensioners and family helpers:

1. Compare official digital, assisted, and offline submission channels by pension type
   and administering authority.
2. Distinguish Central-administered (CPAO Civil, PCDA/SPARSH Defence),
   State/UT-administered (State Treasuries), and Employer / Statutory Fund-administered
   (EPFO EPS-95, Employer Superannuation Trusts) processes.
3. Record submission date, acknowledgement reference, channel, and failure message
   strictly in local browser storage without storing biometric data or credentials.
4. Follow a troubleshooting checklist and authority-specific escalation route for
   non-updated status.
5. Follow strictly separated guidance for deceased-pensioner cases where a life
   certificate must never be submitted.

## Provenance and non-inference boundaries

- Every pathway and submission channel explicitly shows its **issuing authority**,
  **applicable period**, **official source URL**, and **last-verified date** (`2026-12-26`).
- Verification staleness is evaluated relative to the current date rather than a static
  constant.
- Employer/PSU superannuation trusts do not misattribute Central DoPPW / CPENGRAMS portals
  as their status or grievance endpoint; users are directed to confirm trust-specific
  circulars and grievance officers directly.
- The tool never promises uninterrupted pension payment, never infers living or
  family-pension eligibility, and never claims to submit or verify a life certificate.

## Privacy and biometric safety

- The guide never requests or stores Aadhaar numbers, Aadhaar Virtual IDs (VID),
  biometrics (fingerprint/iris/face scans, templates, RD Service / PID blocks, base64
  images), PANs, phone numbers, OTPs, PINs, passwords, or bank login details.
- `detectForbiddenSensitiveData()` blocks sensitive inputs at both entry and storage
  boundaries, `storage.js` sanitizes loaded browser storage records, and
  `buildPrintableSummary()` applies defense-in-depth redaction.

## Accessibility and print support

- Supports Large Text Mode (`data-large-text="true"` persisted locally with proportional
  heading scaling), skip-to-main navigation, single `<h1>` landmark structure, live ARIA
  status/alert announcements, `aria-invalid` / `aria-describedby` privacy feedback, and
  print-friendly `@media print` styling plus `.txt` summary download.

## Tests and verification

Automated coverage (`src/features/pensionLifeCertificateGuide/*.test.{js,jsx}`) verifies:

- Central, State/UT, and Employer-administered distinctions and provenance metadata
- Officially documented assisted alternatives (IPPB doorstep DLC, PSB Alliance Doorstep
  Banking, CSC counters, physical branch/treasury forms, SPARSH/EPFO centres)
- Zero-biometrics / zero-credentials enforcement and non-inference guarantees
- All five required scenarios: failed authentication, offline submission, delayed status
  sync, pension authority changes, and separate deceased-pensioner guidance
- Large text, screen-reader attributes, SSR rendering, and print/download output

## Official sources

- Jeevan Pramaan (DoPPW / NIC): <https://jeevanpramaan.gov.in>
- Central Pension Accounting Office (CPAO): <https://cpao.nic.in>
- Department of Pension & Pensioners' Welfare (DoPPW): <https://doppw.gov.in>
- CPENGRAMS Pension Grievance Portal: <https://pgportal.gov.in/pension>
- SPARSH (PCDA Defence Pensions): <https://sparsh.defencepension.gov.in>
- India Post Payments Bank (IPPB) Doorstep DLC: <https://ippbonline.bank.in>
- PSB Alliance Doorstep Banking: <https://www.doorsteppsba.com>
- Common Services Centres (CSC): <https://www.csc.gov.in>
- Employees' Provident Fund Organisation (EPFO): <https://www.epfindia.gov.in>
- EPFiGMS Grievance Portal: <https://epfigms.gov.in/>
- PFRDA: <https://www.pfrda.org.in>
