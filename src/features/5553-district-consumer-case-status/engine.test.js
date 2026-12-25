import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('consumer commission status helpers',()=>{it('calculates progress safely',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('filters case access tasks',()=>{expect(matchesQuery({label:'Hearing cause list',detail:'Latest hearing date'},'hearing')).toBe(true);
expect(matchesQuery({label:'Registry contact',detail:'Helpdesk'},'property tax')).toBe(false)});
it('does not claim to retrieve case records',()=>{expect(buildRecord({title:'Case status',place:'District forum',authority:'District',date:'',category:'Not checked',notes:'Check portal',completed:[]})).toContain('not a retrieved case record')})});
