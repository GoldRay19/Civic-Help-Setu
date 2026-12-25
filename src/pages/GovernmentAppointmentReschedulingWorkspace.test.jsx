import React from 'react';
import {describe,expect,it} from 'vitest';
import {fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import GovernmentAppointmentReschedulingWorkspace from './GovernmentAppointmentReschedulingWorkspace';
const renderPage=()=>render(<MemoryRouter><GovernmentAppointmentReschedulingWorkspace/></MemoryRouter>);
describe('Government Office Appointment Rescheduling and Missed Slot Guide',()=>{
 it('renders the guide and privacy notice',()=>{renderPage();expect(screen.getByRole('heading',{name:'Government Appointment Rescheduling Planner'})).toBeTruthy();expect(screen.getByText(/Do not enter Aadhaar numbers/i)).toBeTruthy();});
 it('accepts a non-sensitive service detail',()=>{renderPage();const input=screen.getByLabelText('Service or department');fireEvent.change(input,{target:{value:'Example public office'}});expect(input.value).toBe('Example public office');});
 it('tracks checklist completion',()=>{renderPage();const box=screen.getAllByRole('checkbox')[0];fireEvent.click(box);expect(box.checked).toBe(true);expect(screen.getByRole('progressbar',{name:'Checklist completion'}).getAttribute('aria-valuenow')).toBe('13');});
});