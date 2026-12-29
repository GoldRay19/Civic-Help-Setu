export default [
  {
    path: 'road-accident-emergency-compensation-navigator',
    title: 'Road Accident Victim Emergency Support & Compensation Navigator',
    summary:
      'Emergency-first civic guide distinguishing Golden Hour care (112/108/1033), PM-RAHAT cashless trauma treatment, Hit-and-Run 2022, Sections 164 & 166 MACT routes, police/medical document readiness, and verified official assistance channels with transparent source freshness.',
    load: () =>
      import(
        '../../features/roadAccidentEmergencyCompensationNavigator/RoadAccidentEmergencyCompensationNavigator.jsx'
      ),
  },
];
