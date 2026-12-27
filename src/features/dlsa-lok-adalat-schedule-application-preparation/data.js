export const FEATURE = {
  "slug": "dlsa-lok-adalat-schedule-application-preparation",
  "title": "District Legal Services Authority Lok Adalat Schedule and Application Preparation Guide",
  "summary": "A district-aware workspace for checking published Lok Adalat schedules, preparing documents and finding the competent legal services authority.",
  "warning": "This is general procedural information, not legal advice or a prediction that a dispute will be accepted or settled. Confirm eligibility, schedule, venue and procedure with the relevant DLSA/TLSC or qualified legal professional. Do not store confidential case files or sensitive identity details.",
  "groups": [
    "District authority and venue",
    "Published schedule and eligibility",
    "Dispute and document preparation",
    "Application and attendance preparation",
    "Legal limits and source review"
  ],
  "tasks": [
    {
      "id": "check-1",
      "group": "District authority and venue",
      "label": "Identify the competent authority, service owner and jurisdiction for district DLSA, Taluk Legal Services Committee and venue jurisdiction.",
      "required": true
    },
    {
      "id": "check-2",
      "group": "District authority and venue",
      "label": "Locate the current official portal, form, schedule or notice covering district DLSA, Taluk Legal Services Committee and venue jurisdiction; note its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-3",
      "group": "District authority and venue",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for district DLSA, Taluk Legal Services Committee and venue jurisdiction; separate mandatory rules from general advice.",
      "required": true
    },
    {
      "id": "check-4",
      "group": "District authority and venue",
      "label": "Record the official source title, HTTPS URL and last-verified date for district DLSA, Taluk Legal Services Committee and venue jurisdiction; mark missing or conflicting details unverified.",
      "required": true
    },
    {
      "id": "check-5",
      "group": "Published schedule and eligibility",
      "label": "Identify the competent authority, service owner and jurisdiction for published Lok Adalat date, session, notice and schedule updates.",
      "required": true
    },
    {
      "id": "check-6",
      "group": "Published schedule and eligibility",
      "label": "Locate the current official portal, form, schedule or notice covering published Lok Adalat date, session, notice and schedule updates; note its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-7",
      "group": "Published schedule and eligibility",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for published Lok Adalat date, session, notice and schedule updates; separate mandatory rules from general advice.",
      "required": true
    },
    {
      "id": "check-8",
      "group": "Published schedule and eligibility",
      "label": "Record the official source title, HTTPS URL and last-verified date for published Lok Adalat date, session, notice and schedule updates; mark missing or conflicting details unverified.",
      "required": true
    },
    {
      "id": "check-9",
      "group": "Dispute and document preparation",
      "label": "Identify the competent authority, service owner and jurisdiction for dispute category eligibility, consent requirements and settlement scope.",
      "required": true
    },
    {
      "id": "check-10",
      "group": "Dispute and document preparation",
      "label": "Locate the current official portal, form, schedule or notice covering dispute category eligibility, consent requirements and settlement scope; note its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-11",
      "group": "Dispute and document preparation",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for dispute category eligibility, consent requirements and settlement scope; separate mandatory rules from general advice.",
      "required": true
    },
    {
      "id": "check-12",
      "group": "Dispute and document preparation",
      "label": "Record the official source title, HTTPS URL and last-verified date for dispute category eligibility, consent requirements and settlement scope; mark missing or conflicting details unverified.",
      "required": true
    },
    {
      "id": "check-13",
      "group": "Application and attendance preparation",
      "label": "Identify the competent authority, service owner and jurisdiction for case references, notices, identity proof and supporting document inventory.",
      "required": true
    },
    {
      "id": "check-14",
      "group": "Application and attendance preparation",
      "label": "Locate the current official portal, form, schedule or notice covering case references, notices, identity proof and supporting document inventory; note its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-15",
      "group": "Application and attendance preparation",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for case references, notices, identity proof and supporting document inventory; separate mandatory rules from general advice.",
      "required": true
    },
    {
      "id": "check-16",
      "group": "Application and attendance preparation",
      "label": "Record the official source title, HTTPS URL and last-verified date for case references, notices, identity proof and supporting document inventory; mark missing or conflicting details unverified.",
      "required": true
    },
    {
      "id": "check-17",
      "group": "Legal limits and source review",
      "label": "Identify the competent authority, service owner and jurisdiction for official application or referral channel, attendance instructions and post-session follow-up.",
      "required": true
    },
    {
      "id": "check-18",
      "group": "Legal limits and source review",
      "label": "Locate the current official portal, form, schedule or notice covering official application or referral channel, attendance instructions and post-session follow-up; note its publication and effective dates.",
      "required": true
    },
    {
      "id": "check-19",
      "group": "Legal limits and source review",
      "label": "Check the applicable eligibility, document, deadline or facility-specific requirements for official application or referral channel, attendance instructions and post-session follow-up; separate mandatory rules from general advice.",
      "required": false
    },
    {
      "id": "check-20",
      "group": "Legal limits and source review",
      "label": "Record the official source title, HTTPS URL and last-verified date for official application or referral channel, attendance instructions and post-session follow-up; mark missing or conflicting details unverified.",
      "required": false
    }
  ],
  "sourceTypes": [
    "NALSA or State Legal Services Authority portal",
    "District Legal Services Authority notice",
    "Official Lok Adalat schedule",
    "Court or tribunal notice",
    "Written authority clarification"
  ]
};
export const EMPTY_SOURCE = {authority:'',jurisdiction:'',title:'',url:'',publishedAt:'',verifiedAt:'',section:'',status:'unverified'};
