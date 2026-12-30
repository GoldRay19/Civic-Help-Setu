export const STATES=["not-started","in-progress","waiting-authority","needs-review","completed","blocked"];
export const PRIORITIES=["routine","important","urgent"];
export const AUDIT_FIELDS=["source","checkedAt","outcome","nextAction"];
export const clean=v=>String(v??"").normalize("NFKC").replace(/[<>]/g,"").trim().slice(0,500);
export const norm=v=>clean(v).toLocaleLowerCase();
export const createWorkspace=catalog=>({createdAt:new Date().toISOString(),items:catalog.map(r=>({...r,state:"not-started",priority:"important",owner:"",dueDate:"",notes:"",audit:[]}))});
export function search(items,q){const term=norm(q);return term?items.filter(r=>[r.id,r.topic,r.stage,r.objective,r.authoritativeSource,r.verification].some(v=>norm(v).includes(term))):[...items];}
export const filterState=(items,s)=>s==="all"?[...items]:items.filter(r=>r.state===s);
export const filterPriority=(items,p)=>p==="all"?[...items]:items.filter(r=>r.priority===p);
export const progress=items=>items.length?Math.round(items.filter(r=>r.state==="completed").length*100/items.length):0;
export const counts=items=>Object.fromEntries(STATES.map(s=>[s,items.filter(r=>r.state===s).length]));
export const groupTopics=items=>items.reduce((a,r)=>({...a,[r.topic]:[...(a[r.topic]||[]),r]}),{});
export const sortPriority=items=>[...items].sort((a,b)=>PRIORITIES.indexOf(a.priority)-PRIORITIES.indexOf(b.priority));
const TRANSITIONS={"not-started":["in-progress","blocked"],"in-progress":["waiting-authority","needs-review","completed","blocked"],"waiting-authority":["in-progress","needs-review","blocked"],"needs-review":["in-progress","completed","blocked"],"blocked":["in-progress","waiting-authority"],"completed":["needs-review"]};
export const canTransition=(from,to)=>(TRANSITIONS[from]||[]).includes(to);
export function transition(items,id,to,actor="local"){const r=items.find(x=>x.id===id);if(!r)return {items,error:"Record not found"};if(!STATES.includes(to)||!canTransition(r.state,to))return {items,error:"Invalid transition"};return {items:items.map(x=>x.id===id?{...x,state:to,audit:[...x.audit,{from:r.state,to,actor:clean(actor),at:new Date().toISOString()}]}:x),error:null};}
export const update=(items,id,patch)=>items.map(x=>x.id===id?{...x,...patch,id:x.id}:x);
export function setOwner(items,id,owner){return update(items,id,{owner:clean(owner).slice(0,80)});}
export function setPriority(items,id,p){return PRIORITIES.includes(p)?{items:update(items,id,{priority:p}),error:null}:{items,error:"Invalid priority"};}
export function setDueDate(items,id,date){return date&&!Number.isFinite(Date.parse(date))?{items,error:"Invalid date"}:{items:update(items,id,{dueDate:date}),error:null};}
export function addAudit(items,id,entry){const missing=AUDIT_FIELDS.filter(k=>!clean(entry[k]));if(missing.length)return {items,error:`Missing audit fields: ${missing.join(", ")}`};const r=items.find(x=>x.id===id);if(!r)return {items,error:"Record not found"};return {items:update(items,id,{audit:[...r.audit,{...Object.fromEntries(AUDIT_FIELDS.map(k=>[k,clean(entry[k])])),at:new Date().toISOString()}]}),error:null};}
export const overdue=(items,now=new Date())=>items.filter(r=>r.dueDate&&new Date(r.dueDate)<now&&r.state!=="completed");
export const summary=items=>({total:items.length,progress:progress(items),states:counts(items),topics:Object.entries(groupTopics(items)).map(([topic,list])=>({topic,total:list.length,completed:list.filter(r=>r.state==="completed").length}))});
export function validateCatalog(items){const ids=new Set(),errors=[];for(const r of items){if(!r.id||ids.has(r.id))errors.push("Missing or duplicate id");ids.add(r.id);for(const k of ["topic","stage","objective","authoritativeSource","verification","evidenceToRetain","privacyControl","escalation","completionCheck"])if(!clean(r[k]))errors.push(`${r.id}: missing ${k}`);}return {valid:errors.length===0,errors};}
export function paginate(items,page=1,size=20){const p=Math.max(1,Number(page)||1),n=Math.min(100,Math.max(1,Number(size)||20));return {items:items.slice((p-1)*n,p*n),page:p,size:n,total:items.length,pages:Math.ceil(items.length/n)};}
export function exportCsv(items){const cols=["id","topic","stage","state","priority","owner","dueDate"];const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"';return [cols.join(","),...items.map(r=>cols.map(k=>q(r[k])).join(","))].join("\n");}
export function safeReport(items){return {createdAt:new Date().toISOString(),notice:"Confirm all clinical or technical information with qualified providers; private notes are excluded.",summary:summary(items),items:items.map(({id,topic,stage,state,priority,owner,audit})=>({id,topic,stage,state,priority,owner,auditCount:audit.length}))};}
export const checklist=r=>[r.objective,r.authoritativeSource,r.verification,r.evidenceToRetain,r.privacyControl,r.escalation,r.completionCheck];
export function redact(value){const s=String(value??"");return s.length<=4?"•".repeat(s.length):"•".repeat(s.length-4)+s.slice(-4);}
export function related(items,id){const r=items.find(x=>x.id===id);return r?items.filter(x=>x.topic===r.topic&&x.id!==id):[];}
export function canClose(r){return r.state==="completed"&&r.audit.some(a=>a.source&&a.checkedAt&&a.outcome);}
export function bulkState(items,ids,state){if(!STATES.includes(state))return {items,error:"Invalid state"};const set=new Set(ids);return {items:items.map(r=>set.has(r.id)?{...r,state}:r),error:null};}
export function omitPrivateNotes(items){return items.map(({notes,...r})=>({...r,notes:notes?"[omitted]":""}));}
export function nextActions(r){if(r.state==="blocked")return ["Identify the blocker","Contact the designated technical or clinical lead","Record the review date"];if(r.state==="waiting-authority")return ["Check the official referral channel","Record the acknowledgement","Escalate after the response window"];return ["Confirm the provider and service scope","Check safety and eligibility with the responsible professional","Record the outcome and next action"];}
