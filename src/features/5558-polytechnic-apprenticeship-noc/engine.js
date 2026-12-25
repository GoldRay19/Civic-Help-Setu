export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;
return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};
}
export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();
return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));
}
export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Institute: '+(place||'Not provided'),'Department / office: '+(authority||'Not verified'),'Proposed start date: '+(date||'Not recorded'),'Request status: '+(category||'Not submitted'),'','Questions / follow-up:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a preparation note only, not an issued no-objection certificate or approval.'].join('\n');
}
