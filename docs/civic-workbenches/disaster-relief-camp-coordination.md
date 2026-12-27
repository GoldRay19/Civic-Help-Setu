# State Disaster Relief Camp Occupancy, Essential Supply and Vulnerability Coordination Dashboard

## Purpose and limits
A public information dashboard for disaster relief camp occupancy, essential supply and vulnerability coordination. Seed rows are blank prompts, not live camp occupancy, supply stock, health capacity or household vulnerability records. The tool does not coordinate emergency operations or replace the district control room.

## Files
- `src/components/civic-workbenches/DisasterReliefCampCoordination.jsx`: searchable dashboard, source detail, reviewer lifecycle, local event history, draft recovery, CSV export and print view.
- `src/components/civic-workbenches/disaster-relief-camp-coordination.css`: responsive and print styles.
- `src/data/civic-workbenches/disaster-relief-camp-coordination.js`: 84 structured prompts with evidence requirements and privacy boundaries.
- `src/components/civic-workbenches/__tests__/DisasterReliefCampCoordination.test.jsx`: rendering, filtering and role-boundary tests.

## Source policy
Each public update must identify the district, camp, operating authority, publication timestamp, source URL and last-verified timestamp. Occupancy and essential supplies can change rapidly; stale information must be clearly flagged. Do not estimate occupancy, capacity, shortages or service availability.

## Privacy and accessibility
Do not expose household names, health details, disability information or precise personal locations. Use aggregate public information only. Maintain keyboard focus, labels and responsive layouts. Local event history is not an official incident log.

## Refresh process
Re-check urgent updates frequently and after every new authority bulletin. Mark superseded notices withdrawn and preserve the replacement source. Run focused tests and the repository build before merge.
