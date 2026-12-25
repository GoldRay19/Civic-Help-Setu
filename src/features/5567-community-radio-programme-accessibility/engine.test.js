import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('community radio directory helpers',()=>{it('tracks completion and empty lists',()=>{expect(getProgress([{id:'a'},{id:'b'}],['b']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('filters schedule and accessibility tasks',()=>{expect(matchesQuery({label:'Accessible transcript',detail:'Text format'},'transcript')).toBe(true);
expect(matchesQuery({label:'Station contact',detail:'Office hours'},'frequency')).toBe(false)});
it('exports a non-live reference note',()=>{expect(buildRecord({title:'Radio',place:'Station X',authority:'District',date:'',category:'Not checked',notes:'Ask for transcript',completed:[]})).toContain('not a live broadcast schedule')})});
