# Legal heir certificate preparation (#6084)

Open /certificate-readiness and choose Open legal heir guide. This interactive worksheet extends the general checker with separate service, rejection and relationship prompts. It is independent of the older LegalHeirCertificateGuide explainer. No inheritance determination, official submission or live status is provided.

## Review responsibilities

- Compare Delhi Revenue’s [office instructions](https://revenue.delhi.gov.in/revenue/surviving-members-certificate) and [supporting document list](https://revenue.delhi.gov.in/revenue/surviving-member). The described declaration formats differ. Keep the discrepancy visible until the responsible office confirms the applicable channel. A site update date is not a commencement date.
- Verify the [Kerala revenue service](https://clr.kerala.gov.in/eng/index.php/certificates-2) against the [2010 Gazette](https://edistrict.kerala.gov.in/ApplnForm/EDSRules-G.O.%28P%29No.24-2010-ITD-eDistrict-Notification.pdf#page=20). Form 6C illustrates certificate contents. Check for amendments before relying on it.
- Treat relationship examples and rejection prompts as preparation guidance. Confirm any appeal authority and deadline from the written decision and current local rules.
- Repository reviewers check source paths, text and dates on amendment and at least every 30 days. Add a scope and allowed host/path in model.js for a new source. Keep stable IDs and append sequential versions in sources.js with reviewer role, UTC check and reason. Use null for missing dates. Mark inaccessible sources unavailable, contradictory ones conflicting and unchecked ones unverified. Earlier versions remain visible. Summaries are withheld on expiry, evaluated when opened. Git retains edit attribution. Public clients cannot publish changes.

## Privacy and manual checks

Save persists predefined actions, follow-up dates and checklist flags in this browser, scoped by account, service and relationship. Guests share storage. Drafts are unencrypted and new source versions block recovery. Clear each selection on a shared device. The printout includes the relationship, links and personal timeline. Do not enter names or upload documents.

Run Vitest for src/features/heirGuide, CertificateReadinessWorkspace, certificateReadinessService and LegalHeirCertificateGuide. Open by keyboard and switch between Delhi and Kerala, application and rejection. Confirm the appropriate office, relationship prompt and progress. Save, reload, resume and clear. Check that switching accounts clears displayed progress. Test blocked storage, unavailable data, offline text and print preview with source URLs.
