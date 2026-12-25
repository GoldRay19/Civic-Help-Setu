/**
 * src/features/nsoc26-4883-public-heritage-site-access-navigator/components/PermissionChecklist.jsx
 * 
 * Component displaying checklists for education, research, and group visit permission requests.
 */

import React from 'react';
import {
  CHECKLIST_ITEM_TYPE,
  CHECKLIST_ITEM_TYPE_LABELS,
} from '../models/heritageSiteModel';

const PermissionChecklist = ({ checklists }) => {
  return (
    <div className="space-y-6">
      {checklists.map((checklist) => {
        const typeLabel = CHECKLIST_ITEM_TYPE_LABELS[checklist.type]
          ? CHECKLIST_ITEM_TYPE_LABELS[checklist.type].label
          : checklist.type;
        
        return (
          <div key={checklist.type} className="border rounded p-4">
            <h5 className="font-medium text-sm mb-3">{typeLabel}</h5>
            <ul className="space-y-1">
              {checklist.items.map((item) => (
                <li key={item.id} className="d-flex justify-between align-items-baseline">
                  <span className="flex-1 text-sm">{item.label}</span>
                  <span className="text-xs {item.status === 'completed' ? 'text-green-500' : item.status === 'pending' ? 'text-yellow-500' : 'text-gray-400'}">
                    {item.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
};

export default PermissionChecklist;