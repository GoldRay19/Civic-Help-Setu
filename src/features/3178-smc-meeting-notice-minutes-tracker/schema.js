/**
 * School Management Committee Meeting Notice, Minutes and Parent Participation Tracker
 * Schema definitions, validators, and status transition models
 * Feature #3178 - NSOC26 Level 3
 */

import {
  isNonEmptyString,
  isValidIsoDate,
  validDate,
  SMC_CATALOG_VERSION,
  SMC_SCHEMA_VERSION,
} from './catalog.js';

/**
 * Domain entity: SMC Meeting Notice
 * Represents an official SMC meeting notice with all provenance metadata.
 */
export class SMCMeetingNotice {
  constructor({
    id,
    title,
    authorityName,
    jurisdiction,
    source,
    verificationStatus,
    effectiveDate,
    publicationDate,
    expiryDate,
    lastVerifiedDate,
    supportedIssueTypes,
    officialRequirement,
    explanatoryTip,
    maintainerNote,
    limitationNotice,
  } = {}) {
    // Validate and set id
    if (isNonEmptyString(id)) this.id = id;
    else throw new Error('SMCMeetingNotice: id is required and must be a non-empty string');

    // Validate and set title
    if (isNonEmptyString(title)) this.title = title;
    else throw new Error('SMCMeetingNotice: title is required and must be a non-empty string');

    // Validate and set authorityName
    if (isNonEmptyString(authorityName)) this.authorityName = authorityName;
    else throw new Error('SMCMeetingNotice: authorityName is required and must be a non-empty string');

    // Validate and set jurisdiction
    if (jurisdiction && isNonEmptyString(jurisdiction.scope)) this.jurisdiction = { scope: jurisdiction.scope };
    else if (jurisdiction) throw new Error('SMCMeetingNotice: jurisdiction.scope must be a non-empty string');
    else this.jurisdiction = { scope: 'central' }; // default

    // Validate and set source
    if (source && typeof source === 'object') {
      this.source = { ...source };
      // Ensure url is valid https://
      if (this.source.url && !this.source.url.startsWith('https://')) {
        throw new Error('SMCMeetingNotice: source.url must start with https://');
      }
    } else if (source) {
      throw new Error('SMCMeetingNotice: source must be an object or null');
    } else {
      this.source = { url: '', title: '', issuingAuthority: '', jurisdiction: '' };
    }

    // Validate and set verificationStatus
    if (verificationStatus) {
      const validStatuses = ['verified', 'partial', 'unverified', 'conflicting', 'expired', 'missing'];
      if (!validStatuses.includes(verificationStatus)) {
        throw new Error(`SMCMeetingNotice: verificationStatus must be one of: ${validStatuses.join(', ')}`);
      }
    }
    this.verificationStatus = verificationStatus || 'partial';

    // Validate and set dates
    if (effectiveDate && isValidIsoDate(effectiveDate)) this.effectiveDate = effectiveDate;
    else if (effectiveDate) throw new Error('SMCMeetingNotice: effectiveDate must be YYYY-MM-DD');

    if (publicationDate && isValidIsoDate(publicationDate)) this.publicationDate = publicationDate;
    else if (publicationDate) throw new Error('SMCMeetingNotice: publicationDate must be YYYY-MM-DD');

    if (expiryDate && isValidIsoDate(expiryDate)) this.expiryDate = expiryDate;
    else if (expiryDate) throw new Error('SMCMeetingNotice: expiryDate must be YYYY-MM-DD');

    if (lastVerifiedDate && isValidIsoDate(lastVerifiedDate)) this.lastVerifiedDate = lastVerifiedDate;
    else if (lastVerifiedDate) throw new Error('SMCMeetingNotice: lastVerifiedDate must be YYYY-MM-DD');

    // Supported issue types
    if (supportedIssueTypes && Array.isArray(supportedIssueTypes)) {
      this.supportedIssueTypes = supportedIssueTypes.filter(
        (t) => typeof t === 'string' && t.trim().length > 0,
      );
    } else {
      this.supportedIssueTypes = [];
    }

    // Official requirement
    if (officialRequirement && isNonEmptyString(officialRequirement)) this.officialRequirement = officialRequirement;
    else this.officialRequirement = '';

    // Explanatory tip
    if (explanatoryTip && isNonEmptyString(explanatoryTip)) this.explanatoryTip = explanatoryTip;
    else this.explanatoryTip = '';

    // Maintainer note
    if (maintainerNote && isNonEmptyString(maintainerNote)) this.maintainerNote = maintainerNote;
    else this.maintainerNote = '';

    // Limitation notice
    if (limitationNotice && isNonEmptyString(limitationNotice)) this.limitationNotice = limitationNotice;
    else this.limitationNotice = '';
  }

  /**
   * Get the display status with freshness information
   * @param {string} [today] - Today's date in YYYY-MM-DD format (defaults to now)
   * @returns {Object} Status information
   */
  getStatus(today = new Date().toISOString().slice(0, 10)) {
    const daysSinceVerified = this.lastVerifiedDate
      ? Math.floor((new Date(today).getTime() - new Date(this.lastVerifiedDate).getTime()) / (86400000))
      : null;

    const daysSincePublished = this.publicationDate
      ? Math.floor((new Date(today).getTime() - new Date(this.publicationDate).getTime()) / (86400000))
      : null;

    const daysSinceEffective = this.effectiveDate
      ? Math.floor((new Date(today).getTime() - new Date(this.effectiveDate).getTime()) / (86400000))
      : null;

    // Determine status based on verification and freshness
    if (this.verificationStatus === 'unverified') {
      return {
        status: 'unverified',
        daysSinceLastVerified: daysSinceVerified,
        daysSincePublished,
        daysSinceEffective,
        tags: ['unverified', ...(daysSinceVerified > 365 ? ['stale'] : [])],
      };
    }

    if (this.verificationStatus === 'conflicting') {
      return {
        status: 'conflicting',
        daysSinceLastVerified: daysSinceVerified,
        tags: ['conflicting'],
      };
    }

    if (this.verificationStatus === 'expired') {
      return {
        status: 'expired',
        daysSinceLastVerified: daysSinceVerified,
        tags: ['expired'],
      };
    }

    if (this.verificationStatus === 'missing') {
      return {
        status: 'missing',
        daysSinceLastVerified: daysSinceVerified,
        tags: ['missing'],
      };
    }

    // verified or partial — check staleness
    const isStale = daysSinceVerified !== null && daysSinceVerified > 365;
    const isOldPublished = daysSincePublished !== null && daysSincePublished > 180;

    return {
      status: 'verified',
      daysSinceLastVerified: daysSinceVerified,
      daysSincePublished,
      daysSinceEffective,
      isStale,
      isOldPublished,
      tags: isStale ? ['stale'] : [],
    };
  }

  /**
   * Check if the source is effectively accessible (not expired, not too stale)
   * @param {string} [today] - Today's date in YYYY-MM-DD format
   * @returns {boolean} true if accessible
   */
  isAccessible(today = new Date().toISOString().slice(0, 10)) {
    const status = this.getStatus(today);

    // Unverified, conflicting, expired, or missing are not effectively accessible
    if (status.status !== 'verified') return false;

    // If stale (over 365 days since last verification), consider inaccessible
    if (status.isStale) return false;

    // If old publication (over 180 days) without recent verification, consider inaccessible
    if (status.isOldPublished && !status.daysSinceLastVerified) return false;

    return true;
  }

  /**
   * Get a summary for display/label
   * @returns {Object} Display summary
   */
  getSummary() {
    return {
      id: this.id,
      title: this.title,
      status: this.getStatus().status,
      jurisdiction: this.jurisdiction?.scope || 'central',
      verificationStatus: this.verificationStatus,
      lastVerified: this.lastVerifiedDate || 'date unavailable',
      published: this.publicationDate || 'date unavailable',
      effective: this.effectiveDate || 'date unavailable',
      supportedIssueTypes: this.supportedIssueTypes,
    };
  }

  /**
   * Serialize to a plain object (for storage/transmission)
   * @returns {Object} Plain object representation
   */
  toJSON() {
    return {
      id: this.id,
      title: this.title,
      authorityName: this.authorName,
      jurisdiction: this.jurisdiction,
      source: this.source,
      verificationStatus: this.verificationStatus,
      effectiveDate: this.effectiveDate,
      publicationDate: this.publicationDate,
      expiryDate: this.expiryDate,
      lastVerifiedDate: this.lastVerifiedDate,
      supportedIssueTypes: this.supportedIssueTypes,
      officialRequirement: this.officialRequirement,
      explanatoryTip: this.explanatoryTip,
      maintainerNote: this.maintainerNote,
      limitationNotice: this.limitationNotice,
    };
  }

