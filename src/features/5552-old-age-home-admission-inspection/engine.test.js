import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('old age home enquiry helpers',()=>{it('calculates checklist progress safely',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('filters admission and inspection checks',()=>{expect(matchesQuery({label:'Inspection report',detail:'Publication date'},'inspection')).toBe(true);
expect(matchesQuery({label:'Visitor policy',detail:'Visit hours'},'electricity')).toBe(false)});
it('does not claim admission or inspection approval',()=>{expect(buildRecord({title:'Old age home',place:'Facility',authority:'District',date:'',category:'Not confirmed',notes:'Ask for fee schedule',completed:[]})).toContain('not an admission decision')})});
