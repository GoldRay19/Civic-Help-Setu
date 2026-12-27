# Child Marriage Prohibition Officer Contact and Safe Reporting Guide (`#3298`)

## Overview
- **Issue**: #3298 (`[NSOC26][level2][feature] Child-Marriage Prohibition Officer Contact and Safe Reporting Guide`)
- **Domain**: `child-protection-safety`
- **Service Module**: `src/services/childMarriageProhibitionService.js`
- **Test Suite**: `src/services/childMarriageProhibitionService.test.js`

## Official Sources & Source Dates
- **Prohibition of Child Marriage Act, 2006 (PCMA 2006)**: `https://www.indiacode.gov.in` | last verified `2026-12-27`
- **Protection of Women from Domestic Violence Act, 2005**: `https://www.indiacode.gov.in` | last verified `2026-12-27`
- **Section 74 of the Juvenile Justice Act, 2015**: `https://jejudata.nic.in/jjact/` | last verified `2026-12-27`
- **Child Helpline (Mission Vatsalya) - 1098**: `https://wcd.nic.in` | Toll-Free: `1098` | last verified `2026-12-27`
- **National Emergency Response Support System (ERSS) - 112**: `https://112.gov.in` / `112` | last verified `2026-12-27`
- **District Child Marriage Prohibition Officer Contacts**: See district-specific records below (last verified `2026-12-27`)

## Key Capabilities & Safeguards
1. **Immediate Safety vs. Institutional Complaint Processing**: `classifySituationRoute` separates active physical danger, medical emergencies, or unlawful confinement (`112`, safe location, urgent medical care) from formal PCMA 2006 Child Marriage Prohibition Officer processing.

2. **Reporting Channels & Confidentiality Options**: Documents 24x7 Child Helpline (1098), CMPO district contacts, SJPU escalation, and police (`112`), along with identity-protected, parent/family third-party, and anonymous inspection-tip options. All channels enforce strict confidentiality per Section 74 JJ Act 2015.

3. **Child Marriage Prohibition Officer (CMPO) Role and Powers**: Summarizes CMPO duties under PCMA 2006 Section 8: prevention of child marriages, rescue of affected children, initiation of prosecution, and production of the child before the Child Welfare Committee (CWC). CMPO is the first point of contact for reporting suspected child marriages.

4. **Private Incident-Preparation Checklist (No Public Allegations)**: `createPrivateIncidentPreparationChecklist` and `exportPrivateChecklistSummary` operate strictly locally (`localOnly: true`, `publishesAllegations: false`), block named accused/victim fields (`publicPostingBlocked`), and redact Aadhaar, phone numbers, emails, and OTP/password tokens from any shared text. No public posting of child or family details is permitted.

5. **Retaliation & Confidentiality Safeguards**: Explicitly documents non-retaliation protections, prohibition of coerced compromise/withdrawal, identity sealing per Section 74 JJ Act, and interim safety measures with regulation dates and `evaluateSourceFreshness`.

6. **District-Authority Lookup**: `findDistrictAuthorities` enables citizens to locate their district's CMPO, DCPU, CWC, and SJPU contacts by state and district, with verified source provenance and effective dates.

## Verification
```bash
npx vitest run src/services/childMarriageProhibitionService.test.js
```