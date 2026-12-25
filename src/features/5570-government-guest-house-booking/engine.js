export function getProgress(items, completedIds) {
 const completed=items.filter(item=>completedIds.includes(item.id)).length;

 return {total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};

}
export function matchesQuery(item,query) {
 const value=String(query||'').trim().toLowerCase();

 return !value||[item.label,item.detail].some(part=>String(part||'').toLowerCase().includes(value));

}
export function buildRecord({title,place,authority,date,category,notes,completed}) {
 return [title,'','Location: '+(place||'Not provided'),'Authority: '+(authority||'Not verified'),'Proposed date: '+(date||'Not provided'),'Applicant category: '+(category||'Not confirmed'),'','Questions / notes:',notes||'None recorded','','Completed checklist:',...(completed.length?completed.map(item=>'- '+item):['- None recorded']),'','This is a locally prepared enquiry note, not an official booking, approval or status confirmation.'].join('\n');

}
