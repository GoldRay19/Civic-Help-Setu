import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('cremation rate workspace',()=>{it('calculates checklist progress safely',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('filters rate disclosure tasks',()=>{expect(matchesQuery({label:'Itemised receipt',detail:'Payment proof'},'receipt')).toBe(true);
expect(matchesQuery({label:'Approved schedule',detail:'Effective date'},'biometric')).toBe(false)});
it('labels notes as unverified',()=>{expect(buildRecord({title:'Rates',place:'Facility A',authority:'Local body',date:'',category:'Quoted amount: 100',notes:'Check unit',completed:[] })).toContain('not verified by this tool')})});
