const PROTECTED_PATTERNS = [
  /\bchild\s*(?:name|full name|date of birth|dob|school|class|roll number)\b/i,
  /\b(?:aadhaar|medical record|diagnosis|allergy|disability details)\b/i,
  /\b\d{12}\b/,
  /\b(?:phone|mobile)\s*(?:number|no\.?)/i,
  /\b(?:home address|house number|case file)\b/i,
];
const clean = (value) => String(value ?? '').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const normalise = (value) => clean(value).toLocaleLowerCase();
export function containsChildPersonalData(value) { return PROTECTED_PATTERNS.some((pattern) => pattern.test(String(value || ''))); }
export function validDate(value, asOf = new Date().toISOString().slice(0,10)) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0,10) === value && value <= asOf;
}
export function secureUrl(value) {
  try { const url = new URL(String(value || '')); return url.protocol === 'https:' && !url.username && !url.password; }
  catch { return false; }
}
export function validateEntry(values, workflow, asOf = new Date().toISOString().slice(0,10)) {
  const errors = {};
  for (const field of workflow.fields) {
    const value = clean(values[field.name]);
    if (field.required && !value) errors[field.name] = 'This field is required.';
    if (field.maxLength && value.length > field.maxLength) errors[field.name] = 'Keep this entry within ' + field.maxLength + ' characters.';
    if (containsChildPersonalData(value)) errors[field.name] = 'Do not enter child or family identity, health or case details.';
    if (field.type === 'date' && value && !validDate(value, asOf)) errors[field.name] = 'Enter a valid date that is not in the future.';
    if (field.type === 'url' && value && !secureUrl(value)) errors[field.name] = 'Use an HTTPS source without embedded credentials.';
    if (field.type === 'select' && value && !field.options.includes(value)) errors[field.name] = 'Choose a listed option.';
  }
  if (values.authorisation !== 'confirmed-by-authority' && values.status === 'published') {
    errors.authorisation = 'A provider must be confirmed by the competent authority before a listing can be published.';
  }
  if (values.status === 'published' && !secureUrl(values.sourceUrl)) errors.sourceUrl = 'A published listing requires a valid HTTPS source.';
  return errors;
}
export function findDuplicate(values, records, workflow) {
  const keys = workflow.duplicateKeys || [];
  const key = keys.map((name) => normalise(values[name])).join('|');
  return key.replace(/\|/g,'') ? records.find((record) => keys.map((name) => normalise(record[name])).join('|') === key) || null : null;
}
export function classifyRecord(record, workflow, asOf = new Date().toISOString().slice(0,10)) {
  if (record.status === 'withdrawn' || record.authorisation === 'withdrawn') return { state:'withdrawn', label:'Withdrawn listing — do not use as a current referral' };
  if (record.authorisation !== 'confirmed-by-authority') return { state:'unverified', label:'Provider authorisation has not been confirmed' };
  if (!secureUrl(record.sourceUrl) || !validDate(record.verifiedAt, asOf)) return { state:'unverified', label:'Official source or review date is missing' };
  const age = (Date.parse(asOf+'T00:00:00Z') - Date.parse(record.verifiedAt+'T00:00:00Z')) / 86400000;
  if (age > (workflow.maxAgeDays || 30)) return { state:'stale', label:'Provider details need a fresh authority check' };
  return { state:'authority-confirmed', label:'Authority confirmation date recorded; reconfirm before referral' };
}
export function canTransition(record, next, workflow) {
  const current = record.status || 'draft';
  if (!(workflow.transitions[current] || []).includes(next)) return { allowed:false, reason:'This provider-review transition is not permitted.' };
  if (next === 'published' && (record.authorisation !== 'confirmed-by-authority' || !secureUrl(record.sourceUrl))) return { allowed:false, reason:'Do not publish a temporary care listing until the competent authority confirms the provider and source.' };
  return { allowed:true, reason:'Local review status only; this does not register or approve a childcare provider.' };
}
export function createEntry(values, sequence, workflow) {
  return { ...Object.fromEntries(Object.entries(values).map(([key,value])=>[key,clean(value)])), localReference:'LOCAL-CARE-'+String(sequence).padStart(4,'0'), createdAt:new Date().toISOString(), status:values.status||workflow.initialStatus||'draft', localOnly:true };
}
export function summarize(records, workflow, asOf = new Date().toISOString().slice(0,10)) {
  const states=records.map((record)=>classifyRecord(record,workflow,asOf).state);
  return { total:records.length, unverified:states.filter((state)=>state==='unverified').length, stale:states.filter((state)=>state==='stale').length, withdrawn:states.filter((state)=>state==='withdrawn').length };
}
export function buildDraft(record, workflow) {
  return [workflow.draftTitle,'Local reference: '+record.localReference+' (not an official referral or placement confirmation)','District: '+clean(record.district),'Provider: '+clean(record.providerName),'Provider type: '+clean(record.providerType),'Authorisation state: '+clean(record.authorisation),'Service: '+clean(record.serviceType),'Accessibility: '+clean(record.accessibility),'Source: '+clean(record.sourceUrl),'Last checked: '+clean(record.verifiedAt),'','Never include a child name, date of birth, health record, school record or case details in this workspace.','Confirm the provider and safeguarding arrangements directly with the competent authority before any referral.','This note is local only and has not been submitted.'].join('\n');
}
export function buildExport(records, workflow) {
  const keys=workflow.exportFields||Object.keys(records[0]||{});
  const cell=(value)=>{const text=String(value??'').replace(/[\r\n]+/g,' ').replace(/"/g,'""');return '"'+(/^[=+@\-]/.test(text)?"'"+text:text)+'"';};
  return [keys.join(','),...records.map((record)=>keys.map((key)=>cell(record[key])).join(','))].join('\n');
}
