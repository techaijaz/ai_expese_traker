import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, Loader2, TriangleAlert, XCircle } from 'lucide-react';
import api from '@/utils/httpMethods';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SettingsCard } from '@/features/settings/components/SettingsParts';

const WHERE = {
  admin: 'A key saved here is in use.',
  env: "No key is saved here, so the one in the server's .env file is in use.",
};

const messageOf = (err, fallback) => err.response?.data?.message || fallback;

/** The Gemini key and model every AI feature uses. The key is never shown again: only its last four characters. */
export default function AdminAiSettings() {
  const [status, setStatus] = useState(null);
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(null); // 'test' | 'save' | 'remove'
  const [result, setResult] = useState(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const show = (next) => {
    setStatus(next);
    setModel(next.model || '');
    setApiKey('');
    setResult(null);
    setConfirmRemove(false);
  };

  useEffect(() => {
    api
      .get('/admin/ai-settings')
      .then((res) => show(res.data))
      .catch(() => toast.error('Could not load the AI settings.'));
  }, []);

  if (!status) return null;

  const typed = apiKey.trim();
  const notGemini = typed !== '' && !/^(AIza|AQ\.)/.test(typed);
  const body = { model: model.trim(), ...(typed && { apiKey: typed }) };
  const missingKey = !typed && !status.hasKey;

  const run = async (name, action) => {
    setBusy(name);
    try {
      await action();
    } finally {
      setBusy(null);
    }
  };

  const test = () =>
    run('test', async () => {
      try {
        const res = await api.post('/admin/ai-settings/test', body);
        setResult(res.data);
      } catch (err) {
        setResult({ ok: false, message: messageOf(err, 'The test could not run.') });
      }
    });

  const save = () =>
    run('save', async () => {
      try {
        const res = await api.put('/admin/ai-settings', body);
        show(res.data);
        toast.success('Saved. The AI now uses this key and model.');
      } catch (err) {
        setResult({ ok: false, message: messageOf(err, 'Could not save.') });
      }
    });

  const remove = () =>
    run('remove', async () => {
      try {
        const res = await api.delete('/admin/ai-settings');
        show(res.data);
        toast.success("Removed. The AI uses the key in the server's .env again.");
      } catch (err) {
        toast.error(messageOf(err, 'Could not remove.'));
      }
    });

  return (
    <SettingsCard title="AI settings">
      <p className="text-sm text-text2">
        Used by the AI chat, the Analysis page and SMS reading. {WHERE[status.source]}
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="ai-provider">Provider</Label>
          <Input id="ai-provider" value="Gemini (Google)" readOnly disabled />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ai-model">Model name</Label>
          <Input id="ai-model" value={model} onChange={(e) => setModel(e.target.value)} placeholder="gemini-2.5-flash" autoComplete="off" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="ai-key">Gemini API key</Label>
          <Input
            id="ai-key"
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={status.hasKey ? `In use, ends with ${status.keyEnd}. Type a new key to replace it.` : 'AIza…'}
            autoComplete="off"
          />
          <p className="text-xs text-text3">
            This must be a <strong>Gemini</strong> key from Google AI Studio (it starts with AIza or AQ.). A key from OpenAI, Claude or DeepSeek will not work here.
          </p>
          {notGemini && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-amber">
              <TriangleAlert className="h-3.5 w-3.5" /> This does not look like a Gemini key.
            </p>
          )}
        </div>
      </div>

      {!status.canSave && (
        <p className="mt-3 text-xs font-semibold text-amber">
          AI_KEY_SECRET is not set on the server, so a key cannot be saved yet. You can still test one.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={test} disabled={busy !== null || !model.trim() || missingKey}>
          {busy === 'test' && <Loader2 className="h-4 w-4 animate-spin" />}
          Test
        </Button>
        <Button size="sm" onClick={save} disabled={busy !== null || !model.trim() || missingKey || !status.canSave}>
          {busy === 'save' && <Loader2 className="h-4 w-4 animate-spin" />}
          Save
        </Button>
        {status.source === 'admin' &&
          (confirmRemove ? (
            <Button variant="destructive" size="sm" onClick={remove} disabled={busy !== null}>
              {busy === 'remove' && <Loader2 className="h-4 w-4 animate-spin" />}
              Press again to remove
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setConfirmRemove(true)} disabled={busy !== null}>
              Remove saved key
            </Button>
          ))}
      </div>

      {result && (
        <p role="status" className={`mt-3 flex items-center gap-1.5 text-sm font-semibold ${result.ok ? 'text-green' : 'text-red'}`}>
          {result.ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
          {result.ok ? `Working. ${result.model} answered in ${(result.ms / 1000).toFixed(1)} seconds.` : result.message}
        </p>
      )}
    </SettingsCard>
  );
}
