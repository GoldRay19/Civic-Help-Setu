export function createRedactedSummary(record={}) {
  const allowed=["authority","officialUrl","publicationDate","reviewedDate","publicReference","status"];
  return allowed.reduce((out,key)=>{if(record[key])out[key]=String(record[key]).slice(0,300);return out;},{});
}
export function hasCurrentSource(record={},today=new Date().toISOString().slice(0,10)) {
  return Boolean(record.officialUrl&&record.reviewedDate&&record.reviewedDate<=today);
}
export function requiresManualReview(record={}) {
  return Boolean(record.containsSensitiveData||record.conflictingSources||!record.officialUrl);
}
