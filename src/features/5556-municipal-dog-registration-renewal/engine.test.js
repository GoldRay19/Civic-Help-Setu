import{describe,it,expect}from'vitest';

import{buildRecord,getProgress,matchesQuery}from'./engine.js';

describe('municipal pet licence helpers',()=>{it('calculates checklist progress',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);

expect(getProgress([],[]).percent).toBe(0)});

it('filters vaccination and renewal checks',()=>{expect(matchesQuery({label:'Vaccination proof',detail:'Veterinary certificate'},'certificate')).toBe(true);

expect(matchesQuery({label:'Licence tag',detail:'Replacement'},'property tax')).toBe(false)});

it('does not claim to issue a licence',()=>{expect(buildRecord({title:'Pet licence',place:'City',authority:'Ward office',date:'',category:'Renewal',notes:'Check fees',completed:[]})).toContain('not a pet registration or licence')})});
