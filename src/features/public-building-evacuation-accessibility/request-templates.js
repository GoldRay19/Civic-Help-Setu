export const REQUEST_TEMPLATES = Object.freeze([
{id:'public-plan',title:'Public evacuation information',purpose:'Request public-facing guidance only.',questions:['Where can visitors find current evacuation instructions?','Are instructions available in an accessible digital format?','Which office updates the public notice?']},
{id:'accessible-exit',title:'Accessible exit information',purpose:'Understand accessible visitor routes without requesting sensitive floor plans.',questions:['Which public exits are accessible to visitors?','What alternative arrangement is available when a public lift is unavailable?','How can a visitor request assistance?']},
{id:'assistance-process',title:'Evacuation assistance process',purpose:'Request a general process, not personal assistance rosters.',questions:['What is the public process for requesting evacuation assistance?','Which public help point receives the request?','How is information provided in an accessible format?']},
{id:'blocked-exit',title:'Blocked public exit or route',purpose:'Report an observed obstruction factually.',questions:['Who inspects and clears the public route?','What is the official reporting channel?','Can a reference number and update be provided?']},
{id:'assembly-access',title:'Accessible public assembly guidance',purpose:'Ask for general visitor guidance without revealing sensitive arrangements.',questions:['Is public assembly guidance available?','How is accessible participation supported?','Where can visitors find the published guidance?']},
{id:'signage',title:'Missing or unreadable public signage',purpose:'Request a public information correction.',questions:['Who maintains public evacuation signage?','How can missing information be reported?','When will a public update be available?']},
{id:'maintenance',title:'Public-area maintenance follow-up',purpose:'Track a reported barrier or access issue.',questions:['Has the reported issue been inspected?','Which office is responsible for corrective action?','What is the public update route?']},
]);
export function getRequestTemplate(id){return REQUEST_TEMPLATES.find(item=>item.id===id)||null;}
export function buildTemplateQuestions(template,context={}) {
 if(!template)return [];
 const clean=value=>String(value||'').replace(/[<>]/g,'').trim().slice(0,300);
 return [`Facility: ${clean(context.facility)||'[Public facility]'}`,`Jurisdiction: ${clean(context.jurisdiction)||'[Authority / jurisdiction]'}`,`Purpose: ${template.purpose}`,'',...template.questions.map((question,index)=>(index+1)+'. '+question),'',`Observed issue: ${clean(context.observation)||'[If applicable, describe a public-area observation]'}`,'','Please share only information suitable for public disclosure. I am not requesting restricted security layouts, access codes, staff deployment information or personal records.'];
}
export function buildAccessibleFormatRequest(format,language='') {
 const accepted=['screen-reader-friendly HTML','accessible PDF','large print','plain text','Braille','audio'];
 const selected=accepted.includes(format)?format:'plain text';
 return `Please provide the public evacuation and accessibility guidance in ${selected}${language?` and, if available, in ${String(language).replace(/[<>]/g,'').slice(0,80)}`:''}. Please ensure headings, links and instructions are understandable without relying only on colour or images.`;
}
export function routeConcern({category,immediateDanger=false}) {
 if(immediateDanger)return {route:'Locally designated emergency service or on-site emergency response',note:'Do not wait for an information request response. Follow posted local emergency instructions.'};
 if(category==='blocked-exit'||category==='hazard')return {route:'Facility manager / public safety officer, then competent local fire or building authority',note:'Report only the directly observed public-area obstruction.'};
 if(category==='accessibility')return {route:'Facility accessibility contact or administration, then competent local accessibility authority',note:'Describe the access barrier without sharing anyone’s diagnosis or personal details.'};
 return {route:'Facility administration or public information office',note:'Ask for the publicly shareable policy and current contact route.'};
}
