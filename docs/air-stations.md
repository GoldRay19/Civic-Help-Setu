# City air monitoring station explorer

Open Learn → City air monitoring stations at `/learn/air-stations`. The learning route registry discovers the module automatically. There is no live feed, user profile, or application submission.

## Data and scope

- The [Delhi environment department inventory](https://dpcc.delhigovt.nic.in/uploads/news/ae9ce818bf8b9e12ddb90177ce3108c7.pdf#page=11), section V, identifies DPCC continuous stations Alipur and Patparganj and their districts. IDs are local slugs. The inventory year does not establish present operation.
- The [DPCC Diwali assessment](https://dpcc.delhigovt.nic.in/uploads/news/fa4061f1f1e25af0ed518247b79eda6f.pdf) sections 3 and 4, chart positions 1 and 5, supplies PM10 and PM2.5 in micrograms per cubic metre. The initial import used indexed chart text. Direct PDF retrieval failed certificate validation. Keep the warning until the original chart labels and values can be independently checked over trusted HTTPS.
- The [2025 DPCC tender](https://www.dpcc.delhigovt.nic.in/uploads/news/670f0729f58742521e70b763a4e7e8b3.pdf#page=33) describes maintenance and recalibration obligations for contracted equipment. No completed work, relocation or instrument replacement at either site has been verified.
- Expected intervals are the two Diwali-day columns, 2022 and 2023, per station and pollutant. The exact sampling hours are unknown. Coverage equals numeric cells divided by expected columns times 100, rounded to one decimal. A numeric zero counts. A missing year or null is missing. Do not infer hourly availability, long-term trends, regulatory compliance or individual risk.

## Updates

Maintain data.js through reviewed commits. Keep stable IDs, version each import, record UTC ingestion and source checks, and review every 90 days or sooner for corrections. Keep original publication precision or null when unknown. Use a null URL for unavailable documents. Provide a warning for disputed values and withhold unconfirmed cells with null. Never infer an effective date from a report year. Extend the validation and authority mapping before adding other jurisdictions or units. Keep incompatible averaging periods separate.

Add station history entries with kind (Calibration, Maintenance, Relocation or Instrument change), date (YYYY-MM-DD), note and source key. Add the corresponding source record. Confirm the exact site and date before attributing work. Keep earlier events and record corrections and review reasons in Git. Use public GitHub issues for broken links, excluding personal information. The link opens a draft and requires the visitor to submit it on GitHub.

Run Vitest for src/features/airStations and src/learn/LearnRoutes.test.jsx. Tab through filters, choose East Delhi and PM2.5, compare the table with the two source columns, download CSV and check year, units, source and version. Check reset, failed imports, empty stations, unavailable links and narrow widths. No new dependencies or migrations.
