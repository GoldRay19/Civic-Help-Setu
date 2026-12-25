import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('CHC service directory helpers',()=>{it('calculates checklist progress safely',()=>{expect(getProgress([{id:'a'},{id:'b'}],['b']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('filters service-day and specialist topics',()=>{expect(matchesQuery({label:'Specialist visit dates',detail:'Clinic schedule'},'specialist')).toBe(true);
expect(matchesQuery({label:'Facility name',detail:'Contact'},'tax')).toBe(false)});
it('does not imply an appointment',()=>{expect(buildRecord({title:'CHC',place:'Centre A',authority:'District',date:'',category:'Not checked',notes:'Call to confirm',completed:[]})).toContain('not an appointment')})});
