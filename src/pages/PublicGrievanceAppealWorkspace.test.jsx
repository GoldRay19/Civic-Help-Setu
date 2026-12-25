import React from 'react';
import {describe,expect,it} from 'vitest';
import {fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import PublicGrievanceAppealWorkspace from './PublicGrievanceAppealWorkspace';
const renderPage=()=>render(<MemoryRouter><PublicGrievanceAppealWorkspace/></MemoryRouter>);
describe('Public Grievance Appeal and Escalation Deadline Explainer',()=>{
 it('renders verification guidance and privacy notice',()=>{renderPage();expect(screen.getByRole('heading',{name:'Public Grievance Appeal and Escalation Planner'})).toBeTruthy();expect(screen.getByText(/Do not enter Aadhaar numbers/i)).toBeTruthy();});
 it('accepts a non-sensitive authority detail',()=>{renderPage();const input=screen.getByLabelText('Department or public authority');fireEvent.change(input,{target:{value:'Example authority'}});expect(input.value).toBe('Example authority');});
 it('tracks checklist completion',()=>{renderPage();const box=screen.getAllByRole('checkbox')[0];fireEvent.click(box);expect(box.checked).toBe(true);expect(screen.getByRole('progressbar',{name:'Checklist completion'}).getAttribute('aria-valuenow')).toBe('13');});
});