import {describe,expect,it} from 'vitest';

import {buildRecord,getProgress,matchesQuery} from './engine.js';

describe('government guest-house workspace',()=>{
 it('calculates progress for complete, partial and empty checklists',()=>{
  expect(getProgress([{id:'a'},{id:'b'}],['a'])).toEqual({total:2,completed:1,percent:50});

  expect(getProgress([],[]).percent).toBe(0);

 });

 it('matches searchable checklist labels and details',()=>{
  expect(matchesQuery({label:'Tariff rules',detail:'Cancellation refund'},'refund')).toBe(true);

  expect(matchesQuery({label:'Eligibility',detail:'Applicant class'},'tariff')).toBe(false);

 });

 it('marks the output as an enquiry, not a booking',()=>{
  const result=buildRecord({title:'Guest house',place:'Jaipur',authority:'Tourism department',date:'',category:'Official duty visitor',notes:'Ask about check-in',completed:['Confirm eligibility']});

  expect(result).toContain('Jaipur');

  expect(result).toContain('Confirm eligibility');

  expect(result).toContain('not an official booking');

 });

});
