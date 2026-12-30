import{describe,it,expect}from"vitest";import{OPERATIONS_CATALOG}from"./operationsCatalog";import{createWorkspace,search,progress,validateCatalog,transition,addAudit,summary,paginate,exportCsv}from"./workflowEngine";
describe("blood-request-verification-directory",()=>{
it("has 100 unique referral prompts",()=>{expect(OPERATIONS_CATALOG).toHaveLength(100);expect(new Set(OPERATIONS_CATALOG.map(r=>r.id)).size).toBe(100)});
it("validates all domain records",()=>expect(validateCatalog(OPERATIONS_CATALOG).valid).toBe(true));
it("searches feature-specific topics",()=>expect(search(OPERATIONS_CATALOG,"Request source authenticity").length).toBeGreaterThan(0));
it("creates a workspace",()=>expect(createWorkspace(OPERATIONS_CATALOG).items).toHaveLength(100));
it("starts with no completed work",()=>expect(progress(createWorkspace(OPERATIONS_CATALOG).items)).toBe(0));
it("rejects invalid state transitions",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","completed").error).toBeTruthy());
it("accepts valid transitions",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","in-progress").items[0].state).toBe("in-progress"));
it("requires complete audit details",()=>expect(addAudit([{id:"x",audit:[]}],"x",{source:"",checkedAt:"today",outcome:"confirmed",nextAction:"call"}).error).toContain("source"));
it("summarises all prompts",()=>expect(summary(createWorkspace(OPERATIONS_CATALOG).items).total).toBe(100));
it("paginates prompts",()=>expect(paginate(OPERATIONS_CATALOG,2,10).items).toHaveLength(10));
it("exports CSV",()=>expect(exportCsv([{id:"x",topic:"t",stage:"s"}])).toContain("id,topic,stage"));
});
