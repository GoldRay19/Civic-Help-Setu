export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;
return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};
}

export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();
return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));
}

export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Facility: '+(place||'Not provided'),'Ward / locality: '+(authority||'Not provided'),'Checked on: '+(date||'Not recorded'),'Information status: '+(category||'Not checked'),'','Public access notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a visitor-preparation note only, not a live inspection or accessibility certification.'].join('\n');
}