  /**
   * Create an SMCMeetingNotice from a plain object / catalog record
   * @param {Object} plain - Plain object from catalog or storage
   * @returns {SMCMeetingNotice} New instance
   */
  static fromPlain(plain) {
    const {
      id,
      title,
      authorityName,
      jurisdiction,
      source,
      verificationStatus,
      effectiveDate,
      publicationDate,
      expiryDate,
      lastVerifiedDate,
      supportedIssueTypes,
      officialRequirement,
      explanatoryTip,
      maintainerNote,
      limitationNotice,
    } = plain || {};

    return new SMCMeetingNotice({
      id,
      title,
      authorityName,
      jurisdiction,
      source,
      verificationStatus,
      effectiveDate,
      publicationDate,
      expiryDate,
      lastVerifiedDate,
      supportedIssueTypes,
      officialRequirement,
      explanatoryTip,
      maintainerNote,
      limitationNotice,
    });
  }
}

/**
 * Domain entity: SMC Meeting Minutes
 * Represents officially published SMC meeting minutes, separate from community notes.
 */
export class SMCMeetingMinutes {
  constructor({
    id,
    title,
    schoolId,
    meetingDate,
    attendance, // Array of { role: string, present: boolean } — names redacted/PII-free
    agendaItems, // Array of { id, title, description, outcome }
    resolutions, // Array of { id, text, authorityNotified, date }
    nextMeetingDate,
    documentUrl, // Official URL
    verificationStatus,
    publishedDate,
    effectiveDate,
    lastVerifiedDate,
    issuedBy, // e.g., 'SMC Convener', 'School Headmaster'
    jurisdiction,
  } = {}) {
    // Validate and set id
    if (isNonEmptyString(id)) this.id = id;
    else throw new Error('SMCMeetingMinutes: id is required and must be a non-empty string');

    // Validate and set title
    if (isNonEmptyString(title)) this.title = title;
    else throw new Error('SMCMeetingMinutes: title is required and must be a non-empty string');

    // Validate and set schoolId
    if (isNonEmptyString(schoolId)) this.schoolId = schoolId;
    else throw new Error('SMCMeetingMinutes: schoolId is required and must be a non-empty string');

    // Validate and set meetingDate
    if (meetingDate && isValidIsoDate(meetingDate)) this.meetingDate = meetingDate;
    else if (meetingDate) throw new Error('SMCMeetingMinutes: meetingDate must be YYYY-MM-DD');
    else this.meetingDate = null;

    // Validate and set attendance — must be PII-free (initials only, no full names)
    if (attendance && Array.isArray(attendance)) {
      this.attendance = attendance.map((a) => {
        if (a && typeof a === 'object') {
          // Ensure no full names — only allow initials or [REDACTED]
          return {
            role: a.role && isNonEmptyString(a.role) ? a.role : 'unknown',
            present: a.present !== undefined ? !!a.present : false,
          };
        }
        return { role: 'unknown', present: false };
      });
    } else {
      this.attendance = [];
    }

    // Validate and set agendaItems
    if (agendaItems && Array.isArray(agendaItems)) {
      this.agendaItems = agendaItems.map((ai) => {
        if (ai && typeof ai === 'object') {
          return {
            id: ai.id && isNonEmptyString(ai.id) ? ai.id : null,
            title: ai.title && isNonEmptyString(ai.title) ? ai.title : '',
            description: ai.description && isNonEmptyString(ai.description) ? ai.description : '',
            outcome: ai.outcome && isNonEmptyString(ai.outcome) ? ai.outcome : '',
          };
        }
        return { id: null, title: '', description: '', outcome: '' };
      }).filter((ai) => ai.title !== '');
    } else {
      this.agendaItems = [];
    }

    // Validate and set resolutions
    if (resolutions && Array.isArray(resolutions)) {
      this.resolutions = resolutions.map((r) => {
        if (r && typeof r === 'object') {
          return {
            id: r.id && isNonEmptyString(r.id) ? r.id : null,
            text: r.text && isNonEmptyString(r.text) ? r.text : '',
            authorityNotified: r.authorityNotified && isNonEmptyString(r.authorityNotified) ? r.authorityNotified : '',
            date: r.date && isValidIsoDate(r.date) ? r.date : null,
          };
        }
        return { id: null, text: '', authorityNotified: '', date: null };
      }).filter((r) => r.text !== '');
    } else {
      this.resolutions = [];
    }

    // Validate and set nextMeetingDate
    if (nextMeetingDate && isValidIsoDate(nextMeetingDate)) this.nextMeetingDate = nextMeetingDate;
    else if (nextMeetingDate) throw new Error('SMCMeetingMinutes: nextMeetingDate must be YYYY-MM-DD');
    else this.nextMeetingDate = null;

    // Validate and set documentUrl
    if (documentUrl && isNonEmptyString(documentUrl)) {
      this.documentUrl = documentUrl;
      if (!this.documentUrl.startsWith('https://')) {
        throw new Error('SMCMeetingMinutes: documentUrl must start with https://');
      }
    } else {
      this.documentUrl = '';
    }

    // Validate and set verificationStatus
    if (verificationStatus) {
      const validStatuses = ['verified', 'partial', 'unverified', 'conflicting', 'expired', 'missing'];
      if (!validStatuses.includes(verificationStatus)) {
        throw new Error(`SMCMeetingMinutes: verificationStatus must be one of: ${validStatuses.join(', ')}`);
      }
    }
    this.verificationStatus = verificationStatus || 'verified';

    // Validate and set publishedDate
    if (publishedDate && isValidIsoDate(publishedDate)) this.publishedDate = publishedDate;
    else if (publishedDate) throw new Error('SMCMeetingMinutes: publishedDate must be YYYY-MM-DD');
    else this.publishedDate = null;

    // Validate and set effectiveDate
    if (effectiveDate && isValidIsoDate(effectiveDate)) this.effectiveDate = effectiveDate;
    else if (effectiveDate) throw new Error('SMCMeetingMinutes: effectiveDate must be YYYY-MM-DD');
    else this.effectiveDate = null;

    // Validate and set lastVerifiedDate
    if (lastVerifiedDate && isValidIsoDate(lastVerifiedDate)) this.lastVerifiedDate = lastVerifiedDate;
    else if (lastVerifiedDate) throw new Error('SMCMeetingMinutes: lastVerifiedDate must be YYYY-MM-DD');
    else this.lastVerifiedDate = null;

    // Validate and set issuedBy
    if (issuedBy && isNonEmptyString(issuedBy)) this.issuedBy = issuedBy;
    else this.issuedBy = 'SMC Convener';

    // Validate and set jurisdiction
    if (jurisdiction && isNonEmptyString(jurisdiction.scope)) this.jurisdiction = { scope: jurisdiction.scope };
    else if (jurisdiction) throw new Error('SMCMeetingMinutes: jurisdiction.scope must be a non-empty string');
    else this.jurisdiction = { scope: 'central' };

    // Validate agendaItems and resolutions have required fields
    // Ensure at least one agenda item or resolution exists
    if (this.agendaItems.length === 0 && this.resolutions.length === 0) {
      // This is a warning, not an error — some minutes may only have attendance
    }
  }

