export const FEATURE={slug:"academic-transcript-duplicate-marksheet-request-guide",title:"Academic transcript and duplicate marksheet request guide",summary:"A source-first public information workspace for academic transcript and duplicate marksheet request guide.",warning:"Do not enter student identifiers, marks, transcripts or identity documents. The issuing institution alone confirms record authenticity and request status.",groups:[
  "Issuing authority",
  "Request and payment",
  "Delivery and correction"
],tasks:[
{id:"task-1",group:"Issuing authority",label:"Identify the university, board or examination authority that issued the record.",required:true},
{id:"task-2",group:"Issuing authority",label:"Locate the official transcript or duplicate marksheet application instructions.",required:true},
{id:"task-3",group:"Issuing authority",label:"Confirm whether the request is for a transcript, duplicate or correction.",required:true},
{id:"task-4",group:"Issuing authority",label:"Check the application channel and whether an institution login is required.",required:true},
{id:"task-5",group:"Request and payment",label:"List documents explicitly required by the issuing authority.",required:true},
{id:"task-6",group:"Request and payment",label:"Record official fees only from a dated fee schedule.",required:true},
{id:"task-7",group:"Request and payment",label:"Check the payment and acknowledgement process.",required:true},
{id:"task-8",group:"Request and payment",label:"Review collection, dispatch or digital delivery instructions.",required:true},
{id:"task-9",group:"Delivery and correction",label:"Identify the official process for name, subject or marks discrepancies.",required:false},
{id:"task-10",group:"Delivery and correction",label:"Record the published timeline only when the authority states one.",required:false},
{id:"task-11",group:"Delivery and correction",label:"Find the official examination or records office contact.",required:false},
{id:"task-12",group:"Delivery and correction",label:"Do not enter roll numbers, registration IDs or personal academic records.",required:false},
],sourceTypes:['Government notice','Department portal','Official directory','Authority clarification']};
export const EMPTY_SOURCE={authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
