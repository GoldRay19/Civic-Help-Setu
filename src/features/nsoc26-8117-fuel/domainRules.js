const PRIVATE_PATTERNS=[/\b\d{12}\b/,/\b(?:phone|mobile)\s*(?:number|no\.?)/i,/\b(?:vehicle registration|number plate|driver name|personal contact)\b/i,/\b(?:otp|password|pin|bank account)\b/i];
const RESTRICTED_SUPPLY=/\b(?:fuel stock quantity|tank level|storage location|security code|access code|delivery schedule for depot)\b/i;
const UNSAFE_HANDLING=/\b(?:store fuel at home|transfer fuel into bottles|decant fuel|bypass safety|open a fuel tank)\b/i;
const clean=(v)=>String(v??'').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const norm=(v)=>clean(v).toLocaleLowerCase();
export function containsPrivateFuelData(v){return PRIVATE_PATTERNS.some((p)=>p.test(String(v||'')));}
export function containsRestrictedSupplyData(v){return RESTRICTED_SUPPLY.test(String(v||''));}
export function containsUnsafeFuelAdvice(v){return UNSAFE_HANDLING.test(String(v||''));}
export function secureSource(v){try{const u=new URL(String(v||''));return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
export function validDate(v,asOf=new Date().toISOString().slice(0,10)){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v||'')))return false;const d=new Date(v+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v&&v<=asOf;}
export function validateEntry(values,workflow,asOf=new Date().toISOString().slice(0,10)){
 const errors={};
 for(const field of workflow.fields){const value=clean(values[field.name]);if(field.required&&!value)errors[field.name]='This field is required.';if(field.maxLength&&value.length>field.maxLength)errors[field.name]='Keep this entry within '+field.maxLength+' characters.';if(containsPrivateFuelData(value))errors[field.name]='Remove vehicle, driver, contact and credential details.';if(containsRestrictedSupplyData(value))errors[field.name]='Do not publish depot stock, storage or security details.';if(field.type==='date'&&value&&!validDate(value,asOf))errors[field.name]='Enter a valid date that is not in the future.';if(field.type==='url'&&value&&!secureSource(value))errors[field.name]='Use an HTTPS source without embedded credentials.';if(field.type==='select'&&value&&!field.options.includes(value))errors[field.name]='Choose a listed option.';}
 if(values.publicSummary&&containsUnsafeFuelAdvice(values.publicSummary))errors.publicSummary='Do not give fuel storage, transfer or handling instructions.';
 if(values.status==='priority-guidance-published'&&!secureSource(values.sourceUrl))errors.sourceUrl='Priority guidance must be linked to a current authority-published source.';
 return errors;
}
export function findDuplicate(values,records,workflow){const keys=workflow.duplicateKeys||[];const key=keys.map((k)=>norm(values[k])).join('|');return key.replace(/\|/g,'')?records.find((r)=>keys.map((k)=>norm(r[k])).join('|')===key)||null:null;}
export function classifyRecord(record,workflow,asOf=new Date().toISOString().slice(0,10)){
 if(record.status==='withdrawn')return{state:'withdrawn',label:'Withdrawn fuel-service notice'};
 if(!secureSource(record.sourceUrl)||!validDate(record.verifiedAt,asOf))return{state:'unverified',label:'Authority source or last-check date is missing'};
 const age=(Date.parse(asOf+'T00:00:00Z')-Date.parse(record.verifiedAt+'T00:00:00Z'))/86400000;
 if(age>(workflow.maxAgeDays||7))return{state:'stale',label:'Fuel supply notice is stale; re-check with the authority'};
 return{state:'date-recorded',label:'Date recorded; no fuel stock or individual priority entitlement is confirmed'};
}
export function canTransition(record,next,workflow){const current=record.status||'draft';if(!(workflow.transitions[current]||[]).includes(next))return{allowed:false,reason:'This local fuel information transition is not allowed.'};if(next==='priority-guidance-published'&&!secureSource(record.sourceUrl))return{allowed:false,reason:'Priority guidance requires a current authority source.'};return{allowed:true,reason:'Local status only; no fuel allocation, reservation or dispatch occurs.'};}
export function createEntry(values,sequence,workflow){return{...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,clean(v)])),localReference:'LOCAL-FUEL-'+String(sequence).padStart(4,'0'),createdAt:new Date().toISOString(),status:values.status||workflow.initialStatus||'draft',localOnly:true};}
export function summarize(records,workflow,asOf=new Date().toISOString().slice(0,10)){const states=records.map((r)=>classifyRecord(r,workflow,asOf).state);return{total:records.length,stale:states.filter((s)=>s==='stale').length,unverified:states.filter((s)=>s==='unverified').length,withdrawn:states.filter((s)=>s==='withdrawn').length,priorityNotices:records.filter((r)=>r.status==='priority-guidance-published').length};}
export function buildDraft(record,workflow){return[workflow.draftTitle,'Local reference: '+record.localReference+' (not a fuel allocation or reservation)','District: '+clean(record.district),'Fuel type: '+clean(record.fuelType),'Public service area: '+clean(record.publicServiceArea),'Affected service: '+clean(record.affectedService),'Priority guidance: '+clean(record.priorityGuidance),'Authority: '+clean(record.authority),'Notice date: '+clean(record.noticeDate),'Source: '+clean(record.sourceUrl),'Last checked: '+clean(record.verifiedAt),'','Priority information is only what the authority publishes; this tool does not grant entitlement.','Do not publish fuel stock, depot access or private vehicle/driver information.','This note is local only and has not been submitted.'].join('\n');}
export function buildExport(records,workflow){const keys=workflow.exportFields||Object.keys(records[0]||{});const cell=(v)=>{const s=String(v??'').replace(/[\r\n]+/g,' ').replace(/"/g,'""');return'"'+(/^[=+@\-]/.test(s)?"'"+s:s)+'"';};return[keys.join(','),...records.map((r)=>keys.map((k)=>cell(r[k])).join(','))].join('\n');}
