export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;
return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};
}

export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();
return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));
}

export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Course / batch: '+(place||'Not provided'),'Training provider: '+(authority||'Not verified'),'Checked on: '+(date||'Not recorded'),'Request status: '+(category||'Not checked'),'','Attendance / office notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a preparation note only, not a verified attendance record or issued certificate.'].join('\n');
}
