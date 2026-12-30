export const DECISION_WORKFLOW = {
  "heading": "Public waterbody restoration and jurisdiction decision review",
  "issueTypes": [
    {
      "value": "pollution",
      "label": "Waterbody pollution concern",
      "office": "State Pollution Control Board / local authority",
      "nextStep": "Describe the observed condition and ask which authority handles the issue."
    },
    {
      "value": "encroachment",
      "label": "Suspected encroachment report",
      "office": "Revenue / survey authority and waterbody owner",
      "nextStep": "Check official land and boundary records before making a legal allegation."
    },
    {
      "value": "restoration",
      "label": "Restoration, desilting or maintenance query",
      "office": "Lake development authority / municipal engineering",
      "nextStep": "Find the current public restoration plan or works notice."
    },
    {
      "value": "boundary",
      "label": "Waterbody boundary or ownership enquiry",
      "office": "Revenue / survey department",
      "nextStep": "Request confirmation from the competent record-owning authority."
    },
    {
      "value": "access",
      "label": "Public access or obstruction issue",
      "office": "Municipal body / waterbody authority",
      "nextStep": "Describe the public access issue without entering restricted or unsafe areas."
    },
    {
      "value": "response",
      "label": "Authority response or complaint referral",
      "office": "Receiving department / district administration",
      "nextStep": "Retain the acknowledgement and ask for formal referral if ownership is unclear."
    }
  ],
  "evidence": [
    "Public waterbody name and broad locality",
    "Observation date and factual description",
    "Official land, survey or waterbody record URL",
    "Public restoration plan or notice",
    "Complaint acknowledgement or authority referral"
  ],
  "questions": [
    "Which authority owns or manages the waterbody?",
    "Is the concern pollution, access, restoration or a boundary query?",
    "What official land or asset record supports the boundary?",
    "Which department has acknowledged the report?"
  ],
  "safety": [
    "Do not publish private landholder details or unverified accusations.",
    "Do not enter restricted waterbody areas or unsafe banks to gather evidence.",
    "Avoid publishing precise locations of sensitive habitats or vulnerable wildlife."
  ]
};

export function selectWorkflowRoute(issueType) { return DECISION_WORKFLOW.issueTypes.find((item) => item.value === issueType) || DECISION_WORKFLOW.issueTypes[0]; }
export function assessWorkflowCase(input = {}) { const missing=[]; if(!String(input.locality||'').trim())missing.push('General locality or waterbody context'); if(!String(input.issueType||'').trim())missing.push('Concern type'); if(!String(input.notes||'').trim())missing.push('A short factual description'); return {ready:missing.length===0,missing,route:selectWorkflowRoute(input.issueType),questions:DECISION_WORKFLOW.questions,safety:DECISION_WORKFLOW.safety}; }
export function buildWorkflowNote(input = {}) { const safe=value=>String(value||'').trim().replace(/[<>]/g,'').slice(0,500); const route=selectWorkflowRoute(input.issueType); return [DECISION_WORKFLOW.heading,'','Locality / context: '+(safe(input.locality)||'To be confirmed'),'Concern: '+(route?.label||'Not selected'),'Suggested first contact: '+(route?.office||'Confirm locally'),'Suggested next step: '+(route?.nextStep||'Check the current official process.'),'Date: '+(safe(input.observedDate)||'Not recorded'),'','Factual description: '+(safe(input.notes)||'Not supplied'),'','Questions to confirm:',...DECISION_WORKFLOW.questions.map(item=>'- '+item),'','This is a preparation note, not an official complaint, legal determination or confirmation of service availability.'].join('\\n'); }
