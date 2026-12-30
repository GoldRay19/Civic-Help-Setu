import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const ROUTE_METADATA = [
  { test: /^\/$/, title: 'Civic Help Setu | Clear Civic Service Guidance', description: 'Find plain-language civic service guides, practical steps, and links to official sources.' },
  { test: /^\/services\/?$/, title: 'Service Directory | Civic Help Setu', description: 'Browse civic service guides by category and find the next steps and official destinations.' },
  { test: /^\/(?:government-college-anti-ragging-navigator|college-anti-ragging-navigator|services\/government-college-anti-ragging-navigator|learn\/government-college-anti-ragging-navigator)\/?$/, title: 'Public Government College Anti-Ragging Complaint Process and Support Referral Navigator | Civic Help Setu', description: 'Safety-first navigator for verified government college anti-ragging reporting channels, supported confidentiality options, support referrals, and local preparation without publishing incident details.' },
  { test: /^\/(?:government-school-building-safety|school-building-safety-audit|services\/government-school-building-safety)\/?$/, title: 'Government School Building Safety and Essential Facilities Audit | Civic Help Setu', description: 'Evidence-led checklist for classrooms, sanitation, drinking water, electrical safety, fire exits, ramps, and repair follow-up across public schools with 5-tier authority mapping and privacy-first evidence preparation.' },
  { test: /^\/(?:school-midday-meal-oversight|school-meal-oversight|services\/school-midday-meal-oversight|learn\/school-meal-oversight)\/?$/, title: 'School Midday Meal Quality and Delivery Oversight Portal | Civic Help Setu', description: 'Compare school meal availability, dated menus, and hygiene observations privately; verify Central, State, District, Municipal, and School responsibilities; and prepare reviewed follow-up summaries.' },
  { test: /^\/(?:school-meal-inspection-register|services\/school-meal-inspection-register|learn\/5231-public-government-school-meal-quality-inspection)\/?$/, title: 'Public Government School Meal Quality Inspection & Corrective Action Register | Civic Help Setu', description: 'Auditable register for published school meal inspection summaries, food-safety observations, corrective actions with owners and due dates, follow-up visits, and separated unverified community observations.' },
  { test: /^\/(?:footpath-resolution|footpath-encroachment-planner|services\/footpath-resolution|learn\/footpath-resolution)\/?$/, title: 'Footpath Encroachment & Accessible Walking Route Resolution Planner | Civic Help Setu', description: 'Sketch blocked footpath segments, verify accessible detour conditions, separate Central, State, District, Municipal, and Institutional custodians, strip evidence metadata locally, and prepare reviewed complaint summaries.' },
  { test: /^\/(?:footpath-continuity-map|services\/footpath-continuity-map|learn\/5232-public-city-footpath-continuity-crossing-gap-map)\/?$/, title: 'Public City Footpath Continuity & Accessible Crossing Gap Mapping Tool | Civic Help Setu', description: 'Map route segments, individual accessible crossing features, verified vs community observations, linked duplicate reports, and municipal repair commitments while protecting reporter location.' },


  { test: /^\/(?:hospital-queue-navigator|government-hospital-queue-navigator|services\/hospital-queue-navigator|learn\/hospital-queue-navigator)\/?$/, title: 'Government Hospital Queue Transparency & Appointment Access Navigator | Civic Help Setu', description: 'Explore public hospital OPD appointment channels, token processes, department schedules, accessibility support, and separated 5-tier complaint routes without exposing patient information.' },

  { test: /^\/(?:traffic-echallan-review|echallan-evidence-review|services\/traffic-echallan-review|learn\/traffic-echallan-review)\/?$/, title: 'Traffic E-Challan Evidence Review & Grievance Preparation Workspace | Civic Help Setu', description: 'Organise e-challan details, vehicle-owner evidence, signage and payment records, verify Central, State, District, Municipal, and Institutional sources, and prepare reviewed contest checklists privately.' },

  { test: /^\/(?:pension-family-transition|services\/pension-family-transition|learn\/5233-public-government-pension-family-benefit-transition)\/?$/, title: 'Public Government Pension Family Benefit Transition & Document Readiness Planner | Civic Help Setu', description: 'Private planner for families after a pensioner’s death: separated death notification, family pension claims, bank account closure, document readiness, and arrears follow-up without collecting sensitive IDs or determining legal heirship.' },


  { test: /^\/(?:traffic-signal-junction-safety|junction-safety-coordinator|services\/traffic-signal-junction-safety|learn\/traffic-signal-junction-safety)\/?$/, title: 'Traffic Signal Failure & Junction Safety Incident Coordination System | Civic Help Setu', description: 'Log time-bounded non-functioning signal, unsafe crossing, and conflicting traffic direction observations; separate Central (112/NHAI), State, District, Municipal/Traffic Police, and Institutional responsibilities; strip evidence metadata locally; and prepare reviewed summaries.' },


  { test: /^\/(?:traffic-echallan-review|echallan-evidence-review|services\/traffic-echallan-review|learn\/traffic-echallan-review)\/?$/, title: 'Traffic E-Challan Evidence Review & Grievance Preparation Workspace | Civic Help Setu', description: 'Organise e-challan details, vehicle-owner evidence, signage and payment records, verify Central, State, District, Municipal, and Institutional sources, and prepare reviewed contest checklists privately.' },

  { test: /^\/(?:complaint-evidence-vault|evidence-vault|services\/complaint-evidence-vault)\/?$/, title: 'Civic Complaint Evidence Vault | Civic Help Setu', description: 'Opt-in, local-only workspace for organising complaint references, metadata-only evidence fingerprints, privacy consent, access boundaries, and retention controls linked to official sources.' },
  { test: /^\/(?:medicine-stockout-directory|hospital-medicine-stockout|services\/medicine-stockout-directory|learn\/medicine-stockout-directory)\/?$/, title: 'Public Hospital Essential Medicine Stock-Out Reporting & Substitution Guidance Directory | Civic Help Setu', description: 'Document public hospital medicine unavailability, distinguish hospital stock info from prescriber-only clinical substitution advice, verify 5-tier procurement and grievance portals, and prepare private evidence summaries.' },

  { test: /^\/(?:market-fire-safety-tracker|local-market-fire-safety|services\/market-fire-safety-tracker)\/?$/, title: 'Local Market Fire Safety Inspection & Corrective Action Transparency Tracker | Civic Help Setu', description: 'Review verified fire and electrical inspection disclosures across local markets, separate statutory rules from unverified observations, log blocked exits, unsafe wiring, and extinguisher access privately, and track corrective-action follow-up.' },


  { test: /^\/(?:road-excavation-tracker|road-excavation-compliance|services\/road-excavation-tracker|learn\/road-excavation-tracker)\/?$/, title: 'Road Excavation Permit and Post-Work Restoration Compliance Tracker | Civic Help Setu', description: 'Compare visible roadworks with published permits, restoration deadlines, utility ownership, safety barriers, and completion records across separated jurisdiction tiers.' },
  { test: /^\/(?:public-toilet-audit-network|toilet-audit-network|services\/public-toilet-audit-network)\/?$/, title: 'Public Toilet Availability, Accessibility & Maintenance Audit Network | Civic Help Setu', description: 'Audit public toilet opening hours, accessibility, water, cleanliness, safety, and maintenance response against verified multi-state sources without submitting personal data.' },
  { test: /^\/(?:parking-fee-dispute|parking-receipt-verification|services\/parking-fee-dispute)\/?$/, title: 'Municipal Parking Fee Dispute & Digital Receipt Verification Assistant | Civic Help Setu', description: 'Verify posted municipal parking tariffs against authoritative public sources, keep private receipt evidence locally with metadata stripping, compare charges neutrally, and prepare reviewed checklists for the responsible authority.' },
  { test: /^\/(?:street-vendor-dispute-planner|vendor-survey-dispute|services\/street-vendor-dispute-planner)\/?$/, title: 'Street Vendor Certificate, Vending Zone and Survey Record Dispute Planner | Civic Help Setu', description: 'Verify TVC survey rolls, Certificates of Vending, vending-zone notices, seizure receipts, and 5-tier authority channels privately with local EXIF metadata stripping.' },
  { test: /^\/(?:msw-facility-compliance|msw-facility-compliance-explorer|services\/msw-facility-compliance-explorer|learn\/msw-facility-compliance-explorer)\/?$/, title: 'Public Municipal Solid Waste Processing Facility Compliance Disclosure Explorer | Civic Help Setu', description: 'Explore disclosed municipal solid waste facility capacity (normalized units with planned vs measured values separated), operating notices, environmental monitoring, and corrective actions with dated primary sources.' },
  { test: /^\/services\/[^/]+/, title: 'Service Guide | Civic Help Setu', description: 'Review a civic service guide, requirements, preparation steps, and recorded official sources.' },
  { test: /^\/eligibility\/?$/, title: 'Eligibility Checker | Civic Help Setu', description: 'Explore indicative eligibility guidance and verify current rules with the responsible authority.' },
  { test: /^\/acronyms\/?$/, title: 'Civic Dictionary | Civic Help Setu', description: 'Look up civic abbreviations and plain-language explanations used in public services.' },
  { test: /^\/privacy\/?$/, title: 'Privacy Information | Civic Help Setu', description: 'Review privacy information, consent choices, and available data-management controls.' },
  { test: /^\/nearby(?:-offices)?\/?$/, title: 'Nearby Offices | Civic Help Setu', description: 'Find nearby service offices and review available location and contact information.' },
  { test: /^\/track\/?$/, title: 'Track an Application | Civic Help Setu', description: 'Review your saved application journey and available status information.' },
  { test: /^\/(?:service-centre-receipt-recovery|failed-application-recovery)\/?$/, title: 'Service Centre Transaction Receipt & Failed Application Recovery | Civic Help Setu', description: 'Preserve masked transaction references, distinguish failed versus pending submissions, review jurisdiction-separated official sources, and print a redacted recovery summary.' },
  { test: /^\/assistant\/?$/, title: 'Civic Assistant | Civic Help Setu', description: 'Ask civic questions in everyday language and explore relevant service guidance.' },
  { test: /^\/open-source\/?$/, title: 'Open Source Community | Civic Help Setu', description: 'Learn about the Civic Help Setu project and its open-source community.' },
  { test: /^\/(?:contributor-certificates|certificates)\/?$/, title: 'Contributor Certificates | Civic Help Setu', description: 'Preview rank-based contributor certificates, review transparent tier thresholds, and submit record dispute requests.' },
  { test: /^\/verify-certificate(?:\/[^/]+)?\/?$/, title: 'Verify Contributor Certificate | Civic Help Setu', description: 'Verify a Civic Help Setu contributor certificate ID to check valid, revoked, corrected, or unknown status using approved public metadata only.' },
  { test: /^\/structured-feedback\/?$/, title: 'Share Feedback | Civic Help Setu', description: 'Share feedback about the Civic Help Setu experience.' },
  { test: /^\/(?:cooperative-housing|cooperative-housing-records|registrar-complaint-prep)\/?$/, title: 'Cooperative Housing Society Records & Registrar Prep | Civic Help Setu', description: 'Organise cooperative housing society registration details, AGM/audit records, member notices, and Registrar complaint packets.' },
  { test: /^\/(?:tenant-deposit-dispute|deposit-dispute-ledger|rent-authority-routes)\/?$/, title: 'Rental Tenancy Deposit Dispute Evidence & Legal Aid Guide | Civic Help Setu', description: 'Organize tenancy agreements, deposit payment metadata, handover evidence, jurisdiction-separated rules, and verified legal aid routes.' },
  { test: /^\/(?:fisherfolk-closure-relief|marine-accident-support|fisher-registration-navigator)\/?$/, title: 'Fisherfolk Seasonal Closure Relief & Marine Accident Support Navigator | Civic Help Setu', description: 'Review separated Central, State, and Local fishing closure, registration, marine accident, vessel loss, and relief pathways with dated official sources and private tracking.' },
  { test: /^\/(?:crop-loss-compensation-tracker|crop-loss-evidence-tracker|multi-agency-crop-claim-tracker)\/?$/, title: 'Agricultural Crop-Loss Compensation Evidence & Multi-Agency Claim Tracker | Civic Help Setu', description: 'Separate crop insurance (PMFBY), disaster relief (SDRF/NDRF), and state crop relief rules with source-season versioning, crop-loss inventory, chronology, and printable case summaries.' },
  { test: /^\/(?:public-housing-allotment|housing-allotment-explorer|waitlist-correction-explorer)\/?$/, title: 'Public Housing Allotment Draw & Waitlist Correction Explorer | Civic Help Setu', description: 'Organize official public housing draw notices, waitlists, correction windows, versioned amendments, and authority-specific grievance procedures across separated jurisdiction tiers.' },
  { test: /^\/(?:irrigation-canal|canal-rotation-schedule|tail-end-water-grievance)\/?$/, title: 'Irrigation Canal Rotation Schedule & Tail-End Water Access Grievance Planner | Civic Help Setu', description: 'Search published canal rotation schedules and warabandi rosters, verify irrigation authorities, and prepare privacy-safe water-access grievance checklists.' },

  { test: /^\/(?:inland-waterways|waterway-terminals|waterway-notices)\/?$/, title: 'Inland Waterway Terminal Facility & Cargo Service Notice Directory | Civic Help Setu', description: 'Browse inland waterway terminals by waterway, district and authority, separate passenger and cargo services, track dredging and closure notices, check tariff links, and prepare structured enquiries.' },

  { test: /^\/(?:drainage-catchment-audit|desilting-measurement-audit)\/?$/, title: 'Drainage Catchment Maintenance Contract & Desilting Measurement Audit | Civic Help Setu', description: 'Inspect municipal drainage catchments, desilting tender/work-order packages, separated planned vs certified quantities, monsoon notices, identity-free blockage reports, and editorial audit trails.' },

  { test: /^\/(?:cemetery-navigator|cemetery-land-records|cemetery-grievance-guide)\/?$/, title: 'Public Cemetery Land Record & Grievance Evidence Navigator | Civic Help Setu', description: 'Identify managing cemetery authorities, separate plot-record, maintenance, access, and fee workflows, prepare upload-free checklists, and track authority handoffs without exposing family data.' },
  { test: /^\/(?:mediation-directory|mediation-suitability|community-mediation-directory)\/?$/, title: 'Public Mediation Centre Directory & Suitability Triage | Civic Help Setu', description: 'Find verified public mediation centres, legal-services authorities, court programmes, safety-first exclusions, and preparation checklists.' },
  { test: /^\/(?:data-quality-lineage|dataset-quality-portal|dataset-version-lineage)\/?$/, title: 'Public Civic Data Quality, Correction Request & Dataset Version Lineage Portal | Civic Help Setu', description: 'Inspect public civic dataset provenance, SHA-256 version lineage, reproducible validation checks, cross-version drift, and correction evidence bundles.' },
  { test: /^\/(?:product-safety-workspace|product-safety-routing|consumer-product-incident-prep)\/?$/, title: 'Consumer Product Safety Incident & Regulator Routing Workspace | Civic Help Setu', description: 'Identify likely official regulators for unsafe household products, follow authority-sourced safety guidance, keep a private chronology, and prepare a redacted summary.' },
  { test: /^\/(?:consumer-facilitation-directory|consumer-facilitation-centres|district-consumer-facilitation)\/?$/, title: 'District Consumer Facilitation Centre Service Coverage & Appointment Directory | Civic Help Setu', description: 'Compare verified consumer facilitation services, appointment channels, accessibility notes, complaint categories, and source freshness across national, state, district, municipal, and agency levels.' },
  { test: /^\/(?:waterbody-safety-directory|waterbody-recreation-notices|waterbody-access-restrictions)\/?$/, title: 'Public Waterbody Recreation Safety & Access Restriction Directory | Civic Help Setu', description: 'Check multi-authority public waterbody notices, activity restrictions, stale flags, superseded history, and emergency rescue contacts.' },
  { test: /^\/(?:community-pond-encroachment|pond-encroachment-evidence|pond-restoration-follow-up)\/?$/, title: 'Community Pond Encroachment Complaint Evidence & Restoration Follow-Up | Civic Help Setu', description: 'Organize public pond records, authority-specific checklists, dated factual observations, freshness caveats, and redacted printable follow-up packets.' },
  { test: /^\/(?:apprenticeship-compliance-explorer|apprenticeship-evidence-explorer|services\/apprenticeship-compliance-explorer)\/?$/, title: 'Public Apprenticeship Employer Compliance & Training Quality Evidence Explorer | Civic Help Setu', description: 'Inspect separated apprenticeship registry facts and employer training disclosures with field-level verification status, guidance comparisons, notice changes, and non-accusatory discrepancy reporting.' },
  { test: /^\/(?:crematorium-environmental-compliance|burial-ground-environmental-compliance|cremation-environmental-hub)\/?$/, title: 'Public Crematorium and Burial Ground Environmental Compliance Information Hub | Civic Help Setu', description: 'Review official environmental sources, distinguish historical guidance from current rules, and prepare a private, neutral concern summary without claiming a compliance finding.' },
  { test: /^\/(?:weighbridge-calibration-guide|public-weighbridge-calibration|weighbridge-complaint-guide)\/?$/, title: 'Public Weighbridge Calibration & Market Measurement Complaint Guide | Civic Help Setu', description: 'Preserve weighment slips and verification mark observations, sanitize evidence files locally, and prepare neutral Legal Metrology complaints.' },
  { test: /^\/(?:street-vendor-hygiene-directory|vendor-hygiene-training|street-food-municipal-support)\/?$/, title: 'Street Food Vendor Hygiene Training & Municipal Support Directory | Civic Help Setu', description: 'Explore source-linked hygiene training, licensing desks, potable-water standards, and public-health guidance with jurisdiction separation, freshness flags, and privacy-safe checklists.' },
  { test: /^\/(?:urban-tree-census-register|tree-census-register|tree-objection-register)\/?$/, title: 'Urban Tree Census, Pruning Permission & Citizen Objection Register | Civic Help Setu', description: 'Browse source-linked municipal tree census entries, pruning and felling permission desks, public notices, and citizen objection channels separated by jurisdiction.' },

  { test: /^\/(?:municipal-abc-coverage-map|abc-coverage-map|sterilization-transparency-map)\/?$/, title: 'Municipal Animal Birth Control Coverage & Sterilization Transparency Map | Civic Help Setu', description: 'Inspect verified ABC frameworks, illustrative zone-level aggregate coverage bands, published contractor/AWO disclosure checks, and jurisdiction-separated complaint channels.' },

  { test: /^\/animal-bite-official-care-locator\/?$/, title: 'Animal Bite First-Response and Care Locator | Civic Help Setu', description: 'First-response signposting, jurisdiction-separated official health-facility links, municipal coordination channels, and a privacy-safe incident chronology.' },

  { test: /^\/(?:pds-weighing-scale-tracker|ration-scale-verification|fps-scale-complaint-tracker)\/?$/, title: 'PDS Weighing Scale Verification & Complaint Tracker | Civic Help Setu', description: 'Understand ration shop weighing-scale verification marks, compare printed receipt evidence, separate official rules by jurisdiction, and prepare a redacted complaint summary.' },
  { test: /^\/(?:pds-epos-case-builder|ration-denial-case-builder)\/?$/, title: 'PDS ePoS Transaction Failure & Ration Denial Case Builder | Civic Help Setu', description: 'Document failed biometric or OTP transactions, quantity shortfalls, ONORC portability failures, local evidence, and jurisdiction-separated official PDS grievance routes.' },
  { test: /^\/(?:packaged-goods-evidence-guide|legal-metrology-packaged-goods)\/?$/, title: 'Legal Metrology Packaged Goods Overcharge & Short-Weight Evidence Guide | Civic Help Setu', description: 'Preserve labels and receipts, organize a private evidence chronology, and locate verified Legal Metrology complaint channels by jurisdiction.' },
  { test: /^\/(?:market-auction-transparency|mandi-auction-transparency|trader-licence-transparency)\/?$/, title: 'Agricultural Market Auction & Trader Licence Transparency Monitor | Civic Help Setu', description: 'Review source-linked public mandi arrival data, auction procedures, market fee schedules and trader licence information with jurisdiction and freshness caveats.' },
  { test: /^\/(?:inland-port-customs-directory|inland-port-customs|customs-facilitation-directory)\/?$/, title: 'Inland Port Customs Facilitation Directory & Notice Tracker | Civic Help Setu', description: 'Locate official inland port customs facilitation desks, verify notices and staged effective dates, review multilingual terminology, and prepare non-confidential enquiries.' },
  { test: /^\/(?:agricultural-procurement-dispute|procurement-weighment-dispute|farmer-payment-deduction-dispute)\/?$/, title: 'Agricultural Procurement Weighment, Quality Deduction & Payment Dispute Builder | Civic Help Setu', description: 'Organize procurement and weighment records, user-entered quality and payment notes, a private chronology, and source-scoped official grievance routes.' },
  { test: /^\/(?:bus-pass-navigator|bus-pass-eligibility-renewal|bus-concession-dispute)\/?$/, title: 'Government Bus Pass Eligibility, Renewal & Concession Dispute Navigator | Civic Help Setu', description: 'Compare verified SRTC bus pass concession rules, track renewals, inspect rejection reasons, and prepare privacy-safe grievance packets.' },
  { test: /^\/(?:bus-depot-fitness|services\/bus-depot-fitness|bus-depot-maintenance)\/?$/, title: 'City Bus Depot Vehicle Fitness & Preventive Maintenance Disclosure Portal | Civic Help Setu', description: 'Browse aggregate bus depot maintenance schedules, official fitness policy links, maintenance disruptions, fleet transfers, and privacy-safe recurring defect reporting.' },
  { test: /^\/(?:community-hall-dispute-assistant|community-hall-booking-rules|hall-fee-cancellation-dispute)\/?$/, title: 'Public Community Hall Booking, Fee & Cancellation Dispute Assistant | Civic Help Setu', description: 'Verify municipal community hall booking terms, tariffs, deposits, cancellation slabs, receipts, and 5-tier dispute escalation channels.' },
  { test: /^\/(?:utility-meter-evidence|meter-bill-correction|estimated-bill-evidence)\/?$/, title: 'Utility Meter Reading & Estimated Bill Correction Workspace | Civic Help Setu', description: 'Compare meter readings, estimated bills, inspection records, and official electricity or water grievance stages.' },
  { test: /^\/(?:planned-shutdown-monitor|utility-shutdown-accuracy|shutdown-restoration-timeline)\/?$/, title: 'Planned Utility Shutdown Notice Accuracy & Restoration Timeline Monitor | Civic Help Setu', description: 'Compare published electricity, water, and piped gas shutdown notices against official restoration updates, spot stale or conflicting records, keep user notes separate, and find official complaint routes.' },
  { test: /^\/(?:benefit-payment-reversal|failed-credit-reconciliation|dbt-payment-reversal)\/?$/, title: 'Benefit Payment Reversal & Failed Credit Assistant | Civic Help Setu', description: 'Prepare a cross-scheme DBT payment reversal evidence checklist and find official grievance channels.' },
  { test: /^\/(?:public-childcare-explorer|childcare-facility-explorer|services\/public-childcare-explorer)\/?$/, title: 'Public Childcare Service Quality, Capacity & Inspection Explorer | Civic Help Setu', description: 'Compare publicly supported childcare facilities using verified capacity, age range, accessibility, official inspection links, moderated feedback, and complaint pathways.' },
  { test: /^\/(?:anganwadi-supply-navigator|anganwadi-supply-monitor|learn\/anganwadi-supply-monitor)\/?$/, title: 'Anganwadi Service Delivery and Nutrition Supply Monitoring Navigator | Civic Help Setu', description: 'Understand local Anganwadi services, record supply or facility gaps privately without child-health PII, verify source freshness, and route concerns to the responsible authority.' },
  { test: /^\/(?:portal-outage-directory|alternate-service-channels)\/?$/, title: 'Official Portal Outage Notice & Alternate Service Channel Directory | Civic Help Setu', description: 'Review source-attributed portal outage notices, jurisdiction boundaries, freshness flags, and authorized alternate service channels with a privacy-safe preparation checklist.' },
  { test: /^\/(?:university-affiliation-monitor|college-recognition-monitor|services\/university-affiliation-monitor)\/?$/, title: 'University Affiliated College Recognition & Course Intake Change Monitor | Civic Help Setu', description: 'Compare provisional affiliation and final recognition, inspect course intake changes, order dates, historical versions, and official regulator portals before admission.' },
  { test: /^\/(?:lpg-delivery-subsidy-guide|lpg-subsidy-troubleshooting)\/?$/, title: 'LPG Delivery Exception & Subsidy Status Troubleshooting Guide | Civic Help Setu', description: 'Separate LPG delivery, booking, e-KYC account validation, and subsidy issues using plain-language checklists, jurisdiction-separated sources, and official channels.' },
  { test: /^\/(?:streetlight-repair-monitor|streetlight-failure-monitor|services\/streetlight-repair-monitor)\/?$/, title: 'Streetlight Failure Mapping & Repair Service-Level Monitor | Civic Help Setu', description: 'Map ward streetlight outages, dark stretches, repeat outages, and accessibility impacts; verify Central, State, District, Municipal, and Institutional sources; and prepare editable follow-up summaries privately.' },
  { test: /^\/unorganised-worker-scheme-resolution\/?$/, title: 'Unorganised Worker Scheme Enrollment & Duplicate Profile Resolution | Civic Help Setu', description: 'Understand published unorganised worker registration steps, compare non-sensitive profile snapshots for duplicate risk, review jurisdiction-separated sources, and print a redacted summary.' },
  { test: /^\/learn\/building-collapse-public-assistance-directory\/?$/, title: 'Building Collapse Public Assistance & Relief Coordination Directory | Civic Help Setu', description: 'Accessible, low-bandwidth directory of official emergency control rooms, public hospitals, relief desks, temporary shelter guidance, and family assistance channels with stale/duplicate checks and downloadable contact sheets.' },
  { test: /^\/learn\/landslide-advisory-road-closure-tracker\/?$/, title: 'Landslide Advisory & Road Closure Public Information Tracker | Civic Help Setu', description: 'District-level, low-bandwidth tracker of sourced landslide advisories, public road closures, control-room contacts, and relief guidance with stale/conflict warnings and privacy-safe resident flagging.' },
  { test: /^\/learn\/earthquake-safe-public-building-hub\/?$/, title: 'Earthquake-Safe Public Building Information & Post-Event Reporting Hub | Civic Help Setu', description: 'Official earthquake guidance, safety disclosures, ownership routing, and a privacy-safe damage checklist. Not a structural assessment or safety certification.' },
  { test: /^\/learn\/emergency-alert-authenticity-verification\/?$/, title: 'Emergency Public Alert Authenticity & Misinformation Verification Centre | Civic Help Setu', description: 'Check circulating emergency notices against official authority portals, inspect expiry, revision, withdrawal, and conflict details, flag forged links, and log redacted suspicious messages locally without authenticating screenshots alone.' },
];

