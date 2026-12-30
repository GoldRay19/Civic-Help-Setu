# Public Mandi Market Rate Source and Update Transparency Page (#7884)

## Interactive guide

Available at `/nsoc26-guides/7884`. The guide is a provenance and interpretation workspace, not a live price feed. It collects market/commodity metadata, observation date, retrieval date and official source URL.

## Transparency behavior

- Explains minimum, modal and maximum as wholesale market-reported price fields, not retail prices or guaranteed farmer realization.
- Requires matching state, district, APMC/market, commodity, variety and unit before comparing records.
- Separates the market observation date from the date a user opened or downloaded a portal page.
- Explicitly treats missing, delayed, stale or conflicting records as unavailable/needs re-check; no old value is carried forward as current.
- Provides an official mismatch-reporting route through the relevant APMC/market committee or state marketing board without inventing contact details.

## Official sources

- e-NAM Agmarknet Price Dashboard: https://enam.gov.in/dashboard/agmarknet
- Open Government Data mandi dataset: https://data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi
- AGMARKNET: https://agmarknet.gov.in/

## Verification

- `issue-7884-mandi-market-rate-transparency.test.js` checks the source/date fields, wholesale-price caveat, official links and absence of hard-coded prices.
- The existing NSOC26 guide catalogue provides the checklist and session-only workflow automatically.

Issue: https://github.com/GoldRay19/Civic-Help-Setu/issues/7884
