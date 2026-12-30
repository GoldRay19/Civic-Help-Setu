/**
 * @file state-pds-ration-stock-allocation-fps-exception-monitor.js
 * @description Auto-discovered Learn route entry for Issue #5801.
 */

export default [
  {
    path: 'state-pds-ration-stock-allocation-fps-exception-monitor',
    title: 'State PDS Ration Stock Allocation & Fair Price Shop Exception Monitor',
    summary:
      'Source-linked transparency workspace and multi-step citizen preparation workflow for state ration stock allocation notices, Fair Price Shop exceptions, strict jurisdiction separation, notice version comparison, accessible visual summaries, privacy-safe local drafts, and role-aware public info review.',
    load: () =>
      import(
        '../../features/statePdsAllocationExceptionMonitor/StatePdsAllocationExceptionMonitor.jsx'
      ),
  },
];
