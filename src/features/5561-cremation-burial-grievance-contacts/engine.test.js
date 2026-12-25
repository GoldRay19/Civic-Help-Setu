import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('cremation and burial grievance helpers',()=>{it('calculates checklist progress',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('filters public facility tasks',()=>{expect(matchesQuery({label:'Grievance contact',detail:'Facility manager'},'manager')).toBe(true);
expect(matchesQuery({label:'Accessibility',detail:'Visitor route'},'tariff')).toBe(false)});
it('creates a private, non-official note',()=>{expect(buildRecord({title:'Facility issue',place:'Ground A',authority:'Ward office',date:'',category:'Maintenance',notes:'Water point broken',completed:[]})).toContain('not an official contact listing')})});
