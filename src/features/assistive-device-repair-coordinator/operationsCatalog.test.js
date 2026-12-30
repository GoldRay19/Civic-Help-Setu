import{describe,it,expect}from"vitest";import{OPERATIONS_CATALOG}from"./operationsCatalog";import{createWorkspace,search,progress,validateCatalog,transition,addAudit,summary,paginate,exportCsv}from"./workflowEngine";
describe("assistive-device-repair-coordinator",()=>{
it("contains 100 unique service prompts",()=>{expect(OPERATIONS_CATALOG).toHaveLength(100);expect(new Set(OPERATIONS_CATALOG.map(r=>r.id)).size).toBe(100)});
it("validates every required field",()=>expect(validateCatalog(OPERATIONS_CATALOG).valid).toBe(true));
it("searches feature topics",()=>expect(search(OPERATIONS_CATALOG,"Device malfunction intake").length).toBeGreaterThan(0));
it("creates one task per catalogue prompt",()=>expect(createWorkspace(OPERATIONS_CATALOG).items).toHaveLength(100));
it("calculates zero initial progress",()=>expect(progress(createWorkspace(OPERATIONS_CATALOG).items)).toBe(0));
it("rejects invalid transitions",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","completed").error).toBeTruthy());
it("accepts valid transitions",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","in-progress").items[0].state).toBe("in-progress"));
it("requires audit source",()=>expect(addAudit([{id:"x",audit:[]}],"x",{source:"",checkedAt:"today",outcome:"confirmed",nextAction:"follow up"}).error).toContain("source"));
it("summarises all 100 prompts",()=>expect(summary(createWorkspace(OPERATIONS_CATALOG).items).total).toBe(100));
it("paginates catalogue",()=>expect(paginate(OPERATIONS_CATALOG,2,10).items).toHaveLength(10));
it("exports CSV",()=>expect(exportCsv([{id:"x",topic:"t",stage:"s"}])).toContain("id,topic,stage"));
});
