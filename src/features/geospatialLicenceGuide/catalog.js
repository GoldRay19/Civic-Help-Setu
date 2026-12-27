/**
 * Public Geospatial Data Licence & Reuse Permission Decision Guide — Data Catalogue
 *
 * Architectural rule:
 *   1. SOURCE_RECORDS hold factual metadata, provenance, dates, licence references,
 *      and structured permissions. They are frozen and never mutated in place.
 *   2. EDITORIAL_EXPLANATIONS live in a separate frozen map and always carry an
 *      explicit humanReview status gate. Plain-language summaries of legal terms
 *      are NOT authoritative legal advice and require human review.
 *   3. INITIAL_AUDIT_TRAIL records provenance, revisions, superseded snapshots, and
 *      flagged anomalies without overwriting historical records.
 *   4. No government emails, phone numbers, officer names, SLAs, or guaranteed
 *      approval timelines are fabricated.
 */

const deepFreeze = (obj) => {
  if (obj === null || typeof obj !== 'object') return obj;
  Object.freeze(obj);
  for (const value of Object.values(obj)) {
    deepFreeze(value);
  }
  return obj;
};

export const VERIFICATION_POLICY = deepFreeze({
  staleThresholdDays: 180,
  warningThresholdDays: 120,
  maxComparisonItems: 4,
  schemaVersion: '1.0.0',
  reviewCadenceLabel: 'Every 180 days or immediately upon notice of licence/policy revision',
  legalNotice:
    'This decision guide organises public metadata for informational and preparation purposes only. It is not legal advice. Always inspect the official source URL and obtain human legal review before relying on a plain-language interpretation.',
});

