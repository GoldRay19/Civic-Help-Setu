export default [
  {
    path: 'government-hostel-essential-facility-complaint-assistant',
    title: 'Government Hostel Essential-Facility Complaint and Inspection Request Assistant',
    summary:
      'Guided reporting checklist and escalation assistant for students and guardians seeking repairs or inspections for drinking water, sanitation, electricity, accessibility, room maintenance, and basic safety in government-run hostels — without collecting sensitive student records.',
    load: () =>
      import(
        '../../features/hostelFacilityComplaintAssistant/HostelFacilityComplaintAssistant.jsx'
      ),
  },
];
