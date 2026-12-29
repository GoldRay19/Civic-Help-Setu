import {describe,expect,it} from 'vitest';
import {FEATURE,EMPTY_SOURCE} from './data.js';
import {filterTasks,getProgress,validateSource,freshness} from './engine.js';
describe('central scholarship readiness helpers',()=>{
 it('filters tasks by section and search text',()=>{expect(filterTasks(FEATURE.tasks,'renewal').length).toBeGreaterThan(0);expect(filterTasks(FEATURE.tasks,'renewal','Identify the scheme and academic year')).toHaveLength(0);});
 it('counts required checklist items separately',()=>{const p=getProgress(FEATURE.tasks,['central-1']);expect(p.complete).toBe(1);expect(p.requiredComplete).toBe(1);});
 it('rejects non-HTTPS and incomplete sources',()=>{expect(validateSource({...EMPTY_SOURCE,url:'http://example.org'}).valid).toBe(false);});
 it('marks unverified source dates as unverified',()=>{expect(freshness({...EMPTY_SOURCE,verifiedAt:''})).toBe('unverified');});
});
