export default [{
  path: 'public-land-lease-record-linker',
  title: 'Public Land Lease Notice and Objection Record Linker',
  summary: 'Build a source-backed timeline of published lease notices, objections, hearings, decisions, and renewal orders. Explicit and inferred links stay distinct; this workspace does not determine title or legality.',
  load: () => import('../../features/publicLandLeaseRecordLinker/Workspace.jsx'),
}];
