import { describe, expect, it } from 'vitest';
import { buildDraft, buildExport, canTransition, classifyRecord, containsChildPersonalData, createEntry, findDuplicate, secureUrl, validateEntry } from './domainRules';
import { childcareFixtures } from './domainFixtures';
const workflow = {
  domainKey:'childcare',
  maxAgeDays:30,
  draftTitle:'Temporary childcare referral preparation',
  duplicateKeys:['district','providerName','serviceType'],
  exportFields:['localReference','district','providerName','providerType','authorisation','serviceType','accessibility','sourceUrl','verifiedAt','status'],
  fields:[
    {name:'district',required:true,maxLength:100},
    {name:'providerName',required:true,maxLength:140},
    {name:'providerType',required:true,type:'select',options:['Publicly announced service','Partner service','Government child protection service']},
    {name:'authorisation',required:true,type:'select',options:['confirmed-by-authority','awaiting-confirmation','unverified','withdrawn']},
    {name:'serviceType',required:true,maxLength:120},
    {name:'accessibility',required:false,maxLength:200},
    {name:'sourceUrl',required:true,type:'url'},
    {name:'verifiedAt',required:true,type:'date'},
    {name:'status',required:true,type:'select',options:['draft','source-check','safeguarding-review','authority-confirmed','published','suspended','withdrawn','unverified']},
  ],
  initialStatus:'draft',
  transitions:{draft:['source-check','unverified'], 'source-check':['safeguarding-review','unverified'], 'safeguarding-review':['authority-confirmed','suspended'], 'authority-confirmed':['published','suspended','withdrawn'], published:['suspended','withdrawn'], suspended:['source-check','withdrawn'], unverified:['source-check'], withdrawn:[]},
};
const valid={district:'Example district',providerName:'Example district care centre',providerType:'Publicly announced service',authorisation:'confirmed-by-authority',serviceType:'Temporary supervised care information',accessibility:'Accessibility to be confirmed with the authority',sourceUrl:'https://example.gov.in/childcare/provider',verifiedAt:'2026-12-29',status:'authority-confirmed'};
describe('temporary childcare privacy and safeguarding rules',()=>{
 it('detects child names, dates of birth, school and medical details',()=>{
  expect(containsChildPersonalData('child name: Riya')).toBe(true);
  expect(containsChildPersonalData('date of birth 2018-01-01')).toBe(true);
  expect(containsChildPersonalData('medical record')).toBe(true);
 });
 it('does not accept child case details in provider fields',()=>{
  expect(validateEntry({...valid,accessibility:'Child allergy and medical record details'},workflow).accessibility).toBeTruthy();
 });
 it('requires provider authorisation before publishing',()=>{
  expect(validateEntry({...valid,authorisation:'awaiting-confirmation',status:'published'},workflow).authorisation).toBeTruthy();
 });
 it('rejects insecure source links and embedded credentials',()=>{
  expect(secureUrl('http://example.gov.in')).toBe(false);
  expect(secureUrl('https://user:pass@example.gov.in')).toBe(false);
 });
 it('requires district, public provider name, service and official source',()=>{
  const errors=validateEntry({},workflow);
  for(const key of ['district','providerName','serviceType','sourceUrl'])expect(errors[key]).toBeTruthy();
 });
 it('accepts a non-identifying, authority-confirmed service record',()=>{
  expect(validateEntry(valid,workflow)).toEqual({});
 });
});
describe('childcare provider verification lifecycle',()=>{
 it('detects duplicate district/provider/service entries',()=>{
  expect(findDuplicate(valid,[valid],workflow)).toBeTruthy();
  expect(findDuplicate(valid,[],workflow)).toBeNull();
 });
 it('keeps an unverified provider out of the confirmed state',()=>{
  expect(classifyRecord({...valid,authorisation:'awaiting-confirmation'},workflow,'2026-12-30').state).toBe('unverified');
 });
 it('marks stale provider information for re-check',()=>{
  expect(classifyRecord({...valid,verifiedAt:'2026-01-01'},workflow,'2026-12-30').state).toBe('stale');
 });
 it('does not publish an unverified provider via a status transition',()=>{
  expect(canTransition({...valid,authorisation:'awaiting-confirmation',status:'authority-confirmed'},'published',workflow).allowed).toBe(false);
 });
 it('does not allow withdrawn services to be re-published without a new review path',()=>{
  expect(canTransition({...valid,status:'withdrawn'},'published',workflow).allowed).toBe(false);
 });
 it('creates a local-only reference',()=>{
  const record=createEntry(valid,1,workflow);
  expect(record.localReference).toBe('LOCAL-CARE-0001');
  expect(record.localOnly).toBe(true);
 });
 it('builds a referral note that explicitly excludes child case details',()=>{
  const note=buildDraft({...valid,localReference:'LOCAL-CARE-1'},workflow);
  expect(note).toContain('Never include a child name');
  expect(note).toContain('has not been submitted');
 });
 it('exports a redacted service register safely',()=>{
  expect(buildExport(childcareFixtures,workflow)).toContain('providerName');
 });
});
