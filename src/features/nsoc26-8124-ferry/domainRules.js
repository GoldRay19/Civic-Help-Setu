const PRIVATE_PATTERNS=[/\b\d{12}\b/,/\b(?:phone|mobile)\s*(?:number|no\.?)/i,/\b(?:crew|operator)\s*(?:personal contact|private number)\b/i,/\b(?:otp|password|pin)\b/i];
const UNSAFE_CROSSING=/\b(?:use an unofficial boat|cross the river yourself|swim across|use an unmarked landing)\b/i;
const clean=(v)=>String(v??'').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const norm=(v)=>clean(v).toLocaleLowerCase();
export function containsPrivateFerryData(v){return PRIVATE_PATTERNS.some((p)=>p.test(String(v||'')));}
export function containsUnsafeCrossingAdvice(v){return UNSAFE_CROSSING.test(String(v||''));}
export function validDate(v,asOf=new Date().toISOString().slice(0,10)){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v||'')))return false;const d=new Date(v+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v&&v<=asOf;}
export function secureSource(v){try{const u=new URL(String(v||''));return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
export function validateEntry(values,workflow,asOf=new Date().toISOString().slice(0,10)){
 const errors={};
 for(const field of workflow.fields){const value=clean(values[field.name]);if(field.required&&!value)errors[field.name]='This field is required.';if(field.maxLength&&value.length>field.maxLength)errors[field.name]='Keep this entry within '+field.maxLength+' characters.';if(containsPrivateFerryData(value))errors[field.name]='Remove crew/operator private contacts and credentials.';if(field.type==='date'&&value&&!validDate(value,asOf))errors[field.name]='Enter a valid date that is not in the future.';if(field.type==='url'&&value&&!secureSource(value))errors[field.name]='Use an HTTPS source without embedded credentials.';if(field.type==='select'&&value&&!field.options.includes(value))errors[field.name]='Choose a listed option.';}
 if(values.publicSummary&&containsUnsafeCrossingAdvice(values.publicSummary))errors.publicSummary='Do not recommend unofficial crossings, swimming or unmarked boats.';
 if(values.status==='reopened'&&!secureSource(values.sourceUrl))errors.sourceUrl='A reopening status requires a current authority notice.';
 return errors;
}
export function findDuplicate(values,records,workflow){const keys=workflow.duplicateKeys||[];const key=keys.map((k)=>norm(values[k])).join('|');return key.replace(/\|/g,'')?records.find((r)=>keys.map((k)=>norm(r[k])).join('|')===key)||null:null;}
export function classifyRecord(record,workflow,asOf=new Date().toISOString().slice(0,10)){
 if(record.status==='withdrawn')return{state:'withdrawn',label:'Withdrawn notice — do not rely on this route information'};
 if(record.status==='suspended')return{state:'suspended',label:'Suspension notice — do not attempt this crossing'};
 if(record.status==='reopened')return{state:'reopened',label:'Authority notice says reopened; verify the exact route and current instructions'};
 if(!secureSource(record.sourceUrl)||!validDate(record.verifiedAt,asOf))return{state:'unverified',label:'Source or last-check date is missing'};
 const age=(Date.parse(asOf+'T00:00:00Z')-Date.parse(record.verifiedAt+'T00:00:00Z'))/86400000;
 if(age>(workflow.maxAgeDays||3))return{state:'stale',label:'Crossing notice is stale; re-check with the operator/authority'};
 return{state:'date-recorded',label:'Date recorded; not a live crossing safety assessment'};
}
export function canTransition(record,next,workflow){const current=record.status||'draft';if(!(workflow.transitions[current]||[]).includes(next))return{allowed:false,reason:'This local crossing notice transition is not allowed.'};if(next==='reopened'&&!secureSource(record.sourceUrl))return{allowed:false,reason:'A reopening state needs a current authority source.'};return{allowed:true,reason:'Local notice status only; this does not confirm navigability or safety.'};}
export function createEntry(values,sequence,workflow){return{...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,clean(v)])),localReference:'LOCAL-FERRY-'+String(sequence).padStart(4,'0'),createdAt:new Date().toISOString(),status:values.status||workflow.initialStatus||'draft',localOnly:true};}
export function summarize(records,workflow,asOf=new Date().toISOString().slice(0,10)){const states=records.map((r)=>classifyRecord(r,workflow,asOf).state);return{total:records.length,stale:states.filter((s)=>s==='stale').length,unverified:states.filter((s)=>s==='unverified').length,suspended:states.filter((s)=>s==='suspended').length,reopened:states.filter((s)=>s==='reopened').length};}
export function buildDraft(record,workflow){return[workflow.draftTitle,'Local reference: '+record.localReference+' (not a ferry booking or crossing clearance)','District: '+clean(record.district),'Route: '+clean(record.routeName),'Operator: '+clean(record.operator),'Crossing point: '+clean(record.crossingPoint),'Notice type: '+clean(record.noticeType),'Notice date: '+clean(record.noticePublishedAt),'Source: '+clean(record.sourceUrl),'Last checked: '+clean(record.verifiedAt),'','Do not use an unofficial boat, unmarked landing or unsafe alternative crossing.','A reopening notice does not guarantee current navigability or safety.','This note is local only and has not been submitted.'].join('\n');}
export function buildExport(records,workflow){const keys=workflow.exportFields||Object.keys(records[0]||{});const cell=(v)=>{const s=String(v??'').replace(/[\r\n]+/g,' ').replace(/"/g,'""');return'"'+(/^[=+@\-]/.test(s)?"'"+s:s)+'"';};return[keys.join(','),...records.map((r)=>keys.map((k)=>cell(r[k])).join(','))].join('\n');}