const WORKSPACE_ROUTE_LABELS = Object.freeze({
  '/nearby-offices': 'Nearby public offices',
  '/offline-emergency-card': 'Offline emergency information card',
  '/translation-workspace': 'Community translation workspace',
  '/multilingual-glossary': 'Civic dictionary',
  '/services': 'Civic service directory',
  '/eligibility': 'Eligibility guidance',
  '/structured-feedback': 'Civic feedback',
  '/open-source': 'Open source community',
  '/contributor-certificates': 'Contributor certificates',
  '/certificates': 'Contributor certificates',
  '/verify-certificate': 'Verify contributor certificate',
  '/assistant': 'Civic assistant',
  '/track': 'Application tracking',
  '/privacy': 'Privacy information',
  '/accessibility': 'Accessibility tools',
  '/notifications': 'Civic notifications',
  '/documents': 'Document preparation',
  '/complaints': 'Public grievance guidance',
  '/application-tracker': 'Application status tracker',
  '/document-checklist': 'Civic document checklist',
  '/public-services': 'Public service information',
  '/help-centre': 'Civic Help Setu help centre',
  '/language-coverage': 'Language availability',
  '/nearby': 'Nearby service centres',
  '/feedback': 'Share service feedback',
  '/service-directory': 'Civic service directory',
  '/forms': 'Government form guidance',
  '/form-field-explainer': 'Form field explanations',
  '/civic-dictionary': 'Civic dictionary',
  '/emergency-card': 'Offline emergency card',
  '/my-workspace': 'My civic workspace',
  '/saved-services': 'Saved civic services',
  '/accessibility-tools': 'Accessibility tools',
  '/service-status': 'Service status information',
  '/my-applications': 'My applications',
  '/saved-guides': 'Saved civic guides',
  '/document-preparation': 'Document preparation workspace',
  '/public-feedback': 'Public feedback workspace',
  '/grievance-support': 'Grievance support',


});

