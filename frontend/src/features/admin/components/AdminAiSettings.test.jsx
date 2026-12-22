import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AdminAiSettings from './AdminAiSettings';
import api from '@/utils/httpMethods';
import { toast } from 'sonner';

vi.mock('@/utils/httpMethods');
vi.mock('sonner');

const status = (extra = {}) => ({
  data: { provider: 'Gemini', model: 'gemini-2.5-flash', source: 'env', hasKey: true, keyEnd: 'abcd', canSave: true, ...extra },
});

const open = async (extra) => {
  api.get.mockResolvedValue(status(extra));
  render(<AdminAiSettings />);
  return screen.findByLabelText('Model name');
};

describe('AdminAiSettings', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the model, the provider and only the end of the key in use', async () => {
    const model = await open();
    expect(model.value).toBe('gemini-2.5-flash');
    expect(screen.getByLabelText('Provider').value).toBe('Gemini (Google)');
    expect(screen.getByLabelText('Gemini API key').placeholder).toMatch(/ends with abcd/);
    expect(screen.getByText(/server's \.env file is in use/)).toBeDefined();
  });

  it('says plainly that only a Gemini key works here', async () => {
    await open();
    expect(screen.getByText(/A key from OpenAI, Claude or DeepSeek will not work here/)).toBeDefined();
  });

  it('warns when the typed key does not look like a Gemini key', async () => {
    await open();
    fireEvent.change(screen.getByLabelText('Gemini API key'), { target: { value: 'sk-proj-abcdefghijklmnop' } });
    expect(screen.getByText('This does not look like a Gemini key.')).toBeDefined();
    fireEvent.change(screen.getByLabelText('Gemini API key'), { target: { value: 'AIzaSyabcdefghijklmnopqrst' } });
    expect(screen.queryByText('This does not look like a Gemini key.')).toBeNull();
  });

  it('tests the typed key and model and shows that it works', async () => {
    await open();
    api.post.mockResolvedValue({ data: { ok: true, ms: 1234, model: 'gemini-2.5-flash' } });
    fireEvent.change(screen.getByLabelText('Gemini API key'), { target: { value: 'AIzaSyabcdefghijklmnopqrst' } });
    fireEvent.click(screen.getByRole('button', { name: 'Test' }));

    expect(await screen.findByRole('status')).toHaveProperty('textContent', 'Working. gemini-2.5-flash answered in 1.2 seconds.');
    expect(api.post).toHaveBeenCalledWith('/admin/ai-settings/test', { model: 'gemini-2.5-flash', apiKey: 'AIzaSyabcdefghijklmnopqrst' });
  });

  it('shows the reason when a test fails', async () => {
    await open();
    api.post.mockResolvedValue({ data: { ok: false, message: 'Google did not accept this key.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Test' }));
    expect(await screen.findByText('Google did not accept this key.')).toBeDefined();
  });

  it('saves, then shows the new state and empties the key box', async () => {
    await open();
    api.put.mockResolvedValue(status({ source: 'admin', model: 'gemini-2.5-pro', keyEnd: 'wxyz' }));
    fireEvent.change(screen.getByLabelText('Model name'), { target: { value: 'gemini-2.5-pro' } });
    fireEvent.change(screen.getByLabelText('Gemini API key'), { target: { value: 'AIzaSyabcdefghijklmnwxyz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(api.put).toHaveBeenCalledWith('/admin/ai-settings', { model: 'gemini-2.5-pro', apiKey: 'AIzaSyabcdefghijklmnwxyz' });
    expect(screen.getByLabelText('Gemini API key').value).toBe('');
    expect(screen.getByLabelText('Gemini API key').placeholder).toMatch(/ends with wxyz/);
    expect(screen.getByText(/A key saved here is in use/)).toBeDefined();
  });

  it('sends only the model when the key box is left empty', async () => {
    await open();
    api.put.mockResolvedValue(status());
    fireEvent.change(screen.getByLabelText('Model name'), { target: { value: 'other-model' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/admin/ai-settings', { model: 'other-model' }));
  });

  it('shows the server’s reason when saving is refused', async () => {
    await open();
    api.put.mockRejectedValue({ response: { data: { message: 'This model name was not found for this key.' } } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('This model name was not found for this key.')).toBeDefined();
  });

  it('cannot test or save with no key anywhere', async () => {
    await open({ hasKey: false, keyEnd: null });
    expect(screen.getByRole('button', { name: 'Test' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true);
  });

  it('cannot save when the server has no AI_KEY_SECRET, and says why', async () => {
    await open({ canSave: false });
    expect(screen.getByText(/AI_KEY_SECRET is not set/)).toBeDefined();
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Test' }).disabled).toBe(false);
  });

  it('removes a saved key only on the second press', async () => {
    await open({ source: 'admin' });
    api.delete.mockResolvedValue(status());
    fireEvent.click(screen.getByRole('button', { name: 'Remove saved key' }));
    expect(api.delete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Press again to remove' }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/admin/ai-settings'));
    await waitFor(() => expect(screen.queryByRole('button', { name: /remove/i })).toBeNull());
  });

  it('offers no remove button while the .env key is the one in use', async () => {
    await open({ source: 'env' });
    expect(screen.queryByRole('button', { name: 'Remove saved key' })).toBeNull();
  });
});
