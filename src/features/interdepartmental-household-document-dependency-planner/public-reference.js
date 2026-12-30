export function hasReviewedOfficialSource(record={}) {
 return Boolean(record.officialUrl&&record.reviewedDate&&/^https:\/\//i.test(record.officialUrl));
}
export function containsSensitiveFields(record={}) {
 return ["identityNumber","bankAccount","password","oneTimeCode","privatePhone"].some(key=>Boolean(record[key]));
}
export function publicReferenceOnly(record={}) {
 return {reference:String(record.publicReference||"").slice(0,100),authority:String(record.authority||"").slice(0,120),source:String(record.officialUrl||"").slice(0,400)};
}
