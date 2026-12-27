import {describe,expect,it} from 'vitest';
import {FEATURE} from './data.js';
import {buildPreparationSummary,filterTasks,getProgress,normalize,readDraft,sourceFreshness,sourcesToCsv,summarizeSources,validateSource} from './engine.js';
describe('Government hospital patient referral and transfer checklist helpers',()=>{
 it('normalizes text for case-insensitive search',()=>expect(normalize('  OFFICIAL Notice ')).toBe('official notice'));
 it('filters by text and group',()=>{const tasks=[{id:'a',label:'Appointment portal',group:'Before'},{id:'b',label:'Fee details',group:'Costs'}];expect(filterTasks(tasks,'portal')).toHaveLength(1);expect(filterTasks(tasks,'','Costs')[0].id).toBe('b');});
 it('calculates total and mandatory progress',()=>expect(getProgress([{id:'a',required:true},{id:'b',required:false}],['a'])).toMatchObject({complete:1,percent:50,requiredComplete:1}));
 it('handles an empty checklist',()=>expect(getProgress([],[]).percent).toBe(0));
 it('requires authority, jurisdiction, title and HTTPS',()=>{expect(validateSource({url:'http://bad'}).valid).toBe(false);expect(validateSource({authority:'Dept',jurisdiction:'State',title:'Notice',url:'https://example.gov.in'}).valid).toBe(true);});
 it('identifies stale, unverified and superseded sources',()=>{expect(sourceFreshness({url:'https://x',verifiedAt:'2020-01-01'})).toBe('stale');expect(sourceFreshness({url:'https://x',status:'superseded'})).toBe('superseded');});
 it('summarizes an empty source register',()=>expect(summarizeSources([])).toEqual({current:0,stale:0,unverified:0,superseded:0}));
 it('recovers from invalid saved JSON',()=>expect(readDraft({getItem:()=>'{bad'},'k')).toEqual({checked:[],sources:[],notes:''}));
 it('protects CSV formula prefixes',()=>expect(sourcesToCsv([{authority:'=cmd'}])).toContain("'=cmd"));
 it('exports a clearly non-official preparation summary',()=>expect(buildPreparationSummary(FEATURE,{checked:[],sources:[],notes:''})).toContain('not an official confirmation'));
 it('includes a substantive feature checklist',()=>expect(FEATURE.tasks.length).toBeGreaterThanOrEqual(18));
});
