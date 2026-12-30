export const FEATURE={
  "title": "[NSOC26][level3][feature] Public lake restoration and waterbody encroachment complaint guide",
  "summary": "Help residents identify the authority responsible for a public waterbody and prepare factual complaints about pollution, obstruction or suspected encroachment.",
  "jurisdiction": "Waterbody ownership and restoration responsibilities may overlap between municipal bodies, revenue departments, irrigation agencies, pollution regulators and lake development authorities. An allegation is not a proven encroachment or violation.",
  "categories": [
    "Waterbody pollution concern",
    "Obstruction or access issue",
    "Suspected encroachment report",
    "Restoration or desilting query",
    "Land-record or boundary information",
    "Authority response or referral"
  ],
  "stages": [
    {
      "title": "Identify the public waterbody",
      "detail": "Use its publicly recognised name and broad locality; do not assume a boundary from an informal map."
    },
    {
      "title": "Check ownership and jurisdiction",
      "detail": "Review official land, revenue, irrigation and municipal records to identify the responsible authority."
    },
    {
      "title": "Record a factual observation",
      "detail": "Describe pollution, obstruction or suspected encroachment as an observation, not a legal conclusion."
    },
    {
      "title": "Gather safe public evidence",
      "detail": "Use lawful photographs from public areas and link official land or environmental records where available."
    },
    {
      "title": "Route and track the complaint",
      "detail": "Use the municipal, revenue, irrigation or environmental authority's published complaint route and retain the acknowledgement."
    }
  ],
  "checklist": [
    {
      "id": "waterbody",
      "label": "Public waterbody name and locality identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "ownership",
      "label": "Official land or asset ownership source checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "jurisdiction",
      "label": "Municipal, revenue, irrigation or pollution authority considered",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "observation",
      "label": "Observed condition separated from legal allegation",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "evidence",
      "label": "Evidence gathered lawfully from public areas",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "boundary",
      "label": "No guessed or sensitive boundary coordinates published",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "routing",
      "label": "Official complaint or referral channel confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Public waterbody name and broad locality",
    "Observation date and factual description",
    "Official land, survey or waterbody record URL",
    "Public notice or restoration plan source",
    "Complaint acknowledgement or authority referral"
  ],
  "scenarios": [
    {
      "title": "A map suggests a boundary mismatch",
      "detail": "Check the official revenue or survey record and ask the competent authority to confirm the public boundary."
    },
    {
      "title": "Two departments appear responsible",
      "detail": "Ask the receiving department to confirm asset ownership or refer the matter to the competent authority."
    },
    {
      "title": "A social-media post alleges encroachment",
      "detail": "Treat it as unverified until official land records or an authority finding support the claim."
    }
  ],
  "privacy": [
    "Do not publish private landholder details, personal addresses or unverified accusations.",
    "Do not enter restricted waterbody areas or unsafe banks to gather evidence.",
    "Avoid publishing precise locations of sensitive habitats or vulnerable wildlife."
  ],
  "sources": [
    "Municipal corporation and lake development authority official portals.",
    "State/UT Revenue, Irrigation and Water Resources Department public land or asset records.",
    "State Pollution Control Board official complaint and water quality information pages."
  ]
};
export const RECORD_STATUSES=Object.freeze(['Unverified','Reviewed recently','Aging source','Outdated source','Date needs checking']);
export function parseIsoDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return null;const date=new Date(value+'T00:00:00.000Z');return Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==value?null:date;}
export function isSafeSourceUrl(value){try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password;}catch{return false;}}
export function validateRecord(record){const errors=[];if(!String(record?.title||'').trim())errors.push('A public record title is required.');if(!String(record?.jurisdiction||'').trim())errors.push('A State/UT, district or local authority is required.');if(!isSafeSourceUrl(record?.sourceUrl||''))errors.push('Enter an HTTPS source URL without embedded credentials.');if(record?.publicationDate&&!parseIsoDate(record.publicationDate))errors.push('Publication date must be a valid calendar date.');if(record?.lastChecked&&!parseIsoDate(record.lastChecked))errors.push('Last-checked date must be a valid calendar date.');if(record?.publicationDate&&record?.lastChecked&&parseIsoDate(record.publicationDate)&&parseIsoDate(record.lastChecked)&&parseIsoDate(record.lastChecked)<parseIsoDate(record.publicationDate))errors.push('Last-checked date cannot be earlier than the publication date.');return errors;}
export function classifyRecord(record,today=new Date()){if(!record?.sourceUrl||!isSafeSourceUrl(record.sourceUrl)||!record?.lastChecked)return 'Unverified';const checked=parseIsoDate(record.lastChecked),current=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()));if(!checked||checked>current)return 'Date needs checking';const age=Math.floor((current.getTime()-checked.getTime())/86400000);if(age>365)return 'Outdated source';if(age>180)return 'Aging source';return 'Reviewed recently';}
export function filterRecords(records,filters={}){const query=String(filters.query||'').trim().toLowerCase();return records.filter(record=>{const text=[record.title,record.jurisdiction,record.category,record.notes].join(' ').toLowerCase();return(!query||text.includes(query))&&(!filters.category||record.category===filters.category)&&(!filters.status||classifyRecord(record,filters.today)===filters.status);});}
export function summarizeRecords(records,today=new Date()){return records.reduce((result,record)=>{result.total++;const state=classifyRecord(record,today);result[state]=(result[state]||0)+1;return result;},{total:0,'Unverified':0,'Reviewed recently':0,'Aging source':0,'Outdated source':0,'Date needs checking':0});}
export function buildPreparationNote({jurisdiction,concern,notes,records=[]}){const safe=value=>String(value||'').trim().replace(/[<>]/g,'').slice(0,600);return[FEATURE.title,'','Jurisdiction: '+(safe(jurisdiction)||'To be confirmed'),'Concern / request: '+(safe(concern)||'Not specified'),'','Public source records:',...(records.length?records.map(item=>'- '+safe(item.title)+' | '+safe(item.sourceUrl)+' | '+classifyRecord(item)):['- None added in this session']),'','Observations: '+(safe(notes)||'None'),'','Please confirm the applicable process, responsible office and current public information. This is a citizen-prepared enquiry, not an official finding or submission.'].join('\n');}
