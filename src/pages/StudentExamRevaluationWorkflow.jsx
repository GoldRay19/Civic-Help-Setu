import GuideWorkspace from '../components/issue-guides/GuideWorkspace';
import ExamRevaluationPlannerSection from '../features/examRevaluationPlanner/ExamRevaluationPlannerSection';
const CONFIG={
  "issue": 4796,
  "title": "Student Examination Revaluation and Answer-Script Inspection Workflow",
  "intro": "Understand differences between marks verification, revaluation, answer-script photocopy and inspection. Rules, fees and windows are set by each board or university.",
  "steps": [
    "Identify the exact board/university, examination session and applicable regulations.",
    "Distinguish re-totaling, scrutiny, revaluation, photocopy and physical inspection.",
    "Verify the official notice for eligible papers, exclusions, fee and closing date.",
    "Confirm whether photocopy/inspection must be requested before revaluation or separately.",
    "Submit the official form and preserve the receipt and acknowledgement.",
    "Track the published result channel and use the authority's stated review or grievance route."
  ],
  "topics": [
    "Marks verification / re-totaling",
    "Revaluation",
    "Answer-script photocopy",
    "Answer-script inspection",
    "Application window",
    "Result and grievance route"
  ]
};
export default function StudentExamRevaluationWorkflow(){return (
  <>
    <GuideWorkspace config={CONFIG} storageKey="civic-guide-4796-v1"/>
    <div className="container mx-auto max-w-5xl px-4 pb-10">
      <ExamRevaluationPlannerSection />
    </div>
  </>
);}