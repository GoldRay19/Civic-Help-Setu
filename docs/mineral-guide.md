# Mining receipt and permit guide

Open /fee-receipt-directory and select Open district directory. Coverage is limited to the dispatch districts Ernakulam and Kollam in Kerala and Ajmer and Dausa in Rajasthan. Other districts get a referral prompt. The tool does not query government systems or establish compliance.

## Sample walkthrough

Select Kerala, Kollam and Check a transit pass. Imagine a quantity differs from the dispatch slip. Choose Details differ and review the reconciliation advice. Select Report a concern to find the state grievance route. Switching states clears the district and observation. No identifiers, uploads or persistent storage are needed.

## Editorial maintenance

Review the official links in src/features/mineralGuide/sources.js before 90 UTC days have elapsed since each checked date. Verify the district remit, payment channel, dispatch lookup and grievance scope against the issuing department. Check subsequent gazette amendments before changing historical summaries. The checked date records editorial review, not guaranteed website availability. Set status to unavailable for broken destinations or unverified for conflicting guidance. Update the date only on reviewed records, splitting grouped entries if necessary.

Add districts and trusted government hosts in model.js and a matching office entry in sources.js. Preserve explicit statewide scope with a null district. Run npx vitest run src/features/mineralGuide and check keyboard focus, wrapping and error recovery at 360px. Use synthetic observations only.
