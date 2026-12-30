export const FEATURE={
  "title": "[NSOC26][level3][feature] Midday meal supplier grievance and food quality escalation workflow",
  "summary": "Help parents and community monitors prepare reports about meal quality, supply interruption, hygiene concerns or exclusion from school meal services and route them to the appropriate authority.",
  "jurisdiction": "School meal administration may involve the school, block or district education office and State/UT nodal department. Escalation timelines should be shown only when supported by an official current source.",
  "categories": [
    "Meal quality concern",
    "Supply interruption",
    "Hygiene or food safety observation",
    "Exclusion from meal service",
    "Supplier or delivery issue",
    "Authority response or escalation"
  ],
  "stages": [
    {
      "title": "Identify the school and meal programme",
      "detail": "Confirm the school type and the public department responsible for the meal service."
    },
    {
      "title": "Classify the concern",
      "detail": "Separate food quality, hygiene, supply interruption, supplier delivery and exclusion concerns."
    },
    {
      "title": "Record observations safely",
      "detail": "Describe date, meal service and observable facts without photographing or identifying children."
    },
    {
      "title": "Choose the appropriate authority",
      "detail": "Start with the school head or meal committee and use the block, district or State nodal route when required."
    },
    {
      "title": "Track official escalation",
      "detail": "Use the published complaint channel and record an acknowledgement or response date where available."
    }
  ],
  "checklist": [
    {
      "id": "school",
      "label": "School type and meal programme identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "concern",
      "label": "Food quality, hygiene, supply or exclusion issue classified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "date",
      "label": "Observation date and meal service recorded",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "evidence",
      "label": "No child identity or sensitive image included",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "authority",
      "label": "School, block or district authority route checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "timeline",
      "label": "No unsourced escalation deadline assumed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "acknowledgement",
      "label": "Official complaint or response reference retained privately",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "School public name and general locality",
    "Meal service date and non-identifying description",
    "Public menu or programme notice URL",
    "Supplier or delivery notice if officially published",
    "Complaint acknowledgement and authority response"
  ],
  "scenarios": [
    {
      "title": "A meal supply is interrupted",
      "detail": "Notify the school or meal committee and use the official block or district education channel if unresolved."
    },
    {
      "title": "A food safety concern is observed",
      "detail": "Follow the school's immediate safety process and report through the competent education or food safety authority."
    },
    {
      "title": "A complaint involves a child",
      "detail": "Do not share the child's name, image, class, health details or family information in a public report."
    }
  ],
  "privacy": [
    "Never enter children's names, photographs, class details, health information or family identifiers.",
    "Do not publish unverified accusations about a supplier or school staff member.",
    "Do not state escalation deadlines unless the relevant authority publishes them for the applicable process."
  ],
  "sources": [
    "Department of School Education and Literacy: https://dsel.education.gov.in/ — official school education and meal programme information.",
    "State/UT School Education Department and district education office official portals.",
    "Food Safety and Standards Authority of India: https://www.fssai.gov.in/ — official food safety guidance and authority links."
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
