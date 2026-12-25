import{describe,it,expect}from'vitest';

import{buildRecord,getProgress,matchesQuery}from'./engine.js';

describe('railway parcel complaint helpers',()=>{it('calculates progress including empty state',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);

expect(getProgress([],[]).percent).toBe(0)});

it('searches issue checklist text',()=>{expect(matchesQuery({label:'Damage evidence',detail:'Packaging photos'},'packaging')).toBe(true);

expect(matchesQuery({label:'Booking office',detail:'Station'},'refund')).toBe(false)});

it('does not imply tracking or complaint submission',()=>{expect(buildRecord({title:'Parcel issue',place:'Station',authority:'Division',date:'',category:'Delay',notes:'Follow up',completed:[]})).toContain('not parcel tracking')})});
