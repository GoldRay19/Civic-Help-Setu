import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('ITI trade change helpers',()=>{it('calculates progress and empty states',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('filters vacancy and eligibility topics',()=>{expect(matchesQuery({label:'Seat vacancy notice',detail:'Trade unit shift'},'shift')).toBe(true);
expect(matchesQuery({label:'Fee adjustment',detail:'Refund'},'attendance')).toBe(false)});
it('does not claim a vacancy or approval',()=>{expect(buildRecord({title:'ITI',place:'Institute',authority:'Trade A to B',date:'',category:'Not checked',notes:'Ask office',completed:[]})).toContain('not a confirmed vacancy')})});
