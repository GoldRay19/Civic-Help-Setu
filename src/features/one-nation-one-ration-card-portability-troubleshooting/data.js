export const guideData = {
  "title": "One Nation One Ration Card portability failure troubleshooting assistant",
  "domain": "Ration portability",
  "summary": "A troubleshooting workspace for ration portability. Confirm portability coverage and active ration-card status; check whether the intended fair price shop participates; retry after connectivity or authentication issues; never share OTP or full Aadhaar; record transaction details; escalate to the state PDS helpline.",
  "steps": [
    {
      "id": "eligibility",
      "title": "Check portability readiness",
      "tasks": [
        "Confirm the ration card is active in the home state.",
        "Check whether the destination fair price shop supports portability.",
        "Confirm the household member seeking benefits is listed on the card.",
        "Review current portability guidance from the official PDS authority."
      ]
    },
    {
      "id": "transaction",
      "title": "Check the failed transaction",
      "tasks": [
        "Note the date, time, state and fair price shop identifier.",
        "Check whether the issue is connectivity, authentication, allocation or shop availability.",
        "Ask the authorised operator for the transaction acknowledgement or error category.",
        "Never disclose an OTP, biometric credential or full Aadhaar number to an unverified person."
      ]
    },
    {
      "id": "retry",
      "title": "Retry safely",
      "tasks": [
        "Retry only after confirming the official system or connectivity issue has cleared.",
        "Avoid repeated transactions if a prior transaction may have succeeded.",
        "Check the displayed quantity and receipt before leaving the shop.",
        "Keep the receipt or transaction reference for a complaint."
      ]
    },
    {
      "id": "escalate",
      "title": "Raise a traceable complaint",
      "tasks": [
        "Contact the state food department through its published channel.",
        "Provide the ration-card reference only through a secure official channel.",
        "Describe the error, location and transaction date without sharing credentials.",
        "Save the complaint number and follow the published escalation path."
      ]
    },
    {
      "id": "resolve",
      "title": "Confirm resolution",
      "tasks": [
        "Check whether the entitlement was issued or remains pending.",
        "Ask the authority to explain any duplicate or partial transaction.",
        "Retain the complaint response and transaction receipt securely.",
        "Report suspected fraud through official channels and protect personal data."
      ]
    }
  ],
  "officialSources": [
    {
      "name": "National Food Security Portal",
      "url": "https://nfsa.gov.in/",
      "scope": "Official national PDS information; confirm state-specific portability rules."
    },
    {
      "name": "Annavitran portal",
      "url": "https://annavitran.nic.in/",
      "scope": "Official PDS portability and transaction information; confirm current availability and state coverage."
    }
  ],
  "limitations": [
    "Educational troubleshooting guide only; it cannot query live ration-card, Aadhaar authentication or transaction records.",
    "Portability coverage and operational procedures may vary by state and fair price shop.",
    "Never enter or share OTPs, biometric data, passwords, PINs or full Aadhaar numbers in this tool."
  ]
};
