export const FEATURE={slug:"state-scholarship-document-checklist-education-level",title:"State scholarship document checklist by education level",summary:"A source-first public information workspace for state scholarship document checklist by education level.",warning:"Document requirements vary by scheme and academic year. Do not upload or enter personal student records in this workspace; rely on the current official scheme notice.",groups:[
  "Scheme and education level",
  "Documents and portal",
  "Verification and support"
],tasks:[
{id:"task-1",group:"Scheme and education level",label:"Identify the state scholarship scheme and administering department.",required:true},
{id:"task-2",group:"Scheme and education level",label:"Confirm the education level and academic year covered by the notice.",required:true},
{id:"task-3",group:"Scheme and education level",label:"Locate the official scheme guidelines and current application notice.",required:true},
{id:"task-4",group:"Scheme and education level",label:"Check eligibility and institution conditions for the selected education level.",required:true},
{id:"task-5",group:"Documents and portal",label:"List mandatory documents separately for school, undergraduate and postgraduate levels where official rules differ.",required:true},
{id:"task-6",group:"Documents and portal",label:"Check whether income, category or domicile evidence is required by the scheme.",required:true},
{id:"task-7",group:"Documents and portal",label:"Identify the official portal and institution verification steps.",required:true},
{id:"task-8",group:"Documents and portal",label:"Record application and renewal deadlines from the current notice.",required:true},
{id:"task-9",group:"Verification and support",label:"Check file format and upload limits from official portal instructions.",required:false},
{id:"task-10",group:"Verification and support",label:"Locate the official helpdesk and grievance route for document rejection.",required:false},
{id:"task-11",group:"Verification and support",label:"Do not enter student identifiers, marks, bank details or document images.",required:false},
{id:"task-12",group:"Verification and support",label:"Keep each checklist item linked to its source and verification date.",required:false},
],sourceTypes:['Government notice','Department portal','Official directory','Authority clarification']};
export const EMPTY_SOURCE={authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
