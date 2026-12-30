export const VALIDATION_CHECKS=Object.freeze([
{id:"official-source",label:"Official source verified"},
{id:"publication-date",label:"Publication date recorded"},
{id:"jurisdiction",label:"Responsible jurisdiction confirmed"},
{id:"privacy",label:"Sensitive personal data excluded"},
{id:"acknowledgement",label:"Acknowledgement reference retained"},
{id:"follow-up",label:"Official follow-up channel identified"}
]);
export function validatePublicReference(record={}) {
 const missing=["authority","officialUrl","publicationDate","reviewedDate"].filter(key=>!String(record[key]||"").trim());
 const warnings=[];
 if(record.officialUrl&&!/^https:\/\//i.test(record.officialUrl))warnings.push("Use a secure official HTTPS source.");
 if(record.sensitiveData)warnings.push("Remove sensitive data before public display.");
 return {valid:missing.length===0&&warnings.length===0,missing,warnings};
}
export function redactPublicSummary(record={}) {
 return {reference:String(record.publicReference||"Not supplied").slice(0,120),authority:String(record.authority||"Not confirmed").slice(0,160),source:String(record.officialUrl||"Not supplied").slice(0,500),reviewedDate:String(record.reviewedDate||"Not recorded")};
}
