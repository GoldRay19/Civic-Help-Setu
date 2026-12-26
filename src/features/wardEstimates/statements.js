// Published values are in thousands of rupees. A dash stays null.
const directory = '/irj/go/km/docs/documents/MCGM%20Department%20List/Chief%20Accountant%20%28Finance%29/Public%20Disclosure%20Law/';
const www = 'https://www.mcgm.gov.in' + directory;
const portal = 'https://portal.mcgm.gov.in' + directory;

function source(asOf, column, url, review) {
  return {
    asOf, column, url, review, version: 1, scope: 'mcgm-me', unit: 'INR thousands',
    checked: '2026-12-26T05:29:41Z', status: 'verified',
  };
}

const march13 = source('2013-03-31', 'revised',
  www + 'public%20disclosure%20law%20%28Mechanical%20and%20Electrical%29Projects%20and%20Construction.pdf#page=7',
  'G/N refers to G/North. A dash appears under actual expenditure.');
const december13 = source('2013-12-31', 'budget', www + 'P.%20Disclosure%2031.12.13.pdf#page=8',
  'The budget column is the annual estimate. The work order value is a separate commitment.');
const march14 = source('2014-03-31', 'revised', portal + 'P.%20Disclosure%2031.03.14.pdf#page=7',
  'Use the revised estimate column. The G/North row reports zero expenditure explicitly.');
const december14 = source('2014-12-31', 'budget', portal + '06021501_P.%20Disclosure%2031.12.2014.pdf',
  'Interim December statement. No year-end expenditure or revised figure verified here.');

const line = (statement, gl, estimate, spent, centre = '1000340000') =>
  ({ ...statement, gl, estimate, spent, centre });

export const statements = [
  line(march13, '503400348', 617, null),
  line(december13, '503400348', 1872, null),
  line(march14, '503400348', 1746, 0),
  line(december14, '503400348', 10, 0),
  line(december13, '503400654', 400, null, '4130340000'),
  line(march14, '503400654', 100, null),
  line(december14, '503400654', 300, 0),
];
