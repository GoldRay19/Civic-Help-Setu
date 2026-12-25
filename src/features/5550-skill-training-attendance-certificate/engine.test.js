import{describe,it,expect}from'vitest';
import{buildRecord,getProgress,matchesQuery}from'./engine.js';
describe('skill training certificate helpers',()=>{it('calculates progress safely',()=>{expect(getProgress([{id:'a'},{id:'b'}],['a']).percent).toBe(50);
expect(getProgress([],[]).percent).toBe(0)});
it('filters attendance and certificate topics',()=>{expect(matchesQuery({label:'Attendance register',detail:'Approved leave'},'leave')).toBe(true);
expect(matchesQuery({label:'Issuing office',detail:'Certificate'},'tax')).toBe(false)});
it('does not claim a certificate is issued',()=>{expect(buildRecord({title:'Training',place:'Course',authority:'Centre',date:'',category:'Not checked',notes:'Ask coordinator',completed:[]})).toContain('not a verified attendance record')})});
