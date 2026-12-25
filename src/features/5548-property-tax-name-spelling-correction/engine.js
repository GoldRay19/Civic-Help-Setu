export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;
return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};
}

export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();
return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));
}

export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Municipality: '+(place||'Not provided'),'Ward / office: '+(authority||'Not verified'),'Checked on: '+(date||'Not recorded'),'Request type: '+(category||'Not specified'),'','Non-sensitive correction notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a preparation note only, not an update to the official property-tax record or proof of ownership.'].join('\n');
}
