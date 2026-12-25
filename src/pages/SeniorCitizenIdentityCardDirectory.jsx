import GuideWorkspace from '../components/issue-guides/GuideWorkspace';
const CONFIG={
  "issue": 4790,
  "title": "Senior Citizen Identity Card and Local Concession Issuance Directory",
  "intro": "Find out whether the relevant state/UT or local authority issues a senior-citizen identity card. Keep card services distinct from separate concessions.",
  "steps": [
    "Select the state/UT and identify the department responsible for senior-citizen welfare or identity cards.",
    "Check whether the state issues a dedicated card, uses another identity document or has no separate card service.",
    "Verify age/residence criteria, application mode, fee and document categories from the official notice.",
    "Check separately which transport, health, municipal or other concessions are offered and by which authority.",
    "Use the issuing authority's official application/helpdesk and keep the acknowledgement securely.",
    "If a local concession is unavailable, ask the provider for its published eligibility and complaint route."
  ],
  "topics": [
    "State/UT identity card",
    "Age and residence criteria",
    "Application channel",
    "Transport concessions",
    "Local service concessions",
    "Helpdesk and grievance"
  ]
};
export default function SeniorCitizenIdentityCardDirectory(){return <GuideWorkspace config={CONFIG} storageKey="civic-guide-4790-v1"/>;}