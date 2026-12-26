export default [
  {
    path: 'public-bus-pass-lost-card-replacement',
    title: "Public Bus Pass Lost Card Replacement Procedure Guide",
    summary: "A source-first citizen workspace for public bus pass lost card replacement procedure guide.",
    load: () => import('../../features/publicBusPassReplacement/PublicBusPassReplacementWorkspace.jsx'),
  },
];
