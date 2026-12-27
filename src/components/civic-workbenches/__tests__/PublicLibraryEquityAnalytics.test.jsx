import React from 'react';import {describe,it,expect} from 'vitest';import {render,screen,fireEvent} from '@testing-library/react';import PublicLibraryEquityAnalytics from '../PublicLibraryEquityAnalytics.jsx';import guide from '../../../data/civic-workbenches/public-library-equity-analytics.js';
describe('PublicLibraryEquityAnalytics',()=>{
 it('renders public library records with source gaps visible',()=>{render(<PublicLibraryEquityAnalytics guide={guide}/>);expect(screen.getByRole('heading',{name:guide.title})).toBeTruthy();expect(screen.getByText(/No public source attached/)).toBeTruthy();});
 it('filters access and collection prompts',()=>{render(<PublicLibraryEquityAnalytics guide={guide}/>);fireEvent.change(screen.getByPlaceholderText('Search access or collection'),{target:{value:'digital access'}});expect(screen.getByText(/records · page/)).toBeTruthy();});
 it('gates reviewer controls from visitor view',()=>{render(<PublicLibraryEquityAnalytics guide={guide}/>);expect(screen.queryByText(/Review workflow/)).toBeNull();fireEvent.change(screen.getByLabelText('View role'),{target:{value:'reviewer'}});expect(screen.getByText(/Review workflow/)).toBeTruthy();});
});
