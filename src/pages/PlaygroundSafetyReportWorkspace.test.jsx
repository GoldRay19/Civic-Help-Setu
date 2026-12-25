import React from 'react';
import {describe,expect,it} from 'vitest';
import {fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import PlaygroundSafetyReportWorkspace from './PlaygroundSafetyReportWorkspace';
const renderPage=()=>render(<MemoryRouter><PlaygroundSafetyReportWorkspace/></MemoryRouter>);
describe('Public Playground Equipment Repair and Safety Complaint Guide',()=>{
 it('renders the guide and privacy note',()=>{renderPage();expect(screen.getByRole('heading',{name:'Public Playground Safety Report Planner'})).toBeTruthy();expect(screen.getByText(/Do not enter Aadhaar numbers/i)).toBeTruthy();});
 it('accepts a non-sensitive location detail',()=>{renderPage();const input=screen.getByLabelText('City or local authority');fireEvent.change(input,{target:{value:'Example park'}});expect(input.value).toBe('Example park');});
 it('tracks checklist completion',()=>{renderPage();const box=screen.getAllByRole('checkbox')[0];fireEvent.click(box);expect(box.checked).toBe(true);expect(screen.getByRole('progressbar',{name:'Checklist completion'}).getAttribute('aria-valuenow')).toBe('13');});
});