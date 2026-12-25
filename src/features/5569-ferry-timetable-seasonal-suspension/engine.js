export function getProgress(items,ids){const completed=items.filter(item=>ids.includes(item.id)).length;
return{total:items.length,completed,percent:items.length?Math.round(completed/items.length*100):0};
}
export function matchesQuery(item,query){const q=String(query||'').trim().toLowerCase();
return!q||[item.label,item.detail].some(value=>String(value||'').toLowerCase().includes(q));
}
export function buildRecord({title,place,date,authority,category,notes,completed}){return[title,'','Route / place: '+(place||'Not provided'),'Intended date: '+(date||'Not provided'),'Operator / authority: '+(authority||'Not verified'),'Notice status: '+(category||'Not checked'),'','Notice reference / questions:',notes||'None recorded','','Completed checks:',...(completed.length?completed.map(x=>'- '+x):['- None recorded']),'','This is a personal preparation note, not a live timetable, ticket or service confirmation.'].join('\n');
}
