import React from 'react';
import {describe,it,expect} from 'vitest';
import {render,screen,fireEvent} from '@testing-library/react';
import PublicHealthAlertResponseTracker from '../PublicHealthAlertResponseTracker.jsx';
import guide from '../../../data/civic-workbenches/public-health-alert-response-tracker.js';
describe('PublicHealthAlertResponseTracker',()=>{
 it('renders provenance guidance and unverified seed records',()=>{render(<PublicHealthAlertResponseTracker guide={guide}/>);expect(screen.getByRole('heading',{name:guide.title})).toBeTruthy();expect(screen.getByText(/No official source attached/)).toBeTruthy();});
 it('filters by a public health topic',()=>{render(<PublicHealthAlertResponseTracker guide={guide}/>);fireEvent.change(screen.getByPlaceholderText('Search alert or response'),{target:{value:'closure'}});expect(screen.getByText(/prompts · page/)).toBeTruthy();});
 it('reveals review controls for reviewer role only',()=>{render(<PublicHealthAlertResponseTracker guide={guide}/>);expect(screen.queryByText(/Review and closure controls/)).toBeNull();fireEvent.change(screen.getByLabelText('Workspace role'),{target:{value:'reviewer'}});expect(screen.getByText(/Review and closure controls/)).toBeTruthy();});
});
