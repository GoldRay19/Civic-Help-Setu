const check = {
  version: 1,
  checked: '2026-12-27T06:36:00Z',
  published: null,
  effective: null,
  status: 'verified',
  reviewer: 'Directory editorial review',
};
export default [
  {
    id: 'delhi-mcd-building',
    scope: 'municipal',
    versions: [
      {
        ...check,
        authority: 'Municipal Corporation of Delhi · Act repository',
        title: 'Delhi Municipal Corporation Act · sections 343 and 344',
        url: 'https://mcdonline.nic.in/portal/downloadFile/dmc-act-1957_0_220720034821721.pdf#page=100',
        summary:
          'Section 343 addresses demolition orders. Section 344 describes the Commissioner’s power to order building work to stop. These are different actions.',
        note: 'Use only for notices citing this law. Confirm the signing office, applicable amendments and response instructions directly with the issuer.',
      },
    ],
  },
  {
    id: 'delhi-dda-o',
    scope: 'plan',
    versions: [
      {
        ...check,
        authority: 'Delhi Development Authority (DDA)',
        title: 'River Yamuna and river front · Zone O plan (2010)',
        url: 'https://dda.gov.in/sites/default/files/Report%20of%20ZDP%20of%20Zone%20O%20Notified%20on%2010Aug10.pdf',
        published: '2010-08-10',
        summary:
          'The plan identifies Zone O as the Yamuna river and river front planning zone. Map I gives planning context. The report also describes earlier public consultations.',
        note: 'Historical planning reference. Ask DDA for the latest notified map and amendments. A zone label alone cannot locate a plot inside a floodplain.',
      },
    ],
  },
  {
    id: 'delhi-ifcd',
    scope: 'division',
    versions: [
      {
        ...check,
        authority: 'Delhi Irrigation and Flood Control Department (I&FC)',
        title: 'Organizational setup · drain and river stretches',
        url: 'https://ifc.delhi.gov.in/ifc/organizational-setup',
        summary:
          'The directory links divisions to stormwater drains and stretches of the Yamuna. Some stretches use bridges and distance markers to describe their endpoints.',
        note: 'Search the official table by drain name and match both endpoints. Confirm the current division before reporting. Do not share staff or resident details.',
      },
    ],
  },
  {
    id: 'delhi-order-2024',
    scope: 'coordination',
    versions: [
      {
        ...check,
        authority: 'Delhi Irrigation and Flood Control Department',
        title: 'Flood Control Order 2024 · historical coordination record',
        url: 'https://ifc.delhi.gov.in/sites/default/files/ifc/universal/flood_control_order_2024_updated.pdf#page=21',
        summary:
          'The 2024 order referred to drains under the respective jurisdictions of municipal corporations, DDA, Public Works Department and New Delhi Municipal Council. It addressed Delhi Jal Board sewer work separately.',
        note: 'Historical assignments only. Ask for the current asset register or handover order. If a drain crosses agencies, request confirmation for each stretch.',
      },
    ],
  },
];
