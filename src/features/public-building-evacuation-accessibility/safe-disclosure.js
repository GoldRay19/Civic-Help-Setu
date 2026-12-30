export const RESTRICTED_DISCLOSURE_TOPICS = Object.freeze([
{id:'detailed-floor-plan',label:'Detailed floor-by-floor evacuation or security plan',reason:'Detailed layouts can expose building vulnerabilities.',safeAlternative:'Ask for visitor-facing evacuation instructions and public exit signage.'},
{id:'access-control',label:'Door codes, access cards or control-system details',reason:'Credentials and access-control design are security-sensitive.',safeAlternative:'Ask how a visitor can obtain assistance or report an inaccessible entrance.'},
{id:'security-posts',label:'Guard positions, patrol schedules or security rosters',reason:'Staff deployment information can create security risks.',safeAlternative:'Ask which public-facing office receives a safety report.'},
{id:'camera-layout',label:'CCTV locations, blind spots or monitoring coverage',reason:'Surveillance details may reveal security gaps.',safeAlternative:'Ask how to report an incident and preserve a reference number.'},
{id:'critical-systems',label:'Alarm panel, electrical isolation or utility control locations',reason:'Control-system locations may be sensitive.',safeAlternative:'Ask for the public emergency response and maintenance contact.'},
{id:'personal-rosters',label:'Named staff, visitor or occupant movement lists',reason:'Personal data is unnecessary for public information requests.',safeAlternative:'Ask for role-based assistance arrangements and an official contact channel.'},
{id:'medical-records',label:'Individual medical, disability or assistance records',reason:'Health and disability information is sensitive.',safeAlternative:'Ask for a general assistance process without identifying anyone.'},
{id:'vulnerability-report',label:'Unpublished structural vulnerability or exploitable weakness details',reason:'Detailed vulnerability disclosure can create safety risks.',safeAlternative:'Report the observed hazard privately and request a public status update.'},
]);
export const SAFE_PUBLIC_REQUESTS = Object.freeze([
{id:'visitor-instructions',title:'Visitor-facing evacuation instructions',request:'Please provide the current public visitor-facing evacuation instructions and explain where they are displayed.'},
{id:'accessible-route',title:'Accessible public exit information',request:'Please identify accessible public exit routes and alternative arrangements for visitors who cannot use stairs.'},
{id:'assistance-process',title:'General assistance request process',request:'Please explain how a visitor can request evacuation assistance, including the public contact point.'},
{id:'public-signage',title:'Public safety signage and information',request:'Please confirm where visitors can find current public evacuation notices.'},
{id:'maintenance-report',title:'Public-area obstruction reporting',request:'Please identify the official process for reporting an obstructed public exit or accessible route.'},
{id:'training-summary',title:'Public safety awareness summary',request:'Please provide any public safety awareness information suitable for publication.'},
{id:'accessible-format',title:'Accessible-format information',request:'Please provide public guidance in a screen-reader-friendly or large-print format.'},
{id:'response-contact',title:'Responsible office and acknowledgement route',request:'Please identify the responsible facility office and official channel for tracking this request.'},
]);
export function classifyDisclosureRequest(text) {
 const value=String(text||'').toLowerCase();
 const matches=RESTRICTED_DISCLOSURE_TOPICS.filter(topic=>topic.label.toLowerCase().split(/[,/ ]+/).filter(term=>term.length>4).some(term=>value.includes(term)));
 return {restricted:matches.length>0,matches,message:matches.length?'This wording may seek security-sensitive or personal information. Replace it with a public-facing alternative.':'No restricted topic was detected by the basic wording check. Review manually before sending.'};
}
export function buildSafeDisclosureChecklist() {
 return ['Request visitor-facing instructions rather than internal security plans.','Ask for accessible public routes and general assistance procedures.','Describe an observed obstruction without entering restricted areas.','Do not identify visitors, staff or people needing assistance.','Do not include access codes, camera details or security-control information.','Use the facility manager or competent authority published contact channel.','Keep acknowledgement references privately and share only when necessary.','If there is immediate danger, follow local emergency instructions rather than waiting for an information response.'];
}
export function evaluatePublicRequest({purpose,details,includesPersonalData=false}) {
 const disclosure=classifyDisclosureRequest(details); const issues=[];
 if(!String(purpose||'').trim()) issues.push('State the public information or accessibility purpose.');
 if(disclosure.restricted) issues.push(disclosure.message);
 if(includesPersonalData) issues.push('Remove visitor, staff, medical and other personal details.');
 return {ready:issues.length===0,issues,restrictedMatches:disclosure.matches.map(item=>item.id)};
}
export function buildPrivateHazardReport({facility,location,observedOn,barrier,immediateRisk}) {
 const clean=value=>String(value||'').replace(/[<>]/g,'').trim().slice(0,500);
 return ['Subject: Safety / accessibility concern in a public area','',`Facility: ${clean(facility)||'[Public facility]'}`,`Public area: ${clean(location)||'[General public area]'}`,`Observed on: ${clean(observedOn)||'[Date and time]'}`,`Observed barrier: ${clean(barrier)||'[Describe the obstruction factually]'}`,`Immediate risk: ${clean(immediateRisk)||'[Describe only what is directly observed]'}`,'','Please confirm receipt and route this concern to the responsible safety or accessibility officer. Please advise on any safe temporary public arrangement while the issue is reviewed.','','I have not entered restricted areas or included personal details. This report describes an observation and does not make a finding about cause or responsibility.','','Regards,','[Sender to complete]'].join('\n');
}
