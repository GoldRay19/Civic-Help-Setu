import {
  COMMITMENT_CATEGORIES,
  DEFAULT_REFERENCE_DATE,
  REQUIRED_DOCUMENT_TYPES,
  convertAreaFromHectares,
  convertCapacityFromMw,
  evaluateFreshness,
  getLabelById,
  normalizeAreaToHectares,
  normalizeCapacityToMw,
  roundMetric,
  ACRES_PER_HECTARE,
} from './models.js';
import { UNIVERSAL_CONSULTATION_QUESTIONS } from './dataset.js';
import { formatCsvRow, redactSensitiveText } from './privacy.js';

export function summarizeParcelsByOwnership(project) {
  const parcels = Array.isArray(project?.parcels) ? project.parcels : [];
  const totalsByOwnership = {
    government_owned: 0,
    private: 0,
    community: 0,
    mixed: 0,
    not_stated: 0,
  };
  let totalKnownHectares = 0;
  const unconvertibleParcels = [];
  const phaseSet = new Set();

  for (const p of parcels) {
    if (p.phaseId) phaseSet.add(p.phaseId);
    const ownership = Object.prototype.hasOwnProperty.call(totalsByOwnership, p.ownershipType)
      ? p.ownershipType
      : 'not_stated';
    const ha =
      typeof p.areaHectares === 'number' && Number.isFinite(p.areaHectares)
        ? p.areaHectares
        : normalizeAreaToHectares(p.originalArea, p.originalUnit).value;

    if (ha === null) {
      unconvertibleParcels.push({
        id: p.id,
        publicNoticeRef: p.publicNoticeRef,
        originalArea: p.originalArea,
        originalUnit: p.originalUnit,
        reason: normalizeAreaToHectares(p.originalArea, p.originalUnit).reason,
      });
    } else {
      totalsByOwnership[ownership] = roundMetric(totalsByOwnership[ownership] + ha);
      totalKnownHectares = roundMetric(totalKnownHectares + ha);
    }
  }

  return {
    parcelCount: parcels.length,
    phaseCount: Math.max(phaseSet.size, Array.isArray(project?.phases) ? project.phases.length : 0),
    totalKnownHectares,
    totalsByOwnership,
    ownershipTypesPresent: Object.entries(totalsByOwnership)
      .filter(([, ha]) => ha > 0)
      .map(([type]) => type),
    unconvertibleParcels,
  };
}

export function summarizePhases(project) {
  const declaredPhases = Array.isArray(project?.phases) ? project.phases : [];
  const parcels = Array.isArray(project?.parcels) ? project.parcels : [];
  const commitments = Array.isArray(project?.commitments) ? project.commitments : [];

  const phaseIds = new Set(declaredPhases.map((p) => p.id));
  for (const p of parcels) {
    if (p.phaseId) phaseIds.add(p.phaseId);
  }

  return [...phaseIds].map((phaseId) => {
    const meta = declaredPhases.find((p) => p.id === phaseId) || {
      id: phaseId,
      label: phaseId,
      targetYear: null,
      statusLabel: 'Phase reference',
    };
    const phaseParcels = parcels.filter((p) => p.phaseId === phaseId);
    const knownHa = phaseParcels.reduce((sum, p) => {
      const val =
        typeof p.areaHectares === 'number'
          ? p.areaHectares
          : normalizeAreaToHectares(p.originalArea, p.originalUnit).value;
      return val !== null ? roundMetric(sum + val) : sum;
    }, 0);
    const phaseMilestones = commitments.flatMap((c) =>
      (c.milestones || []).filter((m) => m.phaseId === phaseId)
    );
    return {
      ...meta,
      parcelCount: phaseParcels.length,
      knownHectares: knownHa,
      hasUnconvertibleUnit: phaseParcels.some(
        (p) =>
          p.areaHectares === null &&
          !normalizeAreaToHectares(p.originalArea, p.originalUnit).convertible
      ),
      milestoneCount: phaseMilestones.length,
    };
  });
}

