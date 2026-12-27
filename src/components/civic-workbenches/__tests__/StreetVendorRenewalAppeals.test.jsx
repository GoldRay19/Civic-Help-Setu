import React from 'react';import {describe,it,expect} from 'vitest';import {render,screen,fireEvent} from '@testing-library/react';import StreetVendorRenewalAppeals from '../StreetVendorRenewalAppeals.jsx';import guide from '../../../data/civic-workbenches/street-vendor-renewal-appeals.js';
describe('StreetVendorRenewalAppeals',()=>{
 it('renders renewal and appeal records with source warnings',()=>{render(<StreetVendorRenewalAppeals guide={guide}/>);expect(screen.getByRole('heading',{name:guide.title})).toBeTruthy();expect(screen.getByText(/No official source attached/)).toBeTruthy();});
 it('filters by certificate and appeal search terms',()=>{render(<StreetVendorRenewalAppeals guide={guide}/>);fireEvent.change(screen.getByPlaceholderText('Search certificate or appeal'),{target:{value:'appeal'}});expect(screen.getByText(/records · page/)).toBeTruthy();});
 it('gates municipal reviewer actions by selected role',()=>{render(<StreetVendorRenewalAppeals guide={guide}/>);expect(screen.queryByText(/Reviewer workflow/)).toBeNull();fireEvent.change(screen.getByLabelText('View role'),{target:{value:'reviewer'}});expect(screen.getByText(/Reviewer workflow/)).toBeTruthy();});
});
