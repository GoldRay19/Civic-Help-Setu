import{describe,it,expect}from'vitest';

import{buildRecord,getProgress,matchesQuery}from'./engine.js';

describe('trade waste schedule helpers',()=>{it('tracks checklist progress',()=>{expect(getProgress([{id:'a'},{id:'b'}],['b']).percent).toBe(50);

expect(getProgress([],[]).percent).toBe(0)});

it('searches collection and segregation topics',()=>{expect(matchesQuery({label:'Waste segregation',detail:'Accepted streams'},'streams')).toBe(true);

expect(matchesQuery({label:'Ward zone',detail:'Route'},'permit')).toBe(false)});

it('keeps the output distinct from a live service request',()=>{expect(buildRecord({title:'Trade waste',place:'Ward 3',authority:'Market shop',date:'',category:'Not confirmed',notes:'Missed pickup',completed:[]})).toContain('not a live collection schedule')})});
