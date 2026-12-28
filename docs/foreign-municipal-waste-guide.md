# Foreign Municipal Waste and Recycling Service Access Guide (#4084)

## Coverage
This release provides selected municipal waste routes in Toronto, Canada and New York City, United States. It is not a global directory. Waste collection, recycling and bulky-item responsibilities depend on the local authority, property type, waste stream and current contract.

## Toronto, Canada
- City garbage, organics and recycling: https://www.toronto.ca/services-payments/recycling-organics-garbage/
- City Waste Wizard: https://www.toronto.ca/services-payments/recycling-organics-garbage/waste-wizard/
- Drop-off depot accepted items: https://www.toronto.ca/services-payments/recycling-organics-garbage/drop-off-depots/accepted-items/
- Waste and litter reporting: https://www.toronto.ca/home/311-toronto-at-your-service/waste-and-litter/
- Circular Materials Toronto: https://www.circularmaterials.ca/toronto/
- Oversized and metal items: https://www.toronto.ca/services-payments/recycling-organics-garbage/houses/oversized-metal-items/

**Important 2026 change:** Toronto residential recycling collection responsibility moved to Circular Materials from January 1, 2026. Residents should use current Circular Materials instructions for residential recycling and the City for the services that remain under municipal responsibility. Do not rely on older City blue-bin instructions.

The City provides different instructions for houses, apartments / condominiums and non-residential properties. Oversized-item collection has its own accepted-item and fee conditions. Drop-off depots may restrict accepted materials and charge fees.

## New York City, United States
- DSNY residential collection: https://www.nyc.gov/site/dsny/collection/residents.page
- DSNY recycling: https://www.nyc.gov/site/dsny/collection/residents/recycling.page
- DSNY large items: https://www.nyc.gov/site/dsny/collection/get-rid-of/large-items.page
- NYC 311: https://portal.311.nyc.gov/
- DSNY overview: https://www.nyc.gov/site/dsny/about/about-dsny.page

DSNY has separate set-out requirements for trash, recycling and compost. Building size can change the required trash-container approach. Special disposal rules apply to some appliances, electronics, mattresses, tires, construction debris and hazardous items.

**Important bulky-item note:** DSNY currently states that large-item pickup appointments are no longer offered. Follow the published curbside instructions and item-specific special disposal rules.

## Official instructions vs general guidance
Each route separates official municipal instructions from general practical guidance. The exact current municipal page, bylaw, service notice and building-specific direction take priority. General suggestions are not legal requirements.

## Time-sensitive information
Collection calendars, holiday schedules, set-out windows, accepted materials, provider responsibility, depot fees, special-item requirements and complaint channels can change. The UI shows a last-reviewed date and asks users to re-open the official source before acting.

## Evidence and reporting
The preparation checklist asks users to identify the correct authority, waste category, collection date and public service location. Photographs should be taken only if safe and permitted, avoiding unnecessary faces, number plates or unrelated private information. Do not touch unknown chemicals, sharps, batteries or hazardous materials. Do not confront suspected dumpers or enter restricted areas.

## Privacy
The tool does not request passport numbers, immigration details, account passwords, payment credentials or home access codes. A private note is not submitted to the municipality. Submit location and contact information only through the official municipal reporting portal when required.

## Empty and error states
The guide provides loading, error, empty-result and retry states. A missing entry does not mean the local authority lacks a service. Use the municipal website or 311 / equivalent official channel to identify the correct service.

## Navigation
Open **Learn → Foreign Municipal Waste and Recycling Service Access Guide** or visit `/learn/foreign-municipal-waste-guide`.

## Tests
```bash
npx vitest run src/features/foreign-municipal-waste-guide
```
