export default [
  {
    path: 'district-child-nutrition-dashboard',
    title: 'District Child Nutrition Centre Coverage, Growth Monitoring & Referral Follow-Up Dashboard',
    summary:
      'Citizen-facing transparency dashboard and 5-step referral follow-up guide for district Anganwadi nutrition centre coverage, posted growth-monitoring schedules, official notice version comparisons, auditable update history, and role-aware public-data review — strictly scoped to rural/urban authority boundaries with privacy-by-design local drafts and zero fabricated live government status.',
    load: () =>
      import(
        '../../features/districtChildNutritionDashboard/DistrictChildNutritionDashboard.jsx'
      ),
  },
];