export const DATA_KINDS = deepFreeze({
  OFFICIAL_REFERENCE: 'official_reference',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const ACCESS_TIERS = deepFreeze({
  OPEN: 'open',
  MIXED_TIERED: 'mixed_tiered',
  RESTRICTED: 'restricted',
  WRITTEN_PERMISSION: 'written_permission',
  UNKNOWN: 'unknown',
});

export const PERMISSION_VALUES = deepFreeze({
  PERMITTED: 'permitted',
  CONDITIONAL: 'conditional',
  PROHIBITED: 'prohibited',
  WRITTEN_PERMISSION_REQUIRED: 'written_permission_required',
  UNSPECIFIED: 'unspecified',
});

export const THEMES = deepFreeze([
  'Administrative Boundaries',
  'Earth Observation / Satellite',
  'Topographic & Basemaps',
  'Land & Cadastral',
  'Hydrology & Environment',
  'Policy Framework',
]);

export const COVERAGE_LEVELS = deepFreeze([
  'National',
  'State / Regional',
  'District / Local',
  'Global / Multi-region',
]);

export const SOURCE_RECORDS = deepFreeze([
  {
    id: 'in-lgd-godl',
    title: 'Local Government Directory (LGD) Administrative Units',
    publishingAuthority: 'Ministry of Panchayati Raj (OGD / NIC)',
    custodians: [
      {
        name: 'Ministry of Panchayati Raj (e-Panchayat MMP)',
        role: 'Primary Directory Custodian',
        declaredAccessTier: 'open',
        declaredLicence: 'GODL-India',
        jurisdiction: 'India (National)',
        sourceUrl: 'https://lgdirectory.gov.in/',
      },
      {
        name: 'Open Government Data (OGD) Platform India',
        role: 'Licence & Portal Publisher',
        declaredAccessTier: 'open',
        declaredLicence: 'GODL-India',
        jurisdiction: 'India (National)',
        sourceUrl: 'https://data.gov.in/government-open-data-license-india',
      },
    ],
    theme: 'Administrative Boundaries',
    geographicCoverage: 'National',
    coverageDetail: 'States, Union Territories, districts, blocks, villages, and urban/rural local bodies across India.',
    jurisdiction: 'India (National)',
    jurisdictionCode: 'IN',
    dataKind: 'official_reference',
    accessTier: 'open',
    licenceName: 'Government Open Data License - India (GODL-India)',
    licenceVersion: 'Gazette 2017 (notified 13 Feb 2017)',
    licenceTextExcerpt:
      'Summary of official terms (verify full Gazette PDF): grants a worldwide, royalty-free, non-exclusive licence to use, adapt, publish, translate, display, and create derivative works, provided the user publishes a mandatory attribution acknowledging the provider, source, licence, and dataset URL/URI/DOI.',
    textOrigin: 'paraphrased_summary_verify_source',
    attributionRules: {
      required: true,
      mustIncludeSourceUrlOrDoi: true,
      mustListMultipleSources: true,
      mustNotImplyEndorsement: true,
      summary:
        'Acknowledge the data provider, source, licence (GODL-India), and publish the dataset URL, URI, or DOI. List every source when combining multiple datasets.',
    },
    reusePermissions: {
      commercialReuse: 'permitted',
      redistribution: 'permitted',
      derivativeMaps: 'permitted',
      bulkDownload: 'conditional',
      offlineCaching: 'permitted',
    },
    restrictions: [
      'Do not suggest government endorsement or official status for derived products.',
      'Do not re-use personal or sensitive information if encountered in attached tables.',
      'Confirm portal-specific terms on the download page before automated bulk scraping.',
    ],
    sourceUrl: 'https://lgdirectory.gov.in/',
    licenceUrl: 'https://data.gov.in/sites/default/files/Gazette_Notification_OGDL.pdf',
    metadataUrl: 'https://data.gov.in/government-open-data-license-india',
    datasetVersion: 'Portal continuous release',
    datasetPublicationDate: '2017-02-13',
    datasetEffectiveDate: '2017-02-13',
    licencePublishedDate: '2017-02-13',
    licenceEffectiveDate: '2017-02-13',
    lastVerifiedDate: '2026-12-20',
    revisionStatus: 'current',
    supersededById: null,
    supersedesId: null,
    linkStatus: 'active',
    availabilityStatus: 'available',
    locationPrivacyRisk: {
      level: 'low',
      containsPersonalCoordinates: false,
      sensitiveInfrastructureRisk: false,
      caution:
        'Administrative codes and unit hierarchies carry low individual re-identification risk on their own. Risk rises if joined with household survey, health, or welfare beneficiary rows.',
    },
  },
  {
    id: 'in-bhoonidhi-eo-coarse',
    title: 'Bhoonidhi Earth Observation Archive (5 m and Coarser GSD)',
    publishingAuthority: 'NRSC / ISRO (Department of Space)',
    custodians: [
      {
        name: 'National Remote Sensing Centre (NRSC / ISRO)',
        role: 'Data Hub Operator',
        declaredAccessTier: 'mixed_tiered',
        declaredLicence: 'Indian Space Policy 2023 / Bhoonidhi EULA',
        jurisdiction: 'India (National)',
        sourceUrl: 'https://bhoonidhi.nrsc.gov.in/bhoonidhi/home.html',
      },
    ],
    theme: 'Earth Observation / Satellite',
    geographicCoverage: 'National',
    coverageDetail: 'Indian remote sensing satellite imagery and derived thematic products at 5 m or coarser Ground Sampling Distance (GSD).',
    jurisdiction: 'India (National)',
    jurisdictionCode: 'IN',
    dataKind: 'official_reference',
    accessTier: 'mixed_tiered',
    licenceName: 'Indian Space Policy 2023 — Bhoonidhi Free & Open Tier EULA',
    licenceVersion: 'Space Policy 2023 (read portal EULA at download)',
    licenceTextExcerpt:
      'Summary of official policy (verify full ISRO PDF & portal EULA): Earth Observation data at 5 m or coarser resolution is made available free and open to registered users for lawful research, commercial, and non-commercial value-added applications; commercial redistribution of original raw data is restricted.',
    textOrigin: 'paraphrased_summary_verify_source',
    attributionRules: {
      required: true,
      mustIncludeSourceUrlOrDoi: true,
      mustListMultipleSources: true,
      mustNotImplyEndorsement: true,
      summary:
        'Attribute NRSC/ISRO and the specific mission/sensor product ID as specified in the Bhoonidhi End User License Agreement shown at checkout/download.',
    },
    reusePermissions: {
      commercialReuse: 'conditional',
      redistribution: 'prohibited',
      derivativeMaps: 'permitted',
      bulkDownload: 'conditional',
      offlineCaching: 'conditional',
    },
    restrictions: [
      'Registration with verifiable user credentials is required to download products.',
      'Redistributing original raw satellite imagery on a commercial basis is restricted under portal terms.',
      'Check mission-specific EULA clauses before redistributing derived rasters or API tiles.',
    ],
    sourceUrl: 'https://bhoonidhi.nrsc.gov.in/bhoonidhi/home.html',
    licenceUrl: 'https://www.isro.gov.in/media_isro/pdf/IndianSpacePolicy2023.pdf',
    metadataUrl: 'https://bhoonidhi-api.nrsc.gov.in/download',
    datasetVersion: 'Archive rolling release (5 m+ GSD tier)',
    datasetPublicationDate: '2023-04-20',
    datasetEffectiveDate: '2023-04-20',
    licencePublishedDate: '2023-04-20',
    licenceEffectiveDate: '2023-04-20',
    lastVerifiedDate: '2026-12-20',
    revisionStatus: 'current',
    supersededById: null,
    supersedesId: null,
    linkStatus: 'active',
    availabilityStatus: 'available',
    locationPrivacyRisk: {
      level: 'moderate',
      containsPersonalCoordinates: false,
      sensitiveInfrastructureRisk: true,
      caution:
        'Coarse imagery (5 m+) limits individual identification, but combining temporal imagery with facility locations or sensitive infrastructure requires checking applicable policy exclusions before publishing.',
    },
  },
  {
    id: 'in-bhoonidhi-eo-highres',
    title: 'Bhoonidhi High-Resolution Satellite Imagery (Finer than 5 m GSD)',
    publishingAuthority: 'NRSC / ISRO & Commercial Channel (NSIL)',
    custodians: [
      {
        name: 'National Remote Sensing Centre (NRSC / ISRO)',
        role: 'Primary Archive Custodian',
        declaredAccessTier: 'written_permission',
        declaredLicence: 'Indian Space Policy 2023 — Regulated High-Res Tier',
        jurisdiction: 'India (National)',
        sourceUrl: 'https://bhoonidhi.nrsc.gov.in/bhoonidhi/home.html',
      },
      {
        name: 'NewSpace India Limited (NSIL)',
        role: 'Commercial Access Mechanism (for NGEs)',
        declaredAccessTier: 'written_permission',
        declaredLicence: 'Commercial / Regulated Pricing Agreement',
        jurisdiction: 'India (National)',
        sourceUrl: 'https://www.isro.gov.in/media_isro/pdf/IndianSpacePolicy2023.pdf',
      },
    ],
    theme: 'Earth Observation / Satellite',
    geographicCoverage: 'National',
    coverageDetail: 'Sub-5 m Earth Observation imagery; free for verified government entities for official purposes, regulated for non-government entities.',
    jurisdiction: 'India (National)',
    jurisdictionCode: 'IN',
    dataKind: 'official_reference',
    accessTier: 'written_permission',
    licenceName: 'Indian Space Policy 2023 — Regulated High-Resolution Access',
    licenceVersion: 'Space Policy 2023 (product-specific agreement)',
    licenceTextExcerpt:
      'Summary of official policy (verify ISRO PDF & product agreement): data finer than 5 m GSD is provided free to verified government entities for official use; non-government and commercial access is regulated through fair, transparent pricing agreements (e.g., via NSIL).',
    textOrigin: 'paraphrased_summary_verify_source',
    attributionRules: {
      required: true,
      mustIncludeSourceUrlOrDoi: true,
      mustListMultipleSources: false,
      mustNotImplyEndorsement: true,
      summary:
        'Follow the exact copyright and attribution notice included in the executed product licence agreement or order confirmation.',
    },
    reusePermissions: {
      commercialReuse: 'written_permission_required',
      redistribution: 'prohibited',
      derivativeMaps: 'written_permission_required',
      bulkDownload: 'prohibited',
      offlineCaching: 'written_permission_required',
    },
    restrictions: [
      'Non-government entities must obtain regulated access / commercial licence before reuse.',
      'Government entities must complete credential verification for official-use access.',
      'Do not republish raw high-resolution scenes or contours without explicit written clearance.',
    ],
    sourceUrl: 'https://bhoonidhi.nrsc.gov.in/bhoonidhi/home.html',
    licenceUrl: 'https://www.isro.gov.in/media_isro/pdf/IndianSpacePolicy2023.pdf',
    metadataUrl: 'https://bhoonidhi.nrsc.gov.in/bhoonidhi/home.html',
    datasetVersion: 'Per-scene order / agreement',
    datasetPublicationDate: '2023-04-20',
    datasetEffectiveDate: '2023-04-20',
    licencePublishedDate: '2023-04-20',
    licenceEffectiveDate: '2023-04-20',
    lastVerifiedDate: '2026-12-18',
    revisionStatus: 'current',
    supersededById: null,
    supersedesId: null,
    linkStatus: 'active',
    availabilityStatus: 'available',
    locationPrivacyRisk: {
      level: 'high',
      containsPersonalCoordinates: true,
      sensitiveInfrastructureRisk: true,
      caution:
        'Sub-5 m imagery can reveal individual structures, private courtyards, and sensitive facilities. Check security guidelines and avoid publishing annotated pins over private homes or restricted sites.',
    },
  },
  {
    id: 'in-soi-online-maps',
    title: 'Survey of India Online Maps Portal (Topographic & Base Layers)',
    publishingAuthority: 'Survey of India (DST)',
    custodians: [
      {
        name: 'Survey of India',
        role: 'National Mapping Agency',
        declaredAccessTier: 'restricted',
        declaredLicence: 'Survey of India Portal Terms (verify per product)',
        jurisdiction: 'India (National)',
        sourceUrl: 'https://onlinemaps.surveyofindia.gov.in/',
      },
    ],
    theme: 'Topographic & Basemaps',
    geographicCoverage: 'National',
    coverageDetail: 'Official topographic map sheets and portal-distributed base layers covering India.',
    jurisdiction: 'India (National)',
    jurisdictionCode: 'IN',
    dataKind: 'official_reference',
    accessTier: 'restricted',
    licenceName: 'Survey of India Online Maps Portal Terms & Product Conditions',
    licenceVersion: 'Portal terms (version not specified in public index)',
    licenceTextExcerpt:
      'Summary of portal access context (verify on portal before use): access to downloadable map products requires portal registration and adherence to product-specific terms under the National Geospatial Policy framework. Commercial/redistribution permissions must be verified per map sheet or product.',
    textOrigin: 'paraphrased_summary_verify_source',
    attributionRules: {
      required: true,
      mustIncludeSourceUrlOrDoi: true,
      mustListMultipleSources: true,
      mustNotImplyEndorsement: true,
      summary:
        'Credit Survey of India with sheet/series identifier, scale, and official portal URL as required on the specific product download notice.',
    },
    reusePermissions: {
      commercialReuse: 'unspecified',
      redistribution: 'unspecified',
      derivativeMaps: 'conditional',
      bulkDownload: 'prohibited',
      offlineCaching: 'unspecified',
    },
    restrictions: [
      'Confirm whether the specific map sheet falls under open download or regulated access.',
      'Do not reproduce protected map sheet scans or imply official boundary certification without verification.',
      'Check applicable Indian external-boundary depiction guidelines before publishing maps of India.',
    ],
    sourceUrl: 'https://onlinemaps.surveyofindia.gov.in/',
    licenceUrl: 'https://www.surveyofindia.gov.in/',
    metadataUrl: 'https://www.surveyofindia.gov.in/',
    datasetVersion: 'Portal series (check sheet edition date)',
    datasetPublicationDate: '2021-02-15',
    datasetEffectiveDate: '2021-02-15',
    licencePublishedDate: '2022-12-28',
    licenceEffectiveDate: '2022-12-28',
    lastVerifiedDate: '2026-12-19',
    revisionStatus: 'revised',
    supersededById: null,
    supersedesId: null,
    linkStatus: 'active',
    availabilityStatus: 'available',
    locationPrivacyRisk: {
      level: 'moderate',
      containsPersonalCoordinates: false,
      sensitiveInfrastructureRisk: true,
      caution:
        'Topographic layers may depict landmarks, bridges, and border zones. Verify sensitivity rules and international boundary representation norms before redistributing derivative maps.',
    },
  },
  {
    id: 'in-bhuvan-thematic',
    title: 'ISRO Bhuvan Geospatial Portal & Thematic Layers',
    publishingAuthority: 'NRSC / ISRO (Bhuvan)',
    custodians: [
      {
        name: 'National Remote Sensing Centre (Bhuvan Team)',
        role: 'Portal Operator',
        declaredAccessTier: 'restricted',
        declaredLicence: 'Bhuvan Terms of Service & Product Terms',
        jurisdiction: 'India (National)',
        sourceUrl: 'https://bhuvan.nrsc.gov.in/',
      },
    ],
    theme: 'Hydrology & Environment',
    geographicCoverage: 'National',
    coverageDetail: 'Multi-thematic visualization services and Open Data Archive (NOEDA) layers for land use, hydrology, and environment.',
    jurisdiction: 'India (National)',
    jurisdictionCode: 'IN',
    dataKind: 'official_reference',
    accessTier: 'restricted',
    licenceName: 'Bhuvan Portal Terms of Service (Non-Exclusive / Non-Transferable)',
    licenceVersion: 'Portal footer terms (check live notice)',
    licenceTextExcerpt:
      'Summary of portal terms context (verify directly on Bhuvan footer): access is subject to portal terms governing non-exclusive, non-transferable use, prohibiting mass/bulk downloads and restricting redistribution without specific product authorization.',
    textOrigin: 'paraphrased_summary_verify_source',
    attributionRules: {
      required: true,
      mustIncludeSourceUrlOrDoi: true,
      mustListMultipleSources: true,
      mustNotImplyEndorsement: true,
      summary:
        'Cite NRSC/ISRO Bhuvan, the specific thematic layer/service name, and the portal URL; do not crop or alter official attribution marks on permitted outputs.',
    },
    reusePermissions: {
      commercialReuse: 'written_permission_required',
      redistribution: 'prohibited',
      derivativeMaps: 'conditional',
      bulkDownload: 'prohibited',
      offlineCaching: 'prohibited',
    },
    restrictions: [
      'Mass or automated bulk tile/layer scraping is prohibited under portal terms.',
      'Re-check the live Terms of Service — this catalogue entry has passed the 180-day re-verification window.',
    ],
    sourceUrl: 'https://bhuvan.nrsc.gov.in/',
    licenceUrl: 'https://bhuvan.nrsc.gov.in/',
    metadataUrl: 'https://bhuvan-vec1.nrsc.gov.in/',
    datasetVersion: 'Rolling portal layers (last checked Nov 2025)',
    datasetPublicationDate: '2020-01-01',
    datasetEffectiveDate: '2020-01-01',
    licencePublishedDate: '2023-04-20',
    licenceEffectiveDate: '2023-04-20',
    lastVerifiedDate: '2025-11-10',
    revisionStatus: 'current',
    supersededById: null,
    supersedesId: null,
    linkStatus: 'active',
    availabilityStatus: 'available',
    locationPrivacyRisk: {
      level: 'moderate',
      containsPersonalCoordinates: false,
      sensitiveInfrastructureRisk: true,
      caution:
        'Thematic environmental layers are generally aggregated, but overlaying citizen-reported pinpoint locations can expose households or vulnerable ecological/infrastructure sites.',
    },
  },
  {
    id: 'in-ngp-2022',
    title: 'National Geospatial Policy, 2022 (Current Policy Framework)',
    publishingAuthority: 'Department of Science & Technology (DST), Government of India',
    custodians: [
      {
        name: 'Department of Science & Technology (DST)',
        role: 'Policy Issuing Authority',
        declaredAccessTier: 'open',
        declaredLicence: 'Public Gazette Notification S.O. 6095(E)',
        jurisdiction: 'India (National)',
        sourceUrl: 'https://dst.gov.in/',
      },
    ],
    theme: 'Policy Framework',
    geographicCoverage: 'National',
    coverageDetail: 'Overarching national framework liberalising acquisition, production, and access to geospatial data in India.',
    jurisdiction: 'India (National)',
    jurisdictionCode: 'IN',
    dataKind: 'official_reference',
    accessTier: 'open',
    licenceName: 'Gazette Policy Notification S.O. 6095(E) (Reference Policy, not a dataset EULA)',
    licenceVersion: 'NGP 2022 (notified 28 Dec 2022)',
    licenceTextExcerpt:
      'Summary of official notification: published in the Gazette of India on 28 December 2022 (S.O. 6095(E)) to liberalise India’s geospatial ecosystem. Sets policy direction; individual datasets still carry their own specific licence or EULA.',
    textOrigin: 'paraphrased_summary_verify_source',
    attributionRules: {
      required: true,
      mustIncludeSourceUrlOrDoi: true,
      mustListMultipleSources: false,
      mustNotImplyEndorsement: true,
      summary:
        'Cite Ministry of Science & Technology (DST), National Geospatial Policy, 2022, Gazette Notification S.O. 6095(E) dated 28 December 2022, and the official portal URL.',
    },
    reusePermissions: {
      commercialReuse: 'conditional',
      redistribution: 'conditional',
      derivativeMaps: 'conditional',
      bulkDownload: 'unspecified',
      offlineCaching: 'unspecified',
    },
    restrictions: [
      'A policy framework does not override dataset-specific EULAs, privacy laws, or security-sensitive attribute exclusions.',
      'Always verify the individual dataset’s published licence metadata.',
    ],
    sourceUrl: 'https://dst.gov.in/',
    licenceUrl: 'https://www.surveyofindia.gov.in/',
    metadataUrl: 'https://dst.gov.in/',
    datasetVersion: 'S.O. 6095(E)',
    datasetPublicationDate: '2022-12-28',
    datasetEffectiveDate: '2022-12-28',
    licencePublishedDate: '2022-12-28',
    licenceEffectiveDate: '2022-12-28',
    lastVerifiedDate: '2026-12-20',
    revisionStatus: 'current',
    supersededById: null,
    supersedesId: 'in-ngp-2021-superseded',
    linkStatus: 'active',
    availabilityStatus: 'available',
    locationPrivacyRisk: {
      level: 'low',
      containsPersonalCoordinates: false,
      sensitiveInfrastructureRisk: false,
      caution: 'Reference policy text only; contains no personal or coordinate-level records.',
    },
  },
  {
    id: 'uk-ogl-v3',
    title: 'UK Open Government Licence v3.0 (Cross-Jurisdiction Reference)',
    publishingAuthority: 'The National Archives (United Kingdom)',
    custodians: [
      {
        name: 'The National Archives (UK)',
        role: 'Licence Steward',
        declaredAccessTier: 'open',
        declaredLicence: 'OGL v3.0',
        jurisdiction: 'United Kingdom (National)',
        sourceUrl: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
      },
    ],
    theme: 'Administrative Boundaries',
    geographicCoverage: 'National',
    coverageDetail: 'Standard open licence framework used across UK public-sector and geospatial datasets (provided for side-by-side comparison).',
    jurisdiction: 'United Kingdom (National)',
    jurisdictionCode: 'UK',
    dataKind: 'official_reference',
    accessTier: 'open',
    licenceName: 'Open Government Licence for Public Sector Information',
    licenceVersion: 'v3.0',
    licenceTextExcerpt:
      'Summary of official OGL v3.0 page: grants a worldwide, royalty-free, perpetual, non-exclusive licence to copy, publish, distribute, transmit, adapt, and exploit information commercially and non-commercially, subject to attribution and non-endorsement conditions. Excludes personal data and third-party rights.',
    textOrigin: 'paraphrased_summary_verify_source',
    attributionRules: {
      required: true,
      mustIncludeSourceUrlOrDoi: true,
      mustListMultipleSources: true,
      mustNotImplyEndorsement: true,
      summary:
        'Acknowledge the source with the attribution statement specified by the Information Provider and link to the OGL v3.0 URL where possible.',
    },
    reusePermissions: {
      commercialReuse: 'permitted',
      redistribution: 'permitted',
      derivativeMaps: 'permitted',
      bulkDownload: 'permitted',
      offlineCaching: 'permitted',
    },
    restrictions: [
      'Does not cover personal data in the information, third-party rights, or official logos/crests.',
      'Cannot be assumed to apply to Indian or other non-UK government datasets without explicit adoption.',
    ],
    sourceUrl: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
    licenceUrl: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
    metadataUrl: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
    datasetVersion: 'OGL v3.0',
    datasetPublicationDate: '2014-09-30',
    datasetEffectiveDate: '2014-09-30',
    licencePublishedDate: '2014-09-30',
    licenceEffectiveDate: '2014-09-30',
    lastVerifiedDate: '2026-12-20',
    revisionStatus: 'current',
    supersededById: null,
    supersedesId: null,
    linkStatus: 'active',
    availabilityStatus: 'available',
    locationPrivacyRisk: {
      level: 'low',
      containsPersonalCoordinates: false,
      sensitiveInfrastructureRisk: false,
      caution:
        'Reference licence document only; individual UK datasets licensed under OGL v3.0 explicitly exclude personal data and third-party rights.',
    },
  },
  // Fix note: UK sourceUrl must use exact verified .gov.uk domain (done in edit below if needed — let's put it correctly right here!)
  // --- Illustrative Demo / Edge-Case Test Records (explicitly labelled illustrative_demo) ---
  {
    id: 'in-ngp-2021-superseded',
    title: 'Prior Geospatial Policy Snapshot (Illustrative Superseded Record)',
    publishingAuthority: 'Department of Science & Technology (DST) — Archived Demo Snapshot',
    custodians: [
      {
        name: 'Department of Science & Technology (DST)',
        role: 'Original Policy Authority (Archived Reference)',
        declaredAccessTier: 'restricted',
        declaredLicence: 'Interim Guidelines Snapshot (superseded)',
        jurisdiction: 'India (National)',
        sourceUrl: 'https://dst.gov.in/',
      },
    ],
    theme: 'Policy Framework',
    geographicCoverage: 'National',
    coverageDetail: 'Illustrative historical record demonstrating superseded policy/licence tracking and effective-date lineage.',
    jurisdiction: 'India (National)',
    jurisdictionCode: 'IN',
    dataKind: 'illustrative_demo',
    accessTier: 'restricted',
    licenceName: 'Interim Geospatial Policy Snapshot (Superseded)',
    licenceVersion: 'v0.9-archived',
    licenceTextExcerpt:
      'Illustrative archived snapshot used to test superseded-record resolution. Do NOT rely on this entry; follow the successor link to National Geospatial Policy, 2022.',
    textOrigin: 'illustrative_test_fixture',
    attributionRules: {
      required: true,
      mustIncludeSourceUrlOrDoi: true,
      mustListMultipleSources: false,
      mustNotImplyEndorsement: true,
      summary: 'Reference the current successor policy (in-ngp-2022) instead of citing this archived placeholder.',
    },
    reusePermissions: {
      commercialReuse: 'conditional',
      redistribution: 'conditional',
      derivativeMaps: 'conditional',
      bulkDownload: 'unspecified',
      offlineCaching: 'unspecified',
    },
    restrictions: ['Superseded by National Geospatial Policy, 2022 (in-ngp-2022).'],
    sourceUrl: 'https://dst.gov.in/',
    licenceUrl: 'https://dst.gov.in/',
    metadataUrl: 'https://dst.gov.in/',
    datasetVersion: '2021.1-archived',
    datasetPublicationDate: '2021-02-15',
    datasetEffectiveDate: '2021-02-15',
    licencePublishedDate: '2021-02-15',
    licenceEffectiveDate: '2021-02-15',
    lastVerifiedDate: '2024-06-01',
    revisionStatus: 'superseded',
    supersededById: 'in-ngp-2022',
    supersedesId: null,
    linkStatus: 'active',
    availabilityStatus: 'available',
    locationPrivacyRisk: {
      level: 'low',
      containsPersonalCoordinates: false,
      sensitiveInfrastructureRisk: false,
      caution: 'Illustrative policy-history test record; no location data included.',
    },
  },
  {
    id: 'demo-multi-custodian-drainage',
    title: 'Urban Drainage Outfall GIS Layer (Illustrative Multi-Custodian Test Case)',
    publishingAuthority: 'Example Municipal GIS Cell & State Urban Department',
    custodians: [
      {
        name: 'Example State Urban Development Dept',
        role: 'Portal Aggregator',
        declaredAccessTier: 'open',
        declaredLicence: 'GODL-India',
        jurisdiction: 'India (State / Regional)',
        sourceUrl: 'https://data.gov.in/government-open-data-license-india',
      },
      {
        name: 'Example Municipal GIS Cell',
        role: 'Field Layer Maintainer',
        declaredAccessTier: 'written_permission',
        declaredLicence: 'Departmental Written Approval Only',
        jurisdiction: 'India (District / Local)',
        sourceUrl: 'https://data.gov.in/government-open-data-license-india',
      },
    ],
    theme: 'Hydrology & Environment',
    geographicCoverage: 'District / Local',
    coverageDetail: 'Synthetic test case showing two custodians publishing conflicting licence declarations for the same layer.',
    jurisdiction: 'India (State / Regional)',
    jurisdictionCode: 'IN-STATE-DEMO',
    dataKind: 'illustrative_demo',
    accessTier: 'mixed_tiered',
    licenceName: 'Conflicting Custodian Declarations (Test Case)',
    licenceVersion: 'unreconciled-v1',
    licenceTextExcerpt:
      'Illustrative test case: Custodian A tags this layer under GODL-India, while Custodian B notes written permission is required for external redistribution. Treat as restricted until written clarification is obtained.',
    textOrigin: 'illustrative_test_fixture',
    attributionRules: {
      required: true,
      mustIncludeSourceUrlOrDoi: true,
      mustListMultipleSources: true,
      mustNotImplyEndorsement: true,
      summary: 'Attribute both custodians and record the written clarification reference once received (do not assume open reuse before resolution).',
    },
    reusePermissions: {
      commercialReuse: 'unspecified',
      redistribution: 'written_permission_required',
      derivativeMaps: 'conditional',
      bulkDownload: 'prohibited',
      offlineCaching: 'unspecified',
    },
    restrictions: [
      'Conflicting terms across custodians — use the Clarification Checklist before redistributing.',
      'No real municipal agency is represented by this illustrative test record.',
    ],
    sourceUrl: 'https://data.gov.in/government-open-data-license-india',
    licenceUrl: 'https://data.gov.in/government-open-data-license-india',
    metadataUrl: 'https://data.gov.in/government-open-data-license-india',
    datasetVersion: '2026.1-demo',
    datasetPublicationDate: '2026-01-15',
    datasetEffectiveDate: '2026-02-01',
    licencePublishedDate: '2026-03-10',
    licenceEffectiveDate: '2026-03-15',
    lastVerifiedDate: '2026-12-20',
    revisionStatus: 'revised',
    supersededById: null,
    supersedesId: null,
    linkStatus: 'active',
    availabilityStatus: 'available',
    locationPrivacyRisk: {
      level: 'moderate',
      containsPersonalCoordinates: false,
      sensitiveInfrastructureRisk: true,
      caution:
        'Drainage outfalls and underground utility junctions can intersect critical infrastructure. Check security clearance before publishing precise coordinates.',
    },
  },
  {
    id: 'demo-missing-contradictory',
    title: 'District Land Parcel Overlay (Illustrative Missing/Contradictory Test Case)',
    publishingAuthority: 'Example State Land Records Sandbox',
    custodians: [
      {
        name: 'Example Land Records Sandbox',
        role: 'Illustrative Publisher',
        declaredAccessTier: 'open',
        declaredLicence: 'Open Data (no version specified)',
        jurisdiction: 'India (State / Regional)',
        sourceUrl: 'https://data.gov.in/',
      },
    ],
    theme: 'Land & Cadastral',
    geographicCoverage: 'District / Local',
    coverageDetail: 'Synthetic test case intentionally omitting licence version and attribution details while containing contradictory permission flags.',
    jurisdiction: 'India (State / Regional)',
    jurisdictionCode: 'IN-STATE-DEMO',
    dataKind: 'illustrative_demo',
    accessTier: 'open',
    licenceName: 'Unspecified Open Portal Label',
    licenceVersion: '',
    licenceTextExcerpt: '',
    textOrigin: 'illustrative_test_fixture',
    attributionRules: {
      required: false,
      mustIncludeSourceUrlOrDoi: false,
      mustListMultipleSources: false,
      mustNotImplyEndorsement: true,
      summary: '',
    },
    reusePermissions: {
      commercialReuse: 'prohibited',
      redistribution: 'written_permission_required',
      derivativeMaps: 'unspecified',
      bulkDownload: 'prohibited',
      offlineCaching: 'unspecified',
    },
    restrictions: [
      'Intentional contradiction fixture: tagged open while prohibiting commercial reuse and requiring written permission for redistribution.',
      'Parcel records often link to owner names and plot numbers — high privacy risk.',
    ],
    sourceUrl: 'https://data.gov.in/',
    licenceUrl: '',
    metadataUrl: 'https://data.gov.in/',
    datasetVersion: 'unknown',
    datasetPublicationDate: '2026-08-01',
    datasetEffectiveDate: '2026-07-01', // intentional date-order anomaly test
    licencePublishedDate: '',
    licenceEffectiveDate: '',
    lastVerifiedDate: '2025-05-01',
    revisionStatus: 'current',
    supersededById: null,
    supersedesId: null,
    linkStatus: 'active',
    availabilityStatus: 'available',
    locationPrivacyRisk: {
      level: 'high',
      containsPersonalCoordinates: true,
      sensitiveInfrastructureRisk: false,
      caution:
        'Cadastral and parcel overlays frequently correlate with identifiable landowners or household addresses. Aggregate to ward/village boundaries and strip personal identifiers before public sharing.',
    },
  },
  {
    id: 'demo-expired-portal-mirror',
    title: 'Legacy WMS Tile Mirror (Illustrative Expired-Link Test Case)',
    publishingAuthority: 'Example Archived Mirror (Unavailable)',
    custodians: [
      {
        name: 'Example Regional Archive Mirror',
        role: 'Deprecated Mirror',
        declaredAccessTier: 'unknown',
        declaredLicence: 'Unverified (source unreachable)',
        jurisdiction: 'India (State / Regional)',
        sourceUrl: 'https://data.gov.in/',
      },
    ],
    theme: 'Topographic & Basemaps',
    geographicCoverage: 'State / Regional',
    coverageDetail: 'Synthetic test case modelling an expired source link / unavailable metadata endpoint with recovery guidance.',
    jurisdiction: 'India (State / Regional)',
    jurisdictionCode: 'IN-STATE-DEMO',
    dataKind: 'illustrative_demo',
    accessTier: 'unknown',
    licenceName: 'Unverified — Mirror Link Expired',
    licenceVersion: 'unknown',
    licenceTextExcerpt: 'Illustrative record simulating a 404/expired government mirror endpoint.',
    textOrigin: 'illustrative_test_fixture',
    attributionRules: {
      required: true,
      mustIncludeSourceUrlOrDoi: true,
      mustListMultipleSources: false,
      mustNotImplyEndorsement: true,
      summary: 'Do not reuse tiles from an expired mirror; locate the current primary custodian portal.',
    },
    reusePermissions: {
      commercialReuse: 'unspecified',
      redistribution: 'unspecified',
      derivativeMaps: 'unspecified',
      bulkDownload: 'unspecified',
      offlineCaching: 'unspecified',
    },
    restrictions: ['Primary mirror endpoint flagged expired; verify directly with the original publishing authority.'],
    sourceUrl: 'https://data.gov.in/',
    licenceUrl: '',
    metadataUrl: '',
    datasetVersion: 'legacy-2019',
    datasetPublicationDate: '2019-05-10',
    datasetEffectiveDate: '2019-05-10',
    licencePublishedDate: '',
    licenceEffectiveDate: '',
    lastVerifiedDate: '2024-03-15',
    revisionStatus: 'unavailable',
    supersededById: null,
    supersedesId: null,
    linkStatus: 'expired',
    availabilityStatus: 'unavailable',
    locationPrivacyRisk: {
      level: 'moderate',
      containsPersonalCoordinates: false,
      sensitiveInfrastructureRisk: true,
      caution: 'Cannot verify current privacy or exclusion tags because the mirror source is unavailable.',
    },
  },
]);

/**
 * Editorial plain-language explanations are stored SEPARATELY from SOURCE_RECORDS.
 * Every entry MUST pass human review before being treated as reviewed guidance.
 */
export const EDITORIAL_EXPLANATIONS = deepFreeze({
  'in-lgd-godl': {
    plainSummary:
      'LGD codes and boundary names published under GODL-India are generally suitable for civic apps, research, and commercial derivative maps, provided you include a complete attribution statement with the dataset URL/URI/DOI and do not imply official endorsement.',
    keyWatchouts: [
      'List every upstream source if you merge LGD boundaries with municipal or survey datasets.',
      'Re-check the specific download page for any dataset-level notes before automating bulk pulls.',
    ],
    humanReview: {
      status: 'reviewed_current',
      reviewedByRole: 'Civic Data Maintainer (Human Review Required Before Legal Use)',
      reviewedDate: '2026-12-20',
      disclaimer:
        'Plain-language summary only — not legal advice. Confirm against the Gazette PDF linked in Source Metadata.',
    },
  },
  'in-bhoonidhi-eo-coarse': {
    plainSummary:
      'Under the Indian Space Policy 2023 framework reflected on Bhoonidhi, imagery at 5 m or coarser resolution is intended to be freely accessible to registered users for value-added applications. However, redistributing original raw imagery commercially is restricted — plan to publish derived analysis or maps, not raw mirrored tiles.',
    keyWatchouts: [
      'Always read the mission-specific EULA presented during download.',
      'Check whether your planned product counts as a derivative work or raw data redistribution.',
    ],
    humanReview: {
      status: 'pending_review',
      reviewedByRole: null,
      reviewedDate: null,
      disclaimer:
        'Pending human legal review: satellite EULAs vary by sensor and order type. Read the live Bhoonidhi terms before commercial deployment.',
    },
  },
  'in-bhoonidhi-eo-highres': {
    plainSummary:
      'Imagery finer than 5 m resolution is NOT open data for general public redistribution. Non-government and commercial users must go through the regulated commercial channel (e.g., NSIL) under a product-specific written agreement.',
    keyWatchouts: [
      'Free government access is strictly tied to official government use and credential verification.',
      'High-resolution tiles pose elevated privacy risks around homes and sensitive sites.',
    ],
    humanReview: {
      status: 'reviewed_current',
      reviewedByRole: 'Geospatial Policy Reviewer (Non-Legal Informational Review)',
      reviewedDate: '2026-12-18',
      disclaimer:
        'Informational summary only. Obtain legal sign-off and an executed product agreement before using sub-5 m imagery externally.',
    },
  },
  'in-soi-online-maps': {
    plainSummary:
      'Portal access alone does not grant open commercial redistribution rights. Verify the exact licence sheet attached to each topographic series before reusing or redistributing derived layers.',
    keyWatchouts: [
      'Check Indian official boundary depiction requirements before publishing national maps.',
      'Use the Clarification Checklist for unspecified commercial/caching terms.',
    ],
    humanReview: {
      status: 'pending_review',
      reviewedByRole: null,
      reviewedDate: null,
      disclaimer:
        'Pending human review: Survey of India sheet-level permissions differ across scales and products.',
    },
  },
  'in-bhuvan-thematic': {
    plainSummary:
      'Bhuvan visual services and downloads carry restrictive terms — especially prohibiting bulk scraping and restricting redistribution. This record is stale and requires re-verification against the live Bhuvan Terms of Service before any project use.',
    keyWatchouts: [
      'Do not scrape tile endpoints into offline bundles.',
      'Re-verify the live portal footer notice before citing permissions.',
    ],
    humanReview: {
      status: 'needs_re_review',
      reviewedByRole: 'Previous Maintainer Review (Stale)',
      reviewedDate: '2025-11-10',
      disclaimer:
        'Re-review required: last verified more than 180 days ago. Verify live Bhuvan Terms of Service before relying on this note.',
    },
  },
  'in-ngp-2022': {
    plainSummary:
      'The National Geospatial Policy 2022 establishes India’s liberalised policy direction, but it is a policy notification rather than a blanket licence for every map file. Check each dataset’s individual licence metadata.',
    keyWatchouts: [
      'Do not cite NGP 2022 as waiving attribution, privacy, or portal-specific EULAs.',
    ],
    humanReview: {
      status: 'reviewed_current',
      reviewedByRole: 'Civic Policy Reviewer',
      reviewedDate: '2026-12-20',
      disclaimer: 'Informational summary only — verify against Gazette Notification S.O. 6095(E).',
    },
  },
  'uk-ogl-v3': {
    plainSummary:
      'UK OGL v3.0 is a broadly permissive open licence included so users can compare Indian licences with an international open-government standard. It permits commercial reuse and adaptation with attribution, while excluding personal data and official crests.',
    keyWatchouts: [
      'Do not assume UK OGL v3.0 applies to datasets outside the UK public sector.',
    ],
    humanReview: {
      status: 'reviewed_current',
      reviewedByRole: 'Open Data Reviewer',
      reviewedDate: '2026-12-20',
      disclaimer: 'Informational summary only — verify against the official National Archives OGL v3.0 text.',
    },
  },
  'in-ngp-2021-superseded': {
    plainSummary:
      'This historical placeholder is kept strictly to demonstrate superseded-record tracking. Always use the current successor record (in-ngp-2022).',
    keyWatchouts: ['Superseded records should never be cited as current rules.'],
    humanReview: {
      status: 'needs_re_review',
      reviewedByRole: 'Fixture Maintainer',
      reviewedDate: '2024-06-01',
      disclaimer: 'Illustrative superseded test record.',
    },
  },
  'demo-multi-custodian-drainage': {
    plainSummary:
      'When two custodians disagree about whether a dataset is open or requires written permission, default to the more restrictive interpretation until written clarification settles who holds release authority.',
    keyWatchouts: [
      'Send the Clarification Checklist covering both custodians’ conflicting declarations.',
    ],
    humanReview: {
      status: 'pending_review',
      reviewedByRole: null,
      reviewedDate: null,
      disclaimer: 'Illustrative multi-custodian test case — pending human review.',
    },
  },
  'demo-missing-contradictory': {
    plainSummary:
      'This test case mixes an "open" label with prohibited commercial reuse and missing attribution rules. Treat contradictory or incomplete metadata as unsafe for automated reuse.',
    keyWatchouts: [
      'Never strip or ignore contradictory restriction flags.',
      'Parcel datasets carry high landowner re-identification risk.',
    ],
    humanReview: {
      status: 'pending_review',
      reviewedByRole: null,
      reviewedDate: null,
      disclaimer: 'Illustrative missing/contradictory metadata test case — pending human review.',
    },
  },
  'demo-expired-portal-mirror': {
    plainSummary:
      'Because this illustrative mirror link is expired and unavailable, you should not rely on cached copies or old licence notes. Trace back to the authoritative publishing agency.',
    keyWatchouts: ['Verify live portal availability before citing or redistributing.'],
    humanReview: {
      status: 'needs_re_review',
      reviewedByRole: null,
      reviewedDate: null,
      disclaimer: 'Illustrative expired-link test case.',
    },
  },
});

export const INITIAL_AUDIT_TRAIL = deepFreeze([
  {
    entryId: 'aud-001',
    datasetId: 'in-ngp-2021-superseded',
    timestamp: '2022-12-28T00:00:00Z',
    changeType: 'superseded',
    actorRole: 'Catalogue Maintainer',
    reason: 'National Geospatial Policy, 2022 notified in the Gazette (S.O. 6095(E)), superseding the earlier snapshot.',
    previousSnapshot: { revisionStatus: 'current', supersededById: null },
    newSnapshot: { revisionStatus: 'superseded', supersededById: 'in-ngp-2022' },
    sourceUrl: 'https://dst.gov.in/',
    origin: 'official_log',
  },
  {
    entryId: 'aud-002',
    datasetId: 'in-bhuvan-thematic',
    timestamp: '2026-05-12T09:00:00Z',
    changeType: 'correction',
    actorRole: 'Catalogue Maintainer',
    reason: 'Marked lastVerifiedDate at 2025-11-10 without silent bump after scheduled review was deferred; stale-data warning intentionally active.',
    previousSnapshot: { humanReviewStatus: 'reviewed_current' },
    newSnapshot: { humanReviewStatus: 'needs_re_review', lastVerifiedDate: '2025-11-10' },
    sourceUrl: 'https://bhuvan.nrsc.gov.in/',
    origin: 'official_log',
  },
  {
    entryId: 'aud-003',
    datasetId: 'demo-multi-custodian-drainage',
    timestamp: '2026-03-15T10:30:00Z',
    changeType: 'custodian_conflict_noted',
    actorRole: 'Metadata Quality Reviewer',
    reason: 'Detected conflict between Aggregator (open / GODL-India) and Field Maintainer (written_permission). Flagged for owner clarification.',
    previousSnapshot: { revisionStatus: 'current' },
    newSnapshot: { revisionStatus: 'revised', conflictFlag: 'multi_custodian_conflict' },
    sourceUrl: 'https://data.gov.in/government-open-data-license-india',
    origin: 'illustrative_log',
  },
  {
    entryId: 'aud-004',
    datasetId: 'demo-expired-portal-mirror',
    timestamp: '2026-04-02T14:15:00Z',
    changeType: 'link_status_change',
    actorRole: 'Link Checker (Illustrative)',
    reason: 'Simulated mirror URL returned expired/unavailable status; kept record visible with recovery instructions rather than deleting history.',
    previousSnapshot: { linkStatus: 'active', availabilityStatus: 'available' },
    newSnapshot: { linkStatus: 'expired', availabilityStatus: 'unavailable' },
    sourceUrl: 'https://data.gov.in/',
    origin: 'illustrative_log',
  },
  {
    entryId: 'aud-005',
    datasetId: 'in-lgd-godl',
    timestamp: '2026-12-20T08:00:00Z',
    changeType: 'human_review',
    actorRole: 'Civic Data Maintainer',
    reason: 'Verified GODL-India Gazette PDF reference URL, LGD portal URL, and attribution requirement summary.',
    previousSnapshot: { lastVerifiedDate: '2026-09-01' },
    newSnapshot: { lastVerifiedDate: '2026-12-20', humanReviewStatus: 'reviewed_current' },
    sourceUrl: 'https://data.gov.in/sites/default/files/Gazette_Notification_OGDL.pdf',
    origin: 'official_log',
  },
]);