  /**
   * Get the display status with freshness information
   * @param {string} [today] - Today's date in YYYY-MM-DD format
   * @returns {Object} Status information
   */
  getStatus(today = new Date().toISOString().slice(0, 10)) {
    const daysSinceVerified = this.lastVerifiedDate
      ? Math.floor((new Date(today).getTime() - new Date(this.lastVerifiedDate).getTime()) / (86400000))
      : null;

    const daysSincePublished = this.publishedDate
      ? Math.floor((new Date(today).getTime() - new Date(this.publishedDate).getTime()) / (86400000))
      : null;

    const daysSinceEffective = this.effectiveDate
      ? Math.floor((new Date(today).getTime() - new Date(this.effectiveDate).getTime()) / (86400000))
      : null;

    // Determine status
    if (this.verificationStatus === 'unverified') {
      return {
        status: 'unverified',
        daysSinceLastVerified: daysSinceVerified,
        tags: ['unverified', ...(daysSinceVerified > 365 ? ['stale'] : [])],
      };
    }

    if (this.verificationStatus === 'conflicting') {
      return {
        status: 'conflicting',
        daysSinceLastVerified: daysSinceVerified,
        tags: ['conflicting'],
      };
    }

    if (this.verificationStatus === 'expired') {
      return {
        status: 'expired',
        daysSinceLastVerified: daysSinceVerified,
        tags: ['expired'],
      };
    }

    if (this.verificationStatus === 'missing') {
      return {
        status: 'missing',
        daysSinceLastVerified: daysSinceVerified,
        tags: ['missing'],
      };
    }

    // verified — check staleness
    const isStale = daysSinceVerified !== null && daysSinceVerified > 365;
    const isOldPublished = daysSincePublished !== null && daysSincePublished > 180;

    return {
      status: 'verified',
      daysSinceLastVerified: daysSinceVerified,
      daysSincePublished,
      daysSinceEffective,
      isStale,
      isOldPublished,
      tags: isStale ? ['stale'] : [],
    };
  }

