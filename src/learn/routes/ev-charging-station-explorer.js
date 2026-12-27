export default [
  {
    path: 'ev-charging-station-explorer',
    title: 'Public Electric Vehicle Charging Station Tariff, Uptime and Accessibility Disclosure Explorer',
    summary:
      'Compare officially published EV charging station locations, connector standards, base tariffs, dated tariff/closure/maintenance/commissioning notices, and accessibility disclosures — separating live operator feeds from static directory listings and unconfirmed community observations with mobile low-bandwidth and printable comparison views.',
    load: () => import('../../features/evChargingStationExplorer/EvChargingStationExplorer.jsx'),
  },
];