export function detectDocumentAndRevisionFlags(project, referenceDate = DEFAULT_REFERENCE_DATE) {
  const flags = [];
  if (!project) return flags;

  const docs = Array.isArray(project.documents) ? project.documents : [];
  const freshness = evaluateFreshness(project.sourceRecord?.lastVerifiedDate, referenceDate);

  if (freshness.state === 'stale') {
    flags.push({
      id: `${project.id}:stale`,
      projectId: project.id,
      projectName: project.name,
      severity: 'high',
      code: 'stale_record',
      title: 'Stale Verification Date',
      detail: `${freshness.label}. Re-check primary notices before relying on this summary.`,
    });
  } else if (freshness.state === 'invalid_date' || freshness.state === 'future_date') {
    flags.push({
      id: `${project.id}:date-issue`,
      projectId: project.id,
      projectName: project.name,
      severity: 'medium',
      code: 'date_anomaly',
      title: 'Verification Date Anomaly',
      detail: freshness.label,
    });
  }

  for (const reqType of REQUIRED_DOCUMENT_TYPES) {
    const matches = docs.filter((d) => d.type === reqType);
    const hasActive = matches.some((d) => d.status === 'current');
    if (!hasActive) {
      const hasMissingEntry = matches.some((d) => d.status === 'missing');
      const hasUnavailableEntry = matches.some((d) => d.status === 'unavailable');
      flags.push({
        id: `${project.id}:req:${reqType}`,
        projectId: project.id,
        projectName: project.name,
        severity: 'high',
        code: hasUnavailableEntry ? 'unavailable_source' : 'missing_document',
        title: hasUnavailableEntry
          ? `Unavailable Source: ${reqType.replaceAll('_', ' ')}`
          : `Missing Current Document: ${reqType.replaceAll('_', ' ')}`,
        detail: hasMissingEntry
          ? 'Marked missing in the review log — obtain current notice from issuing authority.'
          : hasUnavailableEntry
            ? 'Linked source record is currently unavailable and requires maintainer re-verification.'
            : `No active "${reqType}" document is linked for this project.`,
      });
    }
  }

  for (const doc of docs) {
    if (doc.status === 'superseded') {
      flags.push({
        id: `${project.id}:superseded:${doc.id}`,
        projectId: project.id,
        projectName: project.name,
        severity: 'info',
        code: 'superseded_document',
        title: `Superseded Document (${doc.version})`,
        detail: `"${doc.title}" (${doc.documentNumber}) is superseded${doc.supersededBy ? ` by ${doc.supersededBy}` : ''}. Retained for revision comparison only.`,
      });
    }
    if (doc.status === 'unavailable' || doc.verificationStatus === 'source_unavailable') {
      if (!flags.some((f) => f.code === 'unavailable_source' && f.id === `${project.id}:req:${doc.type}`)) {
        flags.push({
          id: `${project.id}:unavail:${doc.id}`,
          projectId: project.id,
          projectName: project.name,
          severity: 'high',
          code: 'unavailable_source',
          title: `Unavailable Source: ${doc.title}`,
          detail: `Document ${doc.documentNumber} could not be retrieved or verified at last check (${doc.lastVerifiedDate}).`,
        });
      }
    }
  }

  for (const rev of Array.isArray(project.revisions) ? project.revisions : []) {
    if (rev.hasConflict) {
      flags.push({
        id: `${project.id}:rev:${rev.id}`,
        projectId: project.id,
        projectName: project.name,
        severity: 'medium',
        code: 'revision_conflict',
        title: `Revision Follow-Up: ${rev.field}`,
        detail: `${rev.previousValue} → ${rev.revisedValue}. ${rev.conflictNote || 'Check alignment across linked notices.'}`,
      });
    }
  }

  const leaseStatus = project.leaseDisclosure?.disclosureStatus;
  if (leaseStatus === 'not_disclosed' || leaseStatus === 'pending_publication') {
    flags.push({
      id: `${project.id}:lease-gap`,
      projectId: project.id,
      projectName: project.name,
      severity: 'medium',
      code: 'undisclosed_lease',
      title:
        leaseStatus === 'pending_publication'
          ? 'Lease Schedule Pending Publication'
          : 'Lease Terms Not Officially Disclosed',
      detail:
        project.leaseDisclosure?.redactionNote ||
        'Lease term and payment details are withheld from summaries until officially published.',
    });
  }

  const parcelSummary = summarizeParcelsByOwnership(project);
  if (parcelSummary.unconvertibleParcels.length > 0) {
    flags.push({
      id: `${project.id}:unit-gap`,
      projectId: project.id,
      projectName: project.name,
      severity: 'medium',
      code: 'non_standard_area_unit',
      title: 'Non-Standard Local Land Unit Present',
      detail: `${parcelSummary.unconvertibleParcels.length} parcel(s) use local units (${parcelSummary.unconvertibleParcels.map((p) => p.originalUnit).join(', ')}) without a published hectare conversion factor.`,
    });
  }

  for (const com of Array.isArray(project.commitments) ? project.commitments : []) {
    for (const ms of Array.isArray(com.milestones) ? com.milestones : []) {
      if (ms.status === 'source_missing' || ms.status === 'not_independently_verified') {
        flags.push({
          id: `${project.id}:ms:${ms.id}`,
          projectId: project.id,
          projectName: project.name,
          severity: 'low',
          code: 'unverified_milestone',
          title: `Milestone Record Gap: ${com.title}`,
          detail: `"${ms.label}" is marked "${ms.status.replaceAll('_', ' ')}". No compliance assertion is made.`,
        });
      }
    }
  }

  return flags;
}

