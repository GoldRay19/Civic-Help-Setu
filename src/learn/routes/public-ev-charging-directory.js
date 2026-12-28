export default [{
  path: 'public-ev-charging-directory',
  title: 'Public EV Charging Reliability Directory',
  summary: 'Compare connector, power, access and payment details while keeping community observations separate from operator availability.',
  load: () => import('../../features/nsoc26-1102-ev-charging-directory/PublicEvChargingDirectory.jsx'),
}];
