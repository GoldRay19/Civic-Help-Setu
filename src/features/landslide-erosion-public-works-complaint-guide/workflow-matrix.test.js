import{describe,expect,it}from'vitest';import{WORKFLOW_CASES,WORKFLOW_REVIEW_STEPS,assessWorkflowCase,buildWorkflowChecklist,createWorkflowSummary,filterWorkflowCases,getWorkflowCase}from'./workflow-matrix.js';
describe('Landslide and erosion works workflow matrix',()=>{
it('contains twelve review cases',()=>expect(WORKFLOW_CASES).toHaveLength(12));
it('provides a ten-step workflow review',()=>expect(WORKFLOW_REVIEW_STEPS).toHaveLength(10));
it('filters and resolves cases',()=>{expect(filterWorkflowCases('authority').length).toBeGreaterThan(0);expect(getWorkflowCase(WORKFLOW_CASES[0].id)).toEqual(WORKFLOW_CASES[0]);expect(getWorkflowCase('missing')).toBeNull();});
it('builds required, action, caution and closure checks',()=>expect(buildWorkflowChecklist(WORKFLOW_CASES[0]).length).toBeGreaterThan(8));
it('scores only explicitly completed checks',()=>{const result=assessWorkflowCase(WORKFLOW_CASES[0],{0:true,1:true});expect(result.complete).toBe(2);expect(result.percentage).toBeGreaterThan(0);});
it('creates a sanitised review summary',()=>{const summary=createWorkflowSummary(WORKFLOW_CASES[0],{jurisdiction:'<script>Area'});expect(summary).not.toContain('<script>');expect(summary).toContain('Cautions:');});
});
