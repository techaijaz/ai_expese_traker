import httpClient from '../api/httpClient';

/**
 * CategoryService — handles category-related network requests (ISP/LSP).
 */
const CategoryService = {
  getAll: async () => {
    try {
      const groupedRes = await CategoryService.getGrouped();
      if (!groupedRes.success) return groupedRes;
      const grouped = groupedRes.data || {};
      const flat = [
        ...(grouped.INCOME || []),
        ...(grouped.EXPENSE || []),
        ...(grouped.TRANSFER || []),
      ];
      return { success: true, data: flat };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch categories',
      };
    }
  },

  getGrouped: async () => {
    try {
      const res = await httpClient.get('/categories');
      const inner = res?.data ?? res ?? {};
      return { success: true, data: inner?.grouped ?? inner };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch categories',
      };
    }
  },

  create: async (categoryData) => {
    try {
      const res = await httpClient.post('/categories', categoryData);
      return { success: true, data: res?.data ?? res };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to create category',
      };
    }
  },

  update: async (id, categoryData) => {
    try {
      const res = await httpClient.patch(`/categories/${id}`, categoryData);
      return { success: true, data: res?.data ?? res };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to update category',
      };
    }
  },

  delete: async (id) => {
    try {
      const res = await httpClient.delete(`/categories/${id}`);
      return { success: true, message: res?.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to delete category',
      };
    }
  },
};

export default CategoryService;
