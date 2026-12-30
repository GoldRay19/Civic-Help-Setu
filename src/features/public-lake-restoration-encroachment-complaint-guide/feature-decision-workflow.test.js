import {describe,expect,it} from 'vitest';
import {DECISION_WORKFLOW,assessWorkflowCase,buildWorkflowNote,selectWorkflowRoute} from './feature-decision-workflow.js';
describe('PublicLakeRestorationComplaintGuide decision workflow',()=>{
 it('defines feature-specific issue routes and evidence prompts',()=>{expect(DECISION_WORKFLOW.issueTypes.length).toBeGreaterThanOrEqual(5);expect(DECISION_WORKFLOW.evidence.length).toBeGreaterThanOrEqual(4);});
 it('flags incomplete locality and observation details',()=>{expect(assessWorkflowCase({}).ready).toBe(false);expect(assessWorkflowCase({}).missing).toHaveLength(3);});
 it('selects the correct authority route for the selected concern',()=>{const item=DECISION_WORKFLOW.issueTypes[2];expect(selectWorkflowRoute(item.value).office).toBe(item.office);});
 it('creates a safe, non-accusatory preparation note',()=>{const note=buildWorkflowNote({locality:'<script>Waterbody',issueType:DECISION_WORKFLOW.issueTypes[0].value,notes:'Observed issue'});expect(note).not.toContain('<script>');expect(note).toContain('not an official complaint');});
});
