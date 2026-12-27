import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import PensionLifeCertificateGrievanceWorkbench from '../PensionLifeCertificateGrievanceWorkbench.jsx';
import guide from '../../../data/civic-workbenches/pension-life-certificate-grievance-workbench.js';

describe('PensionLifeCertificateGrievanceWorkbench',()=>{
  it('renders a named workspace and its unverified seed records',()=>{
    render(<PensionLifeCertificateGrievanceWorkbench guide={guide}/>);
    expect(screen.getByRole('heading',{name:guide.title})).toBeTruthy();
    expect(screen.getByText(/No official source is attached/)).toBeTruthy();
  });
  it('supports search and clearing filters',()=>{
    render(<PensionLifeCertificateGrievanceWorkbench guide={guide}/>);
    fireEvent.change(screen.getByLabelText('Search'),{target:{value:'exception'}});
    expect(screen.getByText(/results/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Reset filters'}));
    expect(screen.getByText(/84 results/)).toBeTruthy();
  });
  it('keeps reviewer actions separate from citizen view',()=>{
    render(<PensionLifeCertificateGrievanceWorkbench guide={guide}/>);
    expect(screen.queryByText(/Reviewer and administrator actions/)).toBeNull();
    fireEvent.change(screen.getByLabelText('Workspace view'),{target:{value:'reviewer'}});
    expect(screen.getByText(/Reviewer and administrator actions/)).toBeTruthy();
    expect(screen.getByText(/not transmitted to Civic Help Setu servers/i)).toBeTruthy();
  });
});
