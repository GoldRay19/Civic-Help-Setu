import {describe,it,expect} from 'vitest';
import {filterCentres,validateRequest,createRequestReference} from './logic';
describe('emergency blood donation workflow',()=>{
it('filters by district and component',()=>{const rows=[{district:'Delhi',components:['Platelets'],name:'City'},{district:'Pune',components:['Plasma'],name:'Regional'}];expect(filterCentres(rows,{district:'Delhi'})).toHaveLength(1);expect(filterCentres(rows,{component:'Plasma'})).toHaveLength(1);});
it('validates consent and required request fields',()=>{expect(validateRequest({})).toHaveProperty('consent');expect(validateRequest({patient:'A',units:'2',district:'Delhi',hospital:'Hospital',phone:'9876543210',consent:true})).toEqual({});});
it('creates a readable request reference',()=>{expect(createRequestReference(100000,.5)).toMatch(/^BD-[A-Z0-9]{5}-[A-Z0-9]{3}$/);});
});
