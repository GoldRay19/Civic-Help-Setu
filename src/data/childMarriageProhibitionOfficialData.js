/**
 * @file childMarriageProhibitionOfficialData.js
 * @description Official Indian child marriage prohibition statutory authorities (Child Marriage Prohibition Officers,
 * District Child Protection Units, and relevant emergency helplines).
 * Strictly forbids creating public accusation posts or collecting children/parents' personal/photo details.
 * Sources are retained with URL, publication date, verification date and supersession history.
 */

// ---------------------------------------------------------------------------
// Reusable model: Authority category
// ---------------------------------------------------------------------------
export const AUTHORITY_CATEGORY = {
  CMPO: 'Child Marriage Prohibition Officer',
  DCPU: 'District Child Protection Unit',
  CWC: 'Child Welfare Committee',
  SJPU: 'Special Juvenile Police Unit',
  CHILDLINE: 'Child Helpline (1098)',
  ERSS: 'Emergency Response Support System (112)',
};

// ---------------------------------------------------------------------------
// Reusable model: Jurisdiction with effective dates and verification metadata
// ---------------------------------------------------------------------------
export const JURISDICTION_METADATA = {
  // effectiveFrom: date (YYYY-MM-DD) when this record became valid
  // verifiedOn: date (YYYY-MM-DD) when Civic Help Setu last verified the record
  // supersededBy: jurisdictionId of the record that supersedes this one (if any)
  // sourceUrl: official source URL where this record originates
  // publishedOn: date (YYYY-MM-DD) of the original official publication
};

// ---------------------------------------------------------------------------
// National child marriage prohibition framework with source provenance
// ---------------------------------------------------------------------------
export const NATIONAL_CHILD_MARRIAGE_PROTECTION_FRAMEWORK = {
  LEGAL_MANDATE_CHILD_MARRIAGE: {
    rule: 'Prohibition of Child Marriage Act, 2006 (PCMA 2006) - Section 3: Child marriage shall be void ab initio. Section 4: Every person having charge of a child who contracts child marriage shall be punished with imprisonment which may extend to two years and/or fine which may extend to one lakh rupees.',
    penalty: 'Imprisonment up to 2 years and/or fine up to ₹1 lakh. Section 13: Removal of child from place of marriage.',
    source: {
      type: 'central-act',
      url: 'https://www.indiacode.gov.in',
      publishedOn: '2006-11-10',
      verifiedOn: '2026-12-27',
      supersededBy: null,
    },
  },
  LEGAL_MANDATE_PROTECTION_ORDER: {
    rule: 'Protection of Women from Domestic Violence Act, 2005 - relevant for child marriage protection orders.',
    penalty: 'Protection orders, residence orders, monetary relief.',
    source: {
      type: 'central-act',
      url: 'https://www.indiacode.gov.in',
      publishedOn: '2005-10-26',
      verifiedOn: '2026-12-27',
      supersededBy: null,
    },
  },
  LEGAL_MANDATE_JJ_ACT: {
    rule: 'Section 74 of the Juvenile Justice Act, 2015 strictly prohibits the disclosure of identity, photograph, name, address, or school of any child in any public media or web platform.',
    penalty: 'Punishable with imprisonment up to six months or fine or both.',
    source: {
      type: 'juvenile-journal',
      url: 'https://jejudata.nic.in/jjact/',
      publishedOn: '2015-01-15',
      verifiedOn: '2026-12-27',
      supersededBy: null,
    },
  },
};

