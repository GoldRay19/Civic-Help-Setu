import { describe, expect, it } from 'vitest';
import { createCommunityReport, createCorrection, filterChargers, operatorAvailabilityLabel, readReports, saveReports, EV_STORAGE_KEY } from './evChargingDirectoryService';
const charger={id:'one',name:'City Hub',locality:'Ward 5',operator:'Network A',connectors:['CCS2'],power:'22-to-50kW',accessibleParking:'yes',operatorStatus:'not-connected'};
describe('EV charging directory service',()=>{
 it('filters by locality, connector, power and accessibility',()=>{
  expect(filterChargers([charger],{query:'ward',connector:'CCS2',power:'22-to-50kW',accessibility:'accessibleParking'})).toHaveLength(1);
  expect(filterChargers([charger],{connector:'CHAdeMO'})).toHaveLength(0);
 });
 it('does not imply real-time availability without a fresh trusted feed',()=>{
  expect(operatorAvailabilityLabel(charger)).toContain('not confirmed');
  expect(operatorAvailabilityLabel({...charger,operatorStatus:'live',lastVerifiedAt:'2020-01-01'},Date.now())).toContain('stale');
 });
 it('marks timestamped observations as pending moderation',()=>{
  const result=createCommunityReport({chargerId:'one',status:'unavailable',observedAt:'2026-12-28T10:00',note:'Screen blank'},'report-1');
  expect(result.ok).toBe(true);
  expect(result.record.sourceType).toBe('community-observation');
  expect(result.record.moderationStatus).toBe('pending-review');
  expect(createCommunityReport({chargerId:'',status:'wrong',observedAt:'bad'}).ok).toBe(false);
 });
 it('supports correction and possible-duplicate reports',()=>{
  expect(createCorrection({chargerId:'one',reason:'duplicate-location'},'duplicate-1').record.moderationStatus).toBe('pending-review');
  expect(createCorrection({chargerId:'',reason:'other'}).ok).toBe(false);
 });
 it('handles malformed local storage',()=>{
  const map=new Map();const storage={getItem:(key)=>map.get(key),setItem:(key,value)=>map.set(key,value)};
  expect(saveReports([{id:'r',moderationStatus:'pending-review'}],storage).ok).toBe(true);
  expect(readReports(storage)).toHaveLength(1);map.set(EV_STORAGE_KEY,'broken');
  expect(readReports(storage)).toEqual([]);
 });
});
