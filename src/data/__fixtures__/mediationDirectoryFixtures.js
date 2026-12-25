/**
 * @file mediationDirectoryFixtures.js
 * @description Clean synthetic fixtures for Public Community Mediation Centre Directory
 * and Dispute Suitability Triage Guide (#4905). Zero real PII or unsafe URLs.
 */

export const VALID_SAFE_TRIAGE_INPUT = Object.freeze({
  jurisdiction: 'Delhi',
  district: 'New Delhi',
  matterCategory: 'neighbourhood',
  preferredRoute: 'pre_litigation_walk_in',
  needsAccessibility: ['wheelchair_ramp'],
  safetyFlags: [],
  voluntaryConsentUnderstood: true,
  disputeSummary: 'Shared boundary drain repair disagreement between ground-floor and first-floor units.',
});

export const URGENT_SAFETY_TRIAGE_INPUT = Object.freeze({
  jurisdiction: 'Maharashtra',
  district: 'Pune',
  matterCategory: 'family_non_violent',
  preferredRoute: 'pre_litigation_walk_in',
  needsAccessibility: [],
  safetyFlags: ['domestic_violence_coercive_control', 'immediate_physical_danger'],
  voluntaryConsentUnderstood: false,
  disputeSummary: 'Partner threatening physical harm and blocking exit from shared residence.',
});

export const URGENT_CHILD_SAFETY_INPUT = Object.freeze({
  jurisdiction: 'Karnataka',
  district: 'Bengaluru Urban',
  matterCategory: 'family_non_violent',
  preferredRoute: 'court_section_89',
  needsAccessibility: [],
  safetyFlags: ['child_safety_risk'],
  voluntaryConsentUnderstood: true,
  disputeSummary: 'Concern about immediate safety and neglect of minor child during visitation.',
});

export const STALE_JURISDICTION_TRIAGE_INPUT = Object.freeze({
  jurisdiction: 'West Bengal',
  district: 'Kolkata',
  matterCategory: 'neighbourhood',
  preferredRoute: 'dlsa_tlsc_front_office',
  needsAccessibility: ['wheelchair_ramp'],
  safetyFlags: [],
  voluntaryConsentUnderstood: true,
  disputeSummary: 'Shared courtyard maintenance fee disagreement.',
});

export const VALID_INSTITUTION_CORRECTION = Object.freeze({
  centreId: 'mc-up-lucknow-community-adr',
  submissionType: 'stale_hours_or_address',
  jurisdiction: 'Uttar Pradesh',
  reportedIssue: 'ADR desk relocated to Ground Floor Annex Room 4 with accessible ramp verified in recent circular.',
  proposedUrl: 'https://upslsa.up.nic.in/',
});

export const VALID_NEW_CENTRE_LEAD = Object.freeze({
  name: 'Pune Family Court Pre-Litigation Counselling Desk',
  institutionType: 'court_connected',
  authority: 'District Legal Services Authority Pune',
  authorityLevel: 'district',
  jurisdiction: 'Maharashtra',
  district: 'Pune',
  city: 'Pune (Shivajinagar Court Complex)',
  publishedScope: 'Counselling and non-violent family dispute screening referred by Family Court or DLSA.',
  acceptedMatters: ['family_non_violent'],
  referralRoutes: ['court_section_89', 'dlsa_tlsc_front_office'],
  accessibilityFeatures: ['wheelchair_ramp', 'separate_caucus_room'],
  appointmentRequirements: 'Bring court referral or DLSA Front Office slip between 10:30 and 16:00.',
  officialSourceUrl: 'https://pune.dcourts.gov.in/',
});

export const INVALID_UNOFFICIAL_URL = 'https://bit.ly/fake-mediation-desk';
export const INVALID_PROTOCOL_URL = 'ftp://mediation.example.org/centre';
export const PII_LEAK_TEXT = 'Contact petitioner on 9876543210 or Aadhaar 1234 5678 9012';
