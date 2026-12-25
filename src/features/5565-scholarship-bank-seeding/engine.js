export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;

return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};

}
export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();

return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));

}
export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Scheme: '+(place||'Not provided'),'Institution / office: '+(authority||'Not verified'),'Checked on: '+(date||'Not recorded'),'User-reported portal status: '+(category||'Not checked'),'','Non-sensitive status notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','No bank or government database was accessed. This note is not a verified payment status.'].join('\n');

}
