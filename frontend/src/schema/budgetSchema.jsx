import { z } from 'zod';

const budgetSchema = z.object({
  categoryId: z.string().min(1, 'Category is required'),
  amount: z.coerce
    .number({ invalid_type_error: 'Amount must be a number' })
    .positive('Amount must be positive')
    .max(100000000, 'Amount cannot exceed 100,000,000'),
  period: z
    .enum(['Weekly', 'Monthly', 'Quarterly', 'Yearly'])
    .default('Monthly'),
  alertThreshold: z.coerce.number().min(1).max(100).default(80),
  rollover: z.preprocess((v) => Number(v), z.number().int().min(0).max(1)).default(0),
  notes: z
    .string()
    .max(250, 'Notes must be less than 250 characters')
    .optional(),
});

export default { budgetSchema };
