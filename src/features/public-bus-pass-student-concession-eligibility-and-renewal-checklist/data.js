export const FEATURE = {
  slug: 'public-bus-pass-student-concession-eligibility-and-renewal-checklist',
  title: 'State Bus Pass Application and Renewal Navigator',
  summary: 'Prepare an application or renewal for a state or local public bus pass using the responsible operator’s current rules, route coverage and official channels.',
  warning: 'Pass categories, eligibility, concessions, routes, fees and renewal windows differ by transport operator and jurisdiction. This guide does not issue a pass or guarantee a concession. Confirm all requirements with the official state transport corporation or local operator.',
  groups: ['Identify the operator and pass category','Check eligibility and route coverage','Prepare the application','Renew or replace a pass','Check status and resolve problems'],
  tasks: [
    {id:'check-1',group:'Identify the operator and pass category',label:'Identify the state transport corporation or local city bus operator that serves the route.',required:true},
    {id:'check-2',group:'Identify the operator and pass category',label:'Choose the pass category published by the operator, such as general, student, senior citizen, disability or another locally defined category; do not assume a category is available.',required:true},
    {id:'check-3',group:'Identify the operator and pass category',label:'Record the official operator portal, service area, pass terms and date checked.',required:true},
    {id:'check-4',group:'Check eligibility and route coverage',label:'Check the current eligibility conditions and any required institution or authority certification for the selected category.',required:true},
    {id:'check-5',group:'Check eligibility and route coverage',label:'Confirm whether the requested origin, destination, route, depot and service type are covered by the pass.',required:true},
    {id:'check-6',group:'Check eligibility and route coverage',label:'Verify validity period, travel restrictions, concession amount and fee only from the operator’s current official schedule.',required:true},
    {id:'check-7',group:'Prepare the application',label:'Obtain the current application form and submit only the documents listed by the issuing operator.',required:true},
    {id:'check-8',group:'Prepare the application',label:'Check whether an in-person photograph, digital photograph, identity proof, address proof or category certificate is required; requirements vary by pass type.',required:true},
    {id:'check-9',group:'Prepare the application',label:'Confirm the official payment channel and retain the receipt or application acknowledgement.',required:true},
    {id:'check-10',group:'Renew or replace a pass',label:'Check the renewal window, renewal process and any updated eligibility proof before the current pass expires.',required:true},
    {id:'check-11',group:'Renew or replace a pass',label:'For a lost, damaged or unreadable pass, use the operator’s published replacement process and ask whether the old pass must be blocked.',required:true},
    {id:'check-12',group:'Renew or replace a pass',label:'Confirm whether route, institution, category or personal-detail changes require a fresh application or an amendment.',required:true},
    {id:'check-13',group:'Check status and resolve problems',label:'Use the operator’s official application-status channel and record the date checked; do not treat this checklist as a live status lookup.',required:true},
    {id:'check-14',group:'Check status and resolve problems',label:'If the portal is unavailable or an application is rejected, retain the acknowledgement and use the operator’s published helpdesk or grievance route.',required:true},
    {id:'check-15',group:'Check status and resolve problems',label:'Record the source title, issuing authority, jurisdiction, HTTPS URL and date checked; mark unknown fees, eligibility or deadlines as unverified.',required:true}
  ],
  sourceTypes: ['State transport corporation portal', 'City bus operator publication', 'Official pass application form', 'Published fare / concession schedule', 'Official helpdesk or grievance channel']
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
