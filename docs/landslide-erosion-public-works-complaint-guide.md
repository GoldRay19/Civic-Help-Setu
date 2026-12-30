# [NSOC26][level3][feature] Landslide and erosion public works complaint jurisdiction guide

## Purpose
Help residents prepare complaints about landslides, slope erosion, retaining-wall damage and blocked public access, and identify the public authority responsible for the affected asset.

## Route
Available through the existing Learn navigation at `/learn/landslide-erosion-public-works-complaint-guide`, using the repository's auto-discovered learning route modules.

## Data integrity
- The source register starts empty; no public asset, authority, route, schedule, programme or outcome data is fabricated.
- Entries remain in component state for the current page session; no backend submission or live government lookup is performed.
- Source status is a record-management label based on the user-entered review date, not an official finding.
- Confirm current rules, jurisdiction and responsible offices from official sources.

## Privacy and safety
- Do not enter unstable, restricted or privately owned areas to collect evidence.
- Do not publish exact coordinates of vulnerable infrastructure if doing so could increase risk.
- This guide does not assess slope stability or replace emergency engineering inspection.

## Verification
Run `npx vitest run src/features/landslide-erosion-public-works-complaint-guide/model.test.js` and `npm run build`. Manually check keyboard navigation, mobile layouts and reduced-motion preferences.
