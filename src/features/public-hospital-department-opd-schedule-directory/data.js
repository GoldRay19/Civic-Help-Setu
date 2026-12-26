export const FEATURE={slug:"public-hospital-department-opd-schedule-directory",title:"Public hospital department and OPD schedule directory",summary:"A source-first public information workspace for public hospital department and opd schedule directory.",warning:"Schedules can change without this directory updating. Confirm directly with the hospital before travelling. For emergencies, use the hospital emergency service or local emergency number.",groups:[
  "Hospital and departments",
  "OPD schedules",
  "Access and updates"
],tasks:[
{id:"task-1",group:"Hospital and departments",label:"Identify the public hospital and responsible health authority.",required:true},
{id:"task-2",group:"Hospital and departments",label:"Locate the official department and OPD schedule publication.",required:true},
{id:"task-3",group:"Hospital and departments",label:"Record department names exactly as published by the hospital.",required:true},
{id:"task-4",group:"Hospital and departments",label:"Check OPD days and timings against the latest official schedule.",required:true},
{id:"task-5",group:"OPD schedules",label:"Confirm whether appointments, referrals or registration are required.",required:true},
{id:"task-6",group:"OPD schedules",label:"Record the official registration and enquiry channels.",required:true},
{id:"task-7",group:"OPD schedules",label:"Check whether specialist clinics follow separate schedules.",required:true},
{id:"task-8",group:"OPD schedules",label:"Identify published holiday, closure or schedule-change notices.",required:true},
{id:"task-9",group:"Access and updates",label:"Record accessibility and language support only when confirmed by the hospital.",required:false},
{id:"task-10",group:"Access and updates",label:"Distinguish routine OPD from emergency department access.",required:false},
{id:"task-11",group:"Access and updates",label:"Do not claim live availability or clinician attendance without confirmation.",required:false},
{id:"task-12",group:"Access and updates",label:"Record publication date, source URL and verification date.",required:false},
],sourceTypes:['Government notice','Department portal','Official directory','Authority clarification']};
export const EMPTY_SOURCE={authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
