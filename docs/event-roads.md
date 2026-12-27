# Event road notices (#6118)

Open /public-notice-archive and choose Open road notice map. This is a curated historical index. It has no dispatch, routing, submission or live traffic connection. The numbered line shows the order of diversion points in one direction. Read the original for exceptions and other approaches.

## Source maintenance

- Check [North Goa's triathlon notice](https://dip.goa.gov.in/road-closure-for-triathlon-event/) and [Goa Police's traffic diversion PDF](https://www.goa.gov.in/wp-content/uploads/2023/10/TRAFFIC-DIVERSION.pdf) against sources.js. Confirm road endpoints, direction, dates in India time, emergency exceptions and end conditions. Do not derive a reopening time.
- Verify the [police directory](https://www.goa.gov.in/department/goa-police/) separately. Its publication and effective dates are unknown. Recheck within 90 days. Check event sources daily while relevant. The index evaluates age on load. After 24 hours only historical diagrams remain visible with a stale label.
- Public records change only through repository review. Add a distinct scope and official host in model.js for each new authority. Keep the geographic scope of this archive and police guidance restricted to Goa. Use one stable ID per notice and append sequential versions with a UTC check timestamp, reviewer role and reason. Git records authors and diffs. Retain prior versions. Use null for missing dates. Mark unresolved discrepancies conflicting, missing documents unavailable and unconfirmed sources unverified. These suppress the map. Invalid or duplicate records block loading.
- Check the archive on a narrow screen and with Tab and Enter. Filter to 8 October 2023 for Ribandar, then choose North Goa for an empty result. Reset and verify the November event, print links and clear the saved copy. Run Vitest on src/features/eventRoads and the existing notice archive tests before merging.

The optional local draft stores only checklist flags and predefined dated events by notice and version. Shared browser users can read it until cleared. Changed versions require a fresh review. No private notes or contacts are sent to a server. Printed copies include personal follow-up events. Review before sharing.
