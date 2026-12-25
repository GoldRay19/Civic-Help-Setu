import GuideWorkspace from '../components/issue-guides/GuideWorkspace';
const CONFIG={
  "issue": 4789,
  "title": "Senior Citizen Maintenance Tribunal Filing Preparation and Hearing Information",
  "intro": "Prepare a neutral chronology and understand publicly available tribunal filing and hearing information. This is general information, not legal advice or a prediction of an outcome.",
  "steps": [
    "Identify the tribunal and competent authority for the relevant district/state under the applicable law.",
    "Read current state rules and official filing instructions, including any prescribed form.",
    "Prepare a dated, factual chronology and a list of documents to discuss with an authorised adviser.",
    "Check how the tribunal publishes cause lists, hearing notices and case-status information.",
    "Ask the tribunal registry or district legal services authority about accessible filing assistance.",
    "Keep case papers private and seek qualified legal support for urgent safety or legal questions."
  ],
  "topics": [
    "Territorial jurisdiction",
    "Filing channel and form",
    "Chronology preparation",
    "Document categories",
    "Cause list and hearing information",
    "Legal services support"
  ]
};
export default function SeniorCitizenTribunalPreparation(){return <GuideWorkspace config={CONFIG} storageKey="civic-guide-4789-v1"/>;}