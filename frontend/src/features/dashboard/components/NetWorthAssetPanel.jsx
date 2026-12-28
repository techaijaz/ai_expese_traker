import { useState } from 'react';
import { toast } from 'sonner';
import api from '@/utils/httpMethods';
import useFormat from '@/hooks/useFormat';
import SidePanel from '@/features/transactions/components/SidePanel';
import { Button } from '@/components/ui/button';

const TYPES = { GOLD: 'Gold', SILVER: 'Silver or metal', VEHICLE: 'Vehicle', REAL_ESTATE: 'Property', LAND: 'Land' };

/** One physical asset: what it is worth, and the two things to do with it. */
export default function NetWorthAssetPanel({ asset, onClose, onEdit }) {
  const { formatAmount, formatDate } = useFormat();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/assets/${asset.publicId || asset.id}`);
      toast.success('Asset removed');
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not remove the asset');
    } finally {
      setBusy(false);
    }
  };

  const facts = [
    ['Worth today', formatAmount(asset.currentValue, null, 0)],
    asset.initialValue > 0 && ['Cost', formatAmount(asset.initialValue, null, 0)],
    asset.acquiredAt && ['Bought on', formatDate(asset.acquiredAt)],
    ['Kind', TYPES[asset.type] || asset.type],
  ].filter(Boolean);

  return (
    <SidePanel open center onClose={onClose} title={asset.name}>
      <dl className="flex flex-col gap-2.5">
        {facts.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 rounded-[14px] bg-bg3 px-3.5 py-2.5">
            <dt className="text-sm text-text3">{label}</dt>
            <dd className="font-headline font-bold text-text">{value}</dd>
          </div>
        ))}
      </dl>
      {asset.description && <p className="text-sm text-text2">{asset.description}</p>}

      {confirming ? (
        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <p className="text-sm text-text2">Remove {asset.name}? If it was bought from an account you still have, the money it cost goes back to that account and the purchase is taken out of your transactions.</p>
          <div className="flex gap-2.5">
            <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirming(false)} className="h-11 flex-1 rounded-[999px] border-border bg-transparent text-text">
              Keep it
            </Button>
            <Button type="button" disabled={busy} onClick={remove} className="h-11 flex-1 rounded-[999px] bg-red font-bold text-white">
              {busy ? 'Removing…' : 'Remove'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <div className="flex gap-2.5">
            <Button type="button" variant="outline" onClick={onClose} className="h-11 flex-1 rounded-[999px] border-border bg-transparent text-text">
              Close
            </Button>
            <Button type="button" onClick={() => onEdit(asset)} className="h-11 flex-1 rounded-[999px] bg-accent active:brightness-90 active:scale-[0.98] font-bold text-white">
              Edit
            </Button>
          </div>
          <Button type="button" variant="outline" onClick={() => setConfirming(true)} className="h-10 w-fit rounded-[999px] border-red bg-transparent px-4 font-bold text-red">
            Remove this asset
          </Button>
        </div>
      )}
    </SidePanel>
  );
}
