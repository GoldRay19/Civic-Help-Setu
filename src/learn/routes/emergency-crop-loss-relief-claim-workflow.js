/**
 * @file emergency-crop-loss-relief-claim-workflow.js
 * @description Auto-discovered Learn route entry for Issue #8097:
 * Emergency crop loss assessment and farmer relief claim preparation workflow.
 */

export default [
  {
    path: 'emergency-crop-loss-relief-claim-workflow',
    title: 'Emergency Crop Loss Assessment & Farmer Relief Claim Workflow',
    summary:
      'State-aware civic guide comparing crop insurance (PMFBY/RWBCIS), government disaster relief (SDRF/NDRF), and other farmer schemes, with official forms, deadlines, assessment processes, safety-first evidence checklists, grievance/appeal routes, and dated state-specific variations. Does not promise eligibility or compensation outcomes.',
    load: () =>
      import(
        '../../features/emergencyCropLossReliefWorkflow/EmergencyCropLossReliefWorkflow.jsx'
      ),
  },
];
