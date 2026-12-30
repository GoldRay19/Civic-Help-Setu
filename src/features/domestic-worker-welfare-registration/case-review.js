/** Reusable case preparation and official-source review helpers. */
export const CASE_REVIEW_STEPS=Object.freeze([
{id:"source",label:"Check official source",tasks:["Confirm issuing authority","Record notice date","Check amendment status"]},
{id:"scope",label:"Confirm jurisdiction",tasks:["Identify local receiving body","Check delegated responsibilities","Confirm appeal channel"]},
{id:"evidence",label:"Prepare evidence",tasks:["Use current official form","Keep public reference number","Avoid unrelated personal records"]},
{id:"privacy",label:"Review privacy",tasks:["Remove identity and bank numbers","Protect private contact details","Obtain consent for shared records"]},
{id:"submission",label:"Submit safely",tasks:["Use verified official portal or office","Save acknowledgement","Never share passwords or OTPs"]},
{id:"followup",label:"Follow up",tasks:["Check published status channel","Use official grievance route","Record response date"]}
]);
export function validateCaseReference(record={}) {
 const required=["authority","officialUrl","publicationDate","jurisdiction"];
 const missing=required.filter(key=>!String(record[key]||"").trim());
 const warnings=[];
 if(record.officialUrl&&!/^https:\/\//i.test(record.officialUrl))warnings.push("Use an official HTTPS source.");
 if(record.containsSensitiveData)warnings.push("Remove sensitive personal or community information.");
 return {valid:missing.length===0&&warnings.length===0,missing,warnings};
}
export function createFollowUpSummary(record={}) {
 return ["Public reference: "+String(record.publicReference||"Not provided"),"Authority: "+String(record.authority||"Not confirmed"),"Source: "+String(record.officialUrl||"Not provided"),"Last checked: "+String(record.reviewedOn||"Not recorded"),"Next step: verify the current official status and published grievance route."].join("\n");
}
export function needsHumanReview(record={}) {
 return Boolean(record.conflictingSources||record.containsSensitiveData||!record.officialUrl||!record.jurisdiction);
}
