export const FEATURE={slug:"student-bus-pass-concession-directory",title:"Student bus pass concession directory",summary:"A source-first public information workspace for student bus pass concession directory.",warning:"Concession eligibility and rates vary by operator and jurisdiction. Confirm current rules with the responsible transport authority. Do not store student identifiers or travel history.",groups:[
  "Authority and scheme",
  "Eligibility and application",
  "Pass use and support"
],tasks:[
{id:"task-1",group:"Authority and scheme",label:"Identify the state transport authority or public bus operator.",required:true},
{id:"task-2",group:"Authority and scheme",label:"Locate the official student concession scheme information.",required:true},
{id:"task-3",group:"Authority and scheme",label:"Confirm the geographic and route coverage of the scheme.",required:true},
{id:"task-4",group:"Authority and scheme",label:"Check student categories and eligibility criteria from the current policy.",required:true},
{id:"task-5",group:"Eligibility and application",label:"Record application and renewal channels published by the operator.",required:true},
{id:"task-6",group:"Eligibility and application",label:"List required institution certificates or documents from the official checklist.",required:true},
{id:"task-7",group:"Eligibility and application",label:"Check concession rates only against an official dated schedule.",required:true},
{id:"task-8",group:"Eligibility and application",label:"Identify authorised pass counters or institution verification routes.",required:true},
{id:"task-9",group:"Pass use and support",label:"Record the official helpdesk for lost, blocked or rejected passes.",required:false},
{id:"task-10",group:"Pass use and support",label:"Check pass validity, renewal and replacement rules.",required:false},
{id:"task-11",group:"Pass use and support",label:"Do not store student identifiers, travel histories or pass numbers.",required:false},
{id:"task-12",group:"Pass use and support",label:"Record source dates and distinguish general guidance from local operator rules.",required:false},
],sourceTypes:['Government notice','Department portal','Official directory','Authority clarification']};
export const EMPTY_SOURCE={authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
