import {describe,expect,it} from 'vitest';
import {DECISION_WORKFLOW,assessWorkflowCase,buildWorkflowNote,selectWorkflowRoute} from './feature-decision-workflow.js';
describe('ApprenticeshipStipendEscalationPlanner decision workflow',()=>{
 it('defines at least five feature-specific routes',()=>{expect(DECISION_WORKFLOW.issueTypes.length).toBeGreaterThanOrEqual(5);DECISION_WORKFLOW.issueTypes.forEach(item=>expect(selectWorkflowRoute(item.value).office).toBeTruthy());});
 it('flags missing locality, concern and factual description',()=>{const result=assessWorkflowCase({});expect(result.ready).toBe(false);expect(result.missing).toHaveLength(3);});
 it('selects the route associated with the chosen concern',()=>{const selected=DECISION_WORKFLOW.issueTypes[1];const result=assessWorkflowCase({locality:'District area',issueType:selected.value,notes:'Observed issue'});expect(result.ready).toBe(true);expect(result.route.office).toBe(selected.office);});
 it('sanitises a preparation note and avoids official-status claims',()=>{const note=buildWorkflowNote({locality:'<script>Place',issueType:DECISION_WORKFLOW.issueTypes[0].value,notes:'Please clarify'});expect(note).not.toContain('<script>');expect(note).toContain('not an official complaint');});
});
