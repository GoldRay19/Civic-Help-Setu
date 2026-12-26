export default [
  {
    path: 'district-women-help-desk-referral-directory',
    title: "Public District Women Help Desk Service Hours and Referral Directory",
    summary: "A source-first citizen workspace for public district women help desk service hours and referral directory.",
    load: () => import('../../features/districtWomenHelpDesk/CitizenServiceWorkspace.jsx'),
  },
];
