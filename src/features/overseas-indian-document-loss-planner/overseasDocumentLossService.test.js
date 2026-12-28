import { describe, expect, it } from 'vitest';
import {
  buildAuthorityInquiryDraft,
  buildDocumentLossJourney,
  DOCUMENT_COUNTRIES,
  DOCUMENT_OFFICIAL_SOURCES,
  getDocumentCountry,
  getDocumentErrorStates,
  getDocumentEvidenceChecklist,
  getDocumentPrivacyNotice,
  getDocumentSourceFreshness,
  getDocumentSources,
  getDocumentUrgencyNotice,
  getJurisdictionState,
  LOSS_SITUATIONS,
  LOST_DOCUMENT_TYPES,
} from './overseasDocumentLossService';

describe('country, document and source routing', () => {
  it('covers the UK, US, Canada, Singapore and an unlisted-country fallback', () => {
    expect(DOCUMENT_COUNTRIES.map((item) => item.id)).toEqual(['uk', 'us', 'canada', 'singapore', 'other']);
    expect(getDocumentCountry('uk').label).toBe('United Kingdom');
    expect(getDocumentCountry('unknown')).toBeNull();
  });

  it('filters official sources by destination country and document type', () => {
    expect(getDocumentSources('uk', 'foreign-visa').map((item) => item.id)).toContain('uk-evisa');
    expect(getDocumentSources('us', 'foreign-visa').map((item) => item.id)).toContain('us-lost-visa');
    expect(getDocumentSources('canada', 'residence-permit').map((item) => item.id)).toContain('canada-prtd');
    expect(getDocumentSources('singapore', 'residence-permit').map((item) => item.id)).toContain('singapore-ica');
  });

  it('shows only general Indian Mission sources for an unlisted country', () => {
    const sources = getDocumentSources('other', 'indian-passport');
    expect(sources.map((item) => item.id)).toContain('mea-missions');
    expect(sources.every((item) => item.countryId === 'all')).toBe(true);
    expect(getJurisdictionState('other', 'indian-passport').state).toBe('unsupported');
  });

  it('marks missing destination guidance as partial rather than inventing local rules', () => {
    expect(getJurisdictionState('uk', 'indian-passport').state).toBe('partial');
    expect(getJurisdictionState('uk', 'foreign-visa').state).toBe('matched');
  });

  it('keeps version, effective date, reviewer role and official links on sources', () => {
    for (const source of DOCUMENT_OFFICIAL_SOURCES) {
      expect(source.url.startsWith('https://')).toBe(true);
      expect(source.effectiveFrom).toBeTruthy();
      expect(source.version).toBeTruthy();
      expect(source.reviewerRole).toBeTruthy();
      expect(source.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('calculates source freshness and flags outdated references', () => {
    const source = DOCUMENT_OFFICIAL_SOURCES[0];
    expect(getDocumentSourceFreshness(source, '2026-12-28').state).toBe('recent');
    expect(getDocumentSourceFreshness(source, '2027-04-01').state).toBe('review-soon');
    expect(getDocumentSourceFreshness(source, '2028-01-01').state).toBe('outdated');
    expect(getDocumentSourceFreshness({}).state).toBe('unverified');
  });
});

describe('lost document action planning', () => {
  it('generates a priority passport-loss plan with Mission and police steps', () => {
    const result = buildDocumentLossJourney({
      countryId: 'uk',
      documentType: 'indian-passport',
      situation: 'lost',
    });
    expect(result.ok).toBe(true);
    expect(result.journey.urgency).toBe('priority-contact');
    expect(result.journey.steps.join(' ')).toContain('Emergency Certificate');
    expect(result.journey.steps.join(' ')).toContain('local police');
  });

  it('generates a destination immigration route for lost foreign residence permits', () => {
    const result = buildDocumentLossJourney({
      countryId: 'canada',
      documentType: 'residence-permit',
      situation: 'stolen',
    });
    expect(result.ok).toBe(true);
    expect(result.journey.steps.join(' ')).toContain('destination immigration authority');
    expect(result.journey.urgency).toBe('priority-contact');
  });

  it('requires a listed country, document type and loss situation', () => {
    expect(buildDocumentLossJourney({}).ok).toBe(false);
    expect(buildDocumentLossJourney({ countryId: 'uk', documentType: 'unknown', situation: 'lost' }).ok).toBe(false);
    expect(buildDocumentLossJourney({ countryId: 'uk', documentType: 'indian-passport', situation: 'unknown' }).ok).toBe(false);
  });

  it('provides document-type-specific evidence lists', () => {
    expect(getDocumentEvidenceChecklist('indian-passport').join(' ')).toContain('Emergency Certificate');
    expect(getDocumentEvidenceChecklist('residence-permit').join(' ')).toContain('Residence status account');
    expect(getDocumentEvidenceChecklist('oci-card').join(' ')).toContain('OCI');
  });

  it('distinguishes urgent stolen / confiscated and routine replacement guidance', () => {
    expect(getDocumentUrgencyNotice('stolen', 'foreign-visa')).toContain('Priority');
    expect(getDocumentUrgencyNotice('lost', 'indian-passport')).toContain('nearest Indian Mission');
    expect(getDocumentUrgencyNotice('lost', 'local-id')).toContain('Routine');
  });

  it('prepares an inquiry draft without transmitting it', () => {
    const result = buildAuthorityInquiryDraft({
      countryId: 'us',
      documentType: 'indian-passport',
      question: 'Please confirm the appointment and current lost passport checklist.',
    });
    expect(result.ok).toBe(true);
    expect(result.draft).toContain('United States');
    expect(result.draft).toContain('lost Indian passport');
  });

  it('rejects empty and identifying inquiry questions', () => {
    expect(buildAuthorityInquiryDraft({ countryId: 'us', question: '' }).ok).toBe(false);
    expect(buildAuthorityInquiryDraft({ countryId: 'us', question: 'Document number 123456789' }).ok).toBe(false);
  });
});

describe('privacy, error states and loss situations', () => {
  it('provides offline, unsupported, conflict and stale source explanations', () => {
    const states = getDocumentErrorStates();
    expect(states.offline).toContain('offline');
    expect(states.unsupported).toContain('not covered');
    expect(states.conflict).toContain('different parts');
    expect(states.stale).toContain('old');
  });

  it('warns against entering passport, visa and OTP details', () => {
    expect(getDocumentPrivacyNotice()).toContain('passport numbers');
    expect(getDocumentPrivacyNotice()).toContain('OTPs');
    expect(getDocumentPrivacyNotice()).toContain('does not upload');
  });

  it('covers lost, stolen, damaged, confiscated and unknown situations', () => {
    expect(LOSS_SITUATIONS.map((item) => item.id)).toEqual(['lost', 'stolen', 'damaged', 'confiscated', 'unknown']);
    expect(LOST_DOCUMENT_TYPES.map((item) => item.id)).toContain('oci-card');
  });
});
