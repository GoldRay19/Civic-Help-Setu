import{describe,it,expect}from"vitest";import{OPERATIONS_CATALOG}from"./operationsCatalog";import{createWorkspace,search,progress,validateCatalog,transition,addAudit,summary,paginate,exportCsv}from"./workflowEngine";
describe("essential-medicine-stockout-referrals",()=>{
it("contains 100 unique public-health workflow records",()=>{expect(OPERATIONS_CATALOG).toHaveLength(100);expect(new Set(OPERATIONS_CATALOG.map(r=>r.id)).size).toBe(100)});
it("validates all catalogue fields",()=>expect(validateCatalog(OPERATIONS_CATALOG).valid).toBe(true));
it("searches feature-specific topics",()=>expect(search(OPERATIONS_CATALOG,"Medicine name and strength").length).toBeGreaterThan(0));
it("creates a 100-item workspace",()=>expect(createWorkspace(OPERATIONS_CATALOG).items).toHaveLength(100));
it("starts with zero completed tasks",()=>expect(progress(createWorkspace(OPERATIONS_CATALOG).items)).toBe(0));
it("rejects an invalid transition",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","completed").error).toBeTruthy());
it("accepts a valid transition",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","in-progress").items[0].state).toBe("in-progress"));
it("requires source and outcome in audit",()=>expect(addAudit([{id:"x",audit:[]}],"x",{source:"",checkedAt:"today",outcome:"verified",nextAction:"review"}).error).toContain("source"));
it("summarises all tasks",()=>expect(summary(createWorkspace(OPERATIONS_CATALOG).items).total).toBe(100));
it("paginates records",()=>expect(paginate(OPERATIONS_CATALOG,2,10).items).toHaveLength(10));
it("exports CSV rows",()=>expect(exportCsv([{id:"x",topic:"t",stage:"s"}])).toContain("id,topic,stage"));
});
