import React from 'react';
import {describe,expect,it} from 'vitest';
import {fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import AnimalBiteCareLocatorWorkspace from './AnimalBiteCareLocatorWorkspace';
const renderPage=()=>render(<MemoryRouter><AnimalBiteCareLocatorWorkspace/></MemoryRouter>);
describe('Public Animal Bite First-Response and Official Care Locator',()=>{
 it('renders safety guidance and privacy notice',()=>{renderPage();expect(screen.getByRole('heading',{name:'Animal Bite First-Response and Care Locator'})).toBeTruthy();expect(screen.getByText(/Do not enter Aadhaar numbers/i)).toBeTruthy();});
 it('accepts a non-sensitive location detail',()=>{renderPage();const input=screen.getByLabelText('State or UT');fireEvent.change(input,{target:{value:'Example district'}});expect(input.value).toBe('Example district');});
 it('tracks checklist progress',()=>{renderPage();const box=screen.getAllByRole('checkbox')[0];fireEvent.click(box);expect(box.checked).toBe(true);expect(screen.getByRole('progressbar',{name:'Checklist completion'}).getAttribute('aria-valuenow')).toBe('13');});
});