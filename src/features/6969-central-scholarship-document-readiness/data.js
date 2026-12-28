export const FEATURE = {
 slug: 'central-scholarship-document-readiness',
 title: 'Central Scholarship Application Document Readiness Checklist',
 summary: 'A source-first preparation checklist for central government scholarship applications and renewals. Requirements differ by scheme, academic year, student category and institution.',
 warning: 'This workspace does not determine eligibility or submit an application. Use the current official scheme guidelines and National Scholarship Portal notices. Do not enter Aadhaar numbers, bank account details, passwords, OTPs, marksheets or other personal student records.',
 groups: ['Identify the scheme and academic year','Confirm eligibility and institution conditions','Prepare the required documents','Complete portal and verification checks','Track corrections and protect student data'],
 tasks: [
  {id:'central-1',group:'Identify the scheme and academic year',label:'Identify the exact central scholarship scheme and its administering ministry or department.',required:true},
  {id:'central-2',group:'Identify the scheme and academic year',label:'Confirm whether the application is fresh or renewal and select the correct academic year from the current official notice.',required:true},
  {id:'central-3',group:'Identify the scheme and academic year',label:'Open the official scheme guideline and National Scholarship Portal notice; record the source title, authority, URL and date checked.',required:true},
  {id:'central-4',group:'Identify the scheme and academic year',label:'Check whether the scheme is open for the student’s education level, course type and institution category.',required:true},
  {id:'central-5',group:'Confirm eligibility and institution conditions',label:'Check the official income, category, domicile, merit, disability or other eligibility conditions that apply to this scheme; do not infer them from another scheme.',required:true},
  {id:'central-6',group:'Confirm eligibility and institution conditions',label:'Confirm whether the institution and course must be registered, verified or mapped on the official portal.',required:true},
  {id:'central-7',group:'Confirm eligibility and institution conditions',label:'Check the scheme’s rules for continuation, renewal, academic progression, attendance or previous scholarship receipt where stated.',required:true},
  {id:'central-8',group:'Prepare the required documents',label:'Create a list of documents explicitly required by the current scheme notice, separating mandatory items from optional supporting records.',required:true},
  {id:'central-9',group:'Prepare the required documents',label:'Check validity, issuing authority and applicable academic year for income, category, domicile or other certificates when the scheme requires them.',required:true},
  {id:'central-10',group:'Prepare the required documents',label:'Check official file format, file-size and image/PDF requirements before preparing uploads.',required:true},
  {id:'central-11',group:'Prepare the required documents',label:'Confirm that the applicant name and other required details are consistent across records; resolve mismatches with the issuing authority before submission.',required:true},
  {id:'central-12',group:'Complete portal and verification checks',label:'Use only the official National Scholarship Portal or scheme portal and confirm the application window from the current notice.',required:true},
  {id:'central-13',group:'Complete portal and verification checks',label:'Check the official instructions for student registration, application submission, institute verification and any subsequent authority verification.',required:true},
  {id:'central-14',group:'Complete portal and verification checks',label:'Save the acknowledgement securely and note the application reference without placing full identifiers in this checklist.',required:true},
  {id:'central-15',group:'Track corrections and protect student data',label:'Check the portal’s current correction or defect-resolution window and follow only the instructions shown for the relevant scheme.',required:true},
  {id:'central-16',group:'Track corrections and protect student data',label:'If institute verification is pending or a document is rejected, contact the institution nodal officer or official helpdesk using a published channel.',required:true},
  {id:'central-17',group:'Track corrections and protect student data',label:'Record official source updates and the date checked; treat unpublished deadlines, document rules or payment dates as unavailable.',required:true},
  {id:'central-18',group:'Track corrections and protect student data',label:'Keep application credentials, OTPs, bank details and student documents private; do not share them with agents or post screenshots publicly.',required:true}
 ],
 sourceTypes:['Ministry / department scheme guideline','National Scholarship Portal notice','Official institution verification guidance','Official helpdesk / grievance publication']
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
