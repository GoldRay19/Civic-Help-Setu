const DAY_MS = 86400000;
export function normalize(value) { return String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase(); }
export function filterTasks(tasks, query = '', group = 'all') {
 const term = normalize(query);
 return tasks.filter((task) => (!term || normalize(task.label).includes(term) || normalize(task.group).includes(term)) && (group === 'all' || task.group === group));
}
export function getProgress(tasks, checkedIds = []) {
 const checked = new Set(checkedIds); const complete = tasks.filter((task) => checked.has(task.id)).length;
 const requiredTasks = tasks.filter((task) => task.required);
 const requiredComplete = requiredTasks.filter((task) => checked.has(task.id)).length;
 return { total: tasks.length, complete, percent: tasks.length ? Math.round(complete / tasks.length * 100) : 0, required: requiredTasks.length, requiredComplete };
}
export function validateSource(source) {
 const errors = [];
 for (const field of ['authority','jurisdiction','title']) if (!String(source[field] || '').trim()) errors.push(field + ' is required.');
 try { if (new URL(source.url).protocol !== 'https:') errors.push('Use an HTTPS source URL.'); } catch { errors.push('Enter a valid HTTPS source URL.'); }
 for (const field of ['publishedAt','verifiedAt']) if (source[field] && !Number.isFinite(Date.parse(source[field]))) errors.push(field + ' must be a valid date.');
 if (source.verifiedAt && Date.parse(source.verifiedAt) > Date.now()) errors.push('Verification date cannot be in the future.');
 return { valid: errors.length === 0, errors };
}
export function sourceFreshness(source, now = Date.now(), maxAgeDays = 180) {
 if (!source?.url || source.status === 'unverified') return 'unverified'; if (source.status === 'superseded') return 'superseded';
 const date = Date.parse(source.verifiedAt || ''); if (!Number.isFinite(date) || date > now) return 'unverified';
 return now - date > maxAgeDays * DAY_MS ? 'stale' : 'current';
}
export function summarizeSources(sources, now = Date.now()) { return sources.reduce((s,item) => { s[sourceFreshness(item,now)] += 1; return s; }, {current:0,stale:0,unverified:0,superseded:0}); }
export function readDraft(storage,key) { try { const value=JSON.parse(storage?.getItem(key)||'{}'); return {checked:Array.isArray(value.checked)?value.checked:[],sources:Array.isArray(value.sources)?value.sources:[],notes:typeof value.notes==='string'?value.notes:''}; } catch { return {checked:[],sources:[],notes:''}; } }
export function csvCell(value) { const safe=String(value??'').replace(/^[=+@-]/,"'$&"); return '"'+safe.replace(/"/g,'""')+'"'; }
export function sourcesToCsv(sources) { const fields=['authority','jurisdiction','title','url','publishedAt','verifiedAt','section','status']; return [fields.join(','),...sources.map(item=>fields.map(field=>csvCell(item[field])).join(','))].join('\\n'); }
export function buildPreparationSummary(feature,draft) { const progress=getProgress(feature.tasks,draft.checked); const sources=summarizeSources(draft.sources); return [feature.title,'='.repeat(feature.title.length),'',`Checklist: ${progress.complete}/${progress.total}`,`Required: ${progress.requiredComplete}/${progress.required}`,`Sources: ${draft.sources.length} (current ${sources.current}, stale ${sources.stale}, unverified ${sources.unverified}, superseded ${sources.superseded})`,'','Completed items:',...feature.tasks.filter(t=>draft.checked.includes(t.id)).map(t=>'- '+t.label),'','Notes:',draft.notes||'None recorded.','',feature.warning,'Personal preparation record only; not an official confirmation.'].join('\\n'); }
