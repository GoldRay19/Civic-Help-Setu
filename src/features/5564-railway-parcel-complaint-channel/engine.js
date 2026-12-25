export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;

return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};

}
export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();

return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));

}
export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Parcel office: '+(place||'Not provided'),'Division / zone: '+(authority||'Not verified'),'Event date: '+(date||'Not recorded'),'Issue: '+(category||'Not classified'),'','Timeline / notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a preparation note only. It is not parcel tracking, a claim decision or an official complaint.'].join('\n');

}
