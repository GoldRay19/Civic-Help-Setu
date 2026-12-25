export function getProgress(items,ids){const completed=items.filter(x=>ids.includes(x.id)).length;
return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};
}
export function matchesQuery(item,q){const s=String(q||'').trim().toLowerCase();
return!s||[item.label,item.detail].some(v=>String(v||'').toLowerCase().includes(s));
}
export function buildRecord({title,place,authority,date,category,notes,completed}){return[title,'','Place of birth: '+(place||'Not provided'),'Registrar: '+(authority||'Not verified'),'Date of birth: '+(date||'Not recorded'),'Delay category: '+(category||'Not assessed'),'','Questions / record notes:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a private preparation note, not a birth registration, certified entry or legal determination.'].join('\n');
}
