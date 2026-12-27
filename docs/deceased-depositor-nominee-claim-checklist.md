# Deceased Depositor Nominee and Legal-Heir Bank Claim Checklist (#3272)

## Purpose

A focused checklist for families claiming bank deposits after an account holder's death, distinct from general succession-certificate guidance. This checklist helps families navigate the bank claim process by separating nominee, survivor, legal-heir and no-nomination scenarios, explaining required documents, and flagging when legal advice is needed.

---

## 1. Scenario Classification

### A. Nominee Present (Nominee Scenario)
- The deceased had a registered nominee for the bank account/fixed deposit.
- The nominee is entitled to receive the funds up to certain limits (typically ₹1 lakh-₹5 lakh depending on bank and RBI guidelines).
- Nominee may need to provide death certificate, identity proof, and their own bank account details.

### B. No Nominee (No-Nomination Scenario)
- No nominee was registered for the account.
- The bank may require a legal heir certificate, succession certificate, or court order to release funds.
- This scenario often involves more documentation and potentially court proceedings.

### C. Survivor / Joint Account Holder
- The account had a surviving joint holder (e.g., spouse, parent).
- Funds typically pass directly to the survivor by survivorship rights, without needing a nominee or succession certificate.
- Survivor typically needs to provide death certificate and ID proof.

### D. Legal-Heir Claim (Contested / No Valid Nominee)
- No nominee, and the rightful claimants are the legal heirs.
- Requires a legal heir certificate or succession certificate from the court.
- May involve disputes among heirs or competing claims.

---

## 2. Bank Claim Forms and Required Documents

### Common Bank Claim Forms

| Form / Document | Purpose | Typical Source |
|---|---|---|
| **Claim Form for Depositors** | Official bank form to claim deposit amount after death | Bank branch or bank's website |
| **Nominee Claim Form** | To be filed by nominee for releasing funds | Bank branch |
| **No-Nomination / Legal Heir Form** | To be filed when there is no nominee | Bank branch |
| **Indemnity Bond** | Bond executed in favour of bank indemnifying bank against future claims | Bank branch / Legal advisor |
| **Affidavit** | Sworn statement regarding rightful claimants | Legal advisor / Court |
| **Surety Bond** | Bond with surety for amounts above certain thresholds | Bank / Court |

### Common Document Categories (with Bank-Source Links)

