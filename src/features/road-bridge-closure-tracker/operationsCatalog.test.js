import{describe,it,expect}from"vitest";import{OPERATIONS_CATALOG}from"./operationsCatalog";import{createWorkspace,search,progress,validateCatalog,transition,addAudit,summary,paginate,exportCsv}from"./workflowEngine";
describe("road-bridge-closure-tracker",()=>{
it("has one hundred unique records",()=>{expect(OPERATIONS_CATALOG).toHaveLength(100);expect(new Set(OPERATIONS_CATALOG.map(x=>x.id)).size).toBe(100)});
it("validates all record fields",()=>expect(validateCatalog(OPERATIONS_CATALOG).valid).toBe(true));
it("finds topic-specific guidance",()=>expect(search(OPERATIONS_CATALOG,"Closure notice authenticity").length).toBeGreaterThan(0));
it("builds an initial workspace",()=>expect(createWorkspace(OPERATIONS_CATALOG).items).toHaveLength(100));
it("starts at zero progress",()=>expect(progress(createWorkspace(OPERATIONS_CATALOG).items)).toBe(0));
it("rejects a forbidden state transition",()=>expect(transition([{id:"a",state:"not-started",audit:[]}],"a","completed").error).toBeTruthy());
it("accepts a valid transition",()=>expect(transition([{id:"a",state:"not-started",audit:[]}],"a","in-progress").items[0].state).toBe("in-progress"));
it("validates audit evidence",()=>expect(addAudit([{id:"a",audit:[]}],"a",{source:"",checkedAt:"today",outcome:"verified",nextAction:"review"}).error).toContain("source"));
it("summarises the full catalogue",()=>expect(summary(createWorkspace(OPERATIONS_CATALOG).items).total).toBe(100));
it("paginates consistently",()=>expect(paginate(OPERATIONS_CATALOG,2,10).items).toHaveLength(10));
it("exports structured CSV",()=>expect(exportCsv([{id:"a",topic:"b",stage:"c"}])).toContain("id,topic,stage"));
});
