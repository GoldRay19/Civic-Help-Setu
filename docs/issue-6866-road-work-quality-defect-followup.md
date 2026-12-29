# Public road work quality inspection and defect liability follow-up

Issue #6886 extends the existing #6866 topic. Open [the Learn guide](/learn/road-work-quality-inspection) or search for “Public Road Work Quality” in `/international-support`. Both use `src/features/roadWorkInspection/RoadWorkInspection.jsx`. The hub retains its original topic ID and separate general preparation tools.

## Using the guide

1. Match the public work board, contract or latest handover order to the exact road section. Choose the named maintainer. Where the owner is unclear, use the directory to find the office and request confirmation. If two offices disagree, ask for the latest transfer record. Changing the owner clears later answers.
2. Select the observed condition and check off records held privately. Useful details include direction, public landmarks, a work reference, dated observations, a completion document and any amendments. The checklist is optional. Never enter a traffic lane or work zone to obtain evidence.
3. Choose the latest stage from the official response. Receipt, inspection, corrective work, closure and subsequent observations are different events. If a defect returns, ask for reinspection using the original reference in the official channel. Follow the selected agency's published review procedure.
4. Review the wording and citations. Copy or print from **Your plan** and add identifying road details privately if needed. Use the external agency channel yourself. A public safety emergency requires direct contact with local emergency services.

This guide cannot determine liability, decide whether a road passes inspection, file a complaint or promise a response. A resident's observation remains unverified. The guide does not infer who owns a road from its location.

## Jurisdiction and official information

| Road record identifies | Relevant publication and route |
| --- | --- |
| An NHAI-managed national highway section | [NHAI announcement](https://nhai.gov.in/nhai/sites/default/files/2023-08/Press_Release_Rajmaarg_Yatra_App.pdf#page=1) and [Ministry announcement on MargMitra](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2286722&lang=1&reg=+3) describe reporting, tracking and review in Rajmargyatra. |
| Kerala state PWD | Check the road in the [PWD defect liability map](https://pwdrmms.kerala.gov.in/citizen/portal/). [PWD4U](https://www.pwd.kerala.gov.in/IMF_website/includes/PWD_4U_mobileApp.php) describes reporting, geotagging and tracking. |
| Dhule Zilla Parishad in Maharashtra | The [Works Department](https://zpdhule.maharashtra.gov.in/en/works-department/) describes its scope and inspection roles. [Aaple Sarkar](https://grievances.maharashtra.gov.in/en) explains district grievances, tracking, reminders and escalation. |
| Greater Chennai Corporation | The [GCC complaint directory](https://portal.chennaicorporation.gov.in/gcc/complaints/) lists the complaint line and road maintenance contacts. Check the road belongs to GCC first. |
| Another agency, unclear or conflicting ownership | Use the [Integrated Government Online Directory](https://igod.gov.in/) to locate an office. It cannot establish responsibility for a particular stretch. |

These are independent examples. No universal escalation sequence, duration or filing deadline is assumed. For works in progress, ask about site supervision. For completed works, check the clause, coverage, start and end, extensions and any transfer of maintenance. Only compare a dated observation with both dates explicitly stated in the same record. Boundary dates, missing evidence or conflicting versions need confirmation. A date outside the interval does not rule out a maintenance request.

## Data flow and privacy

The guide loads a bundled list of public sources on demand. `guidance.js` matches fixed road-owner choices to source IDs and checks citation completeness, dates and expected HTTPS origins. Selections, optional observation date, optional published period and checklist progress stay in React memory. The date check rejects future observations, invalid dates and inverted periods. The guide accepts no uploads, account details, coordinates, contact fields or free-text allegations. It sends no case data, writes no browser storage and publishes no resident reports.

Start over, leave the guide or reload to clear it. Copying and printing move a plan outside the guide. Manage the clipboard and any saved copies separately. The guide's print action excludes the hub's other fields. The hub's general plan and notes have their own controls. External sites and apps may request further information, including location. Confirm what they collect before sharing.

## Source maintenance and corrections

The catalogue in `sources.js` was checked on 29 December 2026. A maintainer should re-open each original source every 90 days or after a correction. Verify the issuer, geographic scope, action, document edition or release ID and any later notice. Where an edition is absent, say so explicitly. Update the matching record and its `checked` day only after verification. Update the owner mapping, trusted origin, hub references and test cases together if a jurisdiction changes.

The 90-day interval is editorial. The guide recalculates age on focus, connectivity changes and once a minute. It does not probe external services. Mark broken publications `unavailable` and unresolved contradictions `conflicting`. Missing fields, duplicate source IDs, future checks, untrusted links and overdue reviews suppress the affected route's directions. Retain safe links for verification. Resolve discrepancies against the issuing authority before restoring `available`. A loaded guide can be used offline. A first load may require a connection.

Use [Incorrect Information Report](https://github.com/GoldRay19/Civic-Help-Setu/issues/new?template=incorrect_information.md) for a broken link, incorrect scope or outdated instruction. Include the guide name, area, disputed wording and official replacement URL. GitHub reports are public. Omit complaint references, personal information, photos and private correspondence. Report road defects to the responsible authority.

## Verification

```sh
npx vitest run src/features/roadWorkInspection src/data/international-support/issue-6866-road-work-quality-defect-followup.test.jsx src/pages/InternationalSupportHub.test.jsx src/learn/LearnRoutes.test.jsx
npx eslint src/features/roadWorkInspection src/learn/routes/road-work-quality-inspection.js src/data/international-support/issue-6866-road-work-quality-defect-followup.js
npm run build
```

Check the four steps at phone, tablet and desktop widths with Tab, Shift+Tab, arrows and Enter. Verify that errors precede the controls and focus moves to each new heading. Try a different owner, missing dates and a disputed closure. Switch offline and back while preparing a plan. Confirm the printed plan retains its sources and excludes surrounding notes. Test a failed or empty catalogue and retry before releasing a source change.
