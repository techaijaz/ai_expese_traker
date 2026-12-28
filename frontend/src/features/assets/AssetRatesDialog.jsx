import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import api from '@/utils/httpMethods';
import useFormat from '@/hooks/useFormat';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { restrictDecimals } from '@/utils/format';
import { rateOf, typeLabel } from './assetLots';

/** Today's price of one gram of pure metal (24K gold, 999 silver). Saving re-values every lot of that metal. */
export default function AssetRatesDialog({ type, rates, onClose, onSaved }) {
  const { currencySymbol } = useFormat();
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (type) setValue(rateOf(rates, type) ?? '');
  }, [type, rates]);

  const save = async () => {
    if (!(Number(value) > 0) || Number(value) === rateOf(rates, type)) return onClose();
    setSaving(true);
    try {
      await api.put('/assets/rates', { type, ratePerUnit: Number(value) });
      toast.success('Rate saved, your lots are re-valued');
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
          <DialogDescription className="text-xs text-text3">
            Price for one gram of pure {type === 'GOLD' ? 'gold (24K)' : 'silver (999)'}. Every lot is worth its grams times this times its sale percent.
          </DialogDescription>
        </DialogHeader>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-text3/50 text-sm">{currencySymbol}</span>
          <Input
            inputMode="decimal"
            autoComplete="off"
            value={value}
            onChange={(e) => setValue(restrictDecimals(e.target.value.replace(/[^0-9.]/g, ''), 2))}
            className="w-full h-11 pl-10 pr-12 bg-bg3 border border-border rounded-xl text-sm font-semibold shadow-none"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-text3">/g</span>
        </div>
        <div className="flex gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onClose} className="flex-1 h-11 rounded-xl border-border bg-bg3">
            Cancel
          </Button>
          <Button type="button" onClick={save} disabled={saving} className="flex-[2] h-11 rounded-xl font-bold">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save rate
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
