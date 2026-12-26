export const FEATURE={slug:"disability-certificate-renewal-reminder-planner",title:"Disability certificate renewal reminder planner",summary:"A source-first public information workspace for disability certificate renewal reminder planner.",warning:"This workspace does not store personal health information or issue reminders on behalf of the authority. Use a private calendar and confirm renewal requirements with the issuing medical authority.",groups:[
  "Authority and validity",
  "Renewal preparation",
  "Reminder and privacy"
],tasks:[
{id:"task-1",group:"Authority and validity",label:"Identify the issuing medical authority or designated certification board.",required:true},
{id:"task-2",group:"Authority and validity",label:"Check whether the certificate is permanent or has a stated validity period.",required:true},
{id:"task-3",group:"Authority and validity",label:"Locate the official renewal or reassessment instructions.",required:true},
{id:"task-4",group:"Authority and validity",label:"Record the renewal date from the user's private document outside this shared workspace.",required:true},
{id:"task-5",group:"Renewal preparation",label:"Check whether a fresh assessment or medical appointment is required.",required:true},
{id:"task-6",group:"Renewal preparation",label:"List documents explicitly required by the issuing authority.",required:true},
{id:"task-7",group:"Renewal preparation",label:"Identify the official appointment or application channel.",required:true},
{id:"task-8",group:"Renewal preparation",label:"Check whether an existing UDID or certificate record needs a separate update.",required:true},
{id:"task-9",group:"Reminder and privacy",label:"Record the official helpdesk for portal or appointment issues.",required:false},
{id:"task-10",group:"Reminder and privacy",label:"Use a private calendar for reminders and avoid sharing health details.",required:false},
{id:"task-11",group:"Reminder and privacy",label:"Do not infer disability status or reassessment outcomes.",required:false},
{id:"task-12",group:"Reminder and privacy",label:"Keep renewal rules linked to the current official source.",required:false},
],sourceTypes:['Government notice','Department portal','Official directory','Authority clarification']};
export const EMPTY_SOURCE={authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
