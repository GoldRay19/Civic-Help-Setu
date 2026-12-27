const check = {
  version: 1,
  checked: '2026-12-27T11:16:00Z',
  published: null,
  effective: null,
  status: 'verified',
  reviewer: 'Directory editorial review',
};
export default [
  {
    id: 'mcd-missed',
    scope: 'missed',
    versions: [
      {
        ...check,
        authority: 'Municipal Corporation of Delhi (MCD)',
        title: 'Street Vendor citizen portal',
        url: 'https://mcdonline.nic.in/stvendor/web/citizen/info',
        summary:
          'MCD describes this service as a route for vendors left out of a survey.',
        note: 'If your record exists but contains an error, ask the local committee about corrections. Confirm the survey round before using the portal.',
      },
    ],
  },
  {
    id: 'delhi-scheme-2019',
    scope: 'scheme',
    versions: [
      {
        ...check,
        authority: 'Government of the National Capital Territory of Delhi',
        title: 'Delhi Street Vendors Scheme 2019 · clauses 1.1.17 and 3.3.3',
        published: '2019-10-04',
        effective: '2019-10-04',
        url: 'https://mcdonline.nic.in/stvendor/web/citizen/common/documents/stvscheme#page=27',
        summary:
          'The scheme describes written information about hearings for corrections and objections. For oversubscribed spaces it describes seniority and reservations, with a draw if demand still exceeds available places.',
        note: 'Check for amendments and the current local invitation. The publication date is not a filing deadline.',
      },
    ],
  },
  {
    id: 'ndmc-survey',
    scope: 'survey',
    versions: [
      {
        ...check,
        authority: 'New Delhi Municipal Council (NDMC)',
        title: 'Street Vendor Survey · published lists',
        url: 'https://ndmc.gov.in/svs.aspx',
        summary:
          'The council indexes survey outcomes under eligible and not eligible vendors.',
        note: 'Compare your own entry privately. Confirm the date and whether a revised list exists. A survey category does not establish a stall number.',
      },
    ],
  },
  {
    id: 'ndmc-tvc-2020',
    scope: 'minutes',
    versions: [
      {
        ...check,
        authority: 'New Delhi Municipal Council · Town Vending Committee',
        title: 'Committee minutes · 8 July 2020',
        url: 'https://www.ndmc.gov.in/departments/Departments/Enforcement/others/minutes-of-tvc-meeting-08.07.2020.pdf#page=2',
        summary:
          'The committee discussed the earlier survey begun in September 2018 and concerns about its validity before notification of the scheme.',
        note: 'Historical meeting record only. Ask for the latest decision covering your zone and survey year.',
      },
    ],
  },
  {
    id: 'ndmc-draw-2014',
    scope: 'draw',
    versions: [
      {
        ...check,
        authority: 'New Delhi Municipal Council',
        title: 'Council records · 27 August 2014, page 109',
        url: 'https://www.ndmc.gov.in/council/Resolutions%202007/year%20wise/2014/27_08_2014%20final.pdf#page=109',
        summary:
          'The historical record distinguishes lists for which a draw had taken place from lists awaiting a draw for identified sites.',
        note: 'Historical example. Request the latest final list and individual order from the issuing office. No live allotment list is confirmed here.',
      },
    ],
  },
];