export const getWorkspaceRouteLabel = (pathname = '/') => {
  const cleanPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';
  if (WORKSPACE_ROUTE_LABELS[cleanPath]) return WORKSPACE_ROUTE_LABELS[cleanPath];
  const lastSegment = cleanPath.split('/').filter(Boolean).pop() || '';
  if (!lastSegment || /^[a-f0-9-]{16,}$/i.test(lastSegment)) return 'Civic workspace';
  return lastSegment.replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

export const resolveRouteMetadata = (pathname = '/') => {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';
  const knownRoute = ROUTE_METADATA.find(({ test }) => test.test(normalized));
  if (knownRoute) return knownRoute;

  const routeLabel = getWorkspaceRouteLabel(normalized);

  return {
    title: routeLabel ? routeLabel + ' | Civic Help Setu' :
      'Civic Help Setu | Civic Service Guidance',
    description: routeLabel
      ? 'Open the ' + routeLabel.toLowerCase() +
        ' workspace in Civic Help Setu. Review the page guidance and follow links to the responsible official source.'
      : 'Explore civic service information, practical guidance, and links to official sources.',
  };
};

const RouteMetadata = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const metadata = resolveRouteMetadata(pathname);
    document.title = metadata.title;

    let description = document.querySelector('meta[name="description"]');
    if (!description) {
      description = document.createElement('meta');
      description.name = 'description';
      document.head.appendChild(description);
    }
    description.content = metadata.description;
  }, [pathname]);

  return null;
};

export default RouteMetadata;
