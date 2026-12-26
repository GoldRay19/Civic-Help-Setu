export const FEATURE={slug:"senior-citizen-pension-application-status-guide",title:"Senior citizen pension application status guide",summary:"A source-first public information workspace for senior citizen pension application status guide.",warning:"Do not enter pension IDs, Aadhaar numbers, bank details or personal records. This guide cannot retrieve live application status or confirm payment.",groups:[
  "Scheme and portal",
  "Status and verification",
  "Payment and escalation"
],tasks:[
{id:"task-1",group:"Scheme and portal",label:"Identify the pension scheme and administering state or local authority.",required:true},
{id:"task-2",group:"Scheme and portal",label:"Locate the official application status portal or enquiry channel.",required:true},
{id:"task-3",group:"Scheme and portal",label:"Record portal status labels only when defined by the authority.",required:true},
{id:"task-4",group:"Scheme and portal",label:"Check published eligibility and verification stages from the current scheme rules.",required:true},
{id:"task-5",group:"Status and verification",label:"Identify how to confirm a missing document or returned application.",required:true},
{id:"task-6",group:"Status and verification",label:"Record the official bank or payment grievance route without storing account details.",required:true},
{id:"task-7",group:"Status and verification",label:"Check whether annual verification or life certificate requirements apply.",required:true},
{id:"task-8",group:"Status and verification",label:"Locate the official helpline for delayed or rejected applications.",required:true},
{id:"task-9",group:"Payment and escalation",label:"Record appeal and escalation channels published by the department.",required:false},
{id:"task-10",group:"Payment and escalation",label:"Do not enter pension IDs, bank details, Aadhaar numbers or personal records.",required:false},
{id:"task-11",group:"Payment and escalation",label:"Separate user-reported status from information confirmed by the authority.",required:false},
{id:"task-12",group:"Payment and escalation",label:"Keep the source date and scheme jurisdiction with every note.",required:false},
],sourceTypes:['Government notice','Department portal','Official directory','Authority clarification']};
export const EMPTY_SOURCE={authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
