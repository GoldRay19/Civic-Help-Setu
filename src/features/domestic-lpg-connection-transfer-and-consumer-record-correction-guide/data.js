export const FEATURE = {
  "slug": "domestic-lpg-connection-transfer-and-consumer-record-correction-guide",
  "title": "Domestic LPG Connection Transfer and Consumer Record Correction Guide",
  "summary": "Prepare a domestic LPG distributor transfer or consumer record correction request using authorised provider channels and locality-specific documentation.",
  "warning": "Use only the authorised LPG provider and distributor. Never share OTPs, account passwords or payment PINs. Do not disconnect, transport or reconnect cylinders yourself; follow provider safety instructions.",
  "groups": [
    "Authorised provider and distributor",
    "Consumer record and transfer eligibility",
    "Supporting document preparation",
    "Transfer or correction submission",
    "Safety and request follow-up"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "Authorised provider and distributor",
      "label": "Confirm the authorised provider and jurisdiction for oil marketing company, authorised distributor and serviceable locality.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "Authorised provider and distributor",
      "label": "Locate the current official form, portal or service notice for oil marketing company, authorised distributor and serviceable locality; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "Authorised provider and distributor",
      "label": "Check the applicable documents, published charges, eligibility or settlement requirements for oil marketing company, authorised distributor and serviceable locality; separate rules from suggestions.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "Authorised provider and distributor",
      "label": "Record the official source title, HTTPS URL and last verification date for oil marketing company, authorised distributor and serviceable locality; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-5",
      "group": "Consumer record and transfer eligibility",
      "label": "Confirm the authorised provider and jurisdiction for current consumer record, transfer reason and official eligibility conditions.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Consumer record and transfer eligibility",
      "label": "Locate the current official form, portal or service notice for current consumer record, transfer reason and official eligibility conditions; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Consumer record and transfer eligibility",
      "label": "Check the applicable documents, published charges, eligibility or settlement requirements for current consumer record, transfer reason and official eligibility conditions; separate rules from suggestions.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Consumer record and transfer eligibility",
      "label": "Record the official source title, HTTPS URL and last verification date for current consumer record, transfer reason and official eligibility conditions; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-9",
      "group": "Supporting document preparation",
      "label": "Confirm the authorised provider and jurisdiction for proof of address, identity or relationship only as prescribed by provider.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Supporting document preparation",
      "label": "Locate the current official form, portal or service notice for proof of address, identity or relationship only as prescribed by provider; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Supporting document preparation",
      "label": "Check the applicable documents, published charges, eligibility or settlement requirements for proof of address, identity or relationship only as prescribed by provider; separate rules from suggestions.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Supporting document preparation",
      "label": "Record the official source title, HTTPS URL and last verification date for proof of address, identity or relationship only as prescribed by provider; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-13",
      "group": "Transfer or correction submission",
      "label": "Confirm the authorised provider and jurisdiction for official portal or distributor process, published charges and acknowledgement.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Transfer or correction submission",
      "label": "Locate the current official form, portal or service notice for official portal or distributor process, published charges and acknowledgement; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Transfer or correction submission",
      "label": "Check the applicable documents, published charges, eligibility or settlement requirements for official portal or distributor process, published charges and acknowledgement; separate rules from suggestions.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Transfer or correction submission",
      "label": "Record the official source title, HTTPS URL and last verification date for official portal or distributor process, published charges and acknowledgement; mark unknown information unverified.",
      "required": false
    },
    {
      "id": "check-17",
      "group": "Safety and request follow-up",
      "label": "Confirm the authorised provider and jurisdiction for request reference, delivery or inspection status and LPG safety instructions.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Safety and request follow-up",
      "label": "Locate the current official form, portal or service notice for request reference, delivery or inspection status and LPG safety instructions; record publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Safety and request follow-up",
      "label": "Check the applicable documents, published charges, eligibility or settlement requirements for request reference, delivery or inspection status and LPG safety instructions; separate rules from suggestions.",
      "required": true
    },
    {
      "id": "check-20",
      "group": "Safety and request follow-up",
      "label": "Record the official source title, HTTPS URL and last verification date for request reference, delivery or inspection status and LPG safety instructions; mark unknown information unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "Authorised provider portal",
    "DISCOM or oil marketing company notice",
    "Published consumer service regulations",
    "Official grievance channel",
    "Written provider clarification"
  ]
};

export const EMPTY_SOURCE = { authority: '', jurisdiction: '', title: '', url: '', publishedAt: '', verifiedAt: '', section: '', status: 'unverified' };
