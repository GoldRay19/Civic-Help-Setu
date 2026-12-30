export const CASE_REVIEW_ITEMS = [
  {
    "id": "case-check-1",
    "label": "Hostel-owning department identified",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-2",
    "label": "Current prospectus and admission notice checked",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-3",
    "label": "Beneficiary category and eligibility source confirmed",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-4",
    "label": "Application and renewal dates recorded",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-5",
    "label": "Published fees and deposits checked",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-6",
    "label": "Waiting-list stage distinguished from final allotment",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-7",
    "label": "Resident grievance authority identified",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-8",
    "label": "Student identity and resident roster kept private",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  }
];

export function evaluateCaseReview(checked = {}) {
  const completed = CASE_REVIEW_ITEMS.filter((item) => Boolean(checked[item.id])).length;
  const missing = CASE_REVIEW_ITEMS.filter((item) => !checked[item.id]);
  return { completed, total: CASE_REVIEW_ITEMS.length, percent: Math.round((completed / Math.max(CASE_REVIEW_ITEMS.length, 1)) * 100), missing, complete: missing.length === 0 };
}

export function suggestedCaseChecks(checked = {}) {
  return CASE_REVIEW_ITEMS.filter((item) => !checked[item.id]).slice(0, 4);
}
