export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;

return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};

}
export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();

return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));

}
export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Municipality: '+(place||'Not provided'),'Ward / office: '+(authority||'Not verified'),'Rules checked: '+(date||'Not recorded'),'Enquiry type: '+(category||'Not specified'),'','Public rule / office notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a preparation note only, not a pet registration or licence.'].join('\n');

}
