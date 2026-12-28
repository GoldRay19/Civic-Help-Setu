export const WATER_REPORT_KEY = 'civic-help-setu.water-point-reports.v1';
export const WATER_AMENITIES = Object.freeze(['step-free-approach','accessible-tap-height','drainage','lighting','seating']);
export const DEMO_WATER_POINTS = Object.freeze([
 {id:'demo-water-01',name:'Sample Community Tap',locality:'Illustrative locality',facilityType:'Public tap',operationalStatus:'unknown',qualityStatus:'unknown',testDate:null,testingAuthority:null,testSource:null,accessibility:{'step-free-approach':'unknown','accessible-tap-height':'unknown',drainage:'unknown',lighting:'unknown',seating:'unknown'},maintenanceContact:'Not published',sourceType:'demo',note:'Fictional demonstration record; not a real facility.'},
 {id:'demo-water-02',name:'Sample Transit Water Point',locality:'Illustrative locality',facilityType:'Public drinking-water kiosk',operationalStatus:'unknown',qualityStatus:'unknown',testDate:null,testingAuthority:null,testSource:null,accessibility:{'step-free-approach':'unknown','accessible-tap-height':'unknown',drainage:'unknown',lighting:'unknown',seating:'unknown'},maintenanceContact:'Not published',sourceType:'demo',note:'Fictional demonstration record; not a real facility.'},
]);
export function filterWaterPoints(points,{query='',facilityType=''}={}) {
 const q=query.trim().toLocaleLowerCase();
 return points.filter((point)=> (!q||[point.name,point.locality,point.facilityType].join(' ').toLocaleLowerCase().includes(q)) && (!facilityType||point.facilityType===facilityType));
}
export function waterQualitySummary(point) {
 if(point.qualityStatus!=='tested'||!point.testDate||!point.testingAuthority||!point.testSource) return {status:'unknown',label:'Water-quality safety unknown',detail:'No complete, attributable laboratory test record is available. Do not infer potability from appearance or community reports.'};
 return {status:'tested',label:'Laboratory test record linked',detail:`Test dated ${point.testDate} by ${point.testingAuthority}. Review the linked report and its scope; a past test is not a guarantee of current quality.`};
}
export function validateWaterReport(input) {
 const errors={};
 if(!input.pointId) errors.pointId='Select a water point.';
 if(!['broken-tap','no-supply','leakage','access-barrier','other'].includes(input.issue)) errors.issue='Select a report category.';
 if(!input.observedAt||!Number.isFinite(Date.parse(input.observedAt))) errors.observedAt='Enter a valid observation date.';
 if((input.details||'').length>400) errors.details='Keep details within 400 characters.';
 return errors;
}
export function createWaterReport(input,id=`water-report-${Date.now()}`) {
 const errors=validateWaterReport(input);
 if(Object.keys(errors).length) return {ok:false,errors};
 return {ok:true,record:{id,pointId:input.pointId,issue:input.issue,observedAt:new Date(input.observedAt).toISOString(),details:(input.details||'').trim(),sourceType:'citizen-report',moderationStatus:'pending-review',followUpStatus:'not-submitted'}};
}
export function readWaterReports(storage=globalThis.localStorage) {
 try {const value=JSON.parse(storage?.getItem(WATER_REPORT_KEY)||'[]');return Array.isArray(value)?value.filter((item)=>item?.sourceType==='citizen-report'):[];}catch{return [];}
}
export function saveWaterReports(records,storage=globalThis.localStorage) {
 try{storage?.setItem(WATER_REPORT_KEY,JSON.stringify(records));return {ok:true};}catch{return {ok:false,message:'Browser storage is unavailable; this report was not saved.'};}
}
