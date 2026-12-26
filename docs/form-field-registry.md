# Official form field dictionary

Open the Multilingual Government Form Glossary at `/multilingual-government-form-glossary` and choose **Compare form fields**. The existing bilingual glossary covers general vocabulary. This comparison uses English paraphrases of ECI Form 6 and UIDAI Form 1 for adults. The links beside each field lead to the source form and dated amendment or implementation notice. The dates refer to those changes. The PDFs can change at the same URL.

## Review and correction

Only repository maintainers with merge access can publish changes through reviewed commits. There is no public editing endpoint. Report a discrepancy in a repository issue using the form, item, jurisdiction and public URL only. Never attach completed forms.

1. Check the original PDF and notice. For a new jurisdiction add a separate office key, authority, scope and exact allowed hosts in model.js. Never reuse a national entry for a local variation.
2. Append a snapshot in sources.js with stable office and id, increasing integer version, title, HTTPS url and amendment, date (YYYY-MM-DD), date basis, checked UTC timestamp to seconds, status and reviewer note describing what changed. Keep prior snapshots. Use Git history for attribution and review time. Each fields key maps to a printed locator and a plain explanation. Keep concept identifiers stable across translations.
3. Verify every 90 days or after a notice. Mark conflicting, unavailable, incomplete, superseded or unverified sources immediately with a new revision retaining the last known links. Only mark verified after checking both sources. Expiry is computed on opening. No automatic availability check runs. Invalid records block loading until corrected.
4. Run Vitest with --environment jsdom --globals for src/features/fieldRegistry and src/pages/GovernmentFormGlossaryWorkspace.test.jsx. Check keyboard focus after opening, office filtering, reload and reselection in one tab, offline messaging and print preview at narrow widths. The printout should exclude unrelated workspace inputs.

Only boolean task checks persist per comparison and revision in session storage. Clear each review before leaving a shared device. Increment the draft key prefix if task order changes. No new dependencies or server migrations. Revert the integration commit to remove the feature.
