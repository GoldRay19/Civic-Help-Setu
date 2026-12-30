import{describe,it,expect}from"vitest";import{OPERATIONS_CATALOG}from"./operationsCatalog";import{createWorkspace,search,progress,validateCatalog,transition,addAudit,summary,paginate,exportCsv}from"./workflowEngine";
describe("emergency-shelter-status-verification",()=>{
it("contains 100 distinct safeguarding prompts",()=>{expect(OPERATIONS_CATALOG).toHaveLength(100);expect(new Set(OPERATIONS_CATALOG.map(r=>r.id)).size).toBe(100)});
it("validates all catalogue records",()=>expect(validateCatalog(OPERATIONS_CATALOG).valid).toBe(true));
it("searches issue-specific safeguarding topics",()=>expect(search(OPERATIONS_CATALOG,"Shelter identity and location").length).toBeGreaterThan(0));
it("creates a task workspace",()=>expect(createWorkspace(OPERATIONS_CATALOG).items).toHaveLength(100));
it("calculates initial progress",()=>expect(progress(createWorkspace(OPERATIONS_CATALOG).items)).toBe(0));
it("rejects invalid state transitions",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","completed").error).toBeTruthy());
it("accepts valid state transitions",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","in-progress").items[0].state).toBe("in-progress"));
it("requires complete audit evidence",()=>expect(addAudit([{id:"x",audit:[]}],"x",{source:"",checkedAt:"today",outcome:"referred",nextAction:"follow up"}).error).toContain("source"));
it("summarises all tasks",()=>expect(summary(createWorkspace(OPERATIONS_CATALOG).items).total).toBe(100));
it("paginates safely",()=>expect(paginate(OPERATIONS_CATALOG,2,10).items).toHaveLength(10));
it("exports CSV",()=>expect(exportCsv([{id:"x",topic:"t",stage:"s"}])).toContain("id,topic,stage"));
});
