const PRIVATE_PATTERNS=[/\b\d{12}\b/,/\b(?:patient|child|beneficiary)\s*(?:name|id|date of birth|dob|record)\b/i,/\b(?:phone|mobile)\s*(?:number|no\.?)/i,/\b(?:medical record|diagnosis|allergy)\b/i,/\b(?:otp|password|pin)\b/i];
const SENSITIVE_COLD_CHAIN=/\b(?:vaccine batch|lot number|storage temperature|freezer temperature|stock quantity|cold room code|refrigerator alarm code)\b/i;
const UNSAFE_VIABILITY=/\b(?:vaccine is safe|vaccine is unsafe|still viable|discard the vaccine|use the vaccine)\b/i;
const clean=(v)=>String(v??'').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const norm=(v)=>clean(v).toLocaleLowerCase();
export function containsPatientData(v){return PRIVATE_PATTERNS.some((p)=>p.test(String(v||'')));}
export function containsColdChainOperationsData(v){return SENSITIVE_COLD_CHAIN.test(String(v||''));}
export function containsVaccineViabilityClaim(v){return UNSAFE_VIABILITY.test(String(v||''));}
export function secureSource(v){try{const u=new URL(String(v||''));return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
export function validDate(v,asOf=new Date().toISOString().slice(0,10)){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v||'')))return false;const d=new Date(v+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v&&v<=asOf;}
export function validateEntry(values,workflow,asOf=new Date().toISOString().slice(0,10)){
 const errors={};
 for(const field of workflow.fields){const value=clean(values[field.name]);if(field.required&&!value)errors[field.name]='This field is required.';if(field.maxLength&&value.length>field.maxLength)errors[field.name]='Keep this entry within '+field.maxLength+' characters.';if(containsPatientData(value))errors[field.name]='Remove patient, beneficiary, identity and medical details.';if(containsColdChainOperationsData(value))errors[field.name]='Do not publish vaccine batch, stock or cold-chain operational details.';if(field.type==='date'&&value&&!validDate(value,asOf))errors[field.name]='Enter a valid date that is not in the future.';if(field.type==='url'&&value&&!secureSource(value))errors[field.name]='Use an HTTPS source without embedded credentials.';if(field.type==='select'&&value&&!field.options.includes(value))errors[field.name]='Choose a listed option.';}
 if(values.publicSummary&&containsVaccineViabilityClaim(values.publicSummary))errors.publicSummary='Do not judge vaccine viability or safety; use only authority-published service status.';
 if(values.status==='restored'&&!secureSource(values.sourceUrl))errors.sourceUrl='A restored status requires a current health authority source.';
 return errors;
}
export function findDuplicate(values,records,workflow){const keys=workflow.duplicateKeys||[];const key=keys.map((k)=>norm(values[k])).join('|');return key.replace(/\|/g,'')?records.find((r)=>keys.map((k)=>norm(r[k])).join('|')===key)||null:null;}
export function classifyRecord(record,workflow,asOf=new Date().toISOString().slice(0,10)){
 if(record.status==='withdrawn')return{state:'withdrawn',label:'Withdrawn immunisation service notice'};
 if(!secureSource(record.sourceUrl)||!validDate(record.verifiedAt,asOf))return{state:'unverified',label:'Health authority source or last-check date is missing'};
 const age=(Date.parse(asOf+'T00:00:00Z')-Date.parse(record.verifiedAt+'T00:00:00Z'))/86400000;
 if(age>(workflow.maxAgeDays||7))return{state:'stale',label:'Clinic continuity notice is stale; re-check with health authority'};
 return{state:'date-recorded',label:'Date recorded; no vaccine storage or viability judgement is made'};
}
export function canTransition(record,next,workflow){const current=record.status||'draft';if(!(workflow.transitions[current]||[]).includes(next))return{allowed:false,reason:'This local clinic continuity transition is not allowed.'};if(next==='restored'&&!secureSource(record.sourceUrl))return{allowed:false,reason:'A restored service status requires a current health authority source.'};return{allowed:true,reason:'Local status only; this page does not assess vaccine storage or viability.'};}
export function createEntry(values,sequence,workflow){return{...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,clean(v)])),localReference:'LOCAL-VAX-'+String(sequence).padStart(4,'0'),createdAt:new Date().toISOString(),status:values.status||workflow.initialStatus||'draft',localOnly:true};}
export function summarize(records,workflow,asOf=new Date().toISOString().slice(0,10)){const states=records.map((r)=>classifyRecord(r,workflow,asOf).state);return{total:records.length,stale:states.filter((s)=>s==='stale').length,unverified:states.filter((s)=>s==='unverified').length,withdrawn:states.filter((s)=>s==='withdrawn').length};}
export function buildDraft(record,workflow){return[workflow.draftTitle,'Local reference: '+record.localReference+' (not a vaccination appointment or health record)','District: '+clean(record.district),'Public clinic/service area: '+clean(record.clinicArea),'Service type: '+clean(record.serviceType),'Service date: '+clean(record.serviceDate),'Continuity status: '+clean(record.continuityStatus),'Official alternative service: '+clean(record.alternativeService),'Authority: '+clean(record.authority),'Source: '+clean(record.sourceUrl),'Last checked: '+clean(record.verifiedAt),'','Do not include patient names, health records, vaccine batch IDs, stock quantities or cold-chain operating details.','Only the health authority can assess vaccine storage, viability or service restoration.','This note is local only and has not been submitted.'].join('\n');}
export function buildExport(records,workflow){const keys=workflow.exportFields||Object.keys(records[0]||{});const cell=(v)=>{const s=String(v??'').replace(/[\r\n]+/g,' ').replace(/"/g,'""');return'"'+(/^[=+@\-]/.test(s)?"'"+s:s)+'"';};return[keys.join(','),...records.map((r)=>keys.map((k)=>cell(r[k])).join(','))].join('\n');}