export function buildRevisionDiff(project) {
  const revisions = Array.isArray(project?.revisions) ? project.revisions : [];
  const docs = Array.isArray(project?.documents) ? project.documents : [];
  return revisions.map((rev) => {
    const doc = docs.find((d) => d.id === rev.documentId);
    return {
      ...rev,
      documentNumber: doc?.documentNumber || 'Reference missing',
      documentVersion: doc?.version || '—',
      documentTitle: doc?.title || 'Source document',
    };
  });
}

export function getFacetOptions(projects) {
  const unique = (arr) => [...new Set(arr.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  return {
    technologies: unique(projects.map((p) => p.technology)),
    districts: unique(projects.map((p) => p.district)),
    developers: unique(projects.map((p) => p.developer)),
    authorities: unique(projects.map((p) => p.approvingAuthority)),
    jurisdictions: unique(projects.map((p) => p.sourceRecord?.jurisdiction)),
    verificationStatuses: unique(projects.map((p) => p.sourceRecord?.verificationStatus)),
    disclosureStatuses: unique(projects.map((p) => p.leaseDisclosure?.disclosureStatus)),
  };
}

export function filterProjects(projects, filters = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const q = String(filters.query || '').trim().toLowerCase();
  const sortBy = filters.sortBy || 'name';

  const enriched = projects.map((project) => {
    const parcelSummary = summarizeParcelsByOwnership(project);
    const flags = detectDocumentAndRevisionFlags(project, referenceDate);
    const freshness = evaluateFreshness(project.sourceRecord?.lastVerifiedDate, referenceDate);
    const capacityMw = normalizeCapacityToMw(project.capacityValue, project.capacityUnit).value;
    return { project, parcelSummary, flags, freshness, capacityMw };
  });

  const filtered = enriched.filter(({ project, parcelSummary, flags, freshness }) => {
    if (filters.technology && filters.technology !== 'all' && project.technology !== filters.technology) {
      return false;
    }
    if (filters.district && filters.district !== 'all' && project.district !== filters.district) {
      return false;
    }
    if (filters.developer && filters.developer !== 'all' && project.developer !== filters.developer) {
      return false;
    }
    if (
      filters.authority &&
      filters.authority !== 'all' &&
      project.approvingAuthority !== filters.authority
    ) {
      return false;
    }
    if (
      filters.ownershipType &&
      filters.ownershipType !== 'all' &&
      !project.parcels?.some((p) => p.ownershipType === filters.ownershipType)
    ) {
      return false;
    }
    if (
      filters.disclosureStatus &&
      filters.disclosureStatus !== 'all' &&
      project.leaseDisclosure?.disclosureStatus !== filters.disclosureStatus
    ) {
      return false;
    }
    if (
      filters.freshnessState &&
      filters.freshnessState !== 'all' &&
      freshness.state !== filters.freshnessState
    ) {
      return false;
    }
    if (filters.hasFlagsOnly && flags.length === 0) {
      return false;
    }
    if (q) {
      const haystack = [
        project.id,
        project.name,
        project.district,
        project.state,
        project.developer,
        project.approvingAuthority,
        project.sourceRecord?.jurisdiction,
        ...(project.parcels || []).map((p) => p.publicNoticeRef),
        ...(project.documents || []).map((d) => `${d.title} ${d.documentNumber}`),
        ...(project.commitments || []).map((c) => `${c.title} ${c.description}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return parcelSummary !== null;
  });

  filtered.sort((a, b) => {
    if (sortBy === 'capacity_desc') return (b.capacityMw ?? -1) - (a.capacityMw ?? -1);
    if (sortBy === 'area_desc') {
      return b.parcelSummary.totalKnownHectares - a.parcelSummary.totalKnownHectares;
    }
    if (sortBy === 'flags_desc') return b.flags.length - a.flags.length;
    if (sortBy === 'verified_desc') {
      return String(b.project.sourceRecord?.lastVerifiedDate || '').localeCompare(
        String(a.project.sourceRecord?.lastVerifiedDate || '')
      );
    }
    return a.project.name.localeCompare(b.project.name);
  });

  return filtered;
}

export function normalizeLeaseRateInrPerHaYear(project) {
  const lease = project?.leaseDisclosure;
  if (
    !lease ||
    (lease.disclosureStatus !== 'disclosed' && lease.disclosureStatus !== 'partially_disclosed')
  ) {
    return {
      value: null,
      status: 'not_disclosed',
      label: 'Not officially disclosed',
    };
  }
  if (typeof lease.annualPaymentInr !== 'number' || !Number.isFinite(lease.annualPaymentInr)) {
    return {
      value: null,
      status: 'not_disclosed',
      label: 'Payment amount not officially disclosed',
    };
  }

  if (lease.paymentBasis === 'per_hectare_per_year') {
    return {
      value: roundMetric(lease.annualPaymentInr),
      status: 'converted',
      label: `INR ${roundMetric(lease.annualPaymentInr).toLocaleString('en-IN')} / ha / yr`,
    };
  }

  if (lease.paymentBasis === 'per_acre_per_year') {
    const perHa = roundMetric(lease.annualPaymentInr * ACRES_PER_HECTARE);
    return {
      value: perHa,
      status: 'converted',
      label: `INR ${perHa.toLocaleString('en-IN')} / ha / yr (from INR ${lease.annualPaymentInr.toLocaleString('en-IN')} / acre)`,
    };
  }

  if (lease.paymentBasis === 'fixed_annual') {
    const summary = summarizeParcelsByOwnership(project);
    if (summary.totalKnownHectares > 0 && summary.unconvertibleParcels.length === 0) {
      const perHa = roundMetric(lease.annualPaymentInr / summary.totalKnownHectares);
      return {
        value: perHa,
        status: 'converted',
        label: `INR ${perHa.toLocaleString('en-IN')} / ha / yr (fixed INR ${lease.annualPaymentInr.toLocaleString('en-IN')} / ${summary.totalKnownHectares} ha)`,
      };
    }
    return {
      value: null,
      status: 'not_convertible',
      label: 'Fixed annual disclosed, but total hectare area is incomplete',
    };
  }

  return {
    value: null,
    status: 'not_convertible',
    label: `Payment basis (${lease.paymentBasis}) cannot be normalized to INR / ha / yr`,
  };
}

export function buildComparisonMatrix(
  projects,
  { capacityUnit = 'MW', areaUnit = 'ha', referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  return projects.map((project) => {
    const capMw = normalizeCapacityToMw(project.capacityValue, project.capacityUnit).value;
    const capacityDisplay = convertCapacityFromMw(capMw, capacityUnit);
    const parcelSummary = summarizeParcelsByOwnership(project);
    const areaDisplay = convertAreaFromHectares(parcelSummary.totalKnownHectares, areaUnit);
    const leaseRate = normalizeLeaseRateInrPerHaYear(project);
    const lease = project.leaseDisclosure || {};
    const termDisclosed =
      (lease.disclosureStatus === 'disclosed' || lease.disclosureStatus === 'partially_disclosed') &&
      typeof lease.termYears === 'number';
    const flags = detectDocumentAndRevisionFlags(project, referenceDate);

    const commitmentsByCategory = {};
    for (const cat of COMMITMENT_CATEGORIES) {
      commitmentsByCategory[cat.id] = (project.commitments || []).filter(
        (c) => c.category === cat.id
      ).length;
    }

    return {
      id: project.id,
      name: project.name,
      technology: project.technology,
      district: project.district,
      state: project.state,
      jurisdiction: project.sourceRecord?.jurisdiction || 'IN-NATIONAL',
      capacityUnit,
      capacityValue: capacityDisplay,
      areaUnit,
      knownAreaValue: areaDisplay,
      hasUnconvertibleArea: parcelSummary.unconvertibleParcels.length > 0,
      ownershipTotalsHa: parcelSummary.totalsByOwnership,
      phaseCount: parcelSummary.phaseCount,
      parcelCount: parcelSummary.parcelCount,
      leaseDisclosureStatus: lease.disclosureStatus || 'not_disclosed',
      leaseTermYears: termDisclosed ? lease.termYears : null,
      leaseRatePerHaYear: leaseRate,
      commitmentsTotal: (project.commitments || []).length,
      commitmentsByCategory,
      flagCount: flags.length,
      lastVerifiedDate: project.sourceRecord?.lastVerifiedDate || '',
      version: project.sourceRecord?.version || '',
      verificationStatus: project.sourceRecord?.verificationStatus || '',
    };
  });
}

export function filterGlossary(terms, { query = '', category = 'all' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return terms.filter((entry) => {
    if (category !== 'all' && entry.category !== category) return false;
    if (!q) return true;
    return `${entry.term} ${entry.category} ${entry.definition} ${entry.editorialContext || ''}`
      .toLowerCase()
      .includes(q);
  });
}

export function buildConsultationChecklist(project, referenceDate = DEFAULT_REFERENCE_DATE) {
  const items = UNIVERSAL_CONSULTATION_QUESTIONS.map((q) => ({ ...q, source: 'universal' }));
  if (!project) return items;

  const flags = detectDocumentAndRevisionFlags(project, referenceDate);
  const parcelSummary = summarizeParcelsByOwnership(project);

  if (parcelSummary.totalsByOwnership.community > 0) {
    items.push({
      id: `q-ctx-${project.id}-community`,
      category: 'Land Tenure & Boundaries',
      source: 'project_context',
      question: `For ${project.name}: how was Gram Panchayat / community consent documented for the ${parcelSummary.totalsByOwnership.community} ha of community-referenced land?`,
    });
  }
  if (flags.some((f) => f.code === 'undisclosed_lease')) {
    items.push({
      id: `q-ctx-${project.id}-lease`,
      category: 'Lease Terms & Valuation',
      source: 'project_context',
      question: `Lease term or payment details are currently not officially disclosed for ${project.name}. When will the public lease schedule be published?`,
    });
  }
  if (flags.some((f) => f.code === 'missing_document' || f.code === 'unavailable_source')) {
    items.push({
      id: `q-ctx-${project.id}-missing-doc`,
      category: 'Revisions & Missing Notices',
      source: 'project_context',
      question: `Missing or unavailable public documents were flagged for ${project.name}. Where can residents inspect copies offline before consultation closes?`,
    });
  }
  if (flags.some((f) => f.code === 'revision_conflict')) {
    items.push({
      id: `q-ctx-${project.id}-revision`,
      category: 'Revisions & Missing Notices',
      source: 'project_context',
      question: `Revised approvals changed key project figures for ${project.name}. Have all dependent land, grid, and lease schedules been aligned to version ${project.sourceRecord?.version}?`,
    });
  }
  if (flags.some((f) => f.code === 'non_standard_area_unit')) {
    items.push({
      id: `q-ctx-${project.id}-units`,
      category: 'Land Tenure & Boundaries',
      source: 'project_context',
      question: `Local land units without a published hectare conversion factor appear in ${project.name}. Will the authority issue an official SI hectare conversion table?`,
    });
  }
  if (flags.some((f) => f.code === 'stale_record')) {
    items.push({
      id: `q-ctx-${project.id}-stale`,
      category: 'Consultation Procedure',
      source: 'project_context',
      question: `The last verified date for ${project.name} (${project.sourceRecord?.lastVerifiedDate}) is stale. Have any newer notices been issued since that date?`,
    });
  }

  return items;
}

export function buildPrintableBriefingText(
  project,
  {
    checkedQuestionIds = [],
    consultationNote = '',
    referenceDate = DEFAULT_REFERENCE_DATE,
    areaUnit = 'ha',
    capacityUnit = 'MW',
  } = {}
) {
  if (!project) return '';
  const summary = summarizeParcelsByOwnership(project);
  const flags = detectDocumentAndRevisionFlags(project, referenceDate);
  const lease = project.leaseDisclosure || {};
  const leaseRate = normalizeLeaseRateInrPerHaYear(project);
  const capMw = normalizeCapacityToMw(project.capacityValue, project.capacityUnit).value;
  const capDisplay = convertCapacityFromMw(capMw, capacityUnit);
  const areaDisplay = convertAreaFromHectares(summary.totalKnownHectares, areaUnit);
  const questions = buildConsultationChecklist(project, referenceDate);
  const selectedQuestions =
    checkedQuestionIds.length > 0
      ? questions.filter((q) => checkedQuestionIds.includes(q.id))
      : questions.slice(0, 5);

  const lines = [
    'PUBLIC MEETING PROJECT BRIEFING (NO PRIVATE LANDOWNER DATA)',
    `Generated reference date: ${referenceDate}`,
    'Status notice: Tracks published source documents only. Does NOT assert independent compliance.',
    '----------------------------------------------------------------',
    `Project: ${project.name} (${project.id})`,
    `Jurisdiction: ${project.sourceRecord?.jurisdiction || 'IN-NATIONAL'} | District: ${project.district}, ${project.state}`,
    `Developer: ${project.developer}`,
    `Approving Authority: ${project.approvingAuthority}`,
    `Disclosed Capacity: ${capDisplay ?? 'Not stated'} ${capacityUnit} (source: ${project.capacityValue} ${project.capacityUnit})`,
    `Known Land Area: ${areaDisplay ?? 'Not stated'} ${areaUnit}${summary.unconvertibleParcels.length ? ' (+ un-converted local units)' : ''}`,
    `Phases: ${summary.phaseCount} | Parcels: ${summary.parcelCount}`,
    '',
    'LAND OWNERSHIP SUMMARY (AGGREGATED)',
    `- Government-owned: ${summary.totalsByOwnership.government_owned} ha`,
    `- Community / common: ${summary.totalsByOwnership.community} ha`,
    `- Private (aggregated): ${summary.totalsByOwnership.private} ha`,
    `- Mixed tenure: ${summary.totalsByOwnership.mixed} ha`,
    `- Not stated: ${summary.totalsByOwnership.not_stated} ha`,
    '',
    'LEASE DISCLOSURE',
    `- Status: ${lease.disclosureStatus || 'not_disclosed'}`,
    `- Term: ${lease.disclosureStatus === 'disclosed' || lease.disclosureStatus === 'partially_disclosed' ? (lease.termYears ? `${lease.termYears} years` : 'Not disclosed') : 'Not officially disclosed'}`,
    `- Payment: ${leaseRate.label}`,
    '',
    'SOURCE PROVENANCE',
    `- Source URL: ${project.sourceRecord?.sourceUrl || 'Unavailable'}`,
    `- Version: ${project.sourceRecord?.version || 'N/A'} | Status: ${project.sourceRecord?.verificationStatus || 'N/A'}`,
    `- Published: ${project.sourceRecord?.publicationDate || 'N/A'} | Effective: ${project.sourceRecord?.effectiveDate || 'N/A'} | Last verified: ${project.sourceRecord?.lastVerifiedDate || 'N/A'}`,
    '',
    `PUBLISHED COMMITMENTS (${(project.commitments || []).length})`,
    ...(project.commitments || []).map(
      (c) =>
        `- [${getLabelById(COMMITMENT_CATEGORIES, c.category)}] ${c.title}: ${c.metricValue} ${c.metricUnit} (target: ${c.targetDate}) — ${c.milestones?.length || 0} milestone(s) tracked`
    ),
    '',
    `REVIEW FLAGS (${flags.length})`,
    ...(flags.length > 0
      ? flags.map((f) => `- [${f.severity.toUpperCase()}] ${f.title}: ${f.detail}`)
      : ['- No active flags detected under current rules.']),
    '',
    `CONSULTATION QUESTIONS (${selectedQuestions.length})`,
    ...selectedQuestions.map((q, idx) => `${idx + 1}. [${q.category}] ${q.question}`),
  ];

  const cleanNote = redactSensitiveText(consultationNote, { max: 1000 });
  if (cleanNote) {
    lines.push('', 'LOCAL CONSULTATION NOTE (REDACTED)', cleanNote);
  }

  return lines.join('\n');
}

export function buildComparisonCsv(rows) {
  const header = formatCsvRow([
    'Project ID',
    'Project Name',
    'Jurisdiction',
    'District',
    'Capacity',
    'Known Area',
    'Lease Status',
    'Lease Term (Years)',
    'Normalized Lease Rate',
    'Commitments',
    'Flags',
    'Version',
    'Last Verified',
  ]);

  const body = rows.map((row) =>
    formatCsvRow([
      row.id,
      row.name,
      row.jurisdiction,
      row.district,
      row.capacityValue !== null ? `${row.capacityValue} ${row.capacityUnit}` : 'Not stated',
      row.knownAreaValue !== null ? `${row.knownAreaValue} ${row.areaUnit}` : 'Not stated',
      row.leaseDisclosureStatus,
      row.leaseTermYears !== null ? row.leaseTermYears : 'Not disclosed',
      row.leaseRatePerHaYear.label,
      row.commitmentsTotal,
      row.flagCount,
      row.version,
      row.lastVerifiedDate,
    ])
  );

  return [header, ...body].join('\n');
}
