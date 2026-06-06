import { z } from 'zod';

export const addSpendSchema = z.object({
  amount: z.coerce.number({ invalid_type_error: 'Amount must be a number' }).positive('Amount must be positive'),
  description: z.string().min(1, 'Description is required'),
  categoryId: z.string().optional().nullable(),
  accountId: z.string().min(1, 'Account is required'),
  date: z.date({
    required_error: 'Date is required',
    invalid_type_error: 'That is not a valid date',
  }),
});