  /**
   * Check if the minutes are effectively accessible
   * @param {string} [today] - Today's date in YYYY-MM-DD format
   * @returns {boolean} true if accessible
   */
  isAccessible(today = new Date().toISOString().slice(0, 10)) {
    const status = this.getStatus(today);

    if (status.status !== 'verified') return false;
    if (status.isStale) return false;
    if (status.isOldPublished && !status.daysSinceLastVerified) return false;
    return this.meetingDate !== null; // must have a meeting date
  }

  /**
   * Get a summary for display/label
   * @returns {Object} Display summary
   */
  getSummary() {
    return {
      id: this.id,
      title: this.title,
      schoolId: this.schoolId,
      meetingDate: this.meetingDate || 'not set',
      status: this.getStatus().status,
      verificationStatus: this.verificationStatus,
      publishedDate: this.publishedDate || 'not set',
      lastVerified: this.lastVerifiedDate || 'not set',
      agendaItemsCount: this.agendaItems.length,
      resolutionsCount: this.resolutions.length,
      nextMeetingDate: this.nextMeetingDate || 'not set',
      jurisdiction: this.jurisdiction?.scope || 'central',
    };
  }

  /**
   * Serialize to a plain object
   * @returns {Object} Plain object representation
   */
  toJSON() {
    return {
      id: this.id,
      title: this.title,
      schoolId: this.schoolId,
      meetingDate: this.meetingDate,
      attendance: this.attendance,
      agendaItems: this.agendaItems,
      resolutions: this.resolutions,
      nextMeetingDate: this.nextMeetingDate,
      documentUrl: this.documentUrl,
      verificationStatus: this.verificationStatus,
      publishedDate: this.publishedDate,
      effectiveDate: this.effectiveDate,
      lastVerifiedDate: this.lastVerifiedDate,
      issuedBy: this.issuedBy,
      jurisdiction: this.jurisdiction,
    };
  }

  /**
   * Create SMCMeetingMinutes from a plain object
   * @param {Object} plain - Plain object from catalog or storage
   * @returns {SMCMeetingMinutes} New instance
   */
  static fromPlain(plain) {
    const {
      id,
      title,
      schoolId,
      meetingDate,
      attendance,
      agendaItems,
      resolutions,
      nextMeetingDate,
      documentUrl,
      verificationStatus,
      publishedDate,
      effectiveDate,
      lastVerifiedDate,
      issuedBy,
      jurisdiction,
    } = plain || {};

    return new SMCMeetingMinutes({
      id,
      title,
      schoolId,
      meetingDate,
      attendance,
      agendaItems,
      resolutions,
      nextMeetingDate,
      documentUrl,
      verificationStatus,
      publishedDate,
      effectiveDate,
      lastVerifiedDate,
      issuedBy,
      jurisdiction,
    });
  }
}

/**
 * Domain entity: SMC Parent Participation Record
 * Represents a parent's participation tracking for SMC meetings.
 */
