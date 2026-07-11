import { useState, useEffect, useCallback } from 'react';
import AssetService from '../services/AssetService';

/**
 * useAssets Custom Hook (SRP).
 * Manages user assets list, net worth, and asset CRUD operations.
 */
export default function useAssets() {
  const [assets, setAssets] = useState([]);
  const [netWorthData, setNetWorthData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchAssetsAndNetWorth = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [assetsRes, nwRes] = await Promise.all([
        AssetService.getAllAssets(),
        AssetService.getNetWorth(),
      ]);

      if (assetsRes.success) setAssets(assetsRes.data);
      if (nwRes.success) setNetWorthData(nwRes.data);

      if (!assetsRes.success && !nwRes.success) {
        setError('Failed to fetch assets and net worth');
      }
    } catch {
      setError('An error occurred while fetching asset details');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const addAsset = async (assetData) => {
    setIsLoading(true);
    const res = await AssetService.createAsset(assetData);
    if (res.success) await fetchAssetsAndNetWorth();
    setIsLoading(false);
    return res;
  };

  const updateAsset = async (id, assetData) => {
    setIsLoading(true);
    const res = await AssetService.updateAsset(id, assetData);
    if (res.success) await fetchAssetsAndNetWorth();
    setIsLoading(false);
    return res;
  };

  const deleteAsset = async (id) => {
    setIsLoading(true);
    const res = await AssetService.deleteAsset(id);
    if (res.success) await fetchAssetsAndNetWorth();
    setIsLoading(false);
    return res;
  };

  useEffect(() => {
    fetchAssetsAndNetWorth();
  }, [fetchAssetsAndNetWorth]);

  return {
    assets,
    netWorthData,
    isLoading,
    error,
    refresh: fetchAssetsAndNetWorth,
    addAsset,
    updateAsset,
    deleteAsset,
  };
}
