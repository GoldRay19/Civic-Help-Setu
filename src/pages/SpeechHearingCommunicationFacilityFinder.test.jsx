import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SpeechHearingCommunicationFacilityFinder from './SpeechHearingCommunicationFacilityFinder';

describe('SpeechHearingCommunicationFacilityFinder', () => {
 it('renders the feature title and verification warning', () => { render(<SpeechHearingCommunicationFacilityFinder />); expect(screen.getByRole('heading', { level: 1 })).toBeTruthy(); expect(screen.getByText(/research starting points, not confirmed scheme listings/i)).toBeTruthy(); });
 it('labels records unverified and links to an official authority', () => { render(<SpeechHearingCommunicationFacilityFinder />); expect(screen.getAllByText(/unverified — confirm first/i).length).toBeGreaterThan(0); expect(screen.getAllByRole('link', { name: /official source/i }).length).toBeGreaterThan(0); });
 it('opens the preparation checklist and lets the user mark a step', () => { render(<SpeechHearingCommunicationFacilityFinder />); fireEvent.click(screen.getByRole('button', { name: /open checklist/i })); const item=screen.getAllByRole('checkbox')[0]; fireEvent.click(item); expect(item.checked).toBe(true); });
 it('prepares a correction note locally', () => { render(<SpeechHearingCommunicationFacilityFinder />); fireEvent.change(screen.getByLabelText(/what should maintainers verify/i), {target:{value:'Please verify the current official notice.'}}); fireEvent.click(screen.getByRole('button', {name:/prepare correction note/i})); expect(screen.getByRole('status').textContent).toMatch(/prepared locally/i); });
});
