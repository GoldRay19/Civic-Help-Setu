# Cold wave shelters

Learn → Cold wave shelters and essential services opens /learn/cold-wave-shelters. The curated directory covers selected sites in Delhi and Chandigarh. It loads bundled records on demand. It does not poll authorities or check occupancy. Local observations disappear on leaving the page. Only a deliberate phone link opens the dialler.

## Source review

Review weekly and whenever an emergency extension or correction appears. Check the Delhi board district register by shelter number and revised capacity, its winter plan for outreach, and the board papers for programme hours. Chandigarh's 4 January 2026 inspection is historical. Its citywide supply statement cannot confirm site inventory. Check the municipal number against the Chandigarh directory and emergency information against Chandigarh Police. Follow the exact links on cards and in Directory.jsx. Ask a second maintainer to check phone routing, Hindi landmarks and jurisdiction before merging. Exclude staff and resident information.

In model.js maintain the authority, districts, contact check date and approved source hosts. In records.js use stable IDs, public English and Hindi landmarks, district, authority key and a positive revised capacity or null. Preserve earlier history entries. Append a dated review, opening, extension, closure, conflict or unavailable entry with the official URL, note explaining the change, published date, inclusive start and end, and checked date. Use YYYY-MM-DD in Indian time and null for unknown publication or operating dates. Extensions should restate the whole amended period. Include features from the model vocabulary only for explicit site-level evidence. The last entry governs the card. Keep unknowns visible. Never use an observation to change official status.

Run Vitest on src/features/coldShelters and src/learn/LearnRoutes.test.jsx. Check keyboard filters and Hindi at narrow widths. Select Chandigarh and report inaccessible entry. Expect a municipal phone link, no automatic submission and a printed card without observations. Test broken index loading with a rejecting loader. No database migration or new dependency is required.
