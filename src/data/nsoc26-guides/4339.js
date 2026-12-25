export default {
  "id": "4339",
  "title": "[NSOC26][level3][feature] Village Common Land and Public Asset Encroachment Evidence Navigator",
  "subtitle": "Document public-land concerns using lawful public records, dated observations, map references, and the correct revenue or local-body reporting route",
  "summary": "Help communities document public-land concerns using lawful public records, dated observations, map references, and the correct revenue or local-body reporting route. This guide does not decide title, eligibility or compensation. It supports evidence collection, source tracking and structured reporting.",
  "focus": "Separates statutory requirements, official guidance and community observations. Uses stable IDs, idempotent import/update and versioned records for different state and local implementations. Supports search by plain-language terms and structured attributes with composable filters and deterministic sorting.",
  "jurisdictionNote": "Village common land and public asset administration is primarily state/region-specific. Rules for recording, reporting encroachment, requesting inspection and correcting records vary significantly. Confirm the competent authority and applicable procedures for your state or union territory before acting.",
  "steps": [
    {
      "title": "Identify the parcel and its recorded use",
      "detail": "Determine the village, survey number (Khasra, Hissa, etc.) and the recorded land class (common, grazing, community-use, pond, path, etc.). Check the Record of Rights, 7/12 extract, Bhu Naksha or equivalent regional record. Note the custodian department and order date if available."
    },
    {
      "title": "Gather official sources and map references",
      "detail": "Collect the official map, survey sheet, reservation or allotment order, and any mutation or transfer records. Record the publication date, scale, source URL and verification date for each source. If an online view is older than the office copy, note the discrepancy.",
      "note": "Store source metadata (jurisdiction, URL, publication date, verification date) alongside each record. Represent uncertainty and missing source material without filling gaps by assumption."
    },
    {
      "title": "Separate records from claims and community accounts",
      "detail": "Distinguish between: (a) public records (Record of Rights, cadastral map, reservation order), (b) community accounts (residents' years of grazing or shared path use — record these separately as accounts, as a missing online entry alone cannot settle customary rights), and (c) disputed title (a mutation records a change in revenue records but does not itself confer title). If ownership is contested, seek qualified local legal advice about the competent forum.",
      "note": "The guide keeps statutory requirements, official guidance and community observations in separate sections. Never imply official filing or approval without confirmed integration evidence."
    },
    {
      "title": "Check for possible encroachment or blocked access",
      "detail": "If you observe a visible change (new fencing, structures, altered boundaries), do not enter the parcel, confront anyone, move markers or remove fencing. Stay in a safe public place. Avoid publishing names, faces or accusations. If threatened, leave and seek local emergency help.",
      "note": "Record the observation date, visible change, nearby public landmark and parcel number (if known). Keep personal evidence private. Label user reports as unverified until reviewed by an appropriate process."
    },
    {
      "title": "Identify the competent authority and reporting route",
      "detail": "Use the government directory or district website to find the revenue officer, tehsildar, patwari or Gram Panchayat secretary responsible for the land class. Confirm the official channel for filing an inspection request or encroachment complaint. Keep the acknowledgement and request a written outcome before deciding whether to follow up with the district office.",
      "note": "Procedures vary by state. The guide provides jurisdiction-specific correction and report guidance for multiple regions. Never assume a single national route applies."
    },
    {
      "title": "Submit a verification request and retain records",
      "detail": "Submit copies through the verified office channel, keep originals and request a dated acknowledgement. Record the submission date, reference number and the officer's name. Save the acknowledgement safely — do not publish submission details or personal identifiers in public posts or shared devices.",
      "note": "Retain the acknowledgement and written outcome in a private place. Do not upload or share unnecessary identity or financial records."
    },
    {
      "title": "Follow up and document the outcome",
      "detail": "If the certificate or inspection result is not reflected, contact the competent authority using its published channel and request a written status. Record the follow-up date, reference and any deficiencies noted. Use the official grievance route for escalation, not unverified agents.",
      "note": "Keep all correspondence private. Label disputed records as unverified until reviewed. Provide correction and appeal mechanisms for disputed records."
    }
  ],
  "checklist": [
    {
      "id": "parcel-identification",
      "label": "Identify the parcel and its recorded use",
      "detail": " village, survey number and land class from the Record of Rights or equivalent record."
    },
    {
      "id": "sources-metadata",
      "label": "Gather official sources and map references",
      "detail": "Collect maps, orders and records. Record source metadata (jurisdiction, URL, publication date, verification date) for each."
    },
    {
      "id": "records-vs-claims",
      "label": "Separate records from claims and community accounts",
      "detail": "Distinguish public records, community accounts and disputed title. Note that a mutation does not confer title."
    },
    {
      "id": "encroachment-check",
      "label": "Check for possible encroachment or blocked access",
      "detail": "Observe and record visible changes without entering the parcel or confronting anyone."
    },
    {
      "id": "authority-reporting",
      "label": "Identify the competent authority and reporting route",
      "detail": "Find the responsible revenue officer or Gram Panchayat secretary and the official filing channel."
    },
    {
      "id": "submission-records",
      "label": "Submit a verification request and retain records",
      "detail": "Submit copies through the verified channel, keep originals, request a dated acknowledgement."
    },
    {
      "id": "follow-up-document",
      "label": "Follow up and document the outcome",
      "detail": "Contact the authority for a written status if needed. Record all correspondence privately."
    }
  ],
  "scenarios": [
    {
      "title": "New fencing appears on village common land",
      "response": "Stay in a safe public place. Do not enter the parcel, move markers or remove fencing. Record the date, description and nearby landmark. Submit a verification request to the Tehsildar or Gram Panchayat secretary through the official channel. Keep the acknowledgement and ask for a written outcome."
    },
    {
      "title": "Online land record differs from handwritten extract",
      "response": "Note the discrepancy and the date of each version. Ask the revenue office which is current and whether a correction application is needed. Supply old copies through the official service. Confirm the current form, certified-copy requirements and fees locally."
    },
    {
      "title": "Grazing reserve access path is blocked",
      "response": "Record the blockage date, description and parcel number if known. Ask the Panchayat secretary to record the concern. Under many state rules, the Panchayat reports such cases to the Tehsildar with a resolution. Use the district grievance portal for administrative follow-up."
    },
    {
      "title": "Pond or community-use parcel shows signs of unauthorized occupation",
      "response": "Do not confront occupants or move boundaries. Record the observation, submit a verification request to the revenue department, and keep the acknowledgement. If ownership is contested, seek qualified local legal advice about the competent forum."
    }
  ],
  "sourceHints": [
    "India: District revenue directory — https://igod.gov.in/districts; state-specific land portsals (e.g. Maharashtra: https://bhulekh.mahabhumi.gov.in, Rajasthan: https://apnakhata.rajasthan.gov.in, Karnataka: https:// landrecords.karnataka.gov.in).",
    "Record of Rights, 7/12 extract, Bhu Naksha, mutation register and reservation/allotment order are the primary authoritative sources. Publication dates and scales should be noted for each.",
    "For grievance escalation, confirm the competent revenue authority before using any State grievance portal or district collectorate channel."
  ],
  "version": "3.8.0-4339",
  "lastUpdated": "2026-12-25"
};
