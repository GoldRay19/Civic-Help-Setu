export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;
return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};
}
export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();
return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));
}
export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Ward / landmark: '+(place||'Not provided'),'Authority: '+(authority||'Not verified'),'Request / delivery date: '+(date||'Not recorded'),'Status: '+(category||'Not confirmed'),'','Official reference / notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a preparation note only; it does not dispatch a tanker or confirm delivery.'].join('\n');
}
