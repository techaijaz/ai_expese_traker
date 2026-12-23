import useDataChanged from '@/hooks/useDataChanged';
import { useState, useEffect, useCallback } from 'react';
import { Plus, RefreshCw, Pencil, Trash2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import api from '@/utils/httpMethods';
import useFormat from '@/hooks/useFormat';
import AddAssetPopup from '@/features/accounts/components/AddAssetPopup';
import AssetRatesDialog from '@/features/assets/AssetRatesDialog';
import { groupLots, sumLots, isMetal, isPricedByRate, percentOf, signedPercent, rateOf } from '@/features/assets/assetLots';

const quantityText = (q, unit) => `${Number(q).toLocaleString('en-IN', { maximumFractionDigits: 4 })}${unit ? ` ${unit}` : ''}`;

const Gain = ({ percent }) =>
  percent == null ? null : <Badge variant={percent >= 0 ? 'success' : 'error'}>{signedPercent(percent)}</Badge>;

const Tile = ({ label, value, tone = 'text-text', sub }) => (
  <div className="bg-bg2 border border-border p-6 rounded-3xl shadow-sm">
    <p className="text-[11px] font-bold text-text3 uppercase tracking-[0.2em] mb-2">{label}</p>
    <h2 className={`text-3xl font-mono font-bold ${tone}`}>{value}</h2>
    {sub && <p className="mt-1 text-sm font-semibold text-text3">{sub}</p>}
  </div>
);

const Assets = () => {
  const { formatAmount, formatDate } = useFormat();
  const [assets, setAssets] = useState([]);
  const [rates, setRates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddPopup, setShowAddPopup] = useState(false);
  const [assetToEdit, setAssetToEdit] = useState(null);
  const [ratesFor, setRatesFor] = useState(null);
  const [toRemove, setToRemove] = useState(null);
  const [removing, setRemoving] = useState(false);

  const fetchAll = useCallback(async ({ silent } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [list, rateList] = await Promise.all([api.get('/assets'), api.get('/assets/rates')]);
      if (list.success) setAssets(list.data);
      if (rateList.success) setRates(rateList.data);
    } catch (error) {
      console.error('Error fetching assets:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useDataChanged(() => fetchAll({ silent: true }));
  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const remove = async () => {
    setRemoving(true);
    try {
      await api.delete(`/assets/${toRemove.id}`);
      toast.success('Asset removed');
      setToRemove(null);
      fetchAll({ silent: true });
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Could not remove the asset');
    } finally {
      setRemoving(false);
    }
  };

  const groups = groupLots(assets);
  const all = sumLots(assets);

  return (
    <div className="w-full max-w-7xl mx-auto px-4 md:px-8 py-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-text mb-2">Physical assets</h1>
          <p className="text-text3 text-sm font-medium">Gold, silver, property, land and vehicles. Each purchase is its own row.</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Button variant="outline" className="h-[42px] px-5 gap-2.5 active:scale-95 transition-transform" onClick={() => fetchAll()}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button className="h-[42px] px-6 rounded-xl flex items-center justify-center gap-2.5 active:scale-95 transition-transform" onClick={() => setShowAddPopup(true)}>
            <Plus className="w-4 h-4 stroke-[3px]" />
            Add asset
          </Button>
        </div>
      </div>

      {assets.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Tile label="Invested" value={formatAmount(all.invested, null, 0)} tone="text-text3" />
          <Tile label="Worth now" value={formatAmount(all.worth, null, 0)} />
          <Tile
            label="Profit or loss"
            value={`${all.profit >= 0 ? '+' : '-'}${formatAmount(Math.abs(all.profit), null, 0)}`}
            tone={all.profit >= 0 ? 'text-green' : 'text-red'}
            sub={signedPercent(all.percent) || 'No cost to compare with'}
          />
        </div>
      )}

      {loading && assets.length === 0 ? (
        <div className="flex justify-center py-20">
          <RefreshCw className="w-8 h-8 animate-spin text-text3 opacity-50" />
        </div>
      ) : groups.length > 0 ? (
        <div className="flex flex-col gap-6">
          {groups.map((group) => {
            const t = sumLots(group.lots);
            const metal = isMetal(group.id);
            const unit = group.lots.find((l) => l.unit)?.unit;
            const purities = [...new Set(group.lots.filter(isPricedByRate).map((l) => l.variety))];
            return (
              <section key={group.id} className="bg-bg2 border border-border rounded-3xl overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-4 p-5 border-b border-border">
                  <div>
                    <div className="flex items-center gap-3">
                      <h3 className="text-xl font-bold text-text">{group.label}</h3>
                      <Gain percent={t.percent} />
                    </div>
                    <p className="mt-1 text-sm text-text3">
                      {t.count} {t.count === 1 ? 'purchase' : 'purchases'}
                      {group.lots.some((l) => Number(l.quantity) !== 1 || l.unit) && <> · {quantityText(t.quantity, unit)} in all · bought at {formatAmount(t.averagePrice, null, 2)}{unit ? `/${unit}` : ''} on average</>}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {metal && purities.map((p) => {
                      const r = rateOf(rates, group.id, p);
                      return (
                        <span key={p} className="rounded-full bg-bg3 px-3 py-1.5 text-xs font-semibold text-text2">
                          {p} {r != null ? `${formatAmount(r, null, 2)}/g` : 'no rate yet'}
                        </span>
                      );
                    })}
                    {metal ? (
                      <Button variant="outline" size="sm" className="h-9 rounded-xl" onClick={() => setRatesFor(group.id)}>
                        Update rate
                      </Button>
                    ) : (
                      <span className="text-xs text-text3">You set the worth of each item</span>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Item</TableHead>
                        <TableHead className="text-right">Quantity</TableHead>
                        <TableHead className="text-right">Bought at</TableHead>
                        <TableHead className="text-right">Cost</TableHead>
                        <TableHead className="text-right">Worth now</TableHead>
                        <TableHead className="text-right">Profit or loss</TableHead>
                        <TableHead className="w-24" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {group.lots.map((lot) => {
                        const q = Number(lot.quantity);
                        const profit = Number(lot.currentValue) - Number(lot.initialValue);
                        return (
                          <TableRow key={lot.id}>
                            <TableCell className="whitespace-nowrap text-text3">{lot.acquiredAt ? formatDate(lot.acquiredAt) : '—'}</TableCell>
                            <TableCell className="font-semibold text-text">
                              {lot.name}
                              {lot.variety && <span className="ml-2 text-xs font-bold text-text3">{lot.variety}</span>}
                            </TableCell>
                            <TableCell className="text-right font-mono">{q !== 1 || lot.unit ? quantityText(q, lot.unit) : '—'}</TableCell>
                            <TableCell className="text-right font-mono text-text3">{q > 0 && (q !== 1 || lot.unit) ? `${formatAmount(Number(lot.initialValue) / q, null, 2)}${lot.unit ? `/${lot.unit}` : ''}` : '—'}</TableCell>
                            <TableCell className="text-right font-mono">{formatAmount(lot.initialValue, null, 0)}</TableCell>
                            <TableCell className="text-right font-mono font-bold text-text">{formatAmount(lot.currentValue, null, 0)}</TableCell>
                            <TableCell className={`text-right font-mono ${profit >= 0 ? 'text-green' : 'text-red'}`}>
                              {profit >= 0 ? '+' : '-'}{formatAmount(Math.abs(profit), null, 0)}
                              <span className="ml-2 text-xs">{signedPercent(percentOf(lot.initialValue, lot.currentValue))}</span>
                            </TableCell>
                            <TableCell>
                              <div className="flex justify-end gap-1">
                                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Edit ${lot.name}`} onClick={() => setAssetToEdit(lot)}>
                                  <Pencil className="w-4 h-4" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-red" aria-label={`Remove ${lot.name}`} onClick={() => setToRemove(lot)}>
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="py-24 flex flex-col items-center justify-center bg-bg2/20 rounded-[32px] border border-border cursor-pointer group hover:bg-bg2/40" onClick={() => setShowAddPopup(true)}>
          <div className="w-24 h-24 rounded-full bg-bg3/50 flex items-center justify-center mb-6 text-text3/40 group-hover:scale-110 transition-transform duration-500">
            <ShieldCheck size={48} strokeWidth={1} />
          </div>
          <h4 className="text-xl font-bold text-text mb-2">No assets yet</h4>
          <p className="text-sm text-text3 mb-8">Add gold, silver, land, a flat or a vehicle to count it in your net worth</p>
          <Button variant="outline" className="px-8 h-[42px] rounded-xl">
            Add an asset
          </Button>
        </div>
      )}

      <AddAssetPopup
        isOpen={showAddPopup || !!assetToEdit}
        onClose={() => {
          setShowAddPopup(false);
          setAssetToEdit(null);
        }}
        onSuccess={() => fetchAll({ silent: true })}
        assetToEdit={assetToEdit}
      />

      <AssetRatesDialog
        type={ratesFor}
        held={assets.filter((a) => a.type === ratesFor).map((a) => a.variety).filter(Boolean)}
        rates={rates}
        onClose={() => setRatesFor(null)}
        onSaved={() => fetchAll({ silent: true })}
      />

      <Dialog open={Boolean(toRemove)} onOpenChange={(open) => !open && setToRemove(null)}>
        <DialogContent className="max-w-[420px] bg-bg2 border-border p-6 rounded-3xl z-[5000]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-text">Remove this purchase?</DialogTitle>
            <DialogDescription className="text-sm text-text2">
              {toRemove?.name}. If it was paid from an account you still have, the money goes back to that account and the expense is taken out of your transactions.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" disabled={removing} onClick={() => setToRemove(null)} className="flex-1 h-11 rounded-xl border-border bg-bg3">
              Keep it
            </Button>
            <Button disabled={removing} onClick={remove} className="flex-1 h-11 rounded-xl bg-red font-bold text-white">
              {removing ? 'Removing…' : 'Remove'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Assets;
