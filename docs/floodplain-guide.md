# Floodplain and drain records (#6114)

Visit /stormwater-accountability or /urban-flood-accountability and choose Open floodplain guide. This Delhi guide complements the existing incident and responsibility tools. It cannot locate property boundaries, determine the validity of a notice, assign liability or submit a reply.

## Source review

- For a municipal building notice compare the cited provisions against the [MCD copy of the Act](https://mcdonline.nic.in/portal/downloadFile/dmc-act-1957_0_220720034821721.pdf#page=100). Verify the actual issuer and current amendments. The [DDA Zone O plan](https://dda.gov.in/sites/default/files/Report%20of%20ZDP%20of%20Zone%20O%20Notified%20on%2010Aug10.pdf) is historical. Its notification date is indicated by the DDA file name. Request the latest map for a site-specific question.
- Match drain names and stretch endpoints against the [I&FC division directory](https://ifc.delhi.gov.in/ifc/organizational-setup). The [2024 flood order](https://ifc.delhi.gov.in/sites/default/files/ifc/universal/flood_control_order_2024_updated.pdf#page=21) gives historical context only. Ask for the current asset register if a stretch is missing or disputed.

Repository editors check the public links and wording every 30 days and after changes. Keep staff contacts and case documents out of the index. For each correction append a sequential version to the stable ID in sources.js with UTC check time, reviewer role and reason. Preserve earlier entries. Git records authorship and diffs. Use null for unknown dates. Mark disputed sources conflicting, inaccessible ones unavailable and pending reviews unverified. The guide assesses freshness on loading and withholds stale summaries. A checked link does not establish current legal effect.

One version chain per scope is supported. Add new authorities and official hosts in model.js and test jurisdiction boundaries before expanding coverage. Publishing requires repository access. Residents can only save worksheet flags and dated action labels locally. Drafts use the workspace account scope and task, with a shared guest scope. Browser storage is not encrypted. Use a private device, review printed chronology and clear each draft when finished.

## Verification

Run Vitest on src/features/floodplainGuide, src/features/stormwaterAccountability and the stormwater service tests. Tab into the guide, switch between building and drain records and confirm distinct links and checks. Save a dated event, reload and resume. Check print preview for URLs and personal labels. Verify offline, blocked storage and retry behavior. Confirm switching accounts clears the displayed worksheet.
