export default [
  {
    path: 'property-registration-stamp-duty-defect-navigator',
    title: 'Property Registration Appointment, Stamp Duty Reference & Document Defect Navigator',
    summary:
      'State-aware preparation guide for Sub-Registrar Office appointments, indicative stamp duty and concession references with official calculator links, identity and witness checklists, and common deed objection cures with source provenance and privacy redaction.',
    load: () =>
      import(
        '../../features/propertyRegistrationNavigator/PropertyRegistrationNavigator.jsx'
      ),
  },
];
