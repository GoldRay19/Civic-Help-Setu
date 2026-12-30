import{describe,it,expect}from"vitest";import{OPERATIONS_CATALOG}from"./operationsCatalog";import{createWorkspace,search,progress,validateCatalog,transition,addAudit,summary,paginate,exportCsv}from"./workflowEngine";
describe("assistive-communication-access",()=>{
it("contains 100 distinct audit prompts",()=>{expect(OPERATIONS_CATALOG).toHaveLength(100);expect(new Set(OPERATIONS_CATALOG.map(r=>r.id)).size).toBe(100)});
it("validates every record",()=>expect(validateCatalog(OPERATIONS_CATALOG).valid).toBe(true));
it("finds issue-specific accessibility guidance",()=>expect(search(OPERATIONS_CATALOG,"Sign-language interpreter request").length).toBeGreaterThan(0));
it("creates a complete task workspace",()=>expect(createWorkspace(OPERATIONS_CATALOG).items).toHaveLength(100));
it("starts at zero completion",()=>expect(progress(createWorkspace(OPERATIONS_CATALOG).items)).toBe(0));
it("rejects invalid transitions",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","completed").error).toBeTruthy());
it("allows a valid review transition",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","in-progress").items[0].state).toBe("in-progress"));
it("requires audit source and outcome",()=>expect(addAudit([{id:"x",audit:[]}],"x",{source:"",checkedAt:"now",outcome:"pass",nextAction:"retest"}).error).toContain("source"));
it("summarises the full catalogue",()=>expect(summary(createWorkspace(OPERATIONS_CATALOG).items).total).toBe(100));
it("paginates correctly",()=>expect(paginate(OPERATIONS_CATALOG,2,10).items).toHaveLength(10));
it("exports CSV",()=>expect(exportCsv([{id:"x",topic:"t",stage:"s"}])).toContain("id,topic,stage"));
});
