import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('bus diversion helpers',()=>{it('calculates checklist progress safely',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('filters route and stop checklist items',()=>{expect(matchesQuery({label:'Alternate stop',detail:'Direction and transfer'},'transfer')).toBe(true);
expect(matchesQuery({label:'Notice date',detail:'Effective period'},'fare')).toBe(false)});
it('does not claim live route tracking',()=>{expect(buildRecord({title:'Bus diversion',place:'Route 12',authority:'City',date:'',category:'Not checked',notes:'Check operator',completed:[]})).toContain('not a live route map')})});