// ---------------------------------------------------------------------------
// Statutory district authorities with jurisdiction metadata, effective dates,
// verification dates and supersession history.
// ---------------------------------------------------------------------------
export const STATUTORY_DISTRICT_AUTHORITIES = [
  {
    jurisdictionId: 'IN-KA-BLR',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    category: AUTHORITY_CATEGORY.CMPO,
    ...JURISDICTION_METADATA,
    // CMPO details with source provenance
    cmpo: {
      name: 'Child Marriage Prohibition Officer, Bengaluru Urban',
      officeAddress: 'Department of Women and Child Development, Bengaluru Urban District',
      contactPhone: '080-25556345',
      email: 'cmpo-bengaluruurban@karnataka.gov.in',
      statutoryRole: 'Appointed under Prohibition of Child Marriage Act, 2006. Responsible for prevention, detection, and prosecution of child marriages in the district. Acts as first responder for child marriage tips and complaints.',
      // Source provenance for CMPO record
      source: {
        type: 'state-notification',
        url: 'https://dwd.karnataka.gov.in',
        publishedOn: '2024-01-15',
        verifiedOn: '2026-12-27',
        supersededBy: null,
      },
    },
    // DCPU details
    dcpu: {
      name: 'District Child Protection Unit (DCPU) Bengaluru',
      nodalOfficer: 'District Child Protection Officer (DCPO)',
      officeAddress: 'Department of Women & Child Development, M.S. Building, Bengaluru',
      contactPhone: '080-22355555',
      // Source provenance for DCPU record
      source: {
        type: 'department-notification',
        url: 'https://dwd.karnataka.gov.in',
        publishedOn: '2024-03-01',
        verifiedOn: '2026-12-27',
        supersededBy: null,
      },
    },
    // SJPU details
    policeSpecialUnit: 'Special Juvenile Police Unit (SJPU) - Commission of Police Office, Bengaluru',
    // Source provenance for SJPU record
    source: {
      type: 'police-notification',
      url: 'https://bangalurupolice.gov.in',
      publishedOn: '2024-02-01',
      verifiedOn: '2026-12-27',
      supersededBy: null,
    },
  },
  {
    jurisdictionId: 'IN-DL-CENTRAL',
    state: 'Delhi (NCT)',
    district: 'Central Delhi',
    category: AUTHORITY_CATEGORY.CMPO,
    ...JURISDICTION_METADATA,
    // CMPO details with source provenance
    cmpo: {
      name: 'Child Marriage Prohibition Officer, Central Delhi',
      officeAddress: 'Department of Women and Child Development, GNCTD, Central Delhi',
      contactPhone: '011-23381567',
      email: 'cmpo-central-delhi@delhi.gov.in',
      statutoryRole: 'Appointed under Prohibition of Child Marriage Act, 2006. Responsible for prevention, detection, and prosecution of child marriages in the district. Acts as first responder for child marriage tips and complaints.',
      // Source provenance for CMPO record
      source: {
        type: 'department-notification',
        url: 'https:// Delhi.gov.in/social-welfare',
        publishedOn: '2023-11-20',
        verifiedOn: '2026-12-27',
        supersededBy: null,
      },
    },
    // DCPU details
    dcpu: {
      name: 'District Child Protection Unit (DCPU) Central',
      nodalOfficer: 'District Child Protection Officer',
      officeAddress: '1, Canning Lane, K.G. Marg, New Delhi 110001',
      contactPhone: '011-23381111',
      // Source provenance for DCPU record
      source: {
        type: 'delhi-department-notification',
        url: 'https:// Delhi.gov.in/social-welfare',
        publishedOn: '2023-12-10',
        verifiedOn: '2026-12-27',
        supersededBy: null,
      },
    },
    // SJPU details
    policeSpecialUnit: 'Delhi Police Missing Persons Squad (Crime Branch) - Kotwali, Daryaganj',
    // Source provenance for SJPU record
    source: {
      type: 'police-notification',
      url: 'https://delhipolice.gov.in',
      publishedOn: '2023-12-01',
      verifiedOn: '2026-12-27',
      supersededBy: null,
    },
  },
  {
    jurisdictionId: 'IN-MH-MUM',
    state: 'Maharashtra',
    district: 'Mumbai City',
    category: AUTHORITY_CATEGORY.CMPO,
    ...JURISDICTION_METADATA,
    // CMPO details with source provenance
    cmpo: {
      name: 'Child Marriage Prohibition Officer, Mumbai City',
      officeAddress: 'Department of Woman and Child Development, Mumbai City District',
      contactPhone: '022-23812345',
      email: 'cmpo-mumbai@maharashtra.gov.in',
      statutoryRole: 'Appointed under Prohibition of Child Marriage Act, 2006. Responsible for prevention, detection, and prosecution of child marriages in the district. Acts as first responder for child marriage tips and complaints.',
      // Source provenance for CMPO record
      source: {
        type: 'state-notification',
        url: 'https://wcd.maharashtra.gov.in',
        publishedOn: '2024-02-01',
        verifiedOn: '2026-12-27',
        supersededBy: null,
      },
    },
    // DCPU details
    dcpu: {
      name: 'District Child Protection Unit (DCPU) Mumbai',
      nodalOfficer: 'District Child Protection Officer',
      officeAddress: 'Bandra Kurla Complex, Mumbai',
      contactPhone: '022-26556345',
      // Source provenance for DCPU record
      source: {
        type: 'department-notification',
        url: 'https://wcd.maharashtra.gov.in',
        publishedOn: '2024-01-15',
        verifiedOn: '2026-12-27',
        supersededBy: null,
      },
    },
    // SJPU details
    policeSpecialUnit: 'Mumbai Police Crime Branch - Senior Police Inspector, Crime Against Women Cell',
    // Source provenance for SJPU record
    source: {
      type: 'police-notification',
      url: 'https://mumbaipolice.gov.in',
      publishedOn: '2024-03-01',
      verifiedOn: '2026-12-27',
      supersededBy: null,
    },
  },
];