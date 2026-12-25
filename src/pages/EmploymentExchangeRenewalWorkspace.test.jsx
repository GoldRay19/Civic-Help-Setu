import React from 'react';
import {describe,expect,it} from 'vitest';
import {fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import EmploymentExchangeRenewalWorkspace from './EmploymentExchangeRenewalWorkspace';
const renderPage=()=>render(<MemoryRouter><EmploymentExchangeRenewalWorkspace/></MemoryRouter>);
describe('Public Employment Exchange Registration Renewal Guide',()=>{
 it('renders renewal guidance and privacy notice',()=>{renderPage();expect(screen.getByRole('heading',{name:'Employment Exchange Registration Renewal Planner'})).toBeTruthy();expect(screen.getByText(/Do not enter Aadhaar numbers/i)).toBeTruthy();});
 it('accepts a State or UT',()=>{renderPage();const input=screen.getByLabelText('State or UT');fireEvent.change(input,{target:{value:'Example State'}});expect(input.value).toBe('Example State');});
 it('tracks checklist completion',()=>{renderPage();const box=screen.getAllByRole('checkbox')[0];fireEvent.click(box);expect(box.checked).toBe(true);expect(screen.getByRole('progressbar',{name:'Checklist completion'}).getAttribute('aria-valuenow')).toBe('13');});
});