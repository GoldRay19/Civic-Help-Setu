/**
 * @file governmentCollegeAntiRaggingGovernanceService.js
 * @description Server/UI-aligned RBAC guards for Issue #5235 moderation and audit views.
 */

import { requirePermission, getCurrentActor } from './accessControl.js';

/**
 * Enforces `antiRaggingNavigator.review` permission before review mutations.
 */
export function assertAntiRaggingReviewPermission(actor = getCurrentActor()) {
  requirePermission('antiRaggingNavigator.review', actor);
  return true;
}

/**
 * Enforces `antiRaggingNavigator.audit` permission before audit log reads.
 */
export function assertAntiRaggingAuditPermission(actor = getCurrentActor()) {
  requirePermission('antiRaggingNavigator.audit', actor);
  return true;
}
