export const directory = 'https://igod.gov.in/districts';
export const regions = {
  india: {
    name: 'Other state or union territory',
    lookup:
      'Choose your state and district in the government directory. On the district website look under Revenue, Land Records or Survey for the Record of Rights and village map. Ask the tehsil or taluk office which office keeps the originals.',
    links: [['Government of India · District directory', directory]],
    correction:
      'Ask the revenue office which officer can correct the entry and whether a separate survey application is needed. Confirm the current form, certified-copy requirements and fees locally.',
    report:
      'Ask the Gram Panchayat secretary and tehsil revenue office to identify the custodian and route your written request for inspection. Use the district website to find the Collector’s grievance channel if the responsible office is unclear.',
    // Metadata for source freshness and tracking
    sourceMetadata: {
      jurisdiction: 'india',
      lastReviewed: '2026-12-25',
      freshnessThresholdDays: 365,
      staleWarningDays: 180,
    },
  },
  mh: {
    name: 'Maharashtra',
    lookup:
      'Choose the district, taluka and revenue village. Look up the survey or Gat number and its Hissa (subdivision) in the 7/12 extract. Use the same village and plot on the map. Ask the Talathi for the underlying entry or order and the land records office about official measurement.',
    links: [
      ['Maharashtra Land Records · 7/12 and 8A', 'https://bhulekh.mahabhumi.gov.in/'],
      ['Mahabhunakasha · Parcel map', 'https://mahabhunakasha.mahabhumi.gov.in/27/'],
      [
        'Mahabhumi · e-Hakk and e-Mojni services',
        'https://mahabhumi.gov.in/Mahabhumilink/MainDashboard/MainDashboard',
      ],
      [
        'Nanded Collector · State grievance portal instructions',
        'https://nanded.gov.in/en/service/aaple-sarkar-grievance-redressal/',
      ],
    ],
    correction:
      'If the online 7/12 differs from the handwritten version, Mahabhulekh directs applicants to e-Hakk. Follow its 7/12 correction instructions and supply the old copy to the Talathi through the official service. For measurement, ask about e-Mojni.',
    report:
      'Ask the Gram Panchayat and the Tahsildar’s office to identify the custodian and arrange verification. For unresolved administrative concerns, check Aaple Sarkar grievance instructions.',
    // Metadata for source freshness and tracking
    sourceMetadata: {
      jurisdiction: 'mh',
      lastReviewed: '2026-12-25',
      freshnessThresholdDays: 365,
      staleWarningDays: 180,
    },
  },
  rj: {
    name: 'Rajasthan',
    lookup:
      'Select the district, tehsil and village on Apna Khata. Compare the Khasra (field number) in the Jamabandi record with Bhu Naksha. Ask the Patwari or tehsil office for the recorded class, current certified extract and any later orders.',
    links: [
      ['Rajasthan Board of Revenue · Apna Khata', 'https://apnakhata.rajasthan.gov.in/'],
      ['Rajasthan Bhu Naksha · Parcel map', 'https://bhunaksha.rajasthan.gov.in/'],
      [
        'Rajasthan Land Revenue Act · Section 136, corrections (PDF)',
        'https://landrevenue.rajasthan.gov.in/content/dam/landrevenue/revenuedepartment/pdf/Acts/Rajasthan%20Act%20%284%29.pdf#page=37',
      ],
      [
        'Rajasthan Panchayati Raj Rules · Rules 165 and 170, grazing land (PDF)',
        'https://cdnbbsr.s3waas.gov.in/s316026d60ff9b54410b3435b403afd226/uploads/2025/01/202501101913248812.pdf#page=45',
      ],
      ['Rajasthan Sampark · Public grievances', 'https://sampark.rajasthan.gov.in/'],
    ],
    correction:
      'For a clerical discrepancy, ask the tehsil office how to apply to the Land Records Officer under section 136. If another party disputes the entry, ask which separate procedure applies.',
    report:
      'For possible obstruction of grazing land (Charagah) or a tank bed, ask the Panchayat secretary to record the concern. Under rule 165 the Panchayat reports such cases to the Tehsildar with a resolution. Ask for a reference and use Rajasthan Sampark for administrative follow-up.',
    // Metadata for source freshness and tracking
    sourceMetadata: {
      jurisdiction: 'rj',
      lastReviewed: '2026-12-25',
      freshnessThresholdDays: 365,
      staleWarningDays: 180,
    },
  },
};
export const parcels = {
  common: {
    name: 'Village common land',
    record:
      'Ask for the village land register or Record of Rights entry, the recorded land class and custodian, and the order placing the parcel under common management. Check for later transfers or changes of use.',
    // Versioned record schema for extensibility
    schemaVersion: 'village-common-land-1.0.0',
  },
  grazing: {
    name: 'Grazing reserve',
    record:
      'Ask for the pasture classification, reservation order and any register of grazing areas. Compare the reserved area and access paths with the parcel map. Ask whether a later order changed the reservation.',
    schemaVersion: 'village-common-land-1.0.0',
  },
  community: {
    name: 'Community-use parcel',
    record:
      'For a pond, public path or meeting ground, ask the Panchayat for the asset register entry, relevant resolution and any dedication or allotment order. Check the revenue classification separately and ask which department maintains the site.',
    schemaVersion: 'village-common-land-1.0.0',
  },
};
export const checks = [
  'Match the district, tehsil or taluka and revenue village. Nearby villages can reuse plot numbers.',
  'Compare the survey or Khasra number and subdivision on both records. Ask for the old-to-new number link after a resurvey.',
  'Check the map sheet, scale, survey date, area and units. Note any missing labels or differences.',
  'Compare adjacent plot numbers, paths and water bodies. Treat satellite imagery, GPS pins and fences as clues only.',
  'Compare the order date with the latest mutation (change entry). Ask about later orders or pending disputes.',
  'List unresolved differences for the survey office. Request official measurement or demarcation if the boundary matters.',
];
// Source metadata model: stores jurisdiction, URL, publication date, verification date
export const sourceRecord = (overrides = {}) => {
  const {
    jurisdiction,
    url,
    publicationDate,
    verificationDate,
    uncertaintyNotes,
    createdBy,
    createdAt,
    updatedAt,
  } = overrides;
  return {
    jurisdiction: jurisdiction !== undefined ? jurisdiction : 'unknown',
    url: url !== undefined ? url : '',
    publicationDate: publicationDate !== undefined ? publicationDate : null,
    verificationDate: verificationDate !== undefined ? verificationDate : null,
    // Represent uncertainty without filling gaps by assumption
    uncertaintyNotes: uncertaintyNotes !== undefined ? uncertaintyNotes : '',
    // Audit trail
    createdBy: createdBy !== undefined ? createdBy : 'system',
    createdAt: createdAt !== undefined ? createdAt : null,
    updatedAt: updatedAt !== undefined ? updatedAt : null,
  };
};
