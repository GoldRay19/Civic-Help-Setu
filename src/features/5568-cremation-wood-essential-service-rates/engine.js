export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;
return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};
}
export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();
return!s||[item.label,item.detail].some(x=>String(x||'').toLowerCase().includes(s));
}
export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Facility: '+(place||'Not provided'),'Authority: '+(authority||'Not verified'),'Schedule effective date: '+(date||'Not recorded'),category,'','Source / receipt notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','User-entered amounts are not verified by this tool. This is not an official tariff or billing determination.'].join('\n');
}
