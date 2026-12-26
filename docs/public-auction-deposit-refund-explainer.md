# Public Auction Notice Deposit, Bidder Refund and Forfeiture Rule Explainer

## Purpose
Understand public-auction notice terms for bid security, deposits, refunds, deadlines and forfeiture without receiving bid-strategy or legal advice.

This feature is a citizen-facing preparation workspace. It does not represent a government authority, submit an application, determine legal rights, or guarantee an outcome.

## User workflow
1. Open the learning workspace from the Learn catalogue.
2. Identify the exact issuing authority and jurisdiction.
3. Review the prompts and record only what is present in the current official notice.
4. Add the official source URL, publication date, verification date and page or clause reference.
5. Mark required preparation prompts complete only after checking the source.
6. Export the source register or print a local review copy.

## Source governance
- Prefer the issuing authority's own HTTPS portal, notice archive or published clarification.
- Record publication and last-checked dates separately.
- Treat missing, conflicting, superseded or old information as unverified until reviewed.
- Do not infer a deadline, fee, eligibility condition, contact number or legal effect.
- Never present illustrative or user-entered information as an official record.
- Recheck corrigenda and revised notices before relying on an older copy.

## Privacy and storage
The workspace stores its working checklist, source entries and notes in browser-local storage only. It does not send these drafts to a server. Users should not enter personal identifiers, account details, bidder identity data or confidential documents. CSV export is local and formula-prefix values are escaped.

## Accessibility and resilience
The interface uses labelled controls, keyboard-focus indicators, responsive layouts, empty states, source-validation errors, print styles and a polite status announcement. If local storage is unavailable, the user can still use the current page and export available source entries.

## Maintenance
Update the prompts only after reviewing the relevant public-service process. Add jurisdiction-specific rules only with an official source URL and publication/effective date. Keep uncertain items labelled as unavailable or unverified rather than filling gaps with assumptions.

## Verification
Run the focused test file with:

```sh
npx vitest run src/features/publicAuctionDepositRefund/engine.test.js
```

Also run the repository build and lint checks before merging. Tests are included in this PR; they have not been executed by this automated branch-generation step.
