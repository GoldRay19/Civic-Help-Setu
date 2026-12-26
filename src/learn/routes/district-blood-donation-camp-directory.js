export default [
  {
    path: 'district-blood-donation-camp-directory',
    title: "District Blood Donation Camp Schedule and Eligibility Information Directory",
    summary: "A source-first citizen workspace for district blood donation camp schedules and source-verified donor eligibility information.",
    load: () => import('../../features/districtBloodDonationCamp/DistrictBloodDonationCampWorkspace.jsx'),
  },
];
