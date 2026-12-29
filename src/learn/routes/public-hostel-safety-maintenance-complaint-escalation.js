export default [
  {
    path: 'public-hostel-safety-maintenance-complaint-escalation',
    title: 'Public Hostel Safety, Maintenance and Student Complaint Escalation',
    summary:
      'Jurisdiction-aware civic guide covering central, state, district, and local-body/campus authorities for public hostel safety, maintenance, mess hygiene, fee disputes, accessibility barriers, and anti-ragging or harassment escalation. Shows official links, source freshness, document checklists, process stages, status explanations, and safe escalation options with strict data minimization. Information and navigation aid only — not a government service, legal determination, or emergency dispatch system.',
    load: () =>
      import(
        '../../features/publicHostelSafetyComplaintEscalation/PublicHostelSafetyComplaintEscalationGuide.jsx'
      ),
  },
];
