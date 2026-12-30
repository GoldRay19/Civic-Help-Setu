import{describe,it,expect}from"vitest";import{OPERATIONS_CATALOG}from"./operationsCatalog";import{createWorkspace,search,progress,validateCatalog,transition,addAudit,summary,paginate,exportCsv}from"./workflowEngine";
describe("missing-person-family-assistance",()=>{
it("contains 100 unique emergency workflow prompts",()=>{expect(OPERATIONS_CATALOG).toHaveLength(100);expect(new Set(OPERATIONS_CATALOG.map(r=>r.id)).size).toBe(100)});
it("validates all record fields",()=>expect(validateCatalog(OPERATIONS_CATALOG).valid).toBe(true));
it("searches domain-specific topics",()=>expect(search(OPERATIONS_CATALOG,"Immediate risk assessment by authorities").length).toBeGreaterThan(0));
it("creates a complete workspace",()=>expect(createWorkspace(OPERATIONS_CATALOG).items).toHaveLength(100));
it("starts at zero progress",()=>expect(progress(createWorkspace(OPERATIONS_CATALOG).items)).toBe(0));
it("rejects invalid transitions",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","completed").error).toBeTruthy());
it("accepts valid transitions",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","in-progress").items[0].state).toBe("in-progress"));
it("requires audit details",()=>expect(addAudit([{id:"x",audit:[]}],"x",{source:"",checkedAt:"now",outcome:"confirmed",nextAction:"review"}).error).toContain("source"));
it("summarises the catalogue",()=>expect(summary(createWorkspace(OPERATIONS_CATALOG).items).total).toBe(100));
it("paginates results",()=>expect(paginate(OPERATIONS_CATALOG,2,10).items).toHaveLength(10));
it("exports CSV",()=>expect(exportCsv([{id:"x",topic:"t",stage:"s"}])).toContain("id,topic,stage"));
});
