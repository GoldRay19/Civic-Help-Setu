import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('polytechnic NOC helpers',()=>{it('calculates progress safely',()=>{expect(getProgress([{id:'a'},{id:'b'}],['b']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('filters NOC preparation tasks',()=>{expect(matchesQuery({label:'Approving signatory',detail:'Principal office'},'principal')).toBe(true);
expect(matchesQuery({label:'Offer details',detail:'Start date'},'hostel')).toBe(false)});
it('does not claim to issue an NOC',()=>{expect(buildRecord({title:'NOC',place:'Polytechnic',authority:'Academic office',date:'',category:'Not submitted',notes:'Ask for format',completed:[]})).toContain('not an issued no-objection certificate')})});
