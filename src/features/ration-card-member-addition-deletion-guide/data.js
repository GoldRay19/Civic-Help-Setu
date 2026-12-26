export const FEATURE={slug:"ration-card-member-addition-deletion-guide",title:"Ration card member addition and deletion guide",summary:"A source-first public information workspace for ration card member addition and deletion guide.",warning:"Do not enter ration card numbers, Aadhaar numbers, names or household details. Submit personal documents only through verified official channels.",groups:[
  "Authority and card scope",
  "Member change process",
  "Verification and grievance"
],tasks:[
{id:"task-1",group:"Authority and card scope",label:"Identify the state food and civil supplies authority.",required:true},
{id:"task-2",group:"Authority and card scope",label:"Locate the official member addition and deletion instructions.",required:true},
{id:"task-3",group:"Authority and card scope",label:"Confirm the ration card type and jurisdiction covered by the notice.",required:true},
{id:"task-4",group:"Authority and card scope",label:"List documents explicitly required for adding a member.",required:true},
{id:"task-5",group:"Member change process",label:"Check the official conditions and evidence for member deletion.",required:true},
{id:"task-6",group:"Member change process",label:"Identify the application portal, fair price shop or office route as stated officially.",required:true},
{id:"task-7",group:"Member change process",label:"Record verification and acknowledgement steps.",required:true},
{id:"task-8",group:"Member change process",label:"Check how duplicate or linked household records are handled under official rules.",required:true},
{id:"task-9",group:"Verification and grievance",label:"Locate the grievance channel for a rejected or pending request.",required:false},
{id:"task-10",group:"Verification and grievance",label:"Do not enter ration card numbers, Aadhaar numbers or household member details.",required:false},
{id:"task-11",group:"Verification and grievance",label:"Record official fees only if a dated government notice specifies them.",required:false},
{id:"task-12",group:"Verification and grievance",label:"Keep the source URL and date for each instruction.",required:false},
],sourceTypes:['Government notice','Department portal','Official directory','Authority clarification']};
export const EMPTY_SOURCE={authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
