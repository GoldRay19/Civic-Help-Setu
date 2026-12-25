export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;
return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};
}
export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();
return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));
}
export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','ITI / institute: '+(place||'Not provided'),'Current / requested trade: '+(authority||'Not provided'),'Checked on: '+(date||'Not recorded'),'Information status: '+(category||'Not checked'),'','Notice / office notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a preparation note only, not a confirmed vacancy or approved trade change.'].join('\n');
}
