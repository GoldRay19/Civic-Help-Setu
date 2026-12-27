export default [
  {
    path: 'district-skill-competition-notice-finder',
    title: "Public District Skill Competition Registration Notice Finder",
    summary: "A source-first citizen workspace for district skill competition notices, registration windows and official participation instructions.",
    load: () => import('../../features/districtSkillCompetition/DistrictSkillCompetitionWorkspace.jsx'),
  },
];
