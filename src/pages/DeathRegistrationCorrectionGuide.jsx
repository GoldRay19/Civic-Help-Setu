import GuideWorkspace from '../components/issue-guides/GuideWorkspace';
const CONFIG={
  "issue": 4786,
  "title": "Death Registration Certificate Delayed Entry and Record Correction Guide",
  "intro": "Prepare for delayed registration, certificate copies or corrections through the responsible local registrar. Requirements depend on place and date of occurrence and applicable state rules.",
  "steps": [
    "Identify the place of occurrence and registrar responsible for that area.",
    "Check current rules for delayed entry, late reporting and any required order or authorisation.",
    "For an existing record, confirm the official procedure for a correction or certified copy.",
    "Prepare only document categories listed by the registrar; avoid sharing identity numbers or medical records here.",
    "Submit through the official registrar channel and retain the acknowledgement securely.",
    "For refusal or delay, request written reasons and use the published escalation or grievance route."
  ],
  "topics": [
    "Local registrar jurisdiction",
    "Delayed registration",
    "Late reporting process",
    "Certificate copy",
    "Record correction",
    "Escalation and grievance"
  ]
};
export default function DeathRegistrationCorrectionGuide(){return <GuideWorkspace config={CONFIG} storageKey="civic-guide-4786-v1"/>;}