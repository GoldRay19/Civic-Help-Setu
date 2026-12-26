import{describe,it,expect}from'vitest';
import{validateEntry,validatePack,loadEntries,getEntriesByCredentialType,getEntriesByStatus,getGovernmentVerifiedEntries,isEntryExpired,addVerification,checkForDuplicateProvider}from'./engine.js';

describe('disaster volunteer credential directory engine',()=>{it('validates a single entry',()=>{const entries=loadEntries();
  entries.forEach(e=>{const result=validateEntry(e);
    expect(result).toBe(true);});});

it('validates a pack of entries',()=>{const entries=loadEntries();
  const pack={version:1,entries};
  const result=validatePack(pack);
  expect(result).toBeTruthy();});

it('gets entries by credential type',()=>{const entries=loadEntries();
  const gov= getEntriesByCredentialType(entries, 'government');
  expect(gov.length).toBe(2);
  const informal= getEntriesByCredentialType(entries, 'informal');
  expect(informal.length).toBe(1);
  const expired= getEntriesByCredentialType(entries, 'expired');
  expect(expired.length).toBe(1);});

it('gets entries by status',()=>{const entries=loadEntries();
  const verified= getEntriesByStatus(entries, 'verified');
  expect(verified.length).toBe(3);
  const unverified= getEntriesByStatus(entries, 'unverified');
  expect(unverified.length).toBe(0);
  const expiredEntries= getEntriesByStatus(entries, 'expired');
  expect(expiredEntries.length).toBe(1);});

it('gets government verified entries',()=>{const entries=loadEntries();
  const govVerified= getGovernmentVerifiedEntries(entries);
  expect(govVerified.length).toBe(2);});

it('identifies expired entries',()=>{const entries=loadEntries();
  const expiredEntry= entries.find(e=>e.id=== 'expired-safety-training');
  expect(isEntryExpired(expiredEntry)).toBe(true);
  const verifiedEntry= entries.find(e=>e.id=== 'first-aid-basic');
  expect(isEntryExpired(verifiedEntry)).toBe(false);});

it('checks for duplicate provider submissions',()=>{const entries=loadEntries();
  const result= checkForDuplicateProvider(entries, 'Red Cross');
  expect(result.count).toBe(1);
  expect(result.hasDuplicates).toBe(false);
  const result2= checkForDuplicateProvider(entries, 'NonExistent');
  expect(result2.count).toBe(0);
  expect(result2.hasDuplicates).toBe(false);});

it('adds verification to an entry',()=>{const entries=loadEntries();
  const entry= entries.find(e=>e.id=== 'first-aid-basic');
  const newVerification= addVerification('first-aid-basic', '2026-06-01', 'Red Cross Society');
  expect(newVerification).toMatchObject({
    type: 'add-verification',
    entryId: 'first-aid-basic',
    verificationDate: '2026-06-01',
    verifyingAuthority: 'Red Cross Society',
  });});

it('never labels unverified government certificate as verified',()=>{const entries=loadEntries();
  const unverifiedGov= entries.filter(e=>e.credentialType==='government' && e.status!=='verified');
  expect(unverifiedGov.length).toBe(0);});
});