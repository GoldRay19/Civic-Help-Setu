export const FEATURE = {
  slug: 'street-vendor-certificate-of-vending-renewal-and-identity-correction-guide',
  title: 'Street Vendor Certificate of Vending Application, Renewal and Correction Guide',
  summary: 'Prepare for a first-time certificate-of-vending request, renewal or correction through the responsible Town Vending Committee and local authority.',
  warning: 'The Street Vendors Act, applicable rules, surveys, vending zones and local procedures must be checked for the relevant jurisdiction. This guide does not issue a certificate or guarantee a vending location. Confirm current instructions with the Town Vending Committee or competent local body.',
  groups: ['Identify local authority and survey status','Prepare a first-time application','Understand verification and certificate issue','Renew or correct an existing certificate','Track the request and raise an objection'],
  tasks: [
    {id:'check-1',group:'Identify local authority and survey status',label:'Identify the urban local body, Town Vending Committee and ward or zone responsible for the vending location.',required:true},
    {id:'check-2',group:'Identify local authority and survey status',label:'Check the latest official street-vendor survey, application notice or committee announcement; record the publication date and jurisdiction.',required:true},
    {id:'check-3',group:'Identify local authority and survey status',label:'Confirm whether the applicant is covered by an existing survey or whether the authority has announced a fresh application or verification window.',required:true},
    {id:'check-4',group:'Prepare a first-time application',label:'Obtain the current application form and instructions directly from the local body or Town Vending Committee.',required:true},
    {id:'check-5',group:'Prepare a first-time application',label:'Check the locally prescribed proof of vending activity, identity and residence; do not assume a uniform document list across cities.',required:true},
    {id:'check-6',group:'Prepare a first-time application',label:'Check whether the authority requires a photograph, vending location details, category selection or a survey acknowledgement, and submit only what the official notice requires.',required:true},
    {id:'check-7',group:'Prepare a first-time application',label:'Ask the authority how it records application receipt and how applicants can correct an incomplete or missing entry.',required:true},
    {id:'check-8',group:'Understand verification and certificate issue',label:'Check the published verification method, committee process and criteria for certificate-of-vending issue in the relevant jurisdiction.',required:true},
    {id:'check-9',group:'Understand verification and certificate issue',label:'Confirm the official process for vending-zone or location classification; do not treat an application acknowledgement as permission to vend.',required:true},
    {id:'check-10',group:'Renew or correct an existing certificate',label:'For renewal, verify validity, renewal window, required documents and any fee only from the current local authority notice.',required:true},
    {id:'check-11',group:'Renew or correct an existing certificate',label:'For a name or detail mismatch, identify the official correction channel and accepted supporting proof before requesting an amendment.',required:true},
    {id:'check-12',group:'Renew or correct an existing certificate',label:'Keep a copy of the submitted request and acknowledgement; never publish a full certificate number or identity document.',required:true},
    {id:'check-13',group:'Track the request and raise an objection',label:'Use the official status enquiry or committee contact route and record the date of each follow-up.',required:true},
    {id:'check-14',group:'Track the request and raise an objection',label:'If omitted from a survey or dissatisfied with a recorded decision, check the published objection or grievance process and its deadline with the authority.',required:true},
    {id:'check-15',group:'Track the request and raise an objection',label:'Record the source title, issuing authority, jurisdiction, HTTPS URL and date checked; mark unavailable rules and deadlines as unverified.',required:true}
  ],
  sourceTypes: ['Urban local body / municipal portal', 'Town Vending Committee notice', 'State street-vending rules or scheme', 'Official survey or application notice', 'Published grievance / objection channel']
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
