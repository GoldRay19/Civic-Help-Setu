import React from 'react';
import {describe,it,expect} from 'vitest';
import {render,screen,fireEvent} from '@testing-library/react';
import Page from '../RoadCuttingPermissionRestoration.jsx';
import guide from '../../../data/nsoc26-guides/5884.js';
describe('RoadCuttingPermissionRestoration',()=>{
 it('renders a standalone service workspace',()=>{render(<Page guide={guide}/>);expect(screen.getByRole('heading',{level:1,name:guide.title})).toBeTruthy();expect(screen.getByText('Preparation checklist')).toBeTruthy();});
 it('filters and completes preparation tasks',()=>{render(<Page guide={guide}/>);fireEvent.change(screen.getByRole('searchbox'),{target:{value:guide.checklist[0].label.slice(0,7)}});fireEvent.click(screen.getByRole('button',{name:'Complete visible'}));expect(screen.getByText(/checks completed/)).toBeTruthy();});
 it('expands a service stage and validates a source URL',()=>{render(<Page guide={guide}/>);const step=screen.getByRole('button',{name:new RegExp(guide.steps[0].title)});fireEvent.click(step);expect(step.getAttribute('aria-expanded')).toBe('true');fireEvent.change(screen.getByLabelText('Official source URL'),{target:{value:'javascript:alert(1)'}});expect(screen.queryByText(/Open entered source in a new tab/)).toBeNull();});
 it('provides a private note field',()=>{render(<Page guide={guide}/>);expect(screen.getByLabelText(/Notes/)).toBeTruthy();});
});
