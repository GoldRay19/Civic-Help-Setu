/**
 * Editorial plain-language explanations for researchers and citizens.
 *
 * SEPARATION GUARANTEE:
 * Every entry in this file is marked `authorType: 'editorial_summary'` and links back to
 * an authoritative sourceRecordId in `./sourceRecords.js`. Editorial copy never claims to be
 * a binding government order, live availability indicator, or fee notification.
 */

import {
  REPRODUCTION_DISCLAIMER,
  REPRODUCTION_USE_DISTINCTIONS,
} from '../../services/issue3387MuseumArchiveReproductionService.js';
import { REPRODUCTION_USE_TYPES } from './schemas.js';

export const SHARED_EDITORIAL_DISCLAIMERS = Object.freeze({
  reproduction: REPRODUCTION_DISCLAIMER,
  noFabricatedStatus:
    'This navigator does not retrieve live appointment slots, vault inventories, or government server statuses. Always confirm active timings, fees, and closures directly with the holding institution.',
  privacyGuarantee:
    'Unpublished collection records, reserve vault/storage locations, alarm zones, and private donor details are intentionally excluded and never collected.',
  acknowledgementOnly:
    'Application stages are tracked solely from user-entered acknowledgement references stored locally on this device. Entering a reference does not query or verify any government portal.',
});

export const READING_ROOM_AND_HANDLING_RULES = Object.freeze([
  {
    id: 'rule-advance-appointment',
    title: 'Prior written appointment for study visits',
    appliesTo: 'Reading room & restricted collections',
    guidance:
      'General gallery admission does not grant access to reserve collections, rare manuscripts, or conservation laboratories. Submit a written request with exact item or call numbers before travelling.',
  },
  {
    id: 'rule-writing-materials',
    title: 'Approved note-taking materials',
    appliesTo: 'Reading room',
    guidance:
      'Many public museums and archives permit pencils, loose sheets, or laptops only, restricting ink pens, markers, cutters, and bags near fragile objects. Confirm the exact permitted list in the institution reading-room circular.',
  },
  {
    id: 'rule-object-handling',
    title: 'Supervised object handling & conservation safety',
    appliesTo: 'Restricted collection study',
    guidance:
      'Do not touch, turn, measure, or reposition artefacts, textiles, sculptures, or manuscripts without explicit curatorial instruction and required supports (gloves, book cradles, or weights as directed by staff).',
  },
  {
    id: 'rule-photography-flash',
    title: 'No flash, tripods, or unauthorised capture',
    appliesTo: 'Galleries & reading room',
    guidance:
      'Even where personal still photography is allowed in public galleries, flash, tripods, drones, and commercial filming typically require separate written permission and applicable notified charges.',
  },
]);

export const ACCESSIBLE_VISIT_GUIDANCE = Object.freeze([
  {
    id: 'acc-step-free',
    title: 'Step-free routes, lifts & mobility assistance',
    guidance:
      'Ask the institution desk in advance which galleries, libraries, or reading rooms have step-free access, ramps, elevators, accessible toilets, or loan wheelchairs. Older heritage buildings may have partial restrictions on upper floors.',
  },
  {
    id: 'acc-alternate-formats',
    title: 'Accessible formats for catalogues & finding aids',
    guidance:
      'Request large-print, plain-text, screen-reader-friendly digital transcripts, or tactile/audio descriptions where available. Note that scanned historical PDFs may lack searchable text layers.',
  },
  {
    id: 'acc-companion',
    title: 'Personal assistant, interpreter, or scribe accompaniment',
    guidance:
      'When submitting a study-visit request, state whether a companion, sign-language interpreter, or reader/scribe will accompany you so the institution can issue reader passes and reserve accessible seating in advance.',
  },
  {
    id: 'acc-low-sensory',
    title: 'Scheduling quieter study slots & rest breaks',
    guidance:
      'You may request lower-crowd weekday slots, seating closer to natural/task lighting without glare, and scheduled breaks during extended reading-room consultations.',
  },
]);

export const REPRODUCTION_ATTRIBUTION_GUIDE = Object.freeze(
  REPRODUCTION_USE_DISTINCTIONS.map((entry) => {
    const mappedType =
      entry.useType === 'publication' ? REPRODUCTION_USE_TYPES.PUBLICATION : entry.useType;
    const extras = {
      [REPRODUCTION_USE_TYPES.PERSONAL_RESEARCH]: {
        attributionTemplate:
          'Private study note: [Institution Name], [Collection / Section], [Accession / File No.]. Not for redistribution.',
        approvalRequired: 'Check institution copy/study-use rules; no public redistribution allowed.',
        copyrightNote: 'Does not convey copyright or publication licence.',
      },
      [REPRODUCTION_USE_TYPES.PUBLICATION]: {
        attributionTemplate:
          'Courtesy of [Institution Name], [City]. [Object Title / File No.], [Date / Period]. Reproduced with written permission ref. [Permission Ref.].',
        approvalRequired: 'Written reproduction permission + approved credit line required prior to printing or posting.',
        copyrightNote:
          'For modern/contemporary works (e.g. NGMA), verify third-party artist or estate copyright separately.',
      },
      [REPRODUCTION_USE_TYPES.COMMERCIAL_USE]: {
        attributionTemplate:
          '© / Courtesy of [Institution Name]. Licensed for [Approved Product / Broadcast / Media Scope] under agreement [Ref.]. No further sub-licensing.',
        approvalRequired: 'Formal commercial licensing agreement + notified commercial fee payment + written sign-off.',
        copyrightNote: 'Strict usage-term limits (territory, print run, duration, edits/cropping restrictions).',
      },
    };
    return {
      useType: mappedType,
      label: entry.label,
      summary: entry.summary,
      ...extras[mappedType],
    };
  })
);

