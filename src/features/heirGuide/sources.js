const review = {
  version: 1,
  checked: '2026-12-27T11:27:00Z',
  published: null,
  effective: null,
  status: 'verified',
  reviewer: 'Directory editorial review',
};
export default [
  {
    id: 'dl-sdm',
    scope: 'office',
    versions: [
      {
        ...review,
        authority: 'Delhi Department of Revenue',
        title: 'Surviving Members Certificate · office and verification',
        url: 'https://revenue.delhi.gov.in/revenue/surviving-members-certificate',
        summary:
          'Contact the Sub-Divisional Magistrate (SDM) covering your residence. The department describes verification through the Tehsildar, a local revenue officer. It lists the death certificate and a reference from the requesting authority if available.',
        note: 'The page also describes an affidavit stating family relationships. Check the form discrepancy below before arranging one.',
      },
    ],
  },
  {
    id: 'dl-forms',
    scope: 'declaration',
    versions: [
      {
        ...review,
        authority: 'Delhi Department of Revenue',
        title: 'Surviving Member · supporting documents',
        url: 'https://revenue.delhi.gov.in/revenue/surviving-member',
        status: 'conflicting',
        summary: 'The document list refers to prescribed self-declarations.',
        note: 'This page describes self-declarations while the other Delhi page mentions an affidavit. Ask the SDM which format and attestation apply to your channel. Do not assume both are required.',
      },
    ],
  },
  {
    id: 'kl-office',
    scope: 'local',
    versions: [
      {
        ...review,
        authority: 'Kerala Department of Land Revenue',
        title: 'Certificates · Legal Heirship Certificate',
        url: 'https://clr.kerala.gov.in/eng/index.php/certificates-2',
        summary:
          'Apply using the prescribed form through the Village Officer or Tahsildar. The Tahsildar, the revenue officer for a taluk (local administrative area), issues the certificate after an enquiry through the Village Officer.',
        note: 'Confirm the responsible village or taluk with the office before filing. Ask whether the receiving department needs this certificate or a different record.',
      },
    ],
  },
  {
    id: 'kl-form',
    scope: 'gazette',
    versions: [
      {
        ...review,
        authority: 'Government of Kerala · Information Technology Department',
        title: 'Kerala Gazette 1858 · Form 6C',
        published: '2010-08-10',
        effective: '2010-08-10',
        url: 'https://edistrict.kerala.gov.in/ApplnForm/EDSRules-G.O.%28P%29No.24-2010-ITD-eDistrict-Notification.pdf#page=20',
        summary:
          'The published certificate format records each relationship to the deceased and refers to local enquiry, supporting records and a Gazette notification.',
        note: 'Historical certificate format. Ask for the current application form and requirements. Do not fill out the certificate template as an application.',
      },
    ],
  },
];
