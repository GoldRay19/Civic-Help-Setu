export const STATES=["not-started","in-progress","waiting-authority","needs-review","completed","blocked"];
export const PRIORITIES=["routine","important","urgent"];
export const AUDIT_FIELDS=["source","checkedAt","outcome","nextAction"];
export const clean=v=>String(v??"").normalize("NFKC").replace(/[<>]/g,"").trim().slice(0,500);
export const norm=v=>clean(v).toLocaleLowerCase();
export const createWorkspace=catalog=>({createdAt:new Date().toISOString(),items:catalog.map(x=>({...x,state:"not-started",priority:"important",owner:"",dueDate:"",notes:"",audit:[]}))});
export const search=(items,q)=>{const term=norm(q);return !term?[...items]:items.filter(x=>[x.id,x.topic,x.stage,x.objective,x.authoritativeSource,x.verification].some(v=>norm(v).includes(term)));};
export const byState=(items,state)=>state==="all"?[...items]:items.filter(x=>x.state===state);
export const byPriority=(items,p)=>p==="all"?[...items]:items.filter(x=>x.priority===p);
export const progress=items=>items.length?Math.round(items.filter(x=>x.state==="completed").length*100/items.length):0;
export const stateCounts=items=>Object.fromEntries(STATES.map(s=>[s,items.filter(x=>x.state===s).length]));
export const groupTopics=items=>items.reduce((a,x)=>({...a,[x.topic]:[...(a[x.topic]||[]),x]}),{});
export const prioritySort=items=>[...items].sort((a,b)=>PRIORITIES.indexOf(a.priority)-PRIORITIES.indexOf(b.priority));
const TRANSITIONS={"not-started":["in-progress","blocked"],"in-progress":["waiting-authority","needs-review","completed","blocked"],"waiting-authority":["in-progress","needs-review","blocked"],"needs-review":["in-progress","completed","blocked"],"blocked":["in-progress","waiting-authority"],"completed":["needs-review"]};
export const canTransition=(from,to)=>(TRANSITIONS[from]||[]).includes(to);
export function transition(items,id,to,actor="local"){const item=items.find(x=>x.id===id);if(!item)return {items,error:"Item not found"};if(!STATES.includes(to)||!canTransition(item.state,to))return {items,error:"Invalid workflow transition"};return {items:items.map(x=>x.id===id?{...x,state:to,audit:[...x.audit,{kind:"state",from:x.state,to,actor:clean(actor),at:new Date().toISOString()}]}:x),error:null};}
export function update(items,id,patch){return items.map(x=>x.id===id?{...x,...patch,id:x.id}:x);}
export function setOwner(items,id,owner){return update(items,id,{owner:clean(owner).slice(0,80)});}
export function setDueDate(items,id,date){if(date&&Number.isNaN(Date.parse(date)))return {items,error:"Invalid date"};return {items:update(items,id,{dueDate:date}),error:null};}
export function setPriority(items,id,p){return PRIORITIES.includes(p)?{items:update(items,id,{priority:p}),error:null}:{items,error:"Invalid priority"};}
export function addAudit(items,id,entry){const missing=AUDIT_FIELDS.filter(k=>!clean(entry[k]));if(missing.length)return {items,error:`Missing fields: ${missing.join(", ")}`};const item=items.find(x=>x.id===id);if(!item)return {items,error:"Item not found"};const audit=[...item.audit,{...Object.fromEntries(AUDIT_FIELDS.map(k=>[k,clean(entry[k])])),at:new Date().toISOString()}];return {items:update(items,id,{audit}),error:null};}
export const overdue=(items,now=new Date())=>items.filter(x=>x.dueDate&&new Date(x.dueDate)<now&&x.state!=="completed");
export const summary=items=>({total:items.length,progress:progress(items),states:stateCounts(items),topics:Object.entries(groupTopics(items)).map(([topic,list])=>({topic,total:list.length,complete:list.filter(x=>x.state==="completed").length}))});
export function validateCatalog(items){const ids=new Set(),errors=[];for(const x of items){if(!x.id||ids.has(x.id))errors.push("Missing or duplicate id");ids.add(x.id);for(const k of ["topic","stage","objective","authoritativeSource","verification","evidenceToRetain","privacyControl","escalation","completionCheck"])if(!clean(x[k]))errors.push(`${x.id}: missing ${k}`);}return {valid:errors.length===0,errors};}
export function redact(value){const s=String(value??"");return s.length<5?"•".repeat(s.length):"•".repeat(s.length-4)+s.slice(-4);}
export function exportCsv(items){const cols=["id","topic","stage","state","priority","owner","dueDate"];const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"';return [cols.join(","),...items.map(x=>cols.map(k=>q(x[k])).join(","))].join("\n");}
export function safeReport(items){return {createdAt:new Date().toISOString(),notice:"Verify all facts with the responsible authority. Personal notes are excluded.",summary:summary(items),items:items.map(({id,topic,stage,state,priority,owner,audit})=>({id,topic,stage,state,priority,owner,auditCount:audit.length}))};}
export function paginate(items,page=1,size=20){const p=Math.max(1,Number(page)||1),n=Math.min(100,Math.max(1,Number(size)||20));return {items:items.slice((p-1)*n,p*n),page:p,size:n,total:items.length,pages:Math.ceil(items.length/n)};}
export const nextSteps=item=>item.state==="blocked"?["Identify blocking dependency","Contact responsible nodal officer","Record a dated follow-up"]:item.state==="waiting-authority"?["Check official acknowledgement channel","Record response deadline","Escalate after the published response window"]:item.state==="completed"?["Retain non-sensitive acknowledgement","Record closure date","Reopen only on new verified evidence"]:["Confirm current official notice","Check jurisdiction and eligibility","Record outcome and next action"];
export function bulkTransition(items,ids,state){if(!STATES.includes(state))return {items,error:"Invalid state"};const selected=new Set(ids);return {items:items.map(x=>selected.has(x.id)?{...x,state}:x),error:null};}
export function validateReference(value){const v=clean(value);return {valid:v.length>=3&&v.length<=100,value:v};}
export function buildChecklist(item){return [item.objective,item.authoritativeSource,item.verification,item.evidenceToRetain,item.privacyControl,item.escalation,item.completionCheck];}
export function canClose(item){return item.state==="completed"&&item.audit.some(a=>a.source&&a.checkedAt&&a.outcome);}
export function findRelated(items,id){const item=items.find(x=>x.id===id);return item?items.filter(x=>x.topic===item.topic&&x.id!==id):[];}
export function removePrivateNotes(items){return items.map(({notes,...x})=>({...x,notes:notes?"[excluded]":""}));}
