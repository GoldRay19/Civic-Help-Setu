import{describe,it,expect}from'vitest';

import{buildRecord,getProgress,matchesQuery}from'./engine.js';

describe('scholarship seeding helpers',()=>{it('calculates progress safely',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);

expect(getProgress([],[]).percent).toBe(0)});

it('filters by validation terms',()=>{expect(matchesQuery({label:'Bank validation',detail:'Account mapping'},'mapping')).toBe(true);

expect(matchesQuery({label:'Scheme details',detail:'Sanction notice'},'otp')).toBe(false)});

it('states that status is not verified',()=>{expect(buildRecord({title:'Scholarship',place:'Scheme A',authority:'College',date:'',category:'Pending',notes:'Ask bank',completed:[]})).toContain('not a verified payment status')})});
