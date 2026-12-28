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
    api.patch.mockResolvedValue({ data: { data: party } });
  });

  it('reopens a closed person and sends it', async () => {
    render(<AddPartyPopup open party={{ ...party, name: 'Iktidar (NPA)', isNpa: true }} onClose={() => {}} onSave={() => {}} partyCount={1} />);
    fireEvent.click(screen.getByRole('checkbox', { name: /Reopen this person/ }));
    fireEvent.click(screen.getByRole('button', { name: /Update Counterparty/ }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/parties/ik', { name: 'Iktidar (NPA)', relation: 'FRIEND', isNpa: false }));
  });

  it('saves a closed person without reopening unless asked', async () => {
    render(<AddPartyPopup open party={{ ...party, isNpa: true }} onClose={() => {}} onSave={() => {}} partyCount={1} />);
    fireEvent.click(screen.getByRole('button', { name: /Update Counterparty/ }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/parties/ik', { name: 'Iktidar', relation: 'FRIEND' }));
  });

  it('offers no closing here; an open person and a new person have no checkbox', () => {
    const { unmount } = render(<AddPartyPopup open party={party} onClose={() => {}} onSave={() => {}} partyCount={1} />);
    expect(screen.queryByRole('checkbox')).toBeNull();
    unmount();
    render(<AddPartyPopup open onClose={() => {}} onSave={() => {}} partyCount={0} />);
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});
