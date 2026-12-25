export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;
return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};
}

export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();
return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));
}

export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Route / direction: '+(place||'Not provided'),'City / affected area: '+(authority||'Not provided'),'Notice date: '+(date||'Not recorded'),'Information status: '+(category||'Not checked'),'','Official stop / notice notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a travel-preparation note only, not a live route map or vehicle tracker.'].join('\n');
}
