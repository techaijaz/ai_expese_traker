import useDataChanged from '@/hooks/useDataChanged';
import React, { useState, useEffect } from 'react';
import { ShieldCheck, Plus, RefreshCw, Building2, Bike, Coins, Sparkles, Gem, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import api from '@/utils/httpMethods';
import useFormat from '@/hooks/useFormat';
import AddAssetPopup from '@/features/accounts/components/AddAssetPopup';

const Assets = () => {
  const { formatAmount } = useFormat();
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddPopup, setShowAddPopup] = useState(false);
  const [assetToEdit, setAssetToEdit] = useState(null);

  const fetchAssets = async ({ silent } = {}) => {
    if (!silent) setLoading(true);
    try {
      const response = await api.get('/assets');
      if (response.success && response.data) {
        setAssets(response.data);
      }
    } catch (error) {
      console.error('Error fetching assets:', error);
    } finally {
      setLoading(false);
    }
  };

  useDataChanged(() => fetchAssets({ silent: true }));

  useEffect(() => {
    fetchAssets();
  }, []);

  const totalValue = assets.reduce((sum, a) => sum + (a.currentValue || 0), 0);
  const totalInitial = assets.reduce((sum, a) => sum + (a.initialValue || 0), 0);
  const overallGrowth = totalInitial > 0 ? (((totalValue - totalInitial) / totalInitial) * 100).toFixed(2) : 0;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 md:px-8 py-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
        <div>
          <h1 className="text-3xl font-extrabold text-text mb-2">Physical Vault</h1>
          <p className="text-text3 text-sm font-medium">Manage your physical assets and holdings</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Button variant="outline" className="h-[42px] px-5 gap-2.5 active:scale-95 transition-transform" onClick={fetchAssets}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Sync Vault</span>
          </Button>
          <Button className="h-[42px] px-6 rounded-xl flex items-center justify-center gap-2.5 shadow-lg shadow-accent/20 active:scale-95 transition-transform" onClick={() => setShowAddPopup(true)}>
            <Plus className="w-4 h-4 stroke-[3px]" />
            Add New Asset
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <div className="bg-bg2 border border-border p-6 rounded-3xl shadow-sm">
          <p className="text-[11px] font-bold text-text3 uppercase tracking-[0.2em] mb-2">Total Valuation</p>
          <h2 className="text-4xl font-mono font-bold text-text">{formatAmount(totalValue, null, 0)}</h2>
        </div>
        <div className="bg-bg2 border border-border p-6 rounded-3xl shadow-sm">
          <p className="text-[11px] font-bold text-text3 uppercase tracking-[0.2em] mb-2">Total Initial Cost</p>
          <h2 className="text-4xl font-mono font-bold text-text3">{formatAmount(totalInitial, null, 0)}</h2>
        </div>
        <div className="bg-bg2 border border-border p-6 rounded-3xl shadow-sm">
          <p className="text-[11px] font-bold text-text3 uppercase tracking-[0.2em] mb-2">Overall Growth</p>
          <h2 className={`text-4xl font-mono font-bold ${overallGrowth >= 0 ? 'text-green' : 'text-red'}`}>
            {overallGrowth >= 0 ? '+' : ''}{overallGrowth}%
          </h2>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <RefreshCw className="w-8 h-8 animate-spin text-text3 opacity-50" />
        </div>
      ) : assets.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {assets.map((asset) => {
            const growth = asset.initialValue > 0 ? (((asset.currentValue - asset.initialValue) / asset.initialValue) * 100).toFixed(1) : 0;
            let Icon = Gem;
            let iconColor = 'text-amber';
            if (asset.type === 'GOLD') { Icon = Sparkles; iconColor = 'text-amber'; }
            else if (asset.type === 'SILVER') { Icon = Coins; iconColor = 'text-slate-400'; }
            else if (asset.type === 'VEHICLE') { Icon = Bike; iconColor = 'text-blue-400'; }
            else if (asset.type === 'REAL_ESTATE') { Icon = Building2; iconColor = 'text-emerald-400'; }

            return (
              <div key={asset.id} className="bg-bg2 border border-border rounded-3xl p-6 hover:shadow-xl transition-all cursor-pointer group" onClick={() => setAssetToEdit(asset)}>
                <div className="flex justify-between items-start mb-6">
                  <div className={`w-14 h-14 rounded-full bg-bg3 flex items-center justify-center group-hover:scale-110 transition-transform`}>
                    <Icon className={`w-6 h-6 ${iconColor}`} />
                  </div>
                  <div className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${growth >= 0 ? 'bg-green/10 text-green' : 'bg-red/10 text-red'}`}>
                    {growth >= 0 ? '+' : ''}{growth}% ROI
                  </div>
                </div>
                <h3 className="text-xl font-bold text-text mb-1">{asset.name}</h3>
                <p className="text-sm font-medium text-text3 mb-6 truncate">{asset.description || 'Verified Physical Asset'}</p>
                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-[10px] font-bold text-text3 uppercase tracking-widest mb-1">Current Value</p>
                    <p className="text-2xl font-mono font-bold text-text">{formatAmount(asset.currentValue, null, 0)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-bold text-text3 uppercase tracking-widest mb-1">Cost</p>
                    <p className="text-sm font-mono font-medium text-text3">{formatAmount(asset.initialValue, null, 0)}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="col-span-full py-24 flex flex-col items-center justify-center bg-bg2/20 rounded-[32px] border border-white/5 cursor-pointer group hover:bg-bg2/40" onClick={() => setShowAddPopup(true)}>
          <div className="w-24 h-24 rounded-full bg-bg3/50 flex items-center justify-center mb-6 text-text3/40 group-hover:scale-110 transition-transform duration-500 shadow-2xl">
            <ShieldCheck size={48} strokeWidth={1} />
          </div>
          <h4 className="text-xl font-bold text-text mb-2">Physical Vault Empty</h4>
          <p className="text-[10px] font-black text-text3 uppercase tracking-[0.2em] mb-8">No physical holdings detected in your architecture</p>
          <Button variant="outline" className="px-8 h-[42px] rounded-xl border-accent/20 text-accent hover:bg-accent/10">
            Initialize Vault
          </Button>
        </div>
      )}

      <AddAssetPopup
        isOpen={showAddPopup || !!assetToEdit}
        onClose={() => {
          setShowAddPopup(false);
          setAssetToEdit(null);
        }}
        assetToEdit={assetToEdit}
      />
    </div>
  );
};

export default Assets;
