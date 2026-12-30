import {describe,it,expect} from "vitest";
import {OPERATIONS_CATALOG} from "./operationsCatalog";
import {createWorkspace,searchCatalog,calculateProgress,validateCatalog,transitionItem,appendAudit,exportAsCsv,redactIdentifier,paginate,buildSummary} from "./workflowEngine";
describe("emergency-blood-donation-navigator operational catalogue",()=>{
 it("contains a substantial set of distinct issue-specific records",()=>{expect(OPERATIONS_CATALOG.length).toBe(100);expect(new Set(OPERATIONS_CATALOG.map(x=>x.id)).size).toBe(100);});
 it("validates all required guidance fields",()=>{expect(validateCatalog(OPERATIONS_CATALOG).valid).toBe(true);});
 it("supports topic and stage search",()=>{expect(searchCatalog(OPERATIONS_CATALOG,"Request authenticity").length).toBeGreaterThan(0);});
 it("creates a workspace with all catalogue items",()=>{expect(createWorkspace(OPERATIONS_CATALOG).items).toHaveLength(100);});
 it("starts with zero completion",()=>{expect(calculateProgress(createWorkspace(OPERATIONS_CATALOG).items)).toBe(0);});
 it("rejects an unknown state transition",()=>{const result=transitionItem([{id:"x",state:"not-started",audit:[]}],"x","completed");expect(result.error).toBeTruthy();});
 it("records a valid state transition",()=>{const result=transitionItem([{id:"x",state:"not-started",audit:[]}],"x","in-progress");expect(result.error).toBeNull();expect(result.items[0].state).toBe("in-progress");});
 it("requires source and outcome for audit entries",()=>{const result=appendAudit([{id:"x",audit:[]}],"x",{source:"",checkedAt:"today",outcome:"checked",nextAction:"follow up"});expect(result.error).toContain("source");});
 it("exports a CSV header and rows",()=>{expect(exportAsCsv([{id:"x",topic:"topic",stage:"stage"}])).toContain("id,topic,stage");});
 it("redacts all but the last four identifier characters",()=>{expect(redactIdentifier("123456789")).toBe("•••••6789");});
 it("paginates without losing total count",()=>{expect(paginate(OPERATIONS_CATALOG,2,10).total).toBe(100);});
 it("summarises all catalogue entries",()=>{expect(buildSummary(createWorkspace(OPERATIONS_CATALOG).items).total).toBe(100);});
});
