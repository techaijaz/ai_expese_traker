import { z } from 'zod';

const ACCOUNT_TYPES = ['Bank Account', 'Credit Card', 'Investment', 'E-Wallet'];

export default {
  onboardingAccountSchema: z.object({
    type: z.enum(ACCOUNT_TYPES, { errorMap: () => ({ message: 'Invalid account type' }) }),
    name: z.string()
      .min(2, 'Name must be at least 2 characters')
      .max(50, 'Name is too long')
      .refine(val => val.trim().toLowerCase() !== 'cash', {
        message: 'Account name cannot be "Cash"',
      }),
    lastDigits: z.string()
      .min(1, 'Last 4 digits are required')
      .regex(/^\d{4}$/, 'Must be exactly 4 digits'),
    balance: z.preprocess(
      (val) => (val === '' || val === undefined ? 0 : Number(val)),
      z.number().min(0, 'Balance cannot be negative')
    ).optional().default(0),
  }),
};
