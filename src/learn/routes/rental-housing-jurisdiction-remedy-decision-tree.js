export default [
  {
    path: 'rental-housing-jurisdiction-remedy-decision-tree',
    title: 'Rental Housing Public Authority Jurisdiction & Remedy Decision Tree',
    summary:
      'Explainable, jurisdiction-aware decision tree routing Indian rental housing disputes to the appropriate public authority (Rent Authority, Rent Court, Tribunal, Sub-Registrar, ULB, e-Jagriti, DLSA/NALSA, Police 112) with official source dates, conflict review, audit history, and strict Official vs. Unverified report separation. Informational guidance only — never makes official determinations or submits government applications.',
    load: () =>
      import(
        '../../features/rentalHousingJurisdictionTree/RentalHousingJurisdictionTree.jsx'
      ),
  },
];
