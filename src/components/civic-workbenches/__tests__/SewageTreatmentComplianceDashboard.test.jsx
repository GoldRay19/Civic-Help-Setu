import React from 'react';
import {describe,it,expect} from 'vitest';
import {render,screen,fireEvent} from '@testing-library/react';
import SewageTreatmentComplianceDashboard from '../SewageTreatmentComplianceDashboard.jsx';
import guide from '../../../data/civic-workbenches/sewage-treatment-compliance-dashboard.js';
describe('SewageTreatmentComplianceDashboard',()=>{
 it('renders the dashboard with unverified prompt records',()=>{render(<SewageTreatmentComplianceDashboard guide={guide}/>);expect(screen.getByRole('heading',{name:guide.title})).toBeTruthy();expect(screen.getByText(/No source attached/)).toBeTruthy();});
 it('filters the records by a query',()=>{render(<SewageTreatmentComplianceDashboard guide={guide}/>);fireEvent.change(screen.getByPlaceholderText('Search topic or evidence'),{target:{value:'bypass'}});expect(screen.getByText(/records · page/)).toBeTruthy();});
 it('keeps reviewer actions behind the reviewer role',()=>{render(<SewageTreatmentComplianceDashboard guide={guide}/>);expect(screen.queryByText(/Review workflow/)).toBeNull();fireEvent.change(screen.getByLabelText('Workspace role'),{target:{value:'reviewer'}});expect(screen.getByText(/Review workflow/)).toBeTruthy();});
});
