# Student Competitive Exam Fee Reimbursement Scheme Finder (Issue #4801)

## Purpose

Compare possible public exam-fee support routes without treating waivers, reimbursements and direct payments as the same benefit. Scheme availability and eligibility must be confirmed from the current official notice for the student's jurisdiction and examination.

## User workflow

1. Write down the exact competitive examination, conducting body, application year and fee head shown in the official exam notification.
2. Search the responsible state, central or institutional welfare department for a current fee-support notice. Record the scheme name, jurisdiction, publication date and academic or financial year.
3. Classify the support correctly: an upfront fee waiver, reimbursement after payment, direct payment to an examination body and a general scholarship are different arrangements.
4. Compare the notice's covered examinations, applicant category, domicile or institution conditions, income or academic criteria and any exclusions. Mark missing conditions as unknown rather than assuming eligibility.
5. Check whether the notice requires prior approval before paying the exam fee. Never assume a paid fee can be reimbursed later unless the current rule explicitly says so.
6. Prepare only the listed evidence, such as the exam application acknowledgement or fee receipt, and submit through the official portal or office named in the notice.
7. Record the submission acknowledgement and use the authority's published channel to ask about a claim or correction. Do not infer claim status from an exam portal payment status.
8. If no current notice can be found, treat the scheme as unverified and contact the relevant department or institution before relying on reimbursement.

## Data and verification boundaries

This finder does not list unverified schemes or promise reimbursement. A user-added source is marked unverified until independently checked; never pay a fee on the assumption that support will be approved.

The shared guide workspace stores checklist progress, notes and user-added source links in the user's browser. User-added links are labelled as unverified; they are not represented as government-verified facts. No application is submitted and no official status is fetched automatically.

## Validation

Run:

```bash
npx vitest run src/pages/StudentCompetitiveExamFeeReimbursementFinder.test.jsx
npm run lint
npm run build
```
