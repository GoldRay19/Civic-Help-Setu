export default [
  {
    path: 'anganwadi-centre-service-information-grievance-navigator',
    title: 'Anganwadi Centre Service Information and Grievance Navigator',
    summary:
      'Low-bandwidth public guide for locating Anganwadi services, understanding the six core Mission Saksham Anganwadi & Poshan 2.0 (ICDS) service categories, and preparing facility-level grievances using verified government sources without collecting unnecessary sensitive data.',
    load: () =>
      import(
        '../../features/anganwadiCentreServiceNavigator/AnganwadiCentreServiceNavigator.jsx'
      ),
  },
];
