export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;
return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};
}
export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();
return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));
}
export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','CHC / facility: '+(place||'Not provided'),'Block / district: '+(authority||'Not verified'),'Checked on: '+(date||'Not recorded'),'Information status: '+(category||'Not checked'),'','Public service notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a public-information preparation note, not an appointment or live clinician-availability confirmation.'].join('\n');
}
