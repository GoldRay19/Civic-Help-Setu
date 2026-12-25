export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;
return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};
}
export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();
return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));
}
export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Commission: '+(place||'Not provided'),'District / State: '+(authority||'Not provided'),'Checked on: '+(date||'Not recorded'),'User-reported stage: '+(category||'Not checked'),'','Non-sensitive portal notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a reference note only, not a retrieved case record or legal opinion.'].join('\n');
}
