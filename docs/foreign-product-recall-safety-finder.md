# Foreign Product Recall and Consumer Safety Alert Finder for Indian Buyers (#4080)

## Purpose and limitations
This guide helps buyers discover official recall and safety-alert databases in overseas markets, prepare product-specific search terms and compare an official notice against the product they purchased. It does not run a live cross-country search, certify product safety, determine the legal status of every product sold in India or guarantee a refund / replacement.

## Official recall databases

### United States
- Consumer Product Safety Commission (CPSC): https://www.cpsc.gov/Recalls
- Food and Drug Administration (FDA): https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts
- National Highway Traffic Safety Administration (NHTSA): https://www.nhtsa.gov/recalls
- Report an unsafe consumer product: https://www.saferproducts.gov/

CPSC covers many general consumer products and provides recall / safety warning search and data resources. FDA notices cover certain FDA-regulated food, medicine and medical-device recalls; the FDA page notes that not all recalls are necessarily posted there.

### Canada
- Health Canada Recalls and Safety Alerts: https://recalls-rappels.canada.ca/en
- Report a consumer product incident: https://www.canada.ca/en/health-canada/services/consumer-product-safety/report-incident.html

The database includes consumer product, food, health product and vehicle recalls / advisories. Check the affected products and distribution details in the original alert.

### United Kingdom
- Office for Product Safety and Standards (OPSS): https://www.gov.uk/product-safety-alerts-reports-recalls
- Report an unsafe product: https://www.gov.uk/guidance/consumer-product-safety-report-an-unsafe-product

Check whether the notice is a product safety alert, report or recall and compare the affected model / batch identifiers.

### European Union
- Safety Gate: https://ec.europa.eu/safety-gate-alerts/screen/search

Safety Gate is the EU rapid alert system for dangerous non-food products. Check the reporting country, exact product description, risk and measure.

### Australia
- Product Safety Australia: https://www.productsafety.gov.au/recalls
- Report an unsafe product: https://www.productsafety.gov.au/report-an-unsafe-product

Use the exact product name, brand, model, supplier and affected batch / serial range.

### Singapore
- Consumer Product Safety Office — International Product Recalls: https://www.consumerproductsafety.gov.sg/consumers/international-product-recalls/

This is a discovery directory linking to overseas databases. Open the original issuing authority notice before relying on a result.

### International discovery
- OECD Global Recalls Portal: https://globalrecalls.oecd.org/

Use aggregated results to discover possible recalls, then verify the original national regulator notice because source coverage and update timing may differ.

### India — buyer grievance
- National Consumer Helpline: https://consumerhelpline.gov.in/

This is an Indian consumer grievance channel, not a foreign recall database. If an overseas product was bought from an Indian seller or marketplace, keep the invoice, listing and seller correspondence privately and use the appropriate Indian grievance route. Also check the original foreign regulator notice and the relevant Indian regulator for the product category.

## Product identifier workflow
1. Record the product name, brand / manufacturer, model or product code and lot / batch / serial range from the product label.
2. Select the market where the product was sold or manufactured, as relevant to the recall notice.
3. Search the official regulator database using exact product identifiers and date / category filters.
4. Compare product photographs, affected model / serial / batch range, production dates, hazard description and distribution region.
5. Read the complete original notice and check whether it has been updated or the remedy has changed.
6. Contact the seller or manufacturer through independently verified official contact details.
7. Keep purchase evidence and recall notices privately.

## Remedy and health precautions
Follow the issuing authority's exact stop-use, repair, replacement, refund or disposal instructions. A recall remedy can change or become unavailable. For food, medicine or medical devices, seek appropriate professional advice about safe next steps; do not stop prescribed treatment based only on a search result.

If a product caused injury or illness, use the appropriate official incident-reporting route and seek medical care as needed.

## Privacy
The search builder uses product identifiers only. Do not enter order numbers, payment information, home address or personal identity details. Keep invoices, customer account information and private contact details out of public posts.

## Source freshness
The UI displays a last-reviewed date and freshness state. Recall notices and remedies may be updated after publication. Re-open the original regulator notice before acting.

## Navigation
Open **Learn → Foreign Product Recall and Consumer Safety Alert Finder** or visit `/learn/foreign-product-recall-safety-finder`.

## Tests
```bash
npx vitest run src/features/foreign-product-recall-safety-finder
```
