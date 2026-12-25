/**
 * src/features/nsoc26-4883-public-heritage-site-access-navigator/components/RestrictionList.jsx
 * 
 * Component displaying a list of restrictions with source and verification info.
 */

import React from 'react';
import {
  RESTRICTION_TYPE,
} from '../models/heritageSiteModel';

const RestrictionList = ({ restrictions, showOfficialOnly = false }) => {
  const restrictionsToShow = showOfficialOnly
    ? restrictions.filter(r => r.sourceProvenance?.verificationStatus !== 'pending')
    : restrictions;

  return (
    <div>
      <h5 className="font-medium text-sm text-gray-700 mb-3">Restrictions</h5>
      <ul className="space-y-1 text-xs">
        {restrictionsToShow.map((restriction, index) => {
          const isUnconfirmed = 
            restriction.sourceProvenance?.type === 'citizen_submission' || 
            restriction.sourceProvenance?.verificationStatus === 'pending';
          
          return (
            <li key={index} className="p-2 bg-gray-50 rounded">
              <div className="font-medium {isUnconfirmed ? 'text-red-500' : 'text-gray-800'}">
                {restriction.getTypeLabel()}: {restriction.title || restriction.description}
              </div>
              {restriction.sourceProvenance?.url && (
                <div className="text-caption text-gray-500 mt-0.5">
                  Source: {restriction.sourceProvenance.url}
                </div>
              )}
              {restriction.sourceProvenance?.lastVerifiedAt && (
                <div className="text-caption text-gray-400 mt-0.5">
                  Verified: {new Date(restriction.sourceProvenance.lastVerifiedAt).toLocaleDateString()}
                </div>
              )}
              {isUnconfirmed && (
                <span className="text-caption text-gray-400 text-xs ml-2 block mt-0.5">
                  ⚠ Unconfirmed visitor report
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default RestrictionList;