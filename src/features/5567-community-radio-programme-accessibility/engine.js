export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;
return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};
}
export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();
return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));
}
export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Station / service: '+(place||'Not provided'),'District / authority: '+(authority||'Not verified'),'Schedule publication date: '+(date||'Not recorded'),'Information status: '+(category||'Not checked'),'','Public schedule / accessibility notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a listener-prepared reference, not a live broadcast schedule or official station endorsement.'].join('\n');
}
