const DAY_MS = 86400000;
export function filterTasks(tasks, query = '', group = 'all') {
 const term = String(query).trim().toLocaleLowerCase();
 return tasks.filter((task) => (!term || (task.label + ' ' + task.group).toLocaleLowerCase().includes(term)) && (group === 'all' || task.group === group));
}
export function getProgress(tasks, checked = []) {
 const selected = new Set(checked);
 const required = tasks.filter((task) => task.required);
 const complete = tasks.filter((task) => selected.has(task.id)).length;
 const requiredComplete = required.filter((task) => selected.has(task.id)).length;
 return {total:tasks.length,complete,percent:tasks.length ? Math.round(complete / tasks.length * 100) : 0,required:required.length,requiredComplete};
}
export function validateSource(source) {
 const errors = [];
 for (const key of ['authority','jurisdiction','title']) if (!String(source[key] || '').trim()) errors.push(key + ' is required.');
 try { if (new URL(source.url).protocol !== 'https:') errors.push('Use an HTTPS official-source URL.'); } catch { errors.push('Enter a valid HTTPS source URL.'); }
 for (const key of ['publishedAt','verifiedAt']) if (source[key] && !Number.isFinite(Date.parse(source[key]))) errors.push(key + ' must be a valid date.');
 if (source.verifiedAt && Date.parse(source.verifiedAt) > Date.now()) errors.push('Verification date cannot be in the future.');
 return {valid:errors.length === 0,errors};
}
export function freshness(source, now = Date.now()) {
 if (source.status === 'superseded') return 'superseded';
 const date = Date.parse(source.verifiedAt || '');
 if (!Number.isFinite(date) || date > now) return 'unverified';
 return now - date > 180 * DAY_MS ? 'stale' : 'current';
}
export function summary(feature, draft) {
 const progress = getProgress(feature.tasks,draft.checked);
 return [feature.title,'',`Checklist progress: ${progress.complete}/${progress.total}`,`Required checks: ${progress.requiredComplete}/${progress.required}`,'','Completed checks:',...feature.tasks.filter((task)=>draft.checked.includes(task.id)).map((task)=>'- '+task.label),'','Source register:',...draft.sources.map((source)=>`- ${source.title} | ${source.authority} | ${source.jurisdiction} | ${source.url} | checked ${source.verifiedAt} | ${freshness(source)}`),'','Notes:',draft.notes || 'None', '',feature.warning,'Personal preparation only; not an official application or eligibility decision.'].join('\n');
}
