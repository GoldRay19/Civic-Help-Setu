export const FEATURE={
  "title": "[NSOC26][level3][feature] Government hostel admission and resident grievance navigator",
  "summary": "Help students and eligible residents understand government hostel admission, renewal, waiting-list information, published selection criteria, fees and resident grievance routes.",
  "jurisdiction": "Hostel rules differ by State/UT, department, institution and beneficiary category. Confirm the current prospectus, selection criteria and authority; this navigator does not promise admission or determine eligibility.",
  "categories": [
    "New admission notice",
    "Renewal or continuation",
    "Waiting-list information",
    "Published fee schedule",
    "Resident grievance",
    "Hostel authority or facility complaint"
  ],
  "stages": [
    {
      "title": "Identify the hostel authority",
      "detail": "Confirm whether the hostel is managed by a social welfare, tribal welfare, education, labour or other public department."
    },
    {
      "title": "Read the current admission notice",
      "detail": "Check the applicable beneficiary category, eligibility conditions, application window and published selection criteria."
    },
    {
      "title": "Prepare the document checklist",
      "detail": "Use only the current official list and check accepted alternatives before sharing identity or income documents."
    },
    {
      "title": "Understand selection and waiting lists",
      "detail": "Distinguish application receipt, scrutiny, merit or priority selection and final allotment."
    },
    {
      "title": "Use resident grievance channels",
      "detail": "For existing residents, identify the warden, district officer or department grievance route from official instructions."
    }
  ],
  "checklist": [
    {
      "id": "authority",
      "label": "Hostel-owning department identified",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "category",
      "label": "Beneficiary category and hostel type confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "notice",
      "label": "Current admission or renewal notice checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "documents",
      "label": "Official document checklist and alternatives reviewed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "fees",
      "label": "Published fee and deposit terms checked",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "status",
      "label": "Waiting-list or selection stage distinguished from admission",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    },
    {
      "id": "grievance",
      "label": "Resident grievance and escalation channel confirmed",
      "detail": "Confirm this item against the responsible authority's current public information and retain only the minimum necessary reference."
    }
  ],
  "evidence": [
    "Official hostel prospectus or admission notice URL",
    "Department and hostel category",
    "Application window and publication date",
    "Published fee schedule and effective date",
    "Resident grievance or acknowledgement reference"
  ],
  "scenarios": [
    {
      "title": "A waiting-list position is misunderstood",
      "detail": "Check the authority's published selection stages and ask whether the list is provisional or final."
    },
    {
      "title": "A required document is unavailable",
      "detail": "Ask the department whether an officially accepted alternative or correction window exists."
    },
    {
      "title": "A resident reports a facility issue",
      "detail": "Use the hostel's published complaint route and escalate to the district or department officer if necessary."
    }
  ],
  "privacy": [
    "Do not enter student names, roll numbers, identity numbers, caste or income certificates, or personal contact details.",
    "Do not publish room numbers, resident rosters or security arrangements.",
    "This navigator does not determine admission, guarantee a hostel seat or replace the official prospectus."
  ],
  "sources": [
    "State/UT Social Welfare, Tribal Welfare, Backward Classes Welfare or Education Department official portals.",
    "District administration and government hostel official notices.",
    "National Scholarship Portal: https://scholarships.gov.in/ — relevant only where an official hostel-linked scholarship process is published."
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
