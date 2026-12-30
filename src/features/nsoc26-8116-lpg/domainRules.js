const PRIVATE_PATTERNS=[/\b\d{10,16}\b/,/\b(?:lpg|consumer|customer|booking|connection)\s*(?:number|no\.?|id)\b/i,/\b(?:phone|mobile)\s*(?:number|no\.?)/i,/\b(?:otp|password|pin|upi id|bank account)\b/i,/\b(?:home address|house number)\b/i];
const UNSAFE_GAS_ADVICE=/\b(?:repair the regulator|disconnect the cylinder yourself|test the leak with a flame|light a match|move a leaking cylinder|open the valve)\b/i;
const clean=(v)=>String(v??'').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const norm=(v)=>clean(v).toLocaleLowerCase();
export function containsConsumerPrivateData(v){return PRIVATE_PATTERNS.some((p)=>p.test(String(v||'')));}
export function containsUnsafeGasAdvice(v){return UNSAFE_GAS_ADVICE.test(String(v||''));}
export function secureSource(v){try{const u=new URL(String(v||''));return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
export function validDate(v,asOf=new Date().toISOString().slice(0,10)){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v||'')))return false;const d=new Date(v+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v&&v<=asOf;}
export function validateEntry(values,workflow,asOf=new Date().toISOString().slice(0,10)){
 const errors={};
 for(const field of workflow.fields){const value=clean(values[field.name]);if(field.required&&!value)errors[field.name]='This field is required.';if(field.maxLength&&value.length>field.maxLength)errors[field.name]='Keep this entry within '+field.maxLength+' characters.';if(containsConsumerPrivateData(value))errors[field.name]='Remove consumer, booking, phone, address and credential details.';if(field.type==='date'&&value&&!validDate(value,asOf))errors[field.name]='Enter a valid date that is not in the future.';if(field.type==='url'&&value&&!secureSource(value))errors[field.name]='Use an HTTPS source without embedded credentials.';if(field.type==='select'&&value&&!field.options.includes(value))errors[field.name]='Choose a listed option.';}
 if(values.publicSummary&&containsUnsafeGasAdvice(values.publicSummary))errors.publicSummary='Do not give cylinder, regulator, valve or leak-repair instructions. Follow official emergency guidance.';
 if(values.status==='service-restored'&&!secureSource(values.sourceUrl))errors.sourceUrl='A restored service status requires a current provider/authority source.';
 return errors;
}
export function findDuplicate(values,records,workflow){const keys=workflow.duplicateKeys||[];const key=keys.map((k)=>norm(values[k])).join('|');return key.replace(/\|/g,'')?records.find((r)=>keys.map((k)=>norm(r[k])).join('|')===key)||null:null;}
export function classifyRecord(record,workflow,asOf=new Date().toISOString().slice(0,10)){
 if(record.status==='withdrawn')return{state:'withdrawn',label:'Withdrawn LPG supply notice'};
 if(!secureSource(record.sourceUrl)||!validDate(record.verifiedAt,asOf))return{state:'unverified',label:'Provider/authority source or last-check date missing'};
 const age=(Date.parse(asOf+'T00:00:00Z')-Date.parse(record.verifiedAt+'T00:00:00Z'))/86400000;
 if(age>(workflow.maxAgeDays||7))return{state:'stale',label:'LPG service notice is stale; re-check with provider/authority'};
 return{state:'date-recorded',label:'Date recorded; no individual booking or delivery status is confirmed'};
}
export function canTransition(record,next,workflow){const current=record.status||'draft';if(!(workflow.transitions[current]||[]).includes(next))return{allowed:false,reason:'This local LPG service transition is not allowed.'};if(next==='service-restored'&&!secureSource(record.sourceUrl))return{allowed:false,reason:'A service-restored status requires a current provider/authority source.'};return{allowed:true,reason:'Local status only; no cylinder is booked, delivered or dispatched.'};}
export function createEntry(values,sequence,workflow){return{...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,clean(v)])),localReference:'LOCAL-LPG-'+String(sequence).padStart(4,'0'),createdAt:new Date().toISOString(),status:values.status||workflow.initialStatus||'draft',localOnly:true};}
export function summarize(records,workflow,asOf=new Date().toISOString().slice(0,10)){const states=records.map((r)=>classifyRecord(r,workflow,asOf).state);return{total:records.length,stale:states.filter((s)=>s==='stale').length,unverified:states.filter((s)=>s==='unverified').length,withdrawn:states.filter((s)=>s==='withdrawn').length};}
export function buildDraft(record,workflow){return[workflow.draftTitle,'Local reference: '+record.localReference+' (not an LPG booking or complaint receipt)','District: '+clean(record.district),'Public distributor/service area: '+clean(record.serviceArea),'Provider: '+clean(record.provider),'Issue: '+clean(record.issueType),'Notice date: '+clean(record.noticeDate),'Authority: '+clean(record.authority),'Source: '+clean(record.sourceUrl),'Last checked: '+clean(record.verifiedAt),'','Do not include LPG consumer numbers, booking IDs, OTPs, addresses or payment details.','Do not attempt to repair a cylinder, regulator or valve. Follow official emergency instructions.','This note is local only and has not been submitted.'].join('\n');}
export function buildExport(records,workflow){const keys=workflow.exportFields||Object.keys(records[0]||{});const cell=(v)=>{const s=String(v??'').replace(/[\r\n]+/g,' ').replace(/"/g,'""');return'"'+(/^[=+@\-]/.test(s)?"'"+s:s)+'"';};return[keys.join(','),...records.map((r)=>keys.map((k)=>cell(r[k])).join(','))].join('\n');}
