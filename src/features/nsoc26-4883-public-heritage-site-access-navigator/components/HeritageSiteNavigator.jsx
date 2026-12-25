/**
 * src/features/nsoc26-4883-public-heritage-site-access-navigator/components/HeritageSiteNavigator.jsx
 * 
 * Main navigator component that provides the Public Heritage Site Access Permit,
 * Conservation Notice and Visitor Rights Navigator interface.
 * 
 * Key features per issue #4883:
 * - Models site custodian, protected status, visitor access, research access, and photography rules separately
 * - Links each restriction to the issuing authority and effective period
 * - Tracks temporary closures, restoration work, and superseded notices
 * - Provides accessibility details and alternative access information
 * - Offers a checklist for education, research, and group-visit permission requests
 * - Separates official notices from visitor-submitted observations
 * - Includes source-verification workflows
 * - Does not issue permits or guarantee site access
 */

import React, { useState, useEffect } from 'react';
import HeritageSiteCase from '../models/heritageSiteModel';
import SiteOverview from './SiteOverview';
import RestrictionList from './RestrictionList';
import PermissionChecklist from './PermissionChecklist';

const HeritageSiteNavigator = () => {
  const [site, setSite] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showOfficialOnly, setShowOfficialOnly] = useState(false);
  const [selectedRestrictionType, setSelectedRestrictionType] = useState('');

  // Sample data - in production this would come from an API
  useEffect(() => {
    // Initialize with sample heritage site data
    const sampleSite = new HeritageSiteCase({
      id: 'HERITAGE-DEMO-001',
      title: 'Sample Heritage Site',
      description: 'A sample heritage site for demonstration purposes',
      custodian: 'asi',
      protectedStatus: 'asi_protected',
      category: 'archaeological',
      visitorAccess: 'permit_required',
      researchAccess: 'permit_required',
      photographyRules: 'permit_required',
      accessibility: 'wheelchair_ramp',
      alternativeAccess: 'virtual_tour',
    });

    // Add some sample restrictions
    sampleSite.addRestriction({
      type: 'temporary_closure',
      title: 'Annual Maintenance Closure',
      description: 'Site closed for annual conservation maintenance',
      custodian: 'asi',
      effectiveFrom: new Date('2024-01-01'),
      effectiveTo: new Date('2024-03-31'),
      sourceProvenance: {
        title: 'ASI Maintenance Notice',
        publisher: 'Archaeological Survey of India',
        url: 'https://asi.gov.in/maintenance-notice',
        publishedAt: new Date('2024-01-15').toISOString(),
        verifiedAt: new Date('2024-01-20').toISOString(),
        verificationStatus: 'verified',
      },
    });

    sampleSite.addRestriction({
      type: 'conservation_notice',
      title: 'Fragile Structure Warning',
      description: 'Certain areas of the site have fragile structures - visitor access limited',
      custodian: 'asi',
      effectiveFrom: new Date('2024-02-01'),
      effectiveTo: new Date('2024-12-31'),
      sourceProvenance: {
        title: 'ASI Conservation Notice 2024',
        publisher: 'Archaeological Survey of India',
        url: 'https://asi.gov.in/conservation-notice-2024',
        publishedAt: new Date('2024-02-01').toISOString(),
        verifiedAt: new Date('2024-02-10').toISOString(),
        verificationStatus: 'verified',
      },
    });

    sampleSite.addRestriction({
      type: 'photography_restriction',
      title: 'Photography Permit Required',
      description: 'Professional photography requires prior permit from ASI',
      custodian: 'asi',
      effectiveFrom: new Date('2024-01-01'),
      effectiveTo: new Date('2025-12-31'),
      sourceProvenance: {
        title: 'ASI Photography Guidelines',
        publisher: 'Archaeological Survey of India',
        url: 'https://asi.gov.in/photography-guidelines',
        publishedAt: new Date('2024-01-10').toISOString(),
        verifiedAt: new Date('2024-01-15').toISOString(),
        verificationStatus: 'verified',
      },
    });

    // Add a visitor-submitted observation (should NOT be shown as official closure)
    sampleSite.addRestriction({
      type: 'temporary_closure',
      title: 'Visitor reported site closed today',
      description: 'A visitor reported the site was closed unexpectedly today',
      custodian: 'asi',
      effectiveFrom: new Date(),
      effectiveTo: new Date(),
      sourceProvenance: {
        type: 'citizen_submission',
        originalSource: 'user_input',
        capturedAt: new Date().toISOString(),
        verificationStatus: 'pending',
        // Note: no URL - this is an unconfirmed report
      },
    });

    setSite(sampleSite);
  }, []);

  const handleRestrictionTypeChange = (e) => {
    setSelectedRestrictionType(e.target.value);
  };

  if (!site) {
    return <div>Loading heritage site data...</div>;
  }

  const activeRestrictions = site.getActiveRestrictions();
  const officialRestrictions = site.getOfficialRestrictions();
  const visitorSubmitted = site.getVisitorSubmittedObservations();

  return (
    <div className="navigator-page p-6">
      <header className="mb-6">
        <h1 className="text-3xl font-bold">Public Heritage Site Access Permit Navigator</h1>
        <p className="text-gray-600 text-sm">
          Verified heritage-site information and access navigator connecting official visitor rules,
          research permissions, conservation notices, and complaint channels.
          <br />
          <em>{site.title} - {site.custodian}</em>
        </p>
      </header>

      <SiteOverview site={site} />

      <main className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column - Restrictions and Details */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Restriction Type Filter */}
          <div>
            <h5 className="font-medium text-sm text-gray-600 mb-3">Filter by Restriction Type</h5>
            <select 
              value={selectedRestrictionType}
              onChange={handleRestrictionTypeChange}
              className="w-full p-2 border rounded"
            >
              <option value="">All Types</option>
              {Object.values(RESTRICTION_TYPE).map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          {/* Official Restrictions */}
          <RestrictionList 
            restrictions={officialRestrictions} 
            showOfficialOnly 
            title="Official Notices"
          />

          {/* Visitor Submitted Observations (unconfirmed) */}
          {!showOfficialOnly && (
            <RestrictionList 
              restrictions={visitorSubmitted} 
              showOfficialOnly 
              title="Visitor Reports (unconfirmed)"
            />
          )}

          {/* Active Temporary Closures */}
          {activeRestrictions.length > 0 && (
            <div key="temp-closures" className="pt-4 border-t">
              <h5 className="font-medium text-sm text-gray-700 mb-3">Active Temporary Closures</h5>
              <ul className="text-xs space-y-1">
                {activeRestrictions.map((r, i) => (
                  <li key={i}>
                    <span className="font-medium">{r.getTypeLabel()}</span>: {r.title || r.description}
                    {r.effectiveTo && (
                      <span className="text-gray-500 ml-2">({new Date(r.effectiveFrom).toLocaleDateString()} - {new Date(r.effectiveTo).toLocaleDateString()})</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Superseded Restrictions */}
          {site.supersededRestrictions.length > 0 && (
            <div key="superseded" className="pt-4 border-t">
              <h5 className="font-medium text-sm text-gray-600 mb-3">Superseded Notices ({site.supersededRestrictions.length})</h5>
              <ul className="text-xs text-gray-500 space-y-1">
                {site.supersededRestrictions.map((s, i) => (
                  <li key={i}>
                    <span className="text-decoration-line-through small">
                      {s.oldRestriction?.type || 'unknown'}
                    </span>: {s.reason || 'No reason specified'}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right column - Checklists and Info */}
        <div className="space-y-6">
          {/* Permission Checklists */}
          <PermissionChecklist checklists={site.checklists} />

          {/* Accessibility & Alternative Access */}
          <div>
            <h5 className="font-medium text-sm text-gray-600 mb-3">Access &amp; Accessibility</h5>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <dt className="font-medium">Alternative Access</dt>
              <dd>{ 
                { 
                  nearby_site: 'Nearby Alternative Site', 
                  virtual_tour: 'Virtual Tour Available', 
                  online_resources: 'Online Resources Available', 
                  remote_access: 'Remote Access Provided', 
                  none: 'No Alternative Published' 
                }[site.alternativeAccess] || site.alternativeAccess
              }</dd>
              
              <dt className="font-medium">Accessibility Features</dt>
              <dd>{ 
                { 
                  wheelchair_ramp: 'Wheelchair Ramp', 
                  accessible_toilet: 'Accessible Restroom', 
                  disabled_parking: 'Disabled Parking', 
                  tactile_paving: 'Tactile Paving', 
                  sign_language: 'Sign Language Interpretation', 
                  audio_guide: 'Audio Guide', 
                  wheelchair_available: 'Wheelchair Available', 
                  level_ground: 'Level Ground', 
                  none: 'No Special Features Published' 
                }[site.accessibility] || site.accessibility
              }</dd>
            </dl>
          </div>

          {/* Source Verification Info */}
          <div>
            <h5 className="font-medium text-sm text-gray-600 mb-3">Source Verification</h5>
            <p className="text-xs text-gray-500">
              Last verified: {new Date(site.versionLastVerified).toLocaleDateString()}
            </p>
            {site.isSourceStale() && (
              <p className="text-xs text-red-500 mt-1">
                {site.getStaleWarning() || 'Source data may be stale'}
              </p>
            )}
            {!site.isSourceStale() && (
              <p className="text-xs text-green-500 mt-1">
                Source data is current (verified within {DEFAULT_STALENESS_THRESHOLD_DAYS} days)
              </p>
            )}
          </div>

          {/* Important Disclaimer */}
          <div className="pt-4 border-t">
            <h5 className="font-medium text-xs text-gray-600 mb-3">Important</h5>
            <p className="text-xs text-gray-500">
              This tool does not issue permits or guarantee site access. 
              All restrictions display their source and last-verified date. 
              Unconfirmed visitor reports are never shown as official closures. 
              Please contact the responsible authority for current permissions.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};

export default HeritageSiteNavigator;