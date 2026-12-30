/**
 * Learn route: Street Lighting Failure Mapping and Ward-Level Repair SLA Monitor
 * NSOC26 level3 feature #6905
 *
 * Jurisdiction-aware civic navigation workflow for street lighting failure mapping
 * and ward-level repair SLA monitoring. Covers central, state, district, and local-body
 * variations with source provenance, freshness flags, document checklists, and safe
 * escalation options. Information and navigation aid only; not a government service,
 * legal determination, emergency dispatch system, or guarantee of eligibility or outcome.
 */

import { journey as issue6905 } from '../../data/international-support/issue-6905-street-lighting-failure-sla-monitor.js';

export const routePath = '/learn/street-lighting-ward-sla';

export default function StreetLightingWardSLA conduits the workflow steps, authority mappings,
and SLA comparison logic for the street lighting monitor. It mirrors the structure of
issue #6905 and references the same catalog of jurisdictional authorities.