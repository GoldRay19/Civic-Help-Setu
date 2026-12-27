export default {
  "id": "3264",
  "title": "[NSOC26][level2][feature] Certified Court-Order Copy Application Preparation Guide",
  "kicker": "COURT ORDERS • CERTIFIED COPIES",
  "summary": "Prepare a certified-copy request for a court order or judgment. Capture court, case type and number, order date and applicant relationship. Explore ordinary, urgent and inspection routes where supported by official rules. Generate a printable checklist without submitting an application.",
  "focus": "Captures court, case type/number, order date and applicant relationship locally. Explains ordinary, urgent and inspection routes only where supported by official rules. Shows fees, timelines and required forms only when an official source is available.",
  "jurisdictionNote": "Court procedures for certified copies of orders and judgments vary by jurisdiction (district, high court, supreme court) and case type (civil, criminal, family, tax, etc.). Rules for ordinary request, urgent hearing and inspection inspection also vary. Confirm the competent court office and applicable procedural rules before proceeding. This guide is a preparation aid, not a live court service or legal determination.",
  "steps": [
    {
      "title": "Identify the court and case details",
      "detail": "Record the court name (district court, high court, supreme court), case type (civil, criminal, family, tax, etc.), case number and order date. Confirm the case is finalized or the order is appealable. Note the applicant's relationship to the case (petitioner, respondent, affected party, legal heir, etc.)."
    },
    {
      "title": "Determine the available request routes",
      "detail": "Check whether the jurisdiction offers an ordinary written request, an urgent or expedited route, and an inspection pathway. Each route may have different forms, fees, timelines and eligibility criteria. Only describe routes where official rules support them. Record the specific court office (registration branch, cause list section, copy department) responsible for certified-copy requests."
    },
    {
      "title": "Verify official fee and form requirements",
      "detail": "Locate the current fee schedule for certified copies of the relevant order type. Confirm whether a specific application form is required, and whether it can be obtained online or must be collected in person. Record the fee amount, accepted payment methods, and any waiver or concession provisions for which the applicant may qualify."
    },
    {
      "title": "Confirm timeline and delivery expectations",
      "detail": "Record the published turnaround time for receiving a certified copy under each route (ordinary, urgent, inspection). Note whether the copy is delivered in person, by post, or through a digital portal. Confirm the mode of delivery and any tracking or acknowledgement procedures."
    },
    {
      "title": "Prepare the application or inspection request",
      "detail": "Gather all required information: court name, case type, case number, order date, applicant name and relationship, and any identity or authority documentation. Use the preparation checklist below to ensure all items are accounted for before submitting or visiting the court office. Do not submit the application through this guide; use only the court's official channel."
    },
    {
      "title": "Retain acknowledgment and track the request",
      "detail": "Upon submission, retain the dated receipt, application number and any reference provided by the court. Follow up as per the published timeline. If the copy is delayed or refused, request the written reason and inquire about the published appeal or records-access route."
    }
  ],
  "checklist": [
    "Court name and jurisdiction identified",
    "Case type (civil, criminal, family, tax, etc.) recorded",
    "Case number noted",
    "Order date confirmed",
    "Applicant name and relationship to case recorded",
    "Available request routes (ordinary, urgent, inspection) confirmed where supported by official rules",
    "Current fee amount and payment method verified from official source",
    "Required form(s) located (online or in-person)",
    "Turnaround time and delivery method confirmed",
    "Acknowledgment receipt and application number retained after submission",
    "Written reason sought if copy is delayed or refused"
  ],
  "scenarios": [
    {
      "title": "Ordinary request route is available",
      "response": "Use the standard written application channel. Submit the completed form with required fees and retain the receipt. Track the request using the application number. Expected turnaround time is typically 14–30 days, but confirm with the specific court office."
    },
    {
      "title": "Urgent or expedited route is supported",
      "response": "If the court rules support an urgent route (e.g., for time‑sensitive legal proceedings), follow the published procedure for expedited certified copies. This may require a covering letter stating the urgency, additional documentation, or a higher fee. Only use this route where officially permitted."
    },
    {
      "title": "Inspection route is available",
      "response": "If the court allows public inspection of the order before requesting a certified copy, note the inspection hours, location, and any restrictions. Inspection does not produce a certified copy but may help the applicant verify the order details before deciding to request a copy."
    },
    {
      "title": "Fee or form information is not publicly available",
      "response": "Mark the fee or form as not located. Contact the court's copy department or registry office directly for current requirements. Do not estimate fees or assume form requirements from unofficial sources."
    },
    {
      "title": "Applicant is unsure of case details",
      "response": "Gather any available documents (summon, notice, order copy, docket sheet) to identify the court, case number and order date. If case details cannot be located, seek assistance from the court's registry or a qualified legal professional before proceeding."
    }
  ],
  "sourceHints": [
    "Respective High Court website: locate the cause list, copy department or registry section for certified-copy procedures.",
    "Supreme Court of India website: https://www.supremecourt.gov.in/ — look for the cause list or process server sections for order-copy requests.",
    "District court portal: many state governments host case-status and document-request portals (e.g., e-Court, Case Information System).",
    "Legal services authority: State Legal Services Authorities may provide guidance on obtaining certified copies for eligible persons.",
    "Court fee schedule: verify the current fee for certified copies of orders/judgments from the competent court's official notification.",
    "High Court Rules Committee or Rules of Court: these publications specify the procedure, forms and timelines for certified-copy requests."
  ],
  "workflow": {
    "heading": "Build an interactive court-order certified-copy preparation session",
    "description": "This local session-only builder organises the court and case details, selected route, fee and form information, and unresolved questions. It does not submit an application, pay a fee or send data to any court or authority.",
    "fields": [
      {
        "name": "courtJurisdiction",
        "label": "Court jurisdiction",
        "type": "select",
        "required": true,
        "options": [
          "District court",
          "High court",
          "Supreme court",
          "Other (specify)"
        ],
        "placeholder": "Select the court"
      },
      {
        "name": "caseType",
        "label": "Case type",
        "type": "select",
        "required": true,
        "options": [
          "Civil",
          "Criminal",
          "Family",
          "Tax",
          "Other (specify)"
        ],
        "placeholder": "Select the case type"
      },
      {
        "name": "caseNumber",
        "label": "Case number",
        "type": "text",
        "required": true,
        "placeholder": "Enter the case number as appearing on the order"
      },
      {
        "name": "orderDate",
        "label": "Order date",
        "type": "date",
        "required": true,
        "placeholder": "Date on the order/judgment"
      },
      {
        "name": "applicantRelationship",
        "label": "Applicant's relationship to the case",
        "type": "select",
        "required": true,
        "options": [
          "Petitioner",
          "Respondent",
          "Affected party",
          "Legal heir",
          "Other (specify)"
        ],
        "placeholder": "Select the relationship"
      },
      {
        "name": "requestRoute",
        "label": "Request route",
        "type": "select",
        "required": true,
        "options": [
          "Ordinary written request",
          "Urgent/expedited (if supported by court rules)",
          "Inspection only",
          "Not sure — confirm with court office"
        ],
        "placeholder": "Select the available route"
      },
      {
        "name": "feeAmount",
        "label": "Certified copy fee",
        "type": "text",
        "required": false,
        "placeholder": "Amount in local currency (optional: verify from official source)"
      },
      {
        "name": "formRequired",
        "label": "Application form required",
        "type": "select",
        "required": false,
        "options": [
          "Yes, form available online",
          "Yes, form available in person",
          "No form required",
          "Not sure — confirm with court office"
        ],
        "placeholder": "Select form status"
      },
      {
        "name": "expectedTurnaround",
        "label": "Expected turnaround time",
        "type": "text",
        "required": false,
        "placeholder": "e.g., 14 days, as published by the court"
      },
      {
        "name": "deliveryMethod",
        "label": "Delivery method",
        "type": "select",
        "required": false,
        "options": [
          "In-person pickup",
          "By post",
          "Digital portal download",
          "Not specified"
        ],
        "placeholder": "Select delivery method"
      }
    ],
    "nextSteps": [
      "Confirm the court jurisdiction, case type and case number from the order document.",
      "Select the available request route (ordinary, urgent, inspection) per official court rules.",
      "Verify the current fee amount and required form from the court's official website or registry office.",
      "Record the expected turnaround time and delivery method.",
      "Prepare the application or inspection request using the checklist below.",
      "Submit through the court's official channel and retain the dated receipt and application number.",
      "Follow up as per the published timeline; if delayed or refused, request the written reason and inquire about the appeal or records-access route."
    ]
  },
  "directoryRecordTemplate": [
    {
      "recordType": "Court and case identity",
      "requiredEvidence": [
        "Court name",
        "Case type",
        "Case number",
        "Order date",
        "Applicant name and relationship"
      ],
      "statusOptions": [
        "Verified from order document",
        "Partially verified",
        "Awaiting confirmation",
        "Not available"
      ]
    },
    {
      "recordType": "Request route and eligibility",
      "requiredEvidence": [
        "Selected route (ordinary, urgent, inspection)",
        "Official rule or office confirmation",
        "Applicant eligibility for the selected route"
      ],
      "statusOptions": [
        "Confirmed from official source",
        "Partially confirmed",
        "Awaiting confirmation",
        "Not applicable"
      ]
    },
    {
      "recordType": "Fee and form status",
      "requiredEvidence": [
        "Current fee amount",
        "Accepted payment method",
        "Required form and obtainment method"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Not available"
      ]
    },
    {
      "recordType": "Turnaround and delivery",
      "requiredEvidence": [
        "Published turnaround time",
        "Delivery method (in-person, post, digital)",
        "Acknowledgement or tracking procedure"
      ],
      "statusOptions": [
        "Verified from official source",
        "Partially verified",
        "Awaiting confirmation",
        "Not specified"
      ]
    }
  ],
  "decisionPaths": [
    {
      "question": "Is the court jurisdiction confirmed?",
      "ifYes": "Proceed to capture case details and select request route.",
      "ifNo": "Identify the court from the order document or notice. If uncertain, confirm with the court registry.",
      "ifUnknown": "Mark jurisdiction as unknown and do not proceed without confirmed court identity."
    },
    {
      "question": "Is the case type and number recorded?",
      "ifYes": "Proceed to confirm order date and applicant relationship.",
      "ifNo": "Gather available case documents or contact the court registry for case identification.",
      "ifUnknown": "Do not proceed without confirmed case details."
    },
    {
      "question": "Is the requested route (ordinary, urgent, inspection) supported by official rules?",
      "ifYes": "Use the stated route and follow its published procedure.",
      "ifNo": "Confirm the available routes with the court office. Do not assume an urgent or inspection route exists.",
      "ifUnknown": "Ask the court registry which routes are available for the given case type and order."
    },
    {
      "question": "Are the current fee and form requirements confirmed from an official source?",
      "ifYes": "Record the fee amount, payment method and form details. Proceed with preparation.",
      "ifNo": "Contact the court's copy department or registry office. Do not estimate fees or assume form requirements.",
      "ifUnknown": "Mark fee and form status as unknown. Seek clarification before proceeding."
    },
    {
      "question": "Is the applicant's relationship to the case identified?",
      "ifYes": "Record the relationship and proceed with the preparation checklist.",
      "ifNo": "Determine the applicant's relationship (petitioner, respondent, affected party, legal heir, etc.). If uncertain, seek clarification from the court registry.",
      "ifUnknown": "Mark applicant relationship as unknown. This may affect eligibility for certain routes or fee concessions."
    }
  ],
  "faq": [
    {
      "question": "Can this guide submit a certified-copy application to the court?",
      "answer": "No. This guide is a preparation aid only. It does not submit applications, pay fees or interact with any court authority. Submit the application through the court's official channel."
    },
    {
      "question": "Are fees or timelines shown live?",
      "answer": "No. Fees and timelines are shown only when an official source is available within the guide. Always verify current amounts and times with the court's copy department or registry office."
    },
    {
      "question": "Can I use this guide for any court or case type?",
      "answer": "Procedures vary significantly by jurisdiction (district, high court, supreme court) and case type (civil, criminal, family, tax, etc.). This guide provides general preparation steps. Confirm the competent court office and applicable procedural rules for your specific court and case."
    },
    {
      "question": "What if the ordinary route is not available or is denied?",
      "answer": "Ask the court registry whether an urgent or expedited route is available, or whether inspection of the order is possible. If no route is available, consult a qualified legal professional for advice on alternative ways to obtain the order copy."
    },
    {
      "question": "Does inspection of the order produce a certified copy?",
      "answer": "No. Inspection allows you to view the order on-site but does not provide a certified copy. A separate certified-copy request is required, following the court's published procedure."
    },
    {
      "question": "What personal information should I not enter?",
      "answer": "Do not enter passwords, OTPs, full identity numbers, bank details or other sensitive identifiers in this guide. Keep preparation notes minimal and retain them in your own records."
    },
    {
      "question": "What if the case is sealed or confidential?",
      "answer": "If the order or judgment is sealed or subject to confidentiality restrictions, certified-copy access may be limited. Consult the court registry or a qualified legal professional for guidance on sealed-case procedures."
    }
  ],
  "verificationRules": [
    {
      "rule": "Authority",
      "test": "Court name and case details are named by an official order document.",
      "failureLabel": "Authority unknown"
    },
    {
      "rule": "Case details",
      "test": "Case type, number and order date are captured from the order.",
      "failureLabel": "Case details unknown"
    },
    {
      "rule": "Route",
      "test": "Selected request route is described only where official rules support it.",
      "failureLabel": "Route unsupported"
    },
    {
      "rule": "Fee",
      "test": "No fee is estimated or transferred from another court.",
      "failureLabel": "Charge unsupported"
    },
    {
      "rule": "Form",
      "test": "No form requirement is assumed without official confirmation.",
      "failureLabel": "Form requirement unsupported"
    },
    {
      "rule": "Timeline",
      "test": "No turnaround time is implied unless published by the court.",
      "failureLabel": "Timeline unsupported"
    },
    {
      "rule": "Privacy",
      "test": "Only minimal non-sensitive enquiry details are used.",
      "failureLabel": "Remove personal data"
    },
    {
      "rule": "Verification",
      "test": "Conflicts and outdated records are visibly flagged.",
      "failureLabel": "Clarification required"
    }
  ]
};