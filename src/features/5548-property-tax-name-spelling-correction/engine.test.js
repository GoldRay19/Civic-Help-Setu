import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('property tax correction helpers',()=>{it('calculates progress safely',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('filters correction and mutation topics',()=>{expect(matchesQuery({label:'Correction form',detail:'Clerical spelling'},'spelling')).toBe(true);
expect(matchesQuery({label:'Fee schedule',detail:'Payment'},'hearing')).toBe(false)});
it('does not imply official record alteration',()=>{expect(buildRecord({title:'Tax record',place:'Municipality',authority:'Ward',date:'',category:'Correction',notes:'Check form',completed:[]})).toContain('not an update to the official')})});
