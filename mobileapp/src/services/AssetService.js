import httpClient from '../api/httpClient';

/**
 * AssetService — modular service for asset tracking & net worth (ISP).
 */
const AssetService = {
  getAllAssets: async () => {
    try {
      const { data } = await httpClient.get('/assets');
      return { success: true, data: data.data || [] };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch assets',
      };
    }
  },

  createAsset: async (assetData) => {
    try {
      const { data } = await httpClient.post('/assets', assetData);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to create asset',
      };
    }
  },

  updateAsset: async (id, assetData) => {
    try {
      const { data } = await httpClient.patch(`/assets/${id}`, assetData);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to update asset',
      };
    }
  },

  deleteAsset: async (id) => {
    try {
      const { data } = await httpClient.delete(`/assets/${id}`);
      return { success: true, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to delete asset',
      };
    }
  },

  getNetWorth: async () => {
    try {
      const { data } = await httpClient.get('/net-worth');
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch Net Worth details',
      };
    }
  },
};

export default AssetService;
