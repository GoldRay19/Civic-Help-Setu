export default [
  {
    path: 'municipal-trade-licence-tracker',
    title: 'Municipal Trade Licence Renewal, Inspection & Conditional Approval Tracker',
    summary:
      'State-, ULB-, department-, and business-category-aware tracker for municipal trade licence applications, renewals, inspections, conditional approvals, deficiency notices, fee factor references, renewal reminders, and grievance escalation. Uses dated official government sources and does not submit applications or verify eligibility.',
    load: () =>
      import(
        '../../features/municipalTradeLicenceTracker/MunicipalTradeLicenceTracker.jsx'
      ),
  },
];
