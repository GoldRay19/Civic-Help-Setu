# Electricity Meter Name Transfer and Account Correction Planner (#7887)

## Route and implementation

The existing electricity meter workspace now includes a separate consumer name-transfer and account-correction checklist in addition to meter-reading and estimated-bill objections.

## Added workflow coverage

- Distinguishes ownership/occupier transfer, spelling correction, relationship update and other consumer-record changes.
- Requires confirmation of the responsible DISCOM and current application form before using any document checklist.
- Prompts users to verify proof-of-ownership/occupancy rules, published transfer fees, security-deposit treatment and inspection requirements with the utility.
- Tracks acknowledgement and confirmation that the corrected name appears on a subsequent bill.
- Keeps full consumer identifiers, payment credentials and OTPs out of public notes.

## Verification

- Adds a focused engine test asserting the four mandatory name-transfer/account-correction checks are present.
- Existing engine tests cover checklist progress, HTTPS source validation, source freshness, local draft recovery, CSV export safety and non-official summary generation.
- Existing workspace tests cover the accessible checklist, source register, local draft and export flow.
- The Learn route registry checks unique paths and catalogue links.

Issue: https://github.com/GoldRay19/Civic-Help-Setu/issues/7887
