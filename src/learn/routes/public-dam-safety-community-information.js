export default [
  {
    path: "public-dam-safety-community-information",
    title: "[NSOC26][level3][feature] Public dam safety notice and downstream community information hub",
    summary: "Organise officially issued dam safety notices, public reservoir advisories, downstream authority contacts and preparedness information with clear expiry and supersession handling.",
    load: () => import("../../features/public-dam-safety-community-information/DamSafetyCommunityInformationHub.jsx"),
  },
];
