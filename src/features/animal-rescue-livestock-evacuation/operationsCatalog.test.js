import{describe,it,expect}from"vitest";import{OPERATIONS_CATALOG}from"./operationsCatalog";import{createWorkspace,search,progress,validateCatalog,transition,addAudit,summary,paginate,exportCsv}from"./workflowEngine";
describe("animal-rescue-livestock-evacuation",()=>{
it("contains 100 distinct operational prompts",()=>{expect(OPERATIONS_CATALOG).toHaveLength(100);expect(new Set(OPERATIONS_CATALOG.map(r=>r.id)).size).toBe(100)});
it("validates all prompt fields",()=>expect(validateCatalog(OPERATIONS_CATALOG).valid).toBe(true));
it("searches by feature topic",()=>expect(search(OPERATIONS_CATALOG,"Animal distress report").length).toBeGreaterThan(0));
it("creates one workspace task per prompt",()=>expect(createWorkspace(OPERATIONS_CATALOG).items).toHaveLength(100));
it("calculates initial progress",()=>expect(progress(createWorkspace(OPERATIONS_CATALOG).items)).toBe(0));
it("rejects invalid transitions",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","completed").error).toBeTruthy());
it("accepts allowed transitions",()=>expect(transition([{id:"x",state:"not-started",audit:[]}],"x","in-progress").items[0].state).toBe("in-progress"));
it("requires audit evidence",()=>expect(addAudit([{id:"x",audit:[]}],"x",{source:"",checkedAt:"now",outcome:"ok",nextAction:"follow up"}).error).toContain("source"));
it("summarises 100 tasks",()=>expect(summary(createWorkspace(OPERATIONS_CATALOG).items).total).toBe(100));
it("paginates records",()=>expect(paginate(OPERATIONS_CATALOG,2,10).items).toHaveLength(10));
it("exports CSV",()=>expect(exportCsv([{id:"x",topic:"t",stage:"s"}])).toContain("id,topic,stage"));
});