export class SMCParentParticipation {
  constructor({
    id,
    parentId, // Internal tracking ID — no PII
    schoolId,
    meetingIds, // IDs of SMC meetings attended
    agendaItemsRaised, // IDs of agenda items the parent raised
    feedbackProvided, // Text feedback (PII-free)
    preferredContactMethod, // 'school', 'email', 'phone' — but actual contact info never stored
    lastMeetingDate,
    totalMeetings,
    participationRate, // percentage
    verificationStatus,
  } = {}) {
    // Validate and set id
    if (isNonEmptyString(id)) this.id = id;
    else throw new Error('SMCParentParticipation: id is required and must be a non-empty string');

    // Validate and set parentId (internal tracking, no PII)
    if (isNonEmptyString(parentId)) this.parentId = parentId;
    else throw new Error('SMCParentParticipation: parentId is required and must be a non-empty string');

    // Validate and set schoolId
    if (isNonEmptyString(schoolId)) this.schoolId = schoolId;
    else throw new Error('SMCParentParticipation: schoolId is required and must be a non-empty string');

    // Validate and set meetingIds
    this.meetingIds = meetingIds && Array.isArray(meetingIds) ? meetingIds.filter((m) => isNonEmptyString(m)) : [];

    // Validate and set agendaItemsRaised
    this.agendaItemsRaised = agendaItemsRaised && Array.isArray(agendaItemsRaised)
      ? agendaItemsRaised.filter((a) => isNonEmptyString(a))
      : [];

    // Validate and set feedbackProvided (PII-free)
    if (feedbackProvided && isNonEmptyString(feedbackProvided)) {
      this.feedbackProvided = feedbackProvided;
    } else {
      this.feedbackProvided = '';
    }

    // Validate and set preferredContactMethod
    if (preferredContactMethod && typeof preferredContactMethod === 'string') {
      const validMethods = ['school', 'sms', 'whatsApp', 'parent_portal', 'in_person'];
      this.preferredContactMethod = validMethods.includes(preferredContactMethod) ? preferredContactMethod : 'school';
    } else {
      this.preferredContactMethod = 'school';
    }

    // Validate and set lastMeetingDate
    if (lastMeetingDate && isValidIsoDate(lastMeetingDate)) this.lastMeetingDate = lastMeetingDate;
    else if (lastMeetingDate) throw new Error('SMCParentParticipation: lastMeetingDate must be YYYY-MM-DD');
    else this.lastMeetingDate = null;

    // Validate and set totalMeetings
    if (typeof totalMeetings === 'number' && totalMeetings >= 0) this.totalMeetings = totalMeetings;
    else this.totalMeetings = 0;

    // Validate and set participationRate
    if (typeof participationRate === 'number' && participationRate >= 0 && participationRate <= 100) {
      this.participationRate = participationRate;
    } else {
      this.participationRate = 0;
    }

    // Validate and set verificationStatus
    if (verificationStatus) {
      const validStatuses = ['tracked', 'verified', 'partial', 'unverified'];
      if (!validStatuses.includes(verificationStatus)) {
        throw new Error(`SMCParentParticipation: verificationStatus must be one of: ${validStatuses.join(', ')}`);
      }
    }
    this.verificationStatus = verificationStatus || 'tracked';
  }

  /**
   * Get status information
   * @param {string} [today] - Today's date in YYYY-MM-DD format
   * @returns {Object} Status information
   */
  getStatus(today = new Date().toISOString().slice(0, 10)) {
    const daysSinceLast = this.lastMeetingDate
      ? Math.floor((new Date(today).getTime() - new Date(this.lastMeetingDate).getTime()) / (86400000))
      : null;

    return {
      status: this.verificationStatus,
      daysSinceLastMeeting: daysSinceLast,
      totalMeetings: this.totalMeetings,
      participationRate: this.participationRate,
      lastMeetingDate: this.lastMeetingDate || 'not set',
      tags: [],
    };
  }

  /**
   * Check if the parent has participated in recent meetings (within a quarter)
   * @param {string} [today] - Today's date in YYYY-MM-DD format
   * @returns {boolean} true if recent participation
   */
  hasRecentParticipation(today = new Date().toISOString().slice(0, 10)) {
    if (!this.lastMeetingDate) return false;
    const daysSinceLast = new Date(today).getTime() - new Date(this.lastMeetingDate).getTime();
    const quarterDays = 90 * 24 * 60 * 60 * 1000; // 90 days in ms
    return daysSinceLast >= 0 && daysSinceLast <= quarterDays;
  }

  /**
   * Get a summary for display
   * @returns {Object} Display summary
   */
  getSummary() {
    return {
      id: this.id,
      parentId: this.parentId,
      schoolId: this.schoolId,
      totalMeetings: this.totalMeetings,
      participationRate: this.participationRate,
      lastMeetingDate: this.lastMeetingDate || 'not set',
      verificationStatus: this.verificationStatus,
      hasRecentParticipation: this.hasRecentParticipation(),
      agendaItemsRaisedCount: this.agendaItemsRaised.length,
      preferredContactMethod: this.preferredContactMethod,
    };
  }

