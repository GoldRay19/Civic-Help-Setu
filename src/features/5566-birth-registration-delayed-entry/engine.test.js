import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('delayed birth registration helpers',()=>{it('handles progress and empty lists',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('searches checklist labels and details',()=>{expect(matchesQuery({label:'Registrar jurisdiction',detail:'Place of birth'},'registrar')).toBe(true);
expect(matchesQuery({label:'Fees',detail:'Application charge'},'hospital')).toBe(false)});
it('does not represent notes as a certified record',()=>{expect(buildRecord({title:'Birth enquiry',place:'Ward 2',authority:'Registrar',date:'',category:'Not assessed',notes:'Check approval',completed:[]})).toContain('not a birth registration')})});
