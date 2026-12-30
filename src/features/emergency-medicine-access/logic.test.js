import {describe,it,expect} from 'vitest';
import {filterItems,makeReference,summarizeProgress,updateStatus,validateEntry} from './logic';
describe('emergency-medicine-access workflow helpers',()=>{
it('searches workflow entries case-insensitively',()=>{expect(filterItems([{title:'Official notice',detail:'Portal status',status:'Pending'}],'PORTAL')).toHaveLength(1);});
it('summarizes completed actions',()=>{expect(summarizeProgress([{status:'Resolved'},{status:'Pending'}])).toEqual({total:2,completed:1,remaining:1,percent:50});});
it('updates only the selected workflow item',()=>{const out=updateStatus([{id:'a',status:'Pending'},{id:'b',status:'Pending'}],'a','Resolved');expect(out[0].status).toBe('Resolved');expect(out[1].status).toBe('Pending');});
it('validates the first two required fields',()=>{expect(Object.keys(validateEntry({},['first','second']))).toHaveLength(2);});
it('creates a local reference',()=>{expect(makeReference(123456)).toMatch(/^CHS-[A-Z0-9]+$/);});
});
