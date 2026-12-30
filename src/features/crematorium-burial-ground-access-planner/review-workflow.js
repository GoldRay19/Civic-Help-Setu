/** Safe record review and application follow-up helpers. */
export const REVIEW_STAGES=Object.freeze([
{id:"source",label:"Official source",checks:["Confirm department and programme identity","Record source URL and publication date","Check effective date and amendments"]},
{id:"jurisdiction",label:"Jurisdiction",checks:["Confirm location and responsible office","Check central or state delegation","Verify official intake channel"]},
{id:"eligibility",label:"Eligibility or service scope",checks:["Read current official criteria","Separate general guidance from individual decision","Refer uncertain cases to the authority"]},
{id:"documents",label:"Evidence preparation",checks:["Use only documents required by the official process","Keep private documents in protected official systems","Remove unrelated personal information"]},
{id:"submission",label:"Submission",checks:["Review entries before submission","Save official acknowledgement","Do not share passwords or one-time codes"]},
{id:"follow-up",label:"Follow-up",checks:["Check published status channel","Use the official grievance route","Record the response reference and date"]}
]);
export const CASE_TRANSITIONS=Object.freeze({
draft:["source-checked","cancelled"],"source-checked":["ready","needs-clarification"],ready:["submitted","cancelled"],submitted:["acknowledged","under-review","needs-correction"],acknowledged:["under-review","needs-correction"],"under-review":["approved","declined","needs-correction","referred"],"needs-correction":["ready","submitted"],"needs-clarification":["source-checked","referred"],referred:["under-review","resolved"],approved:["resolved"],declined:["appeal-prepared","resolved"],"appeal-prepared":["submitted","resolved"],resolved:[],cancelled:[]
});
export function canMoveCase(from,to){return(CASE_TRANSITIONS[from]||[]).includes(to);}
export function nextCaseActions(status){return[...(CASE_TRANSITIONS[status]||[])];}
export function validateSourceEvidence(item={}){const required=["authority","officialUrl","publicationDate","reviewedDate"];const missing=required.filter(k=>!String(item[k]||"").trim());const warnings=[];if(item.officialUrl&&!/^https:\/\//i.test(item.officialUrl))warnings.push("Use an official HTTPS source.");if(item.publicationDate&&item.reviewedDate&&item.reviewedDate<item.publicationDate)warnings.push("Review date precedes publication date.");if(item.containsSensitiveData)warnings.push("Remove sensitive personal or financial information.");return{valid:missing.length===0&&warnings.length===0,missing,warnings};}
export function buildFollowUp(status,acknowledgement){return{status,nextActions:nextCaseActions(status),hasAcknowledgement:Boolean(acknowledgement),guidance:"Follow only the published official channel and deadline; do not infer a response period."};}
export function summarizeSourceQuality(items=[]){return items.reduce((s,x)=>{s.total++;if(x.officialUrl)s.withSource++;if(x.reviewedDate)s.reviewed++;if(x.containsSensitiveData)s.sensitive++;return s;},{total:0,withSource:0,reviewed:0,sensitive:0});}
