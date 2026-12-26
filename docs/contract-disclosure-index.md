# Contract disclosure index (#6146)

Open **Open Contracting → Open disclosure index** at `/open-contracting`.
This read-only panel extends the contract timeline. It never joins user imports,
analytics fixtures or private reviewer queues to the public index.

## Coverage and provenance

- [CAG Report 12 of 2024, Union commercial audit](https://cag.gov.in/en/audit-report/details/121126)
  was tabled on 16 December 2024. Chapter VII, paragraph 7.1 links the Mundka
  award, security, certificate and defect references. These are audit extracts,
  not the underlying instruments. February 2014 has month precision.
- [NHAI award register](https://nhai.gov.in/nhai/sites/default/files/mix_file/MIS_Awarded_year_03-02-2025.pdf)
  uses the existing contract trace seed, page 1 row 1. Its date is the award
  date. No release or certificate is inferred from the award.
- Both are agency-specific. A work location does not make these state or
  municipal rules. The responsible agency handles requests and decisions.

## Editorial controls

Maintainers review changes in Git. No browser role can publish a record.
For a correction, open a repository issue with the public reference, page
and discrepancy only. Never include personal records or guarantee numbers.

1. Verify the issuer, official host, project, agency and jurisdiction against
   the document. Add the approved scope to disclosureModel.js for new projects.
2. Append a snapshot to disclosures.js with a stable ID, next integer version,
   title, URL, dated event or publication and its label, UTC check time, status,
   review reason and dated events. Preserve earlier versions. Cite the changed
   clause or amendment in the review note. Git supplies reviewer and change history.
3. Use one event per kind and date, combining related entries. Keep month precision
   when the day is unknown. Flag contradictions with conflict text. Do not mark
   absent references as failures. Set unavailable for inaccessible sources and
   unverified for unresolved provenance. Revisit within 90 days. Staleness is a
   reminder for manual review, not a live check of the issuing website.
4. Have another maintainer check the cited pages, history, and dated claims.
   Run the workspace and contractTrace tests, then check keyboard selection,
   narrow screens, unavailable sources, local recovery and print preview.

Only checklist option numbers, record ID and version are saved on explicit
download. The file is unencrypted. Restore only matching versions. There is
no server write, storage migration or new dependency. Revert the feature commit
to roll back. Keep English copy and option labels separate from stored codes
when adding translations.
