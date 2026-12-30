export const FEATURE={
  "title": "[NSOC26][level3][feature] Public library membership and accessible resource discovery portal",
  "summary": "Help residents discover public library membership rules, borrowing information, digital resources, accessible formats and official complaint channels.",
  "jurisdiction": "Public library services may be managed by municipal, State, district, university or other public authorities. Confirm membership conditions, fees, borrowing rules and accessible formats from the relevant library's current catalogue and notices.",
  "categories": [
    "Membership or renewal notice",
    "Borrowing rule or fee schedule",
    "Digital resource listing",
    "Accessible format information",
    "Branch service or facility complaint",
    "Catalogue correction"
  ],
  "stages": [
    {
      "title": "Identify the library authority",
      "detail": "Confirm whether the branch is managed by a municipal, State, district, university or other public library system."
    },
    {
      "title": "Check membership requirements",
      "detail": "Use the branch's current official notice for membership categories, documents, fees and accepted alternatives."
    },
    {
      "title": "Discover public catalogue resources",
      "detail": "Search the official catalogue or digital library listing; do not claim a title or format is available without a current record."
    },
    {
      "title": "Ask about accessible formats",
      "detail": "Confirm large print, braille, audio, DAISY or screen-reader compatible resources with the library."
    },
    {
      "title": "Route feedback or correction",
      "detail": "Use the branch or authority's official contact channel for catalogue errors, access barriers or service complaints."
    }
  ],
  "checklist": [
    {
      "id": "authority",
      "label": "Library system and branch identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "membership",
      "label": "Current membership and renewal rules checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "fees",
      "label": "Published fee or deposit information recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "catalogue",
      "label": "Official catalogue source located",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "formats",
      "label": "Accessible formats confirmed with branch",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "freshness",
      "label": "Branch schedule and catalogue details checked for age",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "feedback",
      "label": "Official complaint or correction route confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Library authority and branch public name",
    "Membership notice and publication date",
    "Official catalogue or digital resource URL",
    "Accessible format disclosure from branch",
    "Public complaint or catalogue correction reference"
  ],
  "scenarios": [
    {
      "title": "A title appears in a search result but not the catalogue",
      "detail": "Treat the search result as a discovery hint and confirm availability in the library's current official catalogue."
    },
    {
      "title": "Accessible format details are missing",
      "detail": "Ask the branch which formats are available or can be requested; do not assume a format is held."
    },
    {
      "title": "A membership fee is unclear",
      "detail": "Request the current fee schedule and accepted payment method directly from the official library authority."
    }
  ],
  "privacy": [
    "Do not collect reader names, membership numbers, borrowing history or personal contact details.",
    "Do not publish account-linked reading activity or private catalogue access tokens.",
    "Do not claim a title, digital resource or accessible format is available without an official catalogue record."
  ],
  "sources": [
    "State/UT Department of Libraries and municipal public library official portals.",
    "Official branch catalogue, membership and accessibility notices.",
    "National Digital Library of India: https://ndl.iitkgp.ac.in/ — public discovery service; verify access conditions with the provider."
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
