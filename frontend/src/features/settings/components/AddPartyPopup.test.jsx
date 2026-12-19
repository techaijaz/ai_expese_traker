import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import api from '@/utils/httpMethods';
import AddPartyPopup from './AddPartyPopup';

vi.mock('@/utils/httpMethods');
vi.mock('sonner');
vi.mock('@/hooks/use-media-query', () => ({ useMediaQuery: () => true }));

const party = { publicId: 'ik', name: 'Iktidar', relation: 'FRIEND', isNpa: false };

describe('Edit counterparty', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.patch.mockResolvedValue({ data: { data: { ...party, isNpa: true } } });
  });

  it('marks a person as bad debt (NPA) and sends it', async () => {
    render(<AddPartyPopup open party={party} onClose={() => {}} onSave={() => {}} partyCount={1} />);
    fireEvent.click(screen.getByRole('checkbox', { name: /Bad debt \(NPA\)/ }));
    fireEvent.click(screen.getByRole('button', { name: /Update Counterparty/ }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/parties/ik', { name: 'Iktidar', relation: 'FRIEND', isNpa: true }));
  });

  it('does not offer the NPA mark for a new person', () => {
    render(<AddPartyPopup open onClose={() => {}} onSave={() => {}} partyCount={0} />);
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});