export const EDITORIAL_GUIDES_BY_INSTITUTION = Object.freeze({
  'national-museum-delhi': {
    authorType: 'editorial_summary',
    sourceRecordId: 'src-nm-access-2026',
    publicCatalogueExplanation:
      'Public gallery browsing and digital records hosted on the Museums of India portal allow remote discovery without special permits. These views are strictly for discovery and do not grant reproduction rights.',
    restrictedAccessExplanation:
      'Reserve collections, paintings, manuscripts, and unpublished objects require advance written requests citing exact catalogue/accession identifiers and institutional endorsement.',
    handlingNote: 'Check current gallery photography rules and reading-room material restrictions before arrival.',
    reproductionNote:
      'High-resolution photography and publication permissions require formal written approval from the museum administration.',
  },
  'indian-museum-kolkata': {
    authorType: 'editorial_summary',
    sourceRecordId: 'src-imk-access-2026',
    publicCatalogueExplanation:
      'Visitors can explore published highlights across Art, Archaeology, Anthropology, Geology, Zoology, and Economic Botany online and in open galleries.',
    restrictedAccessExplanation:
      'Section libraries, reserve specimens, and internal photography unit services require written requests directed to the relevant section head.',
    handlingNote: 'Natural-history specimens and fragile artworks carry distinct conservation handling rules.',
    reproductionNote:
      'Confirm whether the requested visual comes from the museum photography unit or needs fresh documentation clearance.',
  },
  'salar-jung-museum-hyderabad': {
    authorType: 'editorial_summary',
    sourceRecordId: 'src-sjm-access-current',
    publicCatalogueExplanation:
      'Published museum catalogues and manuscript lists support initial desk research prior to visiting Hyderabad.',
    restrictedAccessExplanation:
      'Rare Arabic, Persian, Urdu, Turkish, and Hindi manuscripts are consulted strictly under supervision inside designated reference areas.',
    handlingNote: 'Fragile bindings and illuminations may be restricted to digital or microfilm surrogates when available.',
    reproductionNote:
      'Always cite exact manuscript/catalogue numbers from current published lists; disregard superseded 2023 reference entries.',
  },
  'victoria-memorial-kolkata': {
    authorType: 'editorial_summary',
    sourceRecordId: 'src-vmh-access-stale',
    publicCatalogueExplanation:
      'Online highlights and partnered digital collections cover colonial-era paintings, sculptures, and historic photographs of Kolkata.',
    restrictedAccessExplanation:
      'On-site archival reading and fragile document access require formal scheduling. Because this guide entry is flagged stale, confirm rules directly with the institution.',
    handlingNote: 'Verify current reading-room hours and active form links directly on the official portal homepage.',
    reproductionNote:
      'Avoid outdated cached application PDFs flagged as broken; request the latest approved form via the official website.',
  },
  'ngma-new-delhi': {
    authorType: 'editorial_summary',
    sourceRecordId: 'src-ngma-access-2026',
    publicCatalogueExplanation:
      'The Art Reference Library and Documentation Centre maintain artist-wise and accession-wise indexes covering modern and contemporary Indian art.',
    restrictedAccessExplanation:
      'Viewing unexhibited works, archival exhibition photographs, or borrowing documentation records requires advance curatorial scheduling.',
    handlingNote: 'Confirm desk access hours for Jaipur House library resources and photo studio services.',
    reproductionNote:
      'Modern and contemporary artworks are frequently still in copyright; museum permission alone may not cover artist/estate rights.',
  },
  'govt-museum-chennai': {
    authorType: 'editorial_summary',
    sourceRecordId: 'src-gmc-access-2026',
    publicCatalogueExplanation:
      'State-managed e-books, bulletins, and section guides can be accessed remotely from govtmuseumchennai.org without submitting a research letter.',
    restrictedAccessExplanation:
      'Physical inspection of bronzes, sculptures, numismatic holdings, or consultation with the Chemical Conservation & Research Laboratory requires state section-level approval.',
    handlingNote: 'State museum procedures follow Tamil Nadu Department of Museums circulars rather than Central Ministry of Culture forms.',
    reproductionNote:
      'Verify Tamil Nadu state-specific fee schedules and filming/photography orders directly with the museum.',
  },
  'national-archives-india': {
    authorType: 'editorial_summary',
    sourceRecordId: 'src-nai-rules-1997',
    publicCatalogueExplanation:
      'Register on Abhilekh Patal to search digitized finding aids and non-current public records remotely before booking a research room visit.',
    restrictedAccessExplanation:
      'On-site access to original non-current public records is governed by the Public Records Rules, 1997, requiring Form-8 registration and institutional endorsement (plus diplomatic mission letters for foreign nationals).',
    handlingNote: 'Keep exact file/call numbers ready for requisition slips and follow reading-room security rules.',
    reproductionNote:
      'Use official reprography/certified copy channels only; online viewing on Abhilekh Patal does not authorise unrestricted republication.',
  },
});
