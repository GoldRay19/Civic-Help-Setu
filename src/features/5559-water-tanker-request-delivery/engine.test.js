import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('water tanker workspace',()=>{it('calculates progress safely',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('searches delivery checklist content',()=>{expect(matchesQuery({label:'Missed delivery',detail:'Request reference'},'reference')).toBe(true);
expect(matchesQuery({label:'Water quality',detail:'Supply concern'},'license')).toBe(false)});
it('does not claim a dispatch',()=>{expect(buildRecord({title:'Tanker',place:'Ward 2',authority:'Water dept',date:'',category:'Request not lodged',notes:'Follow up',completed:[]})).toContain('does not dispatch a tanker')})});
