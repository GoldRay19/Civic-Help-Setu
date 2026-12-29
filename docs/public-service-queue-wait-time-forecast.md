# Public-service queue wait-time forecasting with live calibration (#2770)

## Purpose
This feature provides an explainable estimate of indicative waiting time at a public-service counter using aggregate observations. It is a decision-support display only. It must not set queue order, determine eligibility, deny service, alter statutory appointment priority, or remove accessibility accommodations.

## Current implementation boundary
The repository feature is a browser-side prototype. It includes a documented aggregate schema, deterministic workload estimator, rolling-median service duration, freshness gate, uncertainty band, confidence score, baseline comparison, manual correction workflow, session audit and CSV export. It does not connect to a municipal live API or a shared database. The demonstration button creates synthetic data and labels it as demonstration data.

## Aggregate input contract
Each observation represents one civic asset, service category and time interval:
- Non-identifying civic asset ID, ward, district and responsible authority.
- Interval start and end timestamps (maximum one hour).
- Aggregate arrivals and completed services.
- Aggregate queue count at interval start and end.
- Number of staffed counters.
- Average service duration in minutes, if available.
- Source ID / source type, timestamp, quality state and source provenance.

Do not submit applicant names, phone numbers, token numbers, appointment IDs, application references, identity numbers, case descriptions, or individual waiting histories. The service rejects common person-level fields and never stores free-text notes from observations.

## Normalized civic asset and location data
The asset schema accepts a public asset identifier, display name, ward, district, responsible authority, optional paired latitude / longitude, service categories and timezone. It does not require a street address or any individual-level location. Coordinates must be within geographic bounds. A production registry should publish only approved civic facility coordinates and public-facing names.

## Forecast method
For a selected asset and service category, recent intervals are sorted and limited to the most recent 96 observations:
1. Estimate service duration using the median of supplied average service durations. If no usable duration exists, use the category's documented demonstration default and lower confidence.
2. Calculate arrival rate from total arrivals divided by total observed interval minutes.
3. Use the latest reported active queue and staffed-counter count.
4. Calculate expected workload with the deterministic expression:

`wait ≈ (active queue + arrival rate × service minutes) × service minutes ÷ staffed counters`

5. Display an uncertainty band based on the empirical 80th-percentile absolute deviation when enough samples exist; otherwise display a conservative fallback band.
6. Calculate a confidence score from sample count, source freshness, source quality and staffed-counter availability.

This is an explainable workload heuristic, not a validated machine-learning model and not a guarantee of an actual person's wait. Accuracy must be independently evaluated before operational deployment.

## Baseline and evaluation
The dashboard reports a median observed queue-workload baseline. The service also exposes mean absolute error, median absolute error and percentage within ten minutes when paired independent actual-wait observations are supplied to the evaluation helper. Do not claim predictive accuracy until a representative, independently labelled dataset has been evaluated across different wards, service categories, weekdays, peak periods and staffing conditions. Retain the baseline and report confidence intervals / sample counts when publishing evaluation results.

## Freshness and fallback
- Default maximum observation age: 180 minutes.
- Ageing observations reduce confidence.
- Stale, missing, invalid or future-dated data suppresses the estimate rather than showing an old value as current.
- Zero staffed counters with a non-empty queue returns no numeric estimate.
- Missing source provenance is not evidence of a live source.
- The synthetic demonstration source must never be described as a live municipal feed.

## Manual correction and governance
A proposed correction requires an asset, service category, observed wait and a reason. It remains pending until supervisor review. The service only applies a matching approved override. Duplicate approved overrides are flagged as conflicts. Model and rule versions, actor role, action, reason and timestamp are included in the session audit entry.

The current page is a browser-only prototype. Local UI role checks and in-memory audit entries are not secure authorization or tamper-resistant records. Production approval must be enforced by a backend using authenticated roles, server-side policy checks, immutable audit records, conflict resolution and a correction / appeal path. A user must not be able to approve their own proposal unless the production policy explicitly authorizes that separation-of-duty exception.

## Dashboard and reporting
- Filter / select by facility and service category.
- Show estimated wait, uncertainty, confidence, sample count, freshness and data-quality share.
- Explain service rate, arrival rate, active queue and staffed-counter inputs.
- Configure maximum source age and optional service duration for a session.
- Export aggregate-only CSV including model / rule versions and advisory-only marker.
- Clear all session data on request.

## Access and integration
The feature is discoverable through Explore → Learn → Public-service queue wait-time forecasting. Integrate a production municipal queue API only after the authority approves the aggregate schema, source authentication, refresh interval, retention and outage fallback. Apply least-privilege access to operational views and supervisor corrections. Public dashboards must aggregate by civic asset / ward and must never expose complainant or applicant details.

## Equity and safety controls
- Appointment priority and statutory queue rules remain authoritative.
- Disability, senior-citizen and other lawful accommodations remain unchanged.
- Forecasts cannot be used as an eligibility score or service-denial mechanism.
- Monitor systematic underestimation across wards and service types before public release.
- Display uncertainty and data freshness alongside every estimate.
- Provide a clear no-estimate state when data quality is insufficient.

## Test command
`npx vitest run src/features/nsoc26-2770-queue-forecast`
