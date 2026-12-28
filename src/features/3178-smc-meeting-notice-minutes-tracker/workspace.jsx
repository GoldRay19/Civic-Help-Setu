import React, { useMemo, useState, useEffect } from 'react';

import './workspace.css';

import {
  SMC_SOURCE_CATALOG,
  SMCEngine,
  SMCMeetingNotice,
  SMCMeetingMinutes,
  SMCParentParticipation,
  redactPII,
} from './schema.js';

const cfg = {
  title: 'School Management Committee Meeting Notice, Minutes and Parent Participation Tracker',
  subtitle: 'SMC composition rules, meeting notices, minutes and parent participation using official education sources',
  summary:
    'Public guide and document index for SMC composition rules, meeting notices, minutes and parent participation. Explains applicable SMC structure and parent participation provisions. Indexes publicly available notices/minutes with school and meeting date. Provides a structured question/agenda preparation template for parents. Separates official minutes from community-submitted notes. Never publishes private student or parent contact details.',
  actions: [
    'Search SMC notices and minutes by state/region',
    'Filter by verification status (verified, partial, unverified, conflicting, expired, missing)',
    'View SMC meeting agenda preparation template',
    'Track parent participation across meetings',
    'Redact PII from community notes before display',
  ],
  verify: [
    'RTE Act 2009 Section 21 — SMC framework (central)',
    'State SMC meeting guidelines (Delhi, HP, and other states)',
    'PM POSHAN Parent & SMC Participation Circular',
    'SMC PII and Conflict-of-Interest Guidelines (2024)',
  ],
};

// Engine instance — data access through catalog; business rules through engine
function createEngine() {
  return new SMCEngine({
    sourceCatalog: SMC_SOURCE_CATALOG,
    area: 'central',
    pageSize: 20,
  });
}

