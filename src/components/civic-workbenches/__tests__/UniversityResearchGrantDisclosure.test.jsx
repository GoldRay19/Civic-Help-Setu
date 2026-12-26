import React from 'react';
import {describe,it,expect} from 'vitest';
import {render,screen,fireEvent} from '@testing-library/react';
import UniversityResearchGrantDisclosure from '../UniversityResearchGrantDisclosure.jsx';
import guide from '../../../data/civic-workbenches/university-research-grant-disclosure.js';
describe('UniversityResearchGrantDisclosure',()=>{
 it('renders the explorer and source warning',()=>{render(<UniversityResearchGrantDisclosure guide={guide}/>);expect(screen.getByRole('heading',{name:guide.title})).toBeTruthy();expect(screen.getByText(/No public source attached/)).toBeTruthy();});
 it('filters by milestone or evidence query',()=>{render(<UniversityResearchGrantDisclosure guide={guide}/>);fireEvent.change(screen.getByPlaceholderText('Search grant or milestone'),{target:{value:'milestone'}});expect(screen.getByText(/records · page/)).toBeTruthy();});
 it('reveals reviewer actions only for reviewer role',()=>{render(<UniversityResearchGrantDisclosure guide={guide}/>);expect(screen.queryByText(/Review actions/)).toBeNull();fireEvent.change(screen.getByLabelText('View role'),{target:{value:'reviewer'}});expect(screen.getByText(/Review actions/)).toBeTruthy();});
});
