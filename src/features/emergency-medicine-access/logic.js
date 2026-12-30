export function filterItems(items,query=''){const q=String(query).trim().toLowerCase();return items.filter(item=>!q||[item.title,item.detail,item.status].join(' ').toLowerCase().includes(q));}
export function validateEntry(values,fields){const errors={};fields.forEach((field,index)=>{if(index<2&&!String(values[field]||'').trim())errors[field]='This field is required to prepare a useful record.';});return errors;}
export function makeReference(now=Date.now()){return 'CHS-'+now.toString(36).toUpperCase().slice(-7);}
export function summarizeProgress(items){const total=items.length;const completed=items.filter(x=>x.status==='Resolved').length;return {total,completed,remaining:total-completed,percent:total?Math.round(completed/total*100):0};}
export function updateStatus(items,id,status){return items.map(item=>item.id===id?{...item,status}:item);}
