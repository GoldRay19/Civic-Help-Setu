export const cremationFixtures = [
 {id:'sample-crem-01',district:'Example district',facilityType:'Public cremation facility',disruptionType:'Public water or sanitation service interruption',serviceDate:'2026-12-28',authority:'Example municipal authority (synthetic)',sourceUrl:'https://example.gov.in/municipal/facility-01',verifiedAt:'2026-12-29',status:'authority-review',summary:'Synthetic service disruption record; no family or deceased-person details.'},
 {id:'sample-crem-02',district:'Example district / Ward B',facilityType:'Public burial ground',disruptionType:'Published service closure notice',serviceDate:'2026-11-01',authority:'Example local body (synthetic)',sourceUrl:'https://example.gov.in/municipal/facility-02',verifiedAt:'2026-11-01',status:'withdrawn',summary:'Synthetic withdrawn notice; not a current service status.'},
 {id:'sample-crem-03',district:'Example district',facilityType:'Public cremation facility',disruptionType:'Accessibility information unavailable',serviceDate:'2026-12-29',authority:'Not confirmed',sourceUrl:'',verifiedAt:'',status:'unverified',summary:'Synthetic fixture without a verified source.'},
];
export default cremationFixtures;
