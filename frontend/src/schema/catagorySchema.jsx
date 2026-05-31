import { z } from 'zod';
export default {
  catagorySchema: z.object({
    name: z.string().min(1, 'Category name is required'),
  }),
  addCategorySchema: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters').max(72),
    type: z.enum(['INCOME', 'EXPENSE', 'TRANSFER'], {
      required_error: 'Please select a category type',
    }),
    icon: z.string().optional(),
  }),
};
