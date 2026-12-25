import{describe,it,expect}from'vitest';

import{buildRecord,getProgress,matchesQuery}from'./engine.js';

describe('road cutting guide helpers',()=>{it('calculates progress safely',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);

expect(getProgress([],[]).percent).toBe(0)});

it('filters permit and restoration tasks',()=>{expect(matchesQuery({label:'Surface restoration',detail:'Compaction and drainage'},'drainage')).toBe(true);

expect(matchesQuery({label:'Road owner',detail:'Jurisdiction'},'scholarship')).toBe(false)});

it('does not imply permit approval',()=>{expect(buildRecord({title:'Road work',place:'Market road',authority:'Municipality',date:'',category:'Enquiry',notes:'Check restoration',completed:[]})).toContain('not a permit')})});
