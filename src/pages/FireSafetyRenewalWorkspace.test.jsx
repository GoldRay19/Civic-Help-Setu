import React from 'react';
import {describe,expect,it} from 'vitest';
import {fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import FireSafetyRenewalWorkspace from './FireSafetyRenewalWorkspace';
const renderPage=()=>render(<MemoryRouter><FireSafetyRenewalWorkspace/></MemoryRouter>);
describe('Fire Safety Certificate Renewal Information for Small Establishments',()=>{
 it('renders safety guidance and privacy notice',()=>{renderPage();expect(screen.getByRole('heading',{name:'Fire Safety Certificate Renewal Planner'})).toBeTruthy();expect(screen.getByText(/Do not enter Aadhaar numbers/i)).toBeTruthy();});
 it('accepts a non-sensitive location detail',()=>{renderPage();const input=screen.getByLabelText('State or UT');fireEvent.change(input,{target:{value:'Example district'}});expect(input.value).toBe('Example district');});
 it('tracks checklist progress',()=>{renderPage();const box=screen.getAllByRole('checkbox')[0];fireEvent.click(box);expect(box.checked).toBe(true);expect(screen.getByRole('progressbar',{name:'Checklist completion'}).getAttribute('aria-valuenow')).toBe('13');});
});