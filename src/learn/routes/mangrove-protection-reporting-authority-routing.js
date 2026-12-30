export default [
  {
    path: "mangrove-protection-reporting-authority-routing",
    title: "[NSOC26][level3][feature] Public mangrove protection violation reporting and authority routing",
    summary: "Help residents prepare a safe, factual report about suspected damage to protected mangrove areas and identify the responsible forest, coastal or local authority.",
    load: () => import("../../features/mangrove-protection-reporting-authority-routing/MangroveProtectionReportingGuide.jsx"),
  },
];
