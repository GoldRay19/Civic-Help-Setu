import {describe,expect,it} from 'vitest';
import {createWaterReport,filterWaterPoints,readWaterReports,saveWaterReports,waterQualitySummary,WATER_REPORT_KEY} from './waterPointDirectoryService';
const point={id:'p1',name:'Ward Tap',locality:'Ward 3',facilityType:'Public tap',qualityStatus:'unknown'};
describe('public water point directory',()=>{
 it('filters facility records by name and type',()=>{expect(filterWaterPoints([point],{query:'ward'})).toHaveLength(1);expect(filterWaterPoints([point],{facilityType:'Kiosk'})).toHaveLength(0);});
 it('does not infer potability without complete laboratory provenance',()=>{expect(waterQualitySummary(point).status).toBe('unknown');expect(waterQualitySummary({...point,qualityStatus:'tested',testDate:'2026-12-01',testingAuthority:'Lab A',testSource:'https://example.gov/report'}).status).toBe('tested');});
 it('validates and labels maintenance reports pending review',()=>{expect(createWaterReport({pointId:'',issue:'invalid',observedAt:'bad'}).ok).toBe(false);const result=createWaterReport({pointId:'p1',issue:'no-supply',observedAt:'2026-12-28'},'r1');expect(result.record.moderationStatus).toBe('pending-review');expect(result.record.followUpStatus).toBe('not-submitted');});
 it('handles browser storage corruption',()=>{const map=new Map();const storage={getItem:(k)=>map.get(k),setItem:(k,v)=>map.set(k,v)};saveWaterReports([{id:'x',sourceType:'citizen-report'}],storage);expect(readWaterReports(storage)).toHaveLength(1);map.set(WATER_REPORT_KEY,'broken');expect(readWaterReports(storage)).toEqual([]);});
});
