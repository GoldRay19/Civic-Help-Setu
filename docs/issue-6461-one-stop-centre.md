# District One Stop Centre referrals and follow-up

Open **Learn → District One Stop Centre Service Referral and Case Follow-Up Information Hub** at `/learn/district-one-stop-centre`. The page is for women seeking support and people assisting them. It cannot contact a centre, arrange emergency help, confirm eligibility, check service capacity or retrieve a case.

## How the guide works

The Learn registry loads the hub. The emergency contact and national references are bundled with the page. A separate local module supplies the public directory. Loading or retrying that module sends no choices. The form uses fixed options for a goal, service and broad geography. District selection is optional. Choosing **Other or prefer not to say** gives national guidance. Changing state clears any previous district. A missing or failed directory leaves national guidance available.

- **Find support** explains medical, counselling, legal, shelter and police referrals. It describes information the optional government appointment form requests. Verify documents with the receiving office. Do not delay urgent help for paperwork.
- **Follow up** distinguishes a centre reference, no known reference and an existing CPGRAMS public grievance. Ask the centre or referring office about the first two. Only the CPGRAMS path links to its registration status page.
- **Service unavailable** suggests asking the centre administrator for alternatives and contacting the district or state department. A non-urgent public service grievance may be appropriate. Check the official portal’s scope and whether replies are safe.

The app offers an example of how to ask about safe communication and accessible support. It does not promise specific accommodations. State and district listings are examples of supported coverage, not a national inventory.

## Privacy and safety

Only the type of reference is selected. The guide accepts no identifier, name, address, personal account, free text, location permission or attachment. Selections remain in React state. They are absent from application storage, URLs, analytics events, exports and requests. Clearing the form removes the plan. **Exit to home** replaces the current route. Browser history, other tabs and call logs may remain. A visit to an external site or a telephone call is a separate user action. Official links open without a referrer. External services apply their own privacy rules.

## Privacy-safe test examples

These are synthetic choices with no case data. The official routes are real.

| Goal | Selection | Expected guidance |
| --- | --- | --- |
| Find support | Counselling, Tamil Nadu, Chengalpattu | District social welfare office and centre options, safe contact and optional appointment |
| Follow up | Centre reference, legal support, Haryana, Hisar | District directory and questions for the referring office, no number field |
| Follow up | CPGRAMS registration, location withheld | Official grievance status link, separate centre follow-up |
| Service unavailable | Temporary shelter, West Bengal | Ask about other providers, show the state police option and the national helpline exception |
| Find support | Help choosing, location withheld | National finder without a district assumption |

## Source review

Maintain national references in [guide.js](../src/features/oneStopCentre/guide.js) and district routes in [directory.js](../src/features/oneStopCentre/directory.js). The hub reuses category identifiers and source checks from the [existing OSC service](../src/services/issue3332OneStopCentreNavigatorService.js). It does not run the eligibility evaluator or reproduce staff contact details.

Check the [Ministry's service information](https://wcd.gov.in/public/women/one-stop-centre-header), [Women Helpline coverage](https://wcd.gov.in/women/help), [Mission Shakti finder](https://missionshakti.wcd.gov.in/) and the linked district pages before updating any route. Verify the department, territory, service, contact and any exceptions. Do not copy staff names, personal numbers or shelter addresses. Update the individual `verified` date in UTC only after review. Check each service at least every 90 days and after any change report.

The shared evaluator marks days 91–180 as review due and older entries as outdated. These pages remain linked for manual rechecking while local instructions and conditional call links are withheld. The national emergency call remains accessible with its source warning. Malformed, future-dated, withdrawn or disputed records are suppressed. Set `status` to `unavailable` or `conflicting` until a reviewer reconciles the source, then remove the flag. A review date is not a live availability check.

Report an outdated page to [the project issue tracker](https://github.com/GoldRay19/Civic-Help-Setu/issues) using only a public URL and the incorrect listing. The tracker is public. Never include a personal story, reference, screenshot, precise location or contact details. For an actual service request, use the official channels in the guide.

## Checks

Run `npm test -- src/features/oneStopCentre src/services/issue3332OneStopCentreNavigatorService.test.js src/learn/LearnRoutes.test.jsx`. Test with Tab, arrow keys and Enter at narrow and wide widths. Check focus on the first invalid choice and on the result heading, reset and exit, a missing district, a failed load and retry, and an expired source. Use synthetic choices only and do not call a helpline or submit a form during testing.