  /**
   * Serialize to a plain object
   * @returns {Object} Plain object representation
   */
  toJSON() {
    return {
      id: this.id,
      parentId: this.parentId,
      schoolId: this.schoolId,
      meetingIds: this.meetingIds,
      agendaItemsRaised: this.agendaItemsRaised,
      feedbackProvided: this.feedbackProvided,
      preferredContactMethod: this.preferredContactMethod,
      lastMeetingDate: this.lastMeetingDate,
      totalMeetings: this.totalMeetings,
      participationRate: this.participationRate,
      verificationStatus: this.verificationStatus,
    };
  }

  /**
   * Create SMCParentParticipation from a plain object
   * @param {Object} plain - Plain object from catalog or storage
   * @returns {SMCParentParticipation} New instance
   */
  static fromPlain(plain) {
    const {
      id,
      parentId,
      schoolId,
      meetingIds,
      agendaItemsRaised,
      feedbackProvided,
      preferredContactMethod,
      lastMeetingDate,
      totalMeetings,
      participationRate,
      verificationStatus,
    } = plain || {};

    return new SMCParentParticipation({
      id,
      parentId,
      schoolId,
      meetingIds,
      agendaItemsRaised,
      feedbackProvided,
      preferredContactMethod,
      lastMeetingDate,
      totalMeetings,
      participationRate,
      verificationStatus,
    });
  }
}

/**
 * Status transition types for SMC records
 * Defines explicit allowable transitions between states
 */
export const SMC_STATUS_TRANSITIONS = Object.freeze({
  // Meeting notice transitions
  notice: {
    pending: ['published', 'expired', 'removed'],
    published: ['expired', 'updated', 'removed'],
    expired: ['updated', 'removed'],
    removed: [], // terminal
  },
  // Minutes transitions
  minutes: {
    draft: ['published', 'archived', 'deleted'],
    published: ['archived', 'updated', 'recalled'],
    archived: [], // terminal
    updated: ['published', 'archived'],
    deleted: [], // terminal
    recalled: ['published', 'archived'],
  },
  // Participation record transitions
  participation: {
    tracked: ['verified', 'partial', 'unverified'],
    verified: ['tracked', 'partial'],
    partial: ['tracked', 'verified', 'unverified'],
    unverified: ['tracked'],
  },
  // Verification status transitions
  verification: {
    unverified: ['verified', 'conflicting', 'expired'],
    verified: ['partial', 'conflicting', 'expired'],
    partial: ['verified', 'conflicting', 'expired'],
    conflicting: ['verified', 'expired'],
    expired: [], // terminal — requires re-verification
  },
});

/**
 * Validate a status transition is allowable
 * @param {string} from - Current state
 * @param {string} to - Target state
 * @param {string} category - 'notice' | 'minutes' | 'participation' | 'verification'
 * @returns {boolean} true if transition is allowed
 */
export function isValidStatusTransition(from, to, category = 'verification') {
  const transitions = SMC_STATUS_TRANSITIONS[category];
  if (!transitions) return false;
  const allowed = transitions[from];
  return allowed ? allowed.includes(to) : false;
}

/**
 * PII redaction utility for SMC records
 * Ensures no private student or parent contact details enter logs, URLs, or display.
 */
export function redactPII(obj) {
  if (obj === null || obj === undefined) return obj;

  const redacted = { ...obj };

  // Keys that might contain PII — replace values with [REDACTED]
  const piiKeys = [
    'parentName', 'parentFullName', 'studentName', 'childName',
    'aadhaar', 'aadhar', 'pan', 'ifsc', 'bankAccount', 'accountNumber',
    'upiId', 'phone', 'mobile', 'email', 'address',
  ];

  for (const key of Object.keys(redacted)) {
    if (piiKeys.includes(key.toLowerCase())) {
      redacted[key] = '[REDACTED]';
    }
  }

  // If the value is an array of objects, redact recursively
  if (Array.isArray(redacted)) {
    redacted.forEach((item, index) => {
      redacted[index] = redactPII(item);
    });
  } else if (typeof redacted === 'object' && !Array.isArray(redacted)) {
    for (const key of Object.keys(redacted)) {
      if (typeof redacted[key] === 'string' && redacted[key].length > 0) {
        // Check for patterns like phone numbers, emails, Aadhaar (XX XXXX XXXX XXXX)
        const phonePattern = /^\d{10}$/;
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const aadhaarPattern = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;

        if (phonePattern.test(redacted[key]) || emailPattern.test(redacted[key]) || aadhaarPattern.test(redacted[key])) {
          redacted[key] = '[REDACTED]';
        }
      }
    }
  }

  return redacted;
}
