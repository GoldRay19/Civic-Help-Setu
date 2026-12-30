const PRIVATE_PATTERNS=[/\b\d{12}\b/,/\b(?:home address|flat number|apartment number|unit number)\b/i,/\b(?:tenant|landlord|resident)\s*(?:name|phone|email)\b/i,/\b(?:phone|mobile)\s*(?:number|no\.?)/i,/\b(?:otp|password|pin|bank account)\b/i];
const UNSAFE_ACTIONS=/\b(?:enter the damaged building|climb onto the roof|touch exposed wiring|test the structure|remove the support|repair the wall yourself)\b/i;
const clean=(v)=>String(v??'').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const norm=(v)=>clean(v).toLocaleLowerCase();
export function containsHousingPrivateData(v){return PRIVATE_PATTERNS.some((p)=>p.test(String(v||'')));}
export function containsUnsafeHousingAdvice(v){return UNSAFE_ACTIONS.test(String(v||''));}
export function validDate(v,asOf=new Date().toISOString().slice(0,10)){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v||'')))return false;const d=new Date(v+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v&&v<=asOf;}
export function secureSource(v){try{const u=new URL(String(v||''));return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
export function validateEntry(values,workflow,asOf=new Date().toISOString().slice(0,10)){
 const errors={};
 for(const field of workflow.fields){const value=clean(values[field.name]);if(field.required&&!value)errors[field.name]='This field is required.';if(field.maxLength&&value.length>field.maxLength)errors[field.name]='Keep this entry within '+field.maxLength+' characters.';if(containsHousingPrivateData(value))errors[field.name]='Remove private home, tenant, landlord and identity details.';if(field.type==='date'&&value&&!validDate(value,asOf))errors[field.name]='Enter a valid date that is not in the future.';if(field.type==='url'&&value&&!secureSource(value))errors[field.name]='Use an HTTPS source without embedded credentials.';if(field.type==='select'&&value&&!field.options.includes(value))errors[field.name]='Choose a listed option.';}
 if(values.visibleIssue&&containsUnsafeHousingAdvice(values.visibleIssue))errors.visibleIssue='Do not enter, test or repair a potentially unsafe structure. Record only safe public observations.';
 if(values.status==='inspected'&&!secureSource(values.sourceUrl))errors.sourceUrl='An inspection outcome requires a current authority source.';
 return errors;
}
export function findDuplicate(values,records,workflow){const keys=workflow.duplicateKeys||[];const key=keys.map((k)=>norm(values[k])).join('|');return key.replace(/\|/g,'')?records.find((r)=>keys.map((k)=>norm(r[k])).join('|')===key)||null:null;}
export function classifyRecord(record,workflow,asOf=new Date().toISOString().slice(0,10)){
 if(record.status==='withdrawn')return{state:'withdrawn',label:'Withdrawn housing notice'};
 if(!secureSource(record.sourceUrl)||!validDate(record.verifiedAt,asOf))return{state:'unverified',label:'Authority source or last-check date is missing'};
 const age=(Date.parse(asOf+'T00:00:00Z')-Date.parse(record.verifiedAt+'T00:00:00Z'))/86400000;
 if(age>(workflow.maxAgeDays||30))return{state:'stale',label:'Housing service information is stale'};
 return{state:'date-recorded',label:'Date recorded; this is not a habitability or structural safety assessment'};
}
export function canTransition(record,next,workflow){const current=record.status||'draft';if(!(workflow.transitions[current]||[]).includes(next))return{allowed:false,reason:'This local housing workflow transition is not allowed.'};if(next==='inspected'&&!secureSource(record.sourceUrl))return{allowed:false,reason:'An inspection outcome must be supported by a current authority source.'};return{allowed:true,reason:'Local status only; this page does not inspect or certify a dwelling.'};}
export function createEntry(values,sequence,workflow){return{...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,clean(v)])),localReference:'LOCAL-HOUSING-'+String(sequence).padStart(4,'0'),createdAt:new Date().toISOString(),status:values.status||workflow.initialStatus||'draft',localOnly:true};}
export function summarize(records,workflow,asOf=new Date().toISOString().slice(0,10)){const states=records.map((r)=>classifyRecord(r,workflow,asOf).state);return{total:records.length,stale:states.filter((s)=>s==='stale').length,unverified:states.filter((s)=>s==='unverified').length,withdrawn:states.filter((s)=>s==='withdrawn').length};}
export function buildDraft(record,workflow){return[workflow.draftTitle,'Local reference: '+record.localReference+' (not an inspection report or accommodation approval)','District / broad area: '+clean(record.district)+' / '+clean(record.area),'Housing type: '+clean(record.housingType),'Visible public-area issue: '+clean(record.visibleIssue),'Inspection/referral type: '+clean(record.inspectionRequestType),'Observation date: '+clean(record.observedDate),'Authority: '+clean(record.authority),'Source: '+clean(record.sourceUrl),'','Do not include a private home address, tenant name or family case details.','Do not enter or test a potentially unsafe structure. Follow official evacuation/emergency instructions.','This note is local only and has not been submitted.'].join('\n');}
export function buildExport(records,workflow){const keys=workflow.exportFields||Object.keys(records[0]||{});const cell=(v)=>{const s=String(v??'').replace(/[\r\n]+/g,' ').replace(/"/g,'""');return'"'+(/^[=+@\-]/.test(s)?"'"+s:s)+'"';};return[keys.join(','),...records.map((r)=>keys.map((k)=>cell(r[k])).join(','))].join('\n');}