| Document | Why It's Needed | Official Source / Guidelines |
|---|---|---|
| **Death Certificate** | Proof of death; required by all banks | [RBI Guidelines on Claim Settlement](https://rbi.org.in/Scripts/NotificationUser.aspx?Id=11521) |
| **Identity Proof (PAN/Aadhaar/Passport/Driving Licence)** | Proof of identity of claimant(s) | [Income Tax Act, 1961](https://www.incometax.gov.in/ieeetype/actsection/asabove.htm) |
| **Address Proof** | Proof of current address | Utility bills, Aadhaar, Passport |
| **Nomination Form / Nomination Letter** | Evidence of registered nominee | Bank records |
| **Legal Heir Certificate** | Issued by revenue authorities (Tahsildar/MRO/SDM) to establish legal heirs | [State Revenue Department guidelines](https://digilocker.gov.in/) |
| **Succession Certificate** | Court-issued certificate for claiming debts/securities | [Indian Succession Act, 1925 - Part X](https://www.legalserviceindia.com/legal/article-1805-indian-succession-act.html) |
| **Pank / Bank Passbook / Account Statement** | Proof of account ownership and balance | Bank records |
| **Letter from Employer / Pension Order** | For salary accounts or pension funds | Employer / Pension authority |
| **FIR / Police Report** (if applicable) | For suspicious or unattended deaths | Police department |

### Bank-Source Links (General References)

- **RBI Integrated Ombudsman Scheme, 2021**: For grievance redressal if bank delays or rejects claim without valid reason. [RBI Ombudsman Scheme](https://cms.rbi.org.in/)
- **Bank's Home Branch**: For specific forms and requirements (varies by bank).
- **Depositor Education and Awareness Fund (DEAF)**: For unclaimed deposits transferred to RBI after 10 years. [RBI UDGAM Portal](https://udgam.rbi.org.in/)

---

## 3. Claim-Status Notes Sheet (Stored Locally)

Create a local notes file (e.g., `depositor-claim-notes.json` or a simple text file) to track your claim status. Store this locally on your device — **do not upload sensitive data to any cloud or external service**.

### Recommended Local Notes Structure (JSON format):

```json
{
  "accountHolderName": "",
  "accountNumber": "XXXXXXX",
  "bankName": "",
  "branchName": "",
  "nomineeName": "",
  "nomineeRegistered": false,
  "deathCertificateDate": "",
  "deathCertificateIssuingAuthority": "",
  "claimSubmittedDate": "",
  "claimReferenceNumber": "",
  "bankResponseDate": "",
  "bankResponse": "",
  "documentsSubmitted": [
    "death_certificate",
    "id_proof",
    "address_proof"
  ],
  "documentsPending": [],
  "status": "pending", // pending, submitted, approved, rejected, escalated
  "notes": "",
  "legalAdviceRequired": false,
  "escalationContact": ""
}
```

### How to Use the Notes Sheet:

1. **Fill in known details** immediately (account holder name, bank, branch, death certificate date).
2. **Track document submission** — mark each required document as submitted/pending.
3. **Record all bank communications** — dates, reference numbers, name of bank representative.
4. **Note any disputes or issues** — competing claims, missing documents, etc.
5. **Flag if legal advice is needed** — mark `legalAdviceRequired: true` if the case involves disputes, competing claims, or no valid nominee.
6. **Update status** as the claim progresses.

---

## 4. Disputes, Competing Claims, and Legal Advice Flags

### 🚩 Red Flags — Consult a Lawyer Immediately

| Situation | Why Legal Advice is Needed |
|---|---|
| **Multiple legal heirs disagreeing** on who should claim the funds | Risk of prolonged dispute; court may be needed to determine rightful claimant. |
| **No nominee and no legal heir certificate** | Bank may reject the claim; need succession certificate or court order. |
| **Competing claims from family members** (e.g., spouse vs. children vs. parents) | Legal determination required; each claim may need separate assessment. |
| **Amount exceeds bank's internal threshold** for nominee claims (often ₹1 lakh-₹5 lakh) | Bank may insist on succession certificate even with nominee. |
| **Unclaimed deposit transferred to DEAF** (10+ years inoperative) | Requires specific RBI UDGAM process; legal guidance helpful. |
| **Dispute over nomination validity** (e.g., nomination made under duress, outdated nominee) | May require court adjudication. |
| **Account had joint holders with survivorship rights** but one party disputes | Need to verify joint account terms and survivorship clauses. |
| **Bank demanding additional documents beyond reasonable request** | Could be a compliance issue; legal review recommended. |
| **Claim rejected by bank without stated reason** | Escalate via RBI Ombudsman; legal assistance for petition. |

### 📋 Recommended Steps When Flags Are Raised

1. **Gather all documents** (death certificate, account details, nominee records, any will or succession documents).
2. **Contact the bank's customer service** in writing, referencing the specific forms and documents submitted.
3. **If no resolution within 30 days**, escalate to the **RBI Ombudsman** (mandatory 30-day waiting period applies).
4. **Consult a legal professional** specializing in succession/estate law for:
   - Filing a succession certificate petition
   - Preparing legal heir certificate application
   - Representing in case of competing claims
5. **Keep a complete paper trail** of all communications, submitted documents, and bank responses.

---

## 5. Quick Reference Flowchart

```
Account Holder Death
       │
       ├─► Was there a registered nominee?
       │    │
       │    ├─ YES → Nominee submits: death certificate + ID + nominee form → Bank processes (up to limit)
       │    │
       │    └─ NO  →
       │         │
       │         ├─► Is there a surviving joint account holder?
       │         │    │
       │         │    ├─ YES → Survivor submits: death certificate + ID → Funds pass by survivorship
       │         │    └─ NO  →
       │         │
       │         ├─► Is amount within nominee limit (₹1L-₹5L approx)?
       │         │    │
       │         │    ├─ YES → Bank may release against indemnity bond + death cert
       │         │    └─ NO  → Legal heir certificate or succession certificate required
       │         │
       │         └─► Legal heirs need to obtain:
       │              • Legal Heir Certificate (from Tahsildar/MRO) ← OR
       │              • Succession Certificate (from Civil Court under Indian Succession Act, 1925)
       │
       │
       ▼
  Bank processes claim → If rejected/ delayed → RBI Ombudsman (after 30 days) → Legal recourse
```

---

## 6. Jurisdiction and Official Source Attribution

- **Indian Succession Act, 1925** (Part X, Sections 370–390): Governs succession certificates for debts and securities.
- **RBI Integrated Ombudsman Scheme, 2021**: Provides grievance redressal mechanism for bank customers.
- **State Revenue Departments**: Issue legal heir certificates under respective state laws.
- **Depositor Education and Awareness Fund (DEAF)**: Handles unclaimed deposits transferred after 10 years of inoperativity.
- **Bank-specific policies**: Vary by bank; always confirm with your home branch.

> **Important**: This checklist is for civic-guidance purposes only and does not constitute legal advice. Bank procedures vary; always verify requirements with your bank and consult a qualified legal professional for disputes, contested claims, or cases requiring court orders.

---

*Created for NSOC26 Level 2 Issue #3272*