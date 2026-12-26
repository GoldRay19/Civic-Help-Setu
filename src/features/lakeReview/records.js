const base =
  'https://www.greentribunal.gov.in/sites/default/files/news_updates/';
const checked = '2026-12-26T13:48:54Z';
export const sources = {
  tender: {
    title: 'Karnataka Urban Development affidavit · tender progress',
    date: '2020-05-14',
    checked,
    url:
      base +
      'AFFIDAVIT%20DT.%2014.05.2020%20BY%20URBAN%20DEVELOPMENT%20IN%20OA%20NO.%20125%20of%202017%20%28COURT%20ON%20ITS%20OWN%20MOTION%20VS%20STATE%20OF%20KARNATAKA%29.pdf',
  },
  progress: {
    title: 'Joint Committee · OA 111/2020 · pp. 34–35 and Table 1',
    date: '2021-06-02',
    checked,
    url:
      base +
      'Progress%20Report%20of%20the%20Joint%20Committee%20in%20OA%20No%20111%20of%202020%28SZ%29.pdf',
  },
  grievance: {
    title: 'Government of Karnataka · Janaspandana grievances',
    date: null,
    checked,
    url: 'https://ipgrs.karnataka.gov.in/',
  },
};
function sample(point, ph, conductivity) {
  return {
    point,
    start: '2020-09-09',
    end: '2020-09-10',
    lab: null,
    source: 'progress',
    values: { ph, conductivity },
  };
}
function lake(name, contractor, inlets, points, documents = []) {
  return {
    id: name.toLowerCase(),
    name,
    authority: 'Bangalore Development Authority',
    jurisdiction: 'Bengaluru, Karnataka',
    basin: 'Thenpennai',
    reference: 'OA 125/2017',
    source: 'progress',
    phases: [
      {
        date: '2020-05-14',
        title: 'Tender update',
        detail:
          'The affidavit reports opened bids for desilting (removing built-up sediment).',
        source: 'tender',
      },
      {
        date: '2020-11-23',
        title: 'Work order reported',
        detail: 'Desilting assigned to ' + contractor + '.',
        source: 'progress',
      },
      {
        date: '2020-12-04',
        title: 'Work started',
        detail: 'The contractor began desilting after site preparation.',
        source: 'progress',
      },
      {
        date: '2021-06-02',
        title: 'Plan summary',
        detail:
          'The detailed project report included wetland work at ' +
          inlets +
          '.',
        source: 'progress',
      },
    ],
    points,
    periods: ['2020-09', '2020-10'],
    documents,
  };
}
export const archive = {
  sources,
  lakes: [
    lake('Bellandur', 'RMN Infrastructure', 'three main inlets', [
      sample('Bellandur diversion channel', 6.89, 758),
      sample('Y junction inlet', 6.87, 762),
    ]),
    lake(
      'Varthur',
      'Star Infratech',
      'the main inlet',
      [sample('Varthur diversion channel', 7.04, 706)],
      [
        {
          kind: 'Response',
          version: 1,
          date: '2020-05-14',
          source: 'tender',
          detail:
            'Related pipeline works — the affidavit records local objections to a road alignment and a joint inspection on 24 January 2017. Officials described a route along the lake edge. The committee questioned the approvals. This is a historical response, not a public consultation invitation or approval of the restoration plan.',
        },
      ],
    ),
  ],
};
