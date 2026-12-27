/**
 * src/features/nsoc26-3265-bail-surety-release-refund-explainer/models/bailSuretyRefundModel.js
 * 
 * Models for the Bail Surety Release and Bond-Deposit Refund Process Explainer.
 * 
 * Defines the three distinct pathways:
 * 1. Surety discharge
 * 2. Cash deposit refund
 * 3. Property-bond release
 * 
 * Also defines likely court registry records and contact discovery.
 */

// Court registry record types
export const COURT_REGISTRY_RECORDS = {
  SURETY_DISCHARGE: 'surety_discharge',
  CASH_DEPOSIT_REFUND: 'cash_deposit_refund',
  PROPERTY_BOND_RELEASE: 'property_bond_release',
  CASE_CONCLUSION: 'case_conclusion',
  BAIL_ORDER: 'bail_order',
  SURETY_ROLL: 'surety_roll',
};

// Pathway descriptions
export const PATHWAY_DESCRIPTIONS = {
  [COURT_REGISTRY_RECORDS.SURETY_DISCHARGE]: {
    title: 'Surety Discharge',
    description:
      'The process by which a surety (person who guaranteed the bail) is relieved of their obligations. This typically occurs when the case concludes, the accused complies with all bail conditions, or the court orders discharge.',
    keyIndicators: [
      'Case dismissed or concluded',
      'Accused appears for all required hearings',
      'Surety requests discharge via court application',
      'Court order releasing surety from obligation',
    ],
  },
  [COURT_REGISTRY_RECORDS.CASH_DEPOSIT_REFUND]: {
    title: 'Cash Deposit Refund',
    description:
      'The process for returning a cash deposit (amount paid to the court as bail) after the case concludes. The refund is typically processed after the surety period ends and all conditions are satisfied.',
    keyIndicators: [
      'Cash deposit was paid to court registry',
      'Case has concluded (conviction, dismissal, or discharge)',
      'No outstanding fines or forfeitures from the deposit',
      'Application for refund filed with court',
      'Refund processed and issued (cheque or bank transfer)',
    ],
  },
  [COURT_REGISTRY_RECORDS.PROPERTY_BOND_RELEASE]: {
    title: 'Property-Bond Release',
    description:
      'The process for releasing a property bond (real estate or other property pledged as security) after the case concludes. The court must be satisfied that the bail conditions have been met before releasing the property lien.',
    keyIndicators: [
      'Property was pledged as bail security',
      'Title deed or charge document lodged with court',
      'Case has concluded',
      'Court order removing property lien/charge',
      'Property titles returned to owner',
    ],
  },
};

// Likely court registry records to inquire about
export const LIKELY_REGISTRY_RECORDS = [
  {
    name: 'Case status sheet / concluding order',
    description:
      'The court\'s final order or judgment that concludes the case. This is the primary document after which surety/cash/property obligations may be released.',
  },
  {
    name: 'Bail bond / surety deed',
    description:
      'The original bond or undertaking filed with the court, including the names of the surety/ies, the deposit amount, and the conditions.',
  },
  {
    name: 'Cash deposit receipt',
    description:
      'The receipt issued by the court registry when cash was deposited as bail. This is required to claim a refund.',
  },
  {
    name: 'Property lien/charge release order',
    description:
      'A court order removing the property bond or charge that was placed on the title deed as security for bail.',
  },
  {
    name: 'Surety discharge order',
    description:
      'A court order formally releasing the surety from their obligations. This may be endorsed on the original bail bond or issued as a separate document.',
  },
  {
    name: 'Payment voucher / refund advice',
    description:
      'Document showing that the cash deposit has been refunded, including the amount, date, and method of refund (cheque number, bank transfer reference).',
  },
];

// Official court/registry contacts
export const COURT_CONTACTS = {
  generalEnquiry: {
    label: 'Court Registry (General Enquiry)',
    note: 'Contact the specific court branch where the case was heard. Ask for the clerk or inquiry desk.',
  },
  dlsa: {
    label: 'District Legal Services Authority (DLSA)',
    description:
      'DLSA can assist in locating case records and may facilitate enquiries about bail surety and bond refunds, especially for eligible persons.',
  },
  legalAid: {
    label: 'Legal Aid Counsel',
    description:
      'If the person has engaged a lawyer, the lawyer can make formal enquiries on their behalf and advise on the specific steps for that court.',
  },
};

// Printable enquiry checklist
export const ENQUIRY_CHECKLIST = {
  heading: 'Bail Surety Release & Bond-Deposit Refund Enquiry Checklist',
  items: [
    {
      id: 'caseConcluded',
      question: 'Has the case concluded (dismissal, conviction, or discharge)?',
      required: true,
    },
    {
      id: 'originalBondSeen',
      question: 'Do you have the original bail bond/surety deed or a copy?',
      required: true,
    },
    {
      id: 'depositReceiptSeen',
      question: 'Do you have the cash deposit receipt (if cash bail was posted)?',
      required: false,
    },
    {
      id: 'propertyDocumentsSeen',
      question:
        'If property was used as bond, do you have the title deed/charge document?',
      required: false,
    },
    {
      id: 'courtOrderSeen',
      question:
        'Do you have a copy of the concluding court order or judgment?',
      required: true,
    },
    {
      id: 'suretyContactInfo',
      question:
        'Do you have the surety\'s name, address, and contact details as recorded in the bond?',
      required: true,
    },
    {
      id: 'outstandingFinesChecked',
      question:
        'Have you checked if there are any outstanding fines or forfeitures against the deposit?',
      required: false,
    },
    {
      id: 'courtContactIdentified',
      question:
        'Have you identified the specific court branch and registry where the case was filed?',
      required: true,
    },
  ],
  instructions:
    'Print this checklist, check off each item, and take it with you when visiting the court registry. Tick "Yes" if you have the document, "No" if you need to obtain it, and "N/A" if it does not apply to your situation.',
};

// Jurisdiction and case-status caveats
export const CAVEATS = {
  suretyDischarge: {
    title: 'Surety Discharge Caveats',
    items: [
      'Surety discharge is at the court\'s discretion and is not automatic upon case conclusion.',
      'The court may require evidence that the accused complied with all bail conditions.',
      'If the accused failed to appear, the surety may remain liable until the matter is resolved.',
      'A separate application may be required; discharge is not always granted by default.',
    ],
  },
  cashDepositRefund: {
    title: 'Cash Deposit Refund Caveats',
    items: [
      'Refund is processed after the statutory bail period ends and the case concludes.',
      'The court may deduct outstanding fines, costs, or forfeitures from the deposit before refunding the balance.',
      'If the accused breached bail conditions, the deposit may be forfeited entirely.',
      'Refund methods vary (cheque, bank transfer); confirm the preferred method with the registry.',
    ],
  },
  propertyBondRelease: {
    title: 'Property-Bond Release Caveats',
    items: [
      'Property-bond release requires a formal court order; it is not automatic.',
      'The court may require a application or hearing before releasing the lien on the property.',
      'If the property has been charged or mortgaged since the bond was lodged, additional clearance may be needed.',
      'Title documents may take several weeks to be returned after the order is issued.',
    ],
  },
  universalImportant: {
    title: 'Important Universal Caveats',
    items: [
      'Requirements vary significantly by jurisdiction (state/country), court level, and case type.',
      'These pathways are informational only; they do not constitute legal advice or a guarantee of any outcome.',
      'Always follow the specific terms of the court order that concluded your case.',
      'If there is any dispute about release or refund, seek qualified legal advice before proceeding.',
    ],
  },
};