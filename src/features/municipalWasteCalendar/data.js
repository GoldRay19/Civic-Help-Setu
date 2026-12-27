export const FEATURE = {
  id: 'municipal-waste-segregation-calendar',
  title: "Municipal Household Waste Segregation Collection Calendar Finder",
  summary: "A source-first citizen workspace for municipal household waste segregation collection calendar finder.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    {
      id: 'municipal-waste-segregation-calendar-1',
      label: "Identify the municipal body and ward responsible for collection.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'municipal-waste-segregation-calendar-2',
      label: "Locate the official solid-waste collection calendar or public notice.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'municipal-waste-segregation-calendar-3',
      label: "Record dry, wet and special-waste categories only as defined locally.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'municipal-waste-segregation-calendar-4',
      label: "Capture published collection days and time windows exactly as stated.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'municipal-waste-segregation-calendar-5',
      label: "Check whether collection schedules differ by ward or housing type.",
      group: "Service details",
      required: true,
    },
    {
      id: 'municipal-waste-segregation-calendar-6',
      label: "Record official instructions for bulky, sanitary or household hazardous waste.",
      group: "Service details",
      required: true,
    },
    {
      id: 'municipal-waste-segregation-calendar-7',
      label: "Identify the authority's missed-collection complaint channel.",
      group: "Service details",
      required: false,
    },
    {
      id: 'municipal-waste-segregation-calendar-8',
      label: "Check whether festival or holiday changes have been published.",
      group: "Service details",
      required: false,
    },
    {
      id: 'municipal-waste-segregation-calendar-9',
      label: "Record the notice's effective period and revision date.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'municipal-waste-segregation-calendar-10',
      label: "Separate municipal collection guidance from private waste service adverts.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'municipal-waste-segregation-calendar-11',
      label: "Avoid presenting an unverified schedule as a guaranteed pickup.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'municipal-waste-segregation-calendar-12',
      label: "Record official source URLs and last verification dates.",
      group: "Contacts and source review",
      required: false,
    },
  ],
};

export const EMPTY_SOURCE = {
  authority: '',
  jurisdiction: '',
  reference: '',
  url: '',
  publishedAt: '',
  verifiedAt: '',
  section: '',
  state: 'unverified',
};
