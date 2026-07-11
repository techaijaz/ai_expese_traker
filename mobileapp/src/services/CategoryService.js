import httpClient from '../api/httpClient';

/**
 * CategoryService — handles category-related network requests (ISP/LSP).
 */
const CategoryService = {
  getAll: async () => {
    try {
      const { data } = await httpClient.get('/categories');
      return { success: true, data: data.data || [] };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch categories',
      };
    }
  },

  create: async (categoryData) => {
    try {
      const { data } = await httpClient.post('/categories', categoryData);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to create category',
      };
    }
  },

  update: async (id, categoryData) => {
    try {
      const { data } = await httpClient.patch(`/categories/${id}`, categoryData);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to update category',
      };
    }
  },

  delete: async (id) => {
    try {
      const { data } = await httpClient.delete(`/categories/${id}`);
      return { success: true, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to delete category',
      };
    }
  },
};

export default CategoryService;
