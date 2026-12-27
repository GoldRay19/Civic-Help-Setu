export const FEATURE={slug:"income-certificate-document-readiness-checker",title:"Income certificate document readiness checker",summary:"A source-first public information workspace for income certificate document readiness checker.",warning:"Do not enter financial amounts, tax identifiers, bank details or personal documents. This checklist cannot determine income or guarantee certificate approval.",groups:[
  "Authority and scope",
  "Evidence readiness",
  "Submission and follow-up"
],tasks:[
{id:"task-1",group:"Authority and scope",label:"Identify the competent revenue or local authority for the application.",required:true},
{id:"task-2",group:"Authority and scope",label:"Locate the current official income certificate checklist.",required:true},
{id:"task-3",group:"Authority and scope",label:"Confirm whose income and which period the authority requires.",required:true},
{id:"task-4",group:"Authority and scope",label:"Review the accepted income evidence listed in the official instructions.",required:true},
{id:"task-5",group:"Evidence readiness",label:"Separate mandatory documents from conditional or optional evidence.",required:true},
{id:"task-6",group:"Evidence readiness",label:"Check whether self-declaration or employer documentation is required.",required:true},
{id:"task-7",group:"Evidence readiness",label:"Identify the official application portal or office channel.",required:true},
{id:"task-8",group:"Evidence readiness",label:"Record verification steps and acknowledgement instructions.",required:true},
{id:"task-9",group:"Submission and follow-up",label:"Check published fees and processing timelines from official sources only.",required:false},
{id:"task-10",group:"Submission and follow-up",label:"Locate the official correction or appeal route for returned applications.",required:false},
{id:"task-11",group:"Submission and follow-up",label:"Do not enter income amounts, tax records, bank details or identity numbers.",required:false},
{id:"task-12",group:"Submission and follow-up",label:"Record the official source URL and last verification date.",required:false},
],sourceTypes:['Government notice','Department portal','Official directory','Authority clarification']};
export const EMPTY_SOURCE={authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
