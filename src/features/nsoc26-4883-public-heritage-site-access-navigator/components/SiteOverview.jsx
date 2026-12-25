/**
 * src/features/nsoc26-4883-public-heritage-site-access-navigator/components/SiteOverview.jsx
 * 
 * Site overview component displaying heritage site information including
 * custodian, protected status, access levels, and current restrictions.
 */

import React from 'react';
import {
  SITE_CUSTODIAN,
  PROTECTED_STATUS,
  VISITOR_ACCESS,
  RESEARCH_ACCESS,
  PHOTOGRAPHY_RULES,
  getCustodian,
  getProtectedStatus,
  getVisitorAccess,
  getResearchAccess,
  getPhotographyRules,
} from '../models/heritageSiteModel';

const SiteOverview = ({ site }) => {
  if (!site) {
    return <div>No site data available</div>;
  }

  const activeRestrictions = site.getActiveRestrictions();
  const officialRestrictions = site.getOfficialRestrictions();
  const visitorSubmitted = site.getVisitorSubmittedObservations();

 return (
    <div className="site-overview p-4">
      <h2 className="text-2xl font-bold mb-4">{site.title}</h2>
      
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {/* Custodian */}
        <div className="bg-white p-3 rounded shadow">
          <h4 className="font-medium text-sm text-gray-700">Custodian</h4>
          <p className="mt-1 text-sm">{getCustodian(site.custodian)}</p>
        </div>
        
        {/* Protected Status */}
        <div className="bg-white p-3 rounded shadow">
          <h4 className="font-medium text-sm text-gray-700">Protected Status</h4>
          <p className="mt-1 text-sm">{getProtectedStatus(site.protectedStatus)}</p>
        </div>
        
        {/* Visitor Access */}
        <div className="bg-white p-3 rounded shadow">
          <h4 className="font-medium text-sm text-gray-700">Visitor Access</h4>
          <p className="mt-1 text-sm">{getVisitorAccess(site.visitorAccess)}</p>
        </div>
        
        {/* Research Access */}
        <div className="bg-white p-3 rounded shadow">
          <h4 className="font-medium text-sm text-gray-700">Research Access</h4>
          <p className="mt-1 text-sm">{getResearchAccess(site.researchAccess)}</p>
        </div>
      </div>
      
      {/* Photography Rules */}
      <div className="bg-white p-3 rounded shadow mt-4">
        <h4 className="font-medium text-sm text-gray-700">Photography Rules</h4>
        <p className="mt-1 text-sm">{getPhotographyRules(site.photographyRules)}</p>
      </div>
      
      {/* Category */}
      <div className="bg-white p-3 rounded shadow mt-4">
        <h4 className="font-medium text-sm text-gray-700">Site Category</h4>
        <p className="mt-1 text-sm">{ Object.values(
          { archaeological: 'Archaeological', museum: 'Museum', park: 'Park', 
            cultural_center: 'Cultural Center', religious: 'Religious', 
            natural: 'Natural Heritage', mixed: 'Mixed Site' }[site.category] || site.category
        )}</p>
      </div>
      
      {/* Alternative Access */}
      <div className="bg-white p-3 rounded shadow mt-4">
        <h4 className="font-medium text-sm text-gray-700">Alternative Access</h4>
        <p className="mt-1 text-sm">{ 
          { 
            nearby_site: 'Nearby Alternative Site', 
            virtual_tour: 'Virtual Tour', 
            online_resources: 'Online Resources', 
            remote_access: 'Remote Access', 
            none: 'No Alternative Available' 
          }[site.alternativeAccess] || site.alternativeAccess
        }</p>
      </div>
      
      {/* Accessibility */}
      <div className="bg-white p-3 rounded shadow mt-4">
        <h4 className="font-medium text-sm text-gray-700">Accessibility</h4>
        <p className="mt-1 text-sm">{ 
          { 
            wheelchair_ramp: 'Wheelchair Ramp', 
            accessible_toilet: 'Accessible Restroom', 
            disabled_parking: 'Disabled Parking', 
            tactile_paving: 'Tactile Paving', 
            sign_language: 'Sign Language Interpretation', 
            audio_guide: 'Audio Guide', 
            wheelchair_available: 'Wheelchair Available', 
            level_ground: 'Level Ground', 
            none: 'No Special Accessibility Features' 
          }[site.accessibility] || site.accessibility
        }</p>
      </div>
      
      {/* Active Restrictions */}
      <div className="mt-6 bg-white p-3 rounded shadow">
        <h4 className="font-medium text-sm text-gray-700">Active Restrictions ({activeRestrictions.length})</h4>
        <ul className="mt-2 space-y-1 max-h-40 overflow-y-auto">
          {activeRestrictions.map((restriction, index) => (
            <li key={index} className="text-xs">
              <span className="font-medium text-gray-600">{restriction.getTypeLabel()}</span>: 
              {restriction.title || restriction.description || 'No title'}
              {restriction.effectiveTo && (
                <span className="text-gray-500 ml-2">({new Date(restriction.effectiveFrom).toLocaleDateString()} - {restriction.effectiveTo.toLocaleDateString()})</span>
              )}
            </li>
          ))}
        </ul>
      </div>
      
      {/* Official Notices vs Visitor Observations */}
      <div className="mt-6 grid grid-cols-2 gap-4">
        <div>
          <h5 className="font-medium text-xs text-gray-600">Official Notices ({officialRestrictions.length})</h5>
          <ul className="mt-1 text-xs text-gray-700 space-y-0.5">
            {officialRestrictions.map((r, i) => (
              <li key={i}>{r.title || r.description}</li>
            ))}
          </ul>
        </div>
        <div>
          <h5 className="font-medium text-xs text-gray-600">Visitor Reports ({visitorSubmitted.length})</h5>
          <ul className="mt-1 text-xs text-gray-500 space-y-0.5">
            {visitorSubmitted.map((r, i) => (
              <li key={i} className="text-decoration-line-through">
                {r.title || r.description} <span className="text-xs text-gray-400">(unconfirmed)</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

export default SiteOverview;