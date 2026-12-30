/** Reusable review workflow and status transitions for public infrastructure reports. */
export const REVIEW_STAGES = Object.freeze([
 {id:"intake",label:"Intake",checks:["Record public asset reference","Capture report date","Remove personal identifiers"]},
 {id:"source-review",label:"Source review",checks:["Check official asset owner","Verify public source URL","Record the latest publication date"]},
 {id:"jurisdiction",label:"Jurisdiction",checks:["Confirm ward or service boundary","Identify delegated maintenance body","Check the official complaint route"]},
 {id:"triage",label:"Triage",checks:["Separate observation from verified fact","Check whether an immediate hazard is described","Avoid assigning an unpublished repair deadline"]},
 {id:"follow-up",label:"Follow-up",checks:["Store acknowledgement reference","Check for a published work-order update","Record the date of the next review"]},
 {id:"closure",label:"Closure review",checks:["Check authority completion evidence","Record any unresolved public concern","Retain a source and review date"]}
]);
export const REPORT_STATUS_TRANSITIONS = Object.freeze({
 reported:["acknowledged","withdrawn"],
 acknowledged:["under-review","referred","withdrawn"],
 "under-review":["scheduled","referred","unresolved"],
 scheduled:["in-progress","rescheduled","unresolved"],
 "in-progress":["completed","paused","unresolved"],
 paused:["scheduled","in-progress","unresolved"],
 referred:["acknowledged","under-review","unresolved"],
 completed:["reopened"],
 reopened:["under-review","scheduled","unresolved"],
 rescheduled:["scheduled","unresolved"],
 withdrawn:[],
 unresolved:["under-review","referred","completed"]
});
export function canTransition(from,to){return(REPORT_STATUS_TRANSITIONS[from]||[]).includes(to);}
export function getNextStatuses(status){return[...(REPORT_STATUS_TRANSITIONS[status]||[])];}
export function validateReviewEvidence(evidence={}) {
 const required=["assetReference","reportDate","authority","sourceUrl","reviewedOn"];
 const missing=required.filter(key=>!String(evidence[key]||"").trim());
 const warnings=[];
 if(evidence.sourceUrl&&!/^https:\/\//i.test(evidence.sourceUrl)) warnings.push("Use an official HTTPS source.");
 if(evidence.reportDate&&evidence.reviewedOn&&evidence.reviewedOn<evidence.reportDate) warnings.push("Review date precedes report date.");
 if(evidence.containsPersonalData===true) warnings.push("Remove personal data before public display.");
 return {valid:missing.length===0&&warnings.length===0,missing,warnings};
}
export function buildFollowUpPlan(status,hasAcknowledgement=false) {
 const next=getNextStatuses(status);
 return {currentStatus:status,nextAllowedStatuses:next,needsAcknowledgement:!hasAcknowledgement,reminder:"Use the authority's published follow-up channel; do not assume a statutory response period."};
}
export function summarizeEvidence(records=[]) {
 return records.reduce((summary,item)=>{
  summary.total+=1;
  if(item.sourceUrl)summary.withSource+=1;
  if(item.reviewedOn)summary.reviewed+=1;
  if(item.containsPersonalData)summary.privacyReview+=1;
  return summary;
 },{total:0,withSource:0,reviewed:0,privacyReview:0});
}