export default function SMCWorkspace() {
  const engine = useMemo(() => createEngine(), []);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArea, setSelectedArea] = useState('central');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [view, setView] = useState('notices'); // 'notices' | 'minutes' | 'participation' | 'template'
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [sortBy, setSortBy] = useState('id');
  const [sortOrder, setSortOrder] = useState('asc');
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilterOptions, setStatusFilterOptions] = useState([
    'all',
    'verified',
    'partial',
    'unverified',
    'conflicting',
    'expired',
    'missing',
  ]);

  // Load records when engine catalog changes or area changes
  useEffect(() => {
    engine.loadRecords().catch((err) => {
      console.error('Failed to load SMC records:', err);
    });
  }, [engine]);

  // Computed: filtered and sorted records
  const pagedRecords = useMemo(() => {
    let records = engine._records || [];

    // Apply area filter
    if (selectedArea !== 'central') {
      records = records.filter((r) => r.jurisdiction?.scope === selectedArea);
    }

    // Apply status filter
    if (selectedStatus && selectedStatus !== 'all') {
      records = records.filter((r) => {
        const status = engine.getRecordStatus(r.id)?.status;
        return status === selectedStatus;
      });
    }

    // Apply search query
    if (searchQuery.trim()) {
      const results = engine.search(searchQuery.trim(), { area: selectedArea });
      records = records.filter((r) => results.some((rr) => rr.id === r.id));
    }

    // Sort
    records.sort((a, b) => {
      let aVal, bVal;
      switch (sortBy) {
        case 'id':
          aVal = a.id; bVal = b.id; break;
        case 'title':
          aVal = a.title; bVal = b.title; break;
        case 'status':
          aVal = engine.getRecordStatus(a.id)?.status || ''; bVal = engine.getRecordStatus(b.id)?.status || ''; break;
        case 'lastVerified':
          aVal = a.lastVerifiedDate || ''; bVal = b.lastVerifiedDate || ''; break;
        case 'published':
          aVal = a.publicationDate || ''; bVal = b.publicationDate || ''; break;
        default:
          aVal = a.id; bVal = b.id; break;
      }
      if (sortOrder === 'asc') return aVal.localeCompare(bVal);
      return bVal.localeCompare(aVal);
    });

    // Pagination
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    return records.slice(start, end);
  }, [engine, selectedArea, selectedStatus, searchQuery, page, pageSize, sortBy, sortOrder]);

  // Computed: pagination info
  const totalRecords = useMemo(() => {
    let records = engine._records || [];
    if (selectedArea !== 'central') {
      records = records.filter((r) => r.jurisdiction?.scope === selectedArea);
    }
    if (selectedStatus && selectedStatus !== 'all') {
      records = records.filter((r) => {
        const status = engine.getRecordStatus(r.id)?.status;
        return status === selectedStatus;
      });
    }
    if (searchQuery.trim()) {
      const results = engine.search(searchQuery.trim(), { area: selectedArea });
      records = records.filter((r) => results.some((rr) => rr.id === r.id));
    }
    return records.length;
  }, [engine, selectedArea, selectedStatus, searchQuery]);

  const totalPages = useMemo(() => Math.ceil(totalRecords / pageSize) || 1, [totalRecords, pageSize]);

  // Status filter applied count
  const visibleStatus = useMemo(() => {
    if (selectedStatus === 'all') return null;
    return selectedStatus;
  }, [selectedStatus]);

  // Handlers
  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
    setPage(1); // reset to first page on search
  };

  const handleAreaChange = (e) => {
    setSelectedArea(e.target.value);
    setPage(1);
  };

  const handleStatusChange = (e) => {
    setSelectedStatus(e.target.value);
    setPage(1);
  };

  const handlePageChange = (e, newPage) => {
    setPage(newPage);
  };

  const handleSortChange = (e, field) => {
    // Toggle order if same field, otherwise default to asc
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
    setPage(1);
  };

  // No toggle for status filter, just set it

  // View switching handler
  const handleViewChange = (newView) => {
    setView(newView);
    setPage(1);
    setSearchQuery(''); // clear search when changing view
  };

  // Pagination button handlers
  const handlePrevPage = () => {
    if (page > 1) setPage(page - 1);
  };

  const handleNextPage = () => {
    if (page < totalPages) setPage(page + 1);
  };

  // Empty state message
  const emptyState = () => {
    if (searchQuery.trim()) {
      return `No SMC notices/minutes found matching "${searchQuery}"${
        selectedArea !== 'central' ? ` in ${selectedArea}` : ''
      }.`;
    }
    if (selectedArea !== 'central') {
      return `No SMC notices/minutes available for ${selectedArea}.`;
    }
    return 'No SMC notices/minutes found. Use the filters to explore the catalog.';
  };

  // --- NOTICES VIEW ---
  if (view === 'notices') {
    return (
      <main className="cg-page smc-page">
        <header className="cg-hero">
          <span className="cg-kicker">SMC Notices</span>
          <h1>{cfg.title}</h1>
          <p>{cfg.summary}</p>
        </header>

        <section className="cg-filters">
          <div className="cg-filter-group">
            <label>Area/State:
              <select value={selectedArea} onChange={handleAreaChange}>
                <option value="central">All-India / Central</option>
                {cfg.verify.map((v, i) => (
                  <option key={`area-${i}`} value={v.toLowerCase().replace(/[^a-z]/g, '') || 'central'}>
                    {v}
                  </option>
                ))}
                {engine.getAreas().map((area, i) => (
                  <option key={`area-${i}`} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="cg-filter-group">
            <label>Verification Status:
              <select value={selectedStatus} onChange={handleStatusChange}>
                <option value="all">All statuses</option>
                {statusFilterOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="cg-filter-group">
            <label>Sort by:
              <select value={sortBy} onChange={(e) => handleSortChange(e, e.target.value)}>
                <option value="id">ID</option>
                <option value="title">Title</option>
                <option value="status">Status</option>
                <option value="lastVerified">Last Verified</option>
                <option value="published">Published Date</option>
              </select>
              <span>{sortOrder}</span>
            </label>
          </div>

          <div className="cg-filter-group">
            <label>Search:
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Search notices, titles, jurisdictions..."
                aria-label="Search SMC notices"
              />
            </label>
          </div>
        </section>

        <section className="cg-main">
          <section className="cg-records-list">
            {pagedRecords.length === 0 ? (
              <p>{emptyState()}</p>
            ) : (
              <div className="cg-record-grid">
                {pagedRecords.map((record) => {
                  const statusInfo = engine.getRecordStatus(record.id);
                  const summary = record.getSummary();
                  const isAccessible = engine.isRecordAccessible(record.id);

                  return (
                    <div key={record.id} className="cg-record-card">
                      <div className={`cg-record-status ${statusInfo.status}`}>
                        {statusInfo.status}
                      </div>
                      <h3 className="cg-record-title">
                        <a href={record.source?.url || '#'} target="_blank" rel="noopener">
                          {record.title}
                        </a>
                      </h3>
                      <div className="cg-record-meta">
                        <span>Jurisdiction: {summary.jurisdiction}</span>
                        <span>Status: {statusInfo.status}</span>
                        <span>Last verified: {summary.lastVerified}</span>
                        <span>Published: {summary.published}</span>
                        <span>Effective: {summary.effective}</span>
                      </div>
                      <p className="cg-record-desc">
                        {record.explanatoryTip || 'No description available.'}
                      </p>
                      {!isAccessible && (
                        <small className="cg-record-warning">
                          {statusInfo.status === 'stale' ? 'Stale — may need re-verification' : statusInfo.status === 'unverified' ? 'Unverified — verify before use' : ''}
                        </small>
                      )}
                      <div className="cg-record-actions">
                        <button
                          className="cg-btn-icon"
                          aria-label="View details"
                          onClick={() => window.open(record.source?.url || '#', '_blank')}
                        >
                          📖
                        </button>
                        <button
                          className="cg-btn-icon"
                          aria-label="Redact PII"
                          onClick={() => redactPII(record)}
                        >
                          🔒
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Pagination controls */}
          {totalPages > 1 && (
            <div className="cg-pagination">
              <button onClick={handlePrevPage} disabled={page <= 1} aria-label="Previous page">
                Prev
              </button>
              <span>
                Page {page} of {totalPages}
              </span>
              <button onClick={handleNextPage} disabled={page >= totalPages} aria-label="Next page">
                Next
              </button>
            </div>
          )}
        </section>

        <footer>
          <p>Sources: {cfg.verify.join(', ')}</p>
          <p>
            Never publishes private student or parent contact details. All published minutes redact PII.
          </p>
        </footer>
      </main>
    );
  }

  --- MINUTES VIEW ---
  if (view === 'minutes') {
    return (
      <main className="cg-page smc-page">
        <header className="cg-hero">
          <span className="cg-kicker">SMC Minutes</span>
          <h1>{cfg.title}</h1>
          <p>{cfg.summary}</p>
        </header>

        <section className="cg-filters">
          <div className="cg-filter-group">
            <label>Area/State:
              <select value={selectedArea} onChange={handleAreaChange}>
                <option value="central">All-India / Central</option>
                {engine.getAreas().map((area, i) => (
                  <option key={`m-area-${i}`} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="cg-filter-group">
            <label>Verification Status:
              <select value={selectedStatus} onChange={handleStatusChange}>
                <option value="all">All statuses</option>
                {statusFilterOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="cg-filter-group">
            <label>Sort by:
              <select value={sortBy} onChange={(e) => handleSortChange(e, e.target.value)}>
                <option value="id">ID</option>
                <option value="title">Title</option>
                <option value="status">Status</option>
                <option value="meetingDate">Meeting Date</option>
              </select>
              <span>{sortOrder}</span>
            </label>
          </div>

          <div className="cg-filter-group">
            <label>Search:
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Search meeting titles, schools..."
                aria-label="Search SMC minutes"
              />
            </label>
          </div>
        </section>

        <section className="cg-main">
          {engine._records && engine._records.length > 0 ? (
            <section className="cg-records-list">
              {pagedRecords.map((record) => {
                // Record should be SMCMeetingMinutes instance
                const minutesRecord = record;
                const statusInfo = minutesRecord.getStatus();
                const summary = minutesRecord.getSummary();

                return (
                  <div key={minutesRecord.id} className="cg-record-card">
                    <div className={`cg-record-status ${statusInfo.status}`}>
                      {statusInfo.status}
                    </div>
                    <h3 className="cg-record-title">{minutesRecord.title}</h3>
                    <div className="cg-record-meta">
                      <span>School ID: {summary.schoolId}</span>
                      <span>Meeting Date: {summary.meetingDate || 'not set'}</span>
                      <span>Status: {statusInfo.status}</span>
                      <span>Published: {summary.publishedDate || 'not set'}</span>
                      <span>Last Verified: {summary.lastVerified}</span>
                    </div>
                    <p className="cg-record-desc">
                      {minutesRecord.explanatoryTip || 'No description available.'}
                    </p>

                    <details>
                      <summary>View details</summary>
                      <div className="cg-details-body">
                        <div className="cg-detail-row">
                          <span className="cg-detail-label">Agenda Items:</span>
                          <span className="cg-detail-value">
                            {minutesRecord.agendaItems.length} items
                          </span>
                        </div>
                        <div className="cg-detail-row">
                          <span className="cg-detail-label">Resolutions:</span>
                          <span className="cg-detail-value">
                            {minutesRecord.resolutions.length} items
                          </span>
                        </div>
                        <div className="cg-detail-row">
                          <span className="cg-detail-label">Attendance:</span>
                          <span className="cg-detail-value">
                            {minutesRecord.attendance.length} entries
                          </span>
                        </div>
                        <div className="cg-detail-row">
                          <span className="cg-detail-label">Issued by:</span>
                          <span className="cg-detail-value">{minutesRecord.issuedBy}</span>
                        </div>
                        <div className="cg-detail-row">
                          <span className="cg-detail-label">Document URL:</span>
                          <a
                            href={minutesRecord.documentUrl || '#'}
                            target="_blank"
                            rel="noopener"
                          >
                            {minutesRecord.documentUrl || 'No document URL'}
                          </a>
                        </div>
                        <div className="cg-detail-row">
                          <span className="cg-detail-label">Jurisdiction:</span>
                          <span className="cg-detail-value">
                            {minutesRecord.jurisdiction?.scope || 'central'}
                          </span>
                        </div>
                      </div>
                    </details>

                    <div className="cg-record-actions">
                      <button
                        className="cg-btn-icon"
                        aria-label="View official minutes"
                        onClick={() => {
                          const url = minutesRecord.documentUrl || '#';
                          window.open(url, '_blank');
                        }}
                      >
                        📄
                      </button>
                      <button
                        className="cg-btn-icon"
                        aria-label="Redact PII from minutes"
                        onClick={() => redactPII(minutesRecord)}
                      >
                        🔒
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>
          ) : (
            <p>{emptyState()}</p>
          )}
        </section>

        {totalPages > 1 && (
          <div className="cg-pagination">
            <button onClick={handlePrevPage} disabled={page <= 1} aria-label="Previous page">
              Prev
            </button>
            <span>Page {page} of {totalPages}</span>
            <button onClick={handleNextPage} disabled={page >= totalPages} aria-label="Next page">
              Next
            </button>
          </div>
        )}

        <footer>
          <p>Sources: {cfg.verify.join(', ')}</p>
          <p>
            Official minutes separated from community notes. Parent full names and student details
            are always redacted before publication. PII never published.
          </p>
        </footer>
      </main>
    );
  }

  --- PARTICIPATION VIEW ---
  if (view === 'participation') {
    return (
      <main className="cg-page smc-page">
        <header className="cg-hero">
          <span className="cg-kicker">Parent Participation</span>
          <h1>{cfg.title}</h1>
          <p>{cfg.summary}</p>
        </header>

        <section className="cg-filters">
          <div className="cg-filter-group">
            <label>School ID:
              <input
                type="text"
                value={''}
                onChange={}
                placeholder="School ID (optional)"
                aria-label="School ID filter"
              />
            </label>
          </div>

          <div className="cg-filter-group">
            <label>Status:
              <select>
                <option value="all">All statuses</option>
                <option value="tracked">tracked</option>
                <option value="verified">verified</option>
                <option value="partial">partial</option>
                <option value="unverified">unverified</option>
              </select>
            </label>
          </div>

          <div className="cg-filter-group">
            <label>Has recent participation (within 90 days):
              <select>
                <option value="all">All</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </label>
          </div>
        </section>

        <section className="cg-main">
          {engine._records && engine._records.length > 0 ? (
            <section className="cg-records-list">
              {/* Show parent participation records from the catalog */}
              {engine._records
                .filter((r) => r.id.startsWith('SMC-IN-COMM-') || r.title.includes('Participation'))
                .map((record) => {
                  const participation = SMCParentParticipation.fromPlain({
                    id: record.id,
                    parentId: record.id.replace('SMC-IN-', ''),
                    schoolId: record.jurisdiction?.scope || 'central',
                    meetingIds: [],
                    agendaItemsRaised: [],
                    feedbackProvided: record.explanatoryTip || '',
                    preferredContactMethod: 'school',
                    lastMeetingDate: record.lastVerifiedDate,
                    totalMeetings: 1,
                    participationRate: 100,
                    verificationStatus: record.verificationStatus,
                  });

                  const status = participation.getStatus();
                  const summary = participation.getSummary();

                  return (
                    <div key={record.id} className="cg-record-card">
                      <div className={`cg-record-status ${status.status}`}>
                        {status.status}
                      </div>
                      <h3 className="cg-record-title">{record.title}</h3>
                      <div className="cg-record-meta">
                        <span>Participation Rate: {summary.participationRate}%</span>
                        <span>Total Meetings: {summary.totalMeetings}</span>
                        <span>Last Meeting: {summary.lastMeetingDate || 'not set'}</span>
                        <span>Status: {status.status}</span>
                      </div>
                      <p className="cg-record-desc">
                        {participation.feedbackProvided || 'No feedback recorded.'}
                      </p>
                      <details>
                        <summary>View participation details</summary>
                        <div className="cg-details-body">
                          <div className="cg-detail-row">
                            <span className="cg-detail-label">Agenda Items Raised:</span>
                            <span className="cg-detail-value">
                              {summary.agendaItemsRaisedCount}
                            </span>
                          </div>
                          <div className="cg-detail-row">
                            <span className="cg-detail-label">Preferred Contact:</span>
                            <span className="cg-detail-value">
                              {summary.preferredContactMethod}
                            </span>
                          </div>
                          <div className="cg-detail-row">
                            <span className="cg-detail-label">Recent Participation:</span>
                            <span className="cg-detail-value">
                              {participation.hasRecentParticipation() ? 'Yes (within 90 days)' : 'No'}
                            </span>
                          </div>
                        </div>
                      </details>
                      <div className="cg-record-actions">
                        <button className="cg-btn-icon" aria-label="Redact PII">
                          🔒
                        </button>
                      </div>
                    </div>
                  );
                })}
            </section>
          ) : (
            <p>{emptyState()}</p>
          )}
        </section>

        <footer>
          <p>Sources: {cfg.verify.join(', ')}</p>
          <p>
            Community notes labeled "unverified" must not contain PII. Always cross-reference with
            official minutes before acting on information.
          </p>
        </footer>
      </main>
    );
  }

  --- TEMPLATE VIEW ---
  if (view === 'template') {
    return (
      <main className="cg-page smc-page">
        <header className="cg-hero">
          <span className="cg-kicker">Agenda Template</span>
          <h1>{cfg.title}</h1>
          <p>{cfg.summary}</p>
        </header>

        <section className="cg-main">
          <div className="cg-template-box">
            <h2>SMC Meeting Agenda Preparation Template for Parents</h2>

            <p>
              Use this template to prepare agenda items for School Management Committee meetings.
              Keep submissions concise and PII-free. Submit to the SMC convener at least 3 days
              before the meeting.
            </p>

            <form className="cg-agenda-form">
              <div className="cg-form-row">
                <label>Agenda Item <span className="cg-required">*</span></label>
                <input
                  type="text"
                  placeholder="e.g., Mid-day meal quality, SMC meeting frequency, playground safety"
                  aria-label="Agenda item"
                />
              </div>

              <div className="cg-form-row">
                <label>Supporting Question or Concern</label>
                <textarea
                  rows="3"
                  placeholder="What specific issue would you like the SMC to address? What evidence or context can you share?"
                  aria-label="Supporting question/concern"
                />
              </div>

              <div className="cg-form-row">
                <label>Desired Outcome</label>
                <input
                  type="text"
                  placeholder="e.g., Improve meal quality, increase meeting frequency, install shade structure"
                  aria-label="Desired outcome"
                />
              </div>

              <div className="cg-form-row">
                <label>Proposed Resolution</label>
                <textarea
                  rows="3"
                  placeholder="What specific action or change do you propose? What should the SMC decide?"
                  aria-label="Proposed resolution"
                />
              </div>

              <div className="cg-form-row">
                <label>Supporting Documents (optional)</label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.jpg,.png"
                  aria-label="Supporting documents"
                />
                <small>
                  Attach any relevant documents without publishing student identities or parent contacts.
                </small>
              </div>

              <div className="cg-form-row">
                <label>Jurisdiction/State</label>
                <select>
                  <option value="central">All-India / Central</option>
                  {engine.getAreas().map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </div>

              <div className="cg-form-actions">
                <button type="submit" className="cg-btn-primary">
                  Prepare Agenda Item
                </button>
                <button type="button" className="cg-btn-secondary" onClick={() => window.print()}>
                  Print Template
                </button>
              </div>
            </form>

            <div className="cg-template-notes">
              <h3>Usage Guidelines</h3>
              <ul>
                <li>
                  Submit your prepared agenda item to the SMC convener at least 3 days before the
                  meeting. Keep submissions concise and PII-free.
                </li>
                <li>
                  Do not publish student names, parent contact details, Aadhaar numbers, or any
                  other personal information in your agenda item.
                </li>
                <li>
                  Cross-reference any concerns with the official SMC minutes before escalating
                  externally.
                </li>
                <li>
                  If your request involves a medical or dietary accommodation for a child, submit
                  a written request to the Headmaster and SMC without sharing medical records.
                </li>
              </ul>
            </div>
          </div>
        </section>

        <footer>
          <p>Source: SMC-IN-SMCF-006 — SMC Meeting Agenda Preparation Template</p>
          <p>
            Template URL: https://pmposhan.education.gov.in/Files/SMC-Agenda-Template
          </p>
          <p>
            Never publishes private student or parent contact details.
          </p>
        </footer>
      </main>
    );
  }

  --- DEFAULT ---
  return (
    <main className="cg-page smc-page">
      <header className="cg-hero">
        <span className="cg-kicker">SMC Tracker</span>
        <h1>{cfg.title}</h1>
        <p>{cfg.summary}</p>
      </header>

      <section className="cg-main">
        <p>{emptyState()}</p>

        <div className="cg-action-buttons">
          <button onClick={() => setView('notices')} className="cg-btn">
            View SMC Notices
          </button>
          <button onClick={() => setView('minutes')} className="cg-btn">
            View SMC Minutes
          </button>
          <button onClick={() => setView('participation')} className="cg-btn">
            View Parent Participation
          </button>
          <button onClick={() => setView('template')} className="cg-btn">
            Agenda Preparation Template
          </button>
        </div>

        <p className="cg-subtitle">
          Navigate using the tabs above: Notices (index of official notices/minutes), Minutes
          (detailed meeting records), Participation (parent tracking), or Template (agenda
          preparation for parents).
        </p>
      </section>

      <footer>
        <p>Sources: {cfg.verify.join(', ')}</p>
        <p>
          Never publishes private student or parent contact details. All published minutes redact PII.
        </p>
      </footer>
    </main>
  );
}
