import GuideWorkspace from '../components/issue-guides/GuideWorkspace';
const CONFIG={
  "issue": 4788,
  "title": "Marriage Registration Appointment and Certificate Correction Guide",
  "intro": "Identify the correct marriage registration authority and understand appointment and certificate-correction routes. Applicable law, jurisdiction and procedures depend on the place and circumstances of registration.",
  "steps": [
    "Identify the registration location and local registrar or competent authority.",
    "Confirm which registration framework and rules apply before selecting a form or appointment route.",
    "Check the official notice for appointment availability, required document categories and fees.",
    "For a correction, identify the exact entry and the authority's evidence and procedure.",
    "Submit through the registrar's official channel and retain the acknowledgement and receipt.",
    "If rejected or delayed, ask for written reasons and follow the published appeal or grievance route."
  ],
  "topics": [
    "Registrar jurisdiction",
    "Applicable registration framework",
    "Appointment route",
    "Document categories",
    "Certificate correction",
    "Appeal and grievance"
  ]
};
export default function MarriageRegistrationCorrectionGuide(){return <GuideWorkspace config={CONFIG} storageKey="civic-guide-4788-v1"/>;}