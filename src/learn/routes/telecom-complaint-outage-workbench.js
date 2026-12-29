export default [
  {
    path: 'telecom-complaint-outage-workbench',
    title: 'Telecom Complaint Escalation & Network Outage Evidence Workbench',
    summary:
      'Organize provider complaint references (masked to last 4 characters), deduplicated outage evidence logs, billing dispute records, jurisdiction-separated escalation routes, source-provenance tracking with amendment history, and a redacted printable summary.',
    load: () =>
      import(
        '../../features/telecomComplaintOutageWorkbench/TelecomComplaintOutageWorkbench.jsx'
      ),
  },
];
