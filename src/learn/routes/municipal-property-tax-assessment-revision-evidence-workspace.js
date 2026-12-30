export default [
  {
    path: 'municipal-property-tax-assessment-revision-evidence-workspace',
    title: 'Municipal Property Tax Assessment Revision and Citizen Objection Evidence Workspace',
    summary:
      'Source-linked citizen transparency workspace for understanding municipal property tax assessment revisions, checking notice provenance and version changes, preparing redacted objection evidence locally, tracking auditable public-record events, and reviewing public information updates.',
    load: () =>
      import(
        '../../features/municipalPropertyTaxRevisionWorkspace/MunicipalPropertyTaxRevisionWorkspace.jsx'
      ),
  },
];
