export const CASE_REVIEW_STEPS=Object.freeze([
{id:"source",label:"Official source",checks:["Confirm issuing authority","Record current publication date","Check amendments"]},
{id:"scope",label:"Jurisdiction",checks:["Confirm responsible office","Check service-area boundaries","Verify official appeal route"]},
{id:"evidence",label:"Evidence",checks:["Use current official checklist","Keep acknowledgement references","Avoid unnecessary documents"]},
{id:"privacy",label:"Privacy",checks:["Remove identity numbers","Protect bank and contact data","Use redacted public references"]},
{id:"submission",label:"Submission",checks:["Use verified official channel","Save receipt","Never share passwords or OTPs"]},
{id:"follow-up",label:"Follow-up",checks:["Check published status","Use grievance process","Record response date"]}
]);
export function validateCaseSource(record={}) {
 const missing=["authority","officialUrl","publicationDate","reviewedDate"].filter(k=>!String(record[k]||"").trim());
 const warnings=[];
 if(record.officialUrl&&!/^https:\/\//i.test(record.officialUrl))warnings.push("Use an official HTTPS source.");
 if(record.sensitiveData)warnings.push("Remove sensitive information before public display.");
 return {valid:missing.length===0&&warnings.length===0,missing,warnings};
}
export function summarizeCase(record={}) {
 return {reference:String(record.publicReference||"Not supplied"),authority:String(record.authority||"Not confirmed"),source:String(record.officialUrl||"Not supplied"),reviewed:String(record.reviewedDate||"Not recorded"),nextStep:"Confirm the latest official instruction and receiving channel."};
}
