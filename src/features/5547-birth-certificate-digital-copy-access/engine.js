export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;
return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};
}

export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();
return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));
}

export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Registrar: '+(place||'Not provided'),'Municipality / district: '+(authority||'Not provided'),'Portal checked: '+(date||'Not recorded'),'Access status: '+(category||'Not checked'),'','Non-sensitive portal notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a preparation note only. No birth record was searched, verified or downloaded.'].join('\n');
}
