import{describe,it,expect}from'vitest';

import{buildRecord,getProgress,matchesQuery}from'./engine.js';

describe('working hostel enquiry helpers',()=>{it('calculates progress safely',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);

expect(getProgress([],[]).percent).toBe(0)});

it('filters facility and admission tasks',()=>{expect(matchesQuery({label:'Safety arrangements',detail:'Emergency contacts'},'emergency')).toBe(true);

expect(matchesQuery({label:'Rent terms',detail:'Deposit'},'transport')).toBe(false)});

it('does not claim admission or vacancy',()=>{expect(buildRecord({title:'Hostel',place:'Facility A',authority:'District',date:'',category:'Not confirmed',notes:'Ask about access',completed:[]})).toContain('not an admission application')})});
