import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';

describe('ferry timetable workspace helpers',()=>{it('calculates progress for empty and populated lists',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('searches checklist text case-insensitively',()=>{expect(matchesQuery({label:'Seasonal notice',detail:'Suspension dates'},'SUSPENSION')).toBe(true);
expect(matchesQuery({label:'Fare',detail:'Refund terms'},'terminal')).toBe(false)});
it('creates a note without claiming live service status',()=>{const value=buildRecord({title:'Ferry',place:'Island route',date:'',authority:'Port office',category:'No notice checked',notes:'Check resumption date',completed:['Review notices']});
expect(value).toContain('Island route');
expect(value).toContain('Review notices');
expect(value).toContain('not a live timetable')})});
