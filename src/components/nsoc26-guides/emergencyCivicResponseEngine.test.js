import { describe, expect, it } from 'vitest';
import {
  buildLocalIncidentPacket, classifySourceFreshness, detectIncidentSensitiveData,
  findPossibleIncidentDuplicate, getWorkspaceAvailability, isIncidentDate,
  isIncidentHttpsUrl, makeLocalIncidentReference, validateIncidentFields,
} from './emergencyCivicResponseEngine';
const fields=[{name:'area',label:'Approximate area',required:true,maxLength:120},{name:'observedDate',label:'Observed date',required:true,type:'date'},{name:'description',label:'Description',required:true,type:'textarea',maxLength:240}];
const valid={area:'Ward 4',observedDate:'2026-12-01',description:'A public service issue was observed.'};
describe('emergency civic response engine',()=>{
 it('rejects sensitive data and overlong descriptions',()=>{expect(detectIncidentSensitiveData('Aadhaar 123456789012')).toBe(true);expect(validateIncidentFields(fields,{...valid,description:'x'.repeat(241)}).description).toMatch(/240/);});
 it('validates strict dates and HTTPS sources',()=>{expect(isIncidentDate('2026-02-31')).toBe(false);expect(isIncidentDate('2026-12-01')).toBe(true);expect(isIncidentHttpsUrl('http://example.gov.in')).toBe(false);expect(isIncidentHttpsUrl('https://user:pass@example.gov.in')).toBe(false);});
 it('creates a clearly local reference, not an authority receipt',()=>{expect(makeLocalIncidentReference('8139',123)).toBe('LOCAL-8139-3F');});
 it('detects possible duplicates using normalized report context',()=>{expect(findPossibleIncidentDuplicate(valid,[{...valid,area:' ward 4 '}])).toBeTruthy();expect(findPossibleIncidentDuplicate(valid,[])).toBeNull();});
 it('classifies missing and stale source dates conservatively',()=>{expect(classifySourceFreshness('').state).toBe('unknown');expect(classifySourceFreshness('2026-01-01','2026-12-30').state).toBe('stale');});
 it('discloses missing live feed instead of claiming current data',()=>{expect(getWorkspaceAvailability({liveFeedConnected:false}).state).toBe('unavailable');});
 it('generates a note that explicitly disclaims submission',()=>{const config={title:'Example',reportFields:fields,checklistGroups:[{id:'g',title:'Check',items:['Check official source']}]};const packet=buildLocalIncidentPacket(config,valid,[],'LOCAL-1');expect(packet).toContain('has not been transmitted');});
});
