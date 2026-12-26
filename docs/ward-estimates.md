# Ward allocation comparisons (#6144)

Open **Ward Public Works Budget-to-Outcome Explorer → Compare budget years**
at `/ward-works-explorer` or `/ward-budget-outcome`. The separate works
ledger below the panel is not joined to these statements.

## Source coverage

The Mechanical and Electrical Department of the Municipal Corporation of Greater
Mumbai published the project works disclosures. See the Burial and Cremations
tables in the four PDFs linked in `src/features/wardEstimates/statements.js`.
The dates are effective reporting cut-offs, not inferred publication dates.
The archive is a manual extract, not a feed of current spending.

| Cut-off | Column | G/North 503400348 | K/West 503400654 |
| --- | --- | ---: | ---: |
| 2013-03-31 | Revised | 617 | Not indexed |
| 2013-12-31 | Budget | 1872 | 400 |
| 2014-03-31 | Revised | 1746 | 100 |
| 2014-12-31 | Budget | 10 | 300 |

Amounts above are thousands of rupees. The interface converts to rupees once.
These are project lines in named wards, never ward totals. Match the project
name and general ledger code. A changed cost centre requires confirmation.
A source dash maps to null. Work orders, project cost and progress are separate
from expenditure. The latest statement in each April–March year supplies the
expenditure cut-off. Never sum cumulative releases. Compare spending only
through the same month and day in both years.

## Editorial controls

- Maintainers review public documents through Git. Report a correction with
  the public PDF, table, ledger code and reporting period only. The browser
  cannot publish or edit statements. Git retains author, time and review history.
- Verify issuer, municipal scope, ledger, host, accounting unit and row against
  the original. Scope and ledger mappings live in model.js. Add new authorities
  in separate scopes with their own approved hosts and matching rules.
- Add dated entries to statements.js. Preserve prior versions. Within one
  ledger, financial year and estimate column, increment version from 1,
  use a later UTC check time and record the amendment reason in review.
  Separate the two estimate columns. Use a null amount for missing values.
- Recheck at least every 90 days and whenever corrections are published.
  Mark uncertain, conflicting and unreachable sources unverified, conflicting
  and unavailable respectively. The app does not probe external URLs.
- Run Vitest for wardEstimates, WardWorksExplorerWorkspace,
  wardWorksBudgetOutcomeService and budgetToServiceExplainerService.

## Manual verification

1. Select G/North. FY 2013–14 should show a ₹1,26,000 reduction and explicit
   zero spending. The next December figure must not be compared with March.
2. Select K/West. The changed cost centre should block the revision difference.
3. Use Tab and Space to mark checks, save, change wards and return. Restore
   should recover only the same statement versions. Clearing removes that draft.
4. In print preview check the dates, URLs and unofficial checks. Verify mobile
   wrapping and offline messaging. Block storage and confirm printing still works.

Only boolean choices are saved explicitly in session storage. Keys include
public project and version metadata. No uploads, account, new dependency or
database migration. Revert the feature commit to remove the panel.
