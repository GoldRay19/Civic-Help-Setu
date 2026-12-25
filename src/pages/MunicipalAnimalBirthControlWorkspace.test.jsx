import React from 'react';
import {describe,expect,it} from 'vitest';
import {fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import MunicipalAnimalBirthControlWorkspace from './MunicipalAnimalBirthControlWorkspace';
const renderPage=()=>render(<MemoryRouter><MunicipalAnimalBirthControlWorkspace/></MemoryRouter>);
describe('Municipal Dog Sterilisation and Animal Birth Control Information Directory',()=>{
 it('renders the guide and privacy note',()=>{renderPage();expect(screen.getByRole('heading',{name:'Municipal Animal Birth Control Service Guide'})).toBeTruthy();expect(screen.getByText(/Do not enter Aadhaar numbers/i)).toBeTruthy();});
 it('accepts a non-sensitive location detail',()=>{renderPage();const input=screen.getByLabelText('City or municipal body');fireEvent.change(input,{target:{value:'Example park'}});expect(input.value).toBe('Example park');});
 it('tracks checklist completion',()=>{renderPage();const box=screen.getAllByRole('checkbox')[0];fireEvent.click(box);expect(box.checked).toBe(true);expect(screen.getByRole('progressbar',{name:'Checklist completion'}).getAttribute('aria-valuenow')).toBe('13');});
});