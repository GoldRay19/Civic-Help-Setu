import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('cremation accessibility helpers',()=>{it('calculates progress safely',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('filters access feature checks',()=>{expect(matchesQuery({label:'Step-free route',detail:'Ramp and handrail'},'ramp')).toBe(true);
expect(matchesQuery({label:'Visitor hours',detail:'Opening time'},'fees')).toBe(false)});
it('does not claim certification',()=>{expect(buildRecord({title:'Access info',place:'Facility',authority:'Ward',date:'',category:'Not checked',notes:'Ask about ramp',completed:[]})).toContain('not a live inspection')})});
