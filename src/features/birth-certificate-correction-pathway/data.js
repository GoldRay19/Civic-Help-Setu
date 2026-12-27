export const FEATURE={slug:"birth-certificate-correction-pathway",title:"Birth certificate correction pathway",summary:"A source-first public information workspace for birth certificate correction pathway.",warning:"Do not enter a child's name, date of birth, identity information or certificate image. The registrar decides whether a correction is legally permitted.",groups:[
  "Registrar and correction type",
  "Evidence and submission",
  "Outcome and escalation"
],tasks:[
{id:"task-1",group:"Registrar and correction type",label:"Identify the registrar responsible for the place of birth registration.",required:true},
{id:"task-2",group:"Registrar and correction type",label:"Locate the current official correction procedure and applicable rules.",required:true},
{id:"task-3",group:"Registrar and correction type",label:"Check whether the request concerns a clerical correction or a substantive change.",required:true},
{id:"task-4",group:"Registrar and correction type",label:"List the supporting documents explicitly required for the correction category.",required:true},
{id:"task-5",group:"Evidence and submission",label:"Identify whether an affidavit, order or additional verification is specified.",required:true},
{id:"task-6",group:"Evidence and submission",label:"Record the official application route and acknowledgement process.",required:true},
{id:"task-7",group:"Evidence and submission",label:"Check how to obtain a corrected certificate after approval.",required:true},
{id:"task-8",group:"Evidence and submission",label:"Identify the registrar contact for rejected or delayed correction requests.",required:true},
{id:"task-9",group:"Outcome and escalation",label:"Record fees and processing timelines only from current official sources.",required:false},
{id:"task-10",group:"Outcome and escalation",label:"Check whether appeal or review is available under the applicable rules.",required:false},
{id:"task-11",group:"Outcome and escalation",label:"Do not enter child names, dates, identity numbers or certificate scans.",required:false},
{id:"task-12",group:"Outcome and escalation",label:"Keep all personal records private and submit only through official channels.",required:false},
],sourceTypes:['Government notice','Registrar portal','Official directory','Authority clarification']};
export const EMPTY_SOURCE={authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
