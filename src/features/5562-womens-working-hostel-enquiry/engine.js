export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;

return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};

}
export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();

return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));

}
export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Hostel / facility: '+(place||'Not provided'),'District / department: '+(authority||'Not verified'),'Checked on: '+(date||'Not recorded'),'Enquiry status: '+(category||'Not confirmed'),'','Public facility notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a preparation note only. It is not an admission application or vacancy confirmation.'].join('\n');

}
