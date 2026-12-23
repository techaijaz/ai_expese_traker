import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import api from '@/utils/httpMethods';
import useFormat from '@/hooks/useFormat';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { restrictDecimals } from '@/utils/format';
import { VARIETIES, rateOf, typeLabel } from './assetLots';

/** Today's price per gram, once for each purity you hold. Saving re-values every lot of that purity. */
export default function AssetRatesDialog({ type, held, rates, onClose, onSaved }) {
  const { currencySymbol } = useFormat();
  const [values, setValues] = useState({});
  const [saving, setSaving] = useState(false);

  // the purities you hold come first; a metal with nothing yet offers the usual one or two
  const shown = type ? VARIETIES[type].filter((p) => held.includes(p)) : [];
  const list = shown.length ? shown : type === 'GOLD' ? ['24K', '22K'] : ['999'];

  useEffect(() => {
    if (!type) return;
    setValues(Object.fromEntries(list.map((p) => [p, rateOf(rates, type, p) ?? ''])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, rates]);

  const save = async () => {
    const changed = list.filter((p) => Number(values[p]) > 0 && Number(values[p]) !== rateOf(rates, type, p));
    if (!changed.length) return onClose();
    setSaving(true);
    try {
      for (const variety of changed) {
        await api.put('/assets/rates', { type, variety, ratePerUnit: Number(values[variety]) });
      }
      toast.success('Rates saved, your lots are re-valued');
      onSaved();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not save the rate');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={Boolean(type)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[420px] bg-bg2 border-border p-6 rounded-3xl shadow-2xl z-[5000]">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight text-text">{type && `${typeLabel(type)} rate today`}</DialogTitle>
          <DialogDescription className="text-xs text-text3">Price for one gram. Every lot of that purity is worth its grams times this.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {list.map((p) => (
            <div key={p} className="flex items-center gap-3">
              <span className="w-14 text-sm font-bold text-text">{p}</span>
              <div className="relative flex-1">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-text3/50 text-sm">{currencySymbol}</span>
                <Input
                  inputMode="decimal"
                  autoComplete="off"
                  value={values[p] ?? ''}
                  onChange={(e) => setValues({ ...values, [p]: restrictDecimals(e.target.value.replace(/[^0-9.]/g, ''), 2) })}
                  className="w-full h-11 pl-10 pr-12 bg-bg3 border border-border rounded-xl text-sm font-semibold shadow-none"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-text3">/g</span>
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onClose} className="flex-1 h-11 rounded-xl border-border bg-bg3">
            Cancel
          </Button>
          <Button type="button" onClick={save} disabled={saving} className="flex-[2] h-11 rounded-xl font-bold">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save rates
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
