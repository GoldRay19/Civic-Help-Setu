# Crop insurance survey follow-up

Open /crop-insurance-claim → Survey delay navigator. The navigator shares navigation with the existing claim preparation page. It uses independent session data so general notes and form fields never enter its summary. It does not access claim systems or transmit reports. Use the official portal for current seasons and final confirmation.

## Source review

Review the national guidelines linked in src/features/cropSurvey/rules.js (sections 21.5, 21.6 and 39.4.14). Check the reporting trigger, permitted channels, survey dependencies and helpline against amendments. The national circular dated 6 November 2024 applies from Kharif 2023. Check each Odisha Cooperation Department resolution separately for insurer clusters, crops, insurance units, declaration alternatives and risk conditions. The records cover selected crops and two districts only. District mapping does not verify local coverage.

A scheme content maintainer should check links at every seasonal release and within 90 days, with a second reviewer comparing the summary to each document. Record corrections in Git. Retain prior snapshots, append the next integer version under the same scheme, jurisdiction and season and mark it corrected. Supported statuses are reviewed, corrected, conflicting, unavailable and superseded. Withdraw a broken source with an unavailable revision. The browser loads a bundled index and does not probe external sites. Retry handles index retrieval failure.

Each snapshot requires issuer (authority), title, HTTPS URL, jurisdiction, publication and verification dates in YYYY-MM-DD format, effective season, version, scheme, season, calendar years, reporting hours, district-to-insurer map, crops and evidence prompts. Use exact government hosts in model.js. Calendar years only reject obviously unrelated dates. They cannot establish harvest periods or coverage. The single-event reminder uses India time. Never apply these PMFBY rules to another scheme without separate review and implementation.

## Privacy and testing

Changing any selection clears checks and contacts. Clear survey navigator, clear the whole workspace or reload to forget the session. Enter only a short reference suffix. The survey summary includes dates, stages, outstanding prompts and sources, excluding reference suffixes, times, district, crop, insurer and private notes. Review before copying or printing. The original workspace has separate export controls.

Run Vitest with --globals --environment jsdom for src/features/cropSurvey, src/pages/CropInsuranceClaimWorkspace.test.jsx and src/services/issue1095CropInsuranceClaimWorkspaceService.test.js. At 360px and desktop width, use Tab and Enter to select a reviewed season, district, crop and loss category. Log a loss report, check the missing acknowledgement message, then add a later survey acknowledgement with a suffix. Confirm the message clears and print preview omits the suffix. Switch seasons and check selections reset. A stale or conflicting source should withhold the calculator. Use a mocked rejecting loader to test recovery.
