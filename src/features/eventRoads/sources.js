const review = {
  version: 1,
  checked: '2026-12-27T06:13:00Z',
  status: 'verified',
  reviewer: 'Archive editor',
  emergency:
    'The notice allowed ambulances and fire vehicles to pass unobstructed. It prohibited stopping and parking on event and diversion routes.',
  endCondition: 'Until the race ended. No exact reopening time published.',
};
export default [
  {
    id: 'goa-games-triathlon-2023',
    scope: 'northGoa',
    title: 'National Games triathlon · Miramar–Caranzalem',
    versions: [
      {
        ...review,
        url: 'https://dip.goa.gov.in/road-closure-for-triathlon-event/',
        published: '2023-11-03',
        effective: '2023-11-04',
        lastDay: '2023-11-07',
        start: '04:00',
        road: 'Dr Jack Sequeira Road',
        from: 'Miramar Circle',
        to: 'Aivao Junction',
        via: ['Tonca', 'Adarsh Circle', 'Old Caranzalem Road'],
        restriction:
          'Both lanes were listed for closure. The notice also described a car lane for residents between Peace Heaven School junction and Aivao Junction.',
        direction: 'From Panaji towards Dona Paula or Caranzalem via DBB Marg',
        note: 'The diagram covers one direction. Check the original for the separate diversion from NIO Junction.',
      },
    ],
  },
  {
    id: 'goa-1093-2023',
    scope: 'goaPolice',
    title: 'IRONMAN 70.3 India · Ribandar causeway',
    versions: [
      {
        ...review,
        url: 'https://www.goa.gov.in/wp-content/uploads/2023/10/TRAFFIC-DIVERSION.pdf',
        published: '2023-10-06',
        effective: '2023-10-08',
        lastDay: '2023-10-08',
        start: '15:00',
        road: 'Ribandar causeway',
        from: 'Ribandar Patto',
        to: 'Divja Circle',
        via: [
          'Chimbel Junction',
          'Merces Junction',
          'Atal Setu · Panaji down ramp',
        ],
        restriction:
          'The notice closed this section to vehicles. The diversion shown applies to traffic approaching Panaji from the Old Goa–Ribandar side.',
        direction: 'Towards Panaji from Old Goa–Ribandar',
        note: 'Reference DI/NB/PN/SF/GD/2023/1093. The separate 7 October event had different restrictions.',
      },
    ],
  },
];
