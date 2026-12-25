import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('birth certificate access helpers',()=>{it('calculates progress safely',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('filters portal and legacy-record tasks',()=>{expect(matchesQuery({label:'Legacy register',detail:'Digitisation status'},'digitisation')).toBe(true);
expect(matchesQuery({label:'Verification feature',detail:'QR code'},'pension')).toBe(false)});
it('does not imply record retrieval',()=>{expect(buildRecord({title:'Birth certificate',place:'Registrar',authority:'District',date:'',category:'Not checked',notes:'Ask about archive',completed:[]})).toContain('No birth record was searched')})});
