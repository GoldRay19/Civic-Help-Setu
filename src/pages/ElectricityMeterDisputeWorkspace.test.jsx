import React from 'react';
import {describe,expect,it} from 'vitest';
import {fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import ElectricityMeterDisputeWorkspace from './ElectricityMeterDisputeWorkspace';
const renderPage=()=>render(<MemoryRouter><ElectricityMeterDisputeWorkspace/></MemoryRouter>);
describe('Electricity Meter Reading Dispute Preparation Guide',()=>{
 it('renders safety guidance and privacy note',()=>{renderPage();expect(screen.getByRole('heading',{name:'Electricity Meter Reading Dispute Planner'})).toBeTruthy();expect(screen.getByText(/Do not enter Aadhaar numbers/i)).toBeTruthy();});
 it('accepts a non-sensitive location detail',()=>{renderPage();const input=screen.getByLabelText('State or UT');fireEvent.change(input,{target:{value:'Example area'}});expect(input.value).toBe('Example area');});
 it('tracks checklist completion',()=>{renderPage();const box=screen.getAllByRole('checkbox')[0];fireEvent.click(box);expect(box.checked).toBe(true);expect(screen.getByRole('progressbar',{name:'Checklist completion'}).getAttribute('aria-valuenow')).toBe('13');});
});