import{describe,it,expect}from"vitest";import{OPERATIONS_CATALOG}from"./operationsCatalog";import{createWorkspace,search,progress,validateCatalog,transition,addAudit,exportCsv,paginate,summary,redact}from"./workflowEngine";
describe("exam-disruption-support catalogue and workflow",()=>{
it("has 100 unique issue-specific records",()=>{expect(OPERATIONS_CATALOG).toHaveLength(100);expect(new Set(OPERATIONS_CATALOG.map(x=>x.id)).size).toBe(100)});
it("validates each record",()=>expect(validateCatalog(OPERATIONS_CATALOG).valid).toBe(true));
it("searches domain topics",()=>expect(search(OPERATIONS_CATALOG,"Exam cancellation notice").length).toBeGreaterThan(0));
it("creates an actionable workspace",()=>expect(createWorkspace(OPERATIONS_CATALOG).items).toHaveLength(100));
it("calculates zero initial completion",()=>expect(progress(createWorkspace(OPERATIONS_CATALOG).items)).toBe(0));
it("rejects invalid state changes",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","completed").error).toBeTruthy());
it("accepts allowed state changes",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","in-progress").items[0].state).toBe("in-progress"));
it("requires a complete audit trail",()=>expect(addAudit([{id:"x",audit:[]}],"x",{source:"",checkedAt:"today",outcome:"ok",nextAction:"call"}).error).toContain("source"));
it("exports CSV",()=>expect(exportCsv([{id:"a",topic:"topic",stage:"stage"}])).toContain("id,topic,stage"));
it("paginates the catalogue",()=>expect(paginate(OPERATIONS_CATALOG,3,10).items).toHaveLength(10));
it("summarises all records",()=>expect(summary(createWorkspace(OPERATIONS_CATALOG).items).total).toBe(100));
it("redacts identifiers",()=>expect(redact("12345678")).toBe("••••1234"));
});
