export default {
  "id": "3270",
  "title": "[NSOC26][level2][feature] Credit-Report Error Dispute and Correction Timeline Assistant",
  "summary": "Explain the roles of lender and credit information company, provide a private error-identification checklist and dispute follow-up timeline based on current official rules, and include escalation routes and official links with source dates.",
  "focus": "Separates from banking ombudsman and unauthorized-debit workflows. Never requests PAN, account credentials, full report uploads or OTPs.",
  "jurisdictionNote": "Credit Information Companies (CIBIL, Equifax, Experian, CRIF High Mark) and lenders operate under RBI guidelines. Timelines are based on current RBI and CIC dispute resolution regulations. Steps and links are for general guidance — confirm local rules before relying on them.",
  "steps": [
    {
      "title": "Obtain your credit report",
      "detail": "Request your credit report from each of the four major Credit Information Companies (CIBIL, Equifax, Experian, CRIF High Mark). Annual free reports are available under RBI guidelines. Do not share your full report within this assistant."
    },
    {
      "title": "Identify incorrect entries using the checklist",
      "detail": "Review your report using the private error-identification checklist below. Select any entries you believe are incorrect. No full report upload or OTP is required."
    },
    {
      "title": "Raise a formal dispute with the Credit Information Company (CIC)",
      "detail": "File a dispute online through the CIC's official website or mobile app. Provide the account number, reason for dispute, and supporting documents (if any). The CIC must acknowledge your dispute within 5 days."
    },
    {
      "title": "CIC forwards dispute to the lender",
      "detail": "The CIC shares your dispute details with the concerned lender within 5–10 days of receiving your dispute. The lender must investigate and respond within 30 days."
    },
    {
      "title": "Lender verifies and responds",
      "detail": "The lender reviews the dispute and must confirm, correct, or escalate the issue within 30 days of receiving it from the CIC. They may request additional information from you directly."
    },
    {
      "title": "CIC communicates the outcome",
      "detail": "Once the lender responds, the CIC must update your credit report and inform you of the outcome within 5 days. Verify the updated report reflects the correction."
    },
    {
      "title": "Follow up if no response within 45 days",
      "detail": "If you have not received any update within 45 days (30 + 5 + initial steps), follow up with the CIC in writing. Keep records of all communications."
    },
    {
      "title": "Escalate if the dispute remains unresolved",
      "detail": "If the CIC and lender do not resolve the dispute, approach the Banking Ombudsman (for bank-related disputes) or the RBI Ombudsman scheme. Approach Consumer Forum for legal remedies under the Consumer Protection Act, 2019."
    }
  ],
  "checklist": [
    {
      "id": "err-001",
      "label": "Account status error",
      "detail": "Is any account showing a status you do not recognize (e.g., "settled" when you closed it, or "default" when you paid on time)?"
    },
    {
      "id": "err-002",
      "label": "Personal details error",
      "detail": "Are your name, date of birth, gender, or address correct, or do you see someone else's information merged with yours?"
    },
    {
      "id": "err-003",
      "label": "Balance/amount error",
      "detail": "Does the outstanding balance shown match your records, or is it older/different than what you paid?"
    },
    {
      "id": "err-004",
      "label": "Unknown account",
      "detail": "Do you see accounts you never opened or loans you did not take?"
    },
    {
      "id": "err-005",
      "label": "Duplicate account",
      "detail": "Is the same account listed multiple times with different numbers or dates?"
    },
    {
      "id": "err-006",
      "label": "Payment delay error",
      "detail": "Are payment delays shown for dates when you actually paid on time or via auto-debit?"
    },
    {
      "id": "err-007",
      "label": "Credit limit error",
      "detail": "Is your credit limit shown correctly, or is it lower/higher than what was sanctioned?"
    },
    {
      "id": "err-008",
      "label": "Default status error",
      "detail": "Is there a "default" or "written-off" status that you believe is incorrect?"
    }
  ],
  "scenarios": [
    {
      "title": "Error: Account shown as "settled" but you closed it",
      "response": "Raise a dispute with the CIC, providing your closure confirmation and account details. The lender must verify and correct the status within 30 days."
    },
    {
      "title": "Error: Account you never opened appears on your report",
      "response": "This may indicate identity errors or fraud. Immediately raise a dispute with the CIC, mark the entry, and file a police complaint if you suspect identity theft. Monitor all future reports."
    },
    {
      "title": "Error: Payment delay shown for on-time payments",
      "response": "Raise a dispute with the CIC, providing your bank statements or auto-debit proofs showing the payments were made on the due dates. The lender must update the report within 30 days of receiving the dispute."
    }
  ],
  "sourceHints": [
    "Reserve Bank of India — Credit Information Companies (CICs) Directions, 2016 and 2023 amendments: https://www.rbi.org.in/Scripts/Notifications.aspx?Id=206264",
    "RBI Ombudsman Scheme: https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=206266",
    "Banking Ombudsman Scheme: https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=206266",
    "Consumer Protection Act, 2019: https://www.consumeraffairs.gov.in/",
    "CIBIL Dispute Resolution: https://www.cibil.com/",
    "Equifax Dispute Center: https://www.equifax.com/",
    "Experian Dispute Portal: https://www.experian.in/",
    "CRIF High Mark Dispute: https://www.crifhighmark.com/"
  ]
}