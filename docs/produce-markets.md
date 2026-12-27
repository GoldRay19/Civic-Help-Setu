# Produce market explorer

Learn → Produce market arrivals, auctions and payments opens /learn/produce-markets.
The existing weighment dispute service covers complaints. This tool compares archived reports. It reads bundled public data on demand and stores no producer details. The checklist is private to the mounted page. CSV contains selected public records only.

## Source review

A market data maintainer should compare each entry with its linked Board archive before publication. Have another reviewer check dates, market names, basis, decimal precision and schedule changes. Recheck operating notices, contacts and terms before each refresh. The browser never polls the Board. An unavailable upstream site must be marked manually. Retry reloads the bundled index.

- For Gangtok and Singtam, look up 3 and 10 December 2026 in the large cardamom archive, including both named types. These are indicative reports. No grade thresholds, lots or arrival quantities are inferred. The contact is the archive enquiry address.
- For Puttady, match the small cardamom daily table by auctioneer and date to the centre report for the week ending 5 December. Use Header Systems on 1 December, KCPMC on 3 December and Speciality Indian Food Parks on 5 December. Keep the daily quantities as the weekly report rounds kilograms. Archive pages move, so locate by date rather than page number. Check the Board centre directory and schedule separately.
- Compare the licence notice, extension and older rules listed in data.js. Confirm the applicable licence and effective date with the Board before presenting any term as current. Never subtract a facility fee automatically or derive a due date from the market report.

## Adding data

In src/features/produceMarkets/data.js add an official HTTPS source with title, authority, jurisdiction, published, effective and checked fields. Use YYYY-MM-DD and null for unknown publication or effective dates. Add the market under a stable key with district and state, commodity, contact, days, dataset and source links. Only approved Board hosts and the two cardamom datasets are supported. Review model.js and tests before expanding.

Use one row per market, date, grade or type, and price basis. Preserve exact unit INR/kg, kilograms for arrived and sold, and null for undisclosed values. Only set expected with an official reporting schedule and cite it. updated records the UTC dataset edit time. Keep prior versions and append a full snapshot with the next integer version and a review reason in Git. Status can be published, corrected, conflicting, unavailable or superseded. Only latest published or corrected rows with matching dates, grades, commodities, units and bases can be compared. Earlier dates become historical at midnight in India.

Run Vitest on src/features/produceMarkets and src/learn/LearnRoutes.test.jsx. At 360px and desktop widths, tab to the filters and select Badadana and 10 December 2026. Expect two rows and ₹75/kg difference. Download CSV and check the two citations. Select Idukki for an empty state. Reset and find the 1 December arrival of 75,190 kg. Simulate failed loading with a rejecting loader and confirm retry.
