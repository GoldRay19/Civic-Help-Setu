/**
 * Versioned advisory risk model and integrity verification boundary.
 * The default weights are a transparent heuristic, not a trained or calibrated model.
 */
export {
  SLA_MODEL_VERSION,
  calculateSlaRiskFeatures,
  predictSlaBreachRisk,
  estimateRiskUncertainty,
  evaluateSlaModelMetrics,
  compareSlaRiskBaseline,
  verifySignedModelManifest,
} from './slaRiskService';

export const SLA_MODEL_CARD = Object.freeze({
  version: 'grievance-sla-risk-v1.0.0',
  type: 'explainable logistic heuristic',
  trainingStatus: 'not-trained-on-production-data',
  intendedUse: 'advisory workload review prioritisation',
  prohibitedUses: ['automatic denial', 'penalty', 'statutory deadline change', 'queue priority change'],
  inputs: ['aggregate backlog', 'staffed service units', 'published capacity', 'time remaining', 'historical aggregate breach rate', 'workload trend'],
  limitations: ['uncalibrated default weights', 'heuristic uncertainty band', 'jurisdiction and service specific evaluation required'],
});

export function validateModelCard(card = SLA_MODEL_CARD) {
  const prohibited = ['automatic denial', 'penalty', 'statutory deadline change', 'queue priority change'];
  return {
    valid: prohibited.every((item) => card.prohibitedUses?.includes(item)),
    version: card.version,
    warnings: card.limitations || [],
  };
}
