# Circular translation review

Open Public Notice Translation Review at `/public-notice-translation-review` and choose **Review circulars**. The existing notice ID proposal form remains separate. This panel handles selected English excerpts with independent Hindi and Marathi drafts. The two archived events are separate publications, each starting at registry version 1.

## Sources and editorial control

- [CBSE Acad-34/2025](https://cbseacademic.nic.in/web_material/Circulars/2025/34_Circular_2025.pdf) and [CBSE Acad-46/2024](https://cbseacademic.nic.in/web_material/Circulars/2024/46_Circular_2024.pdf) supply the audience, subject and workshop excerpts. Only the English source was checked. The glossary is editorial guidance. For example, the Hindi draft uses a word for camps where the glossary suggests workshops.
- Anyone can privately mark a passage for review, compare sources and print. The existing translation memory review permission gates the editorial JSON download in the interface and packet builder. These browser checks have no server authority. Downloading never changes the public catalogue. Only reviewed repository changes publish records.
- Report a correction with the public circular ID, excerpt key, language and official URL. Omit personal information. Maintainers should compare the PDF, check amendments with CBSE, obtain independent language review and document the reason in a reviewed commit. Git supplies attribution and the change timeline.
- Append a version in records.js under the same ID for a correction. Retain earlier snapshots and their original wording. Avoid changing shared constructors for prior versions. Supply the issuer, exact scope, publication date, PDF URL, UTC check to seconds, reason and positive increasing version. Each clause needs a unique key, English excerpt and glossary term. Missing translations trigger a warning. Add a separate validator and authority URL mapping before accepting another jurisdiction.
- Recheck within 90 days or after an amendment. Use verified, unverified, unavailable, conflicting, superseded or incomplete. A verified flag concerns source alignment alone. The local snapshot does not poll PDF availability. Review warnings block a matching decision. Glossary matching uses normalized whole words and compares ASCII numbers. Inflections and different numeral systems need human review.
- A tab stores only predefined note selections keyed by ID, revision and language. Clear before sharing a device. Change the storage prefix if note semantics change. No server migrations or new dependencies. Revert the integration commit to roll back.

## Verification

Run Vitest against src/components/circularReview and src/pages/NoticeTranslationReviewPage.test.jsx. Open with Enter, Tab through language and PDF link to notes, select a note and reload. Reopen the same review to recover it. Switching language or year should isolate progress. Check narrow screens and print preview for the source URL, personal labels and exclusion of surrounding form data. Test a disconnected browser after loading and confirm the offline warning.
