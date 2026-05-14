import { z } from 'zod';

const ACCOUNT_TYPES = ['CASH', 'BANK', 'CREDIT_CARD', 'INVESTMENT', 'WALLET'];
const ACCOUNT_NUMBER_TYPES = ['BANK', 'CREDIT_CARD']; // types that require account number

export default {
  addAccountSchema: z
    .object({
      type: z.enum(ACCOUNT_TYPES, {
        errorMap: () => ({ message: 'Invalid account type' }),
      }),
      name: z
        .string()
        .min(2, { message: 'Name must be at least 2 characters' })
        .max(50, { message: 'Name must be at most 50 characters' })
        // * account name cant be cash
        .refine((v) => (v.trim().toLowerCase() === 'cash' ? false : true), {
          message: 'Account name can not be cash',
        }),
      accountNumber: z.string().optional(),
      isActive: z.preprocess((v) => (v === undefined || v === null ? 1 : Number(v)), z.number().int().min(0).max(1)).optional(),
      isDefault: z.preprocess((v) => (v === undefined || v === null ? 0 : Number(v)), z.number().int().min(0).max(1)).optional(),
      balance: z.preprocess(
        (v) => (v === '' || v === undefined || v === null ? 0 : Number(v)),
        z
          .number({ invalid_type_error: 'Balance must be a number' })
          .min(0, { message: 'Balance cannot be negative' }),
      ),
      creditLimit: z.preprocess(
        (v) => (v === '' || v === undefined || v === null ? 0 : Number(v)),
        z
          .number({ invalid_type_error: 'Credit limit must be a number' })
          .min(0, { message: 'Credit limit cannot be negative' }),
      ),
      statementDay: z.preprocess(
        (v) =>
          v === '' || v === undefined || v === null ? undefined : Number(v),
        z.number().min(1).max(31).optional(),
      ),
      dueDay: z.preprocess(
        (v) =>
          v === '' || v === undefined || v === null ? undefined : Number(v),
        z.number().min(1).max(31).optional(),
      ),
      investedAmount: z.preprocess(
        (v) => (v === '' || v === undefined || v === null ? 0 : Number(v)),
        z
          .number({ invalid_type_error: 'Invested amount must be a number' })
          .min(0, { message: 'Invested amount cannot be negative' }),
      ).optional(),
      currentAmount: z.preprocess(
        (v) => (v === '' || v === undefined || v === null ? 0 : Number(v)),
        z
          .number({ invalid_type_error: 'Current amount must be a number' })
          .min(0, { message: 'Current amount cannot be negative' }),
      ).optional(),
    })
    .superRefine((data, ctx) => {
      // Account number required for BANK and CREDIT_CARD
      if (ACCOUNT_NUMBER_TYPES.includes(data.type)) {
        if (!data.accountNumber || data.accountNumber.trim().length !== 4) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['accountNumber'],
            message:
              'Account number must be exactly 4 digits for Bank / Credit Card',
          });
        }
      }
      // Account number max length for other types
      if (data.accountNumber && data.accountNumber.length > 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['accountNumber'],
          message: 'Account number must be at most 4 digits',
        });
      }
    }),

  amountSchema: z.object({
    amount: z.preprocess(
      (v) => (v === '' || v === undefined || v === null ? 0 : Number(v)),
      z
        .number({ invalid_type_error: 'Amount must be a number' })
        .min(1, { message: 'Amount must be at least 1' })
        .max(10000000, { message: 'Amount too large' }),
    ),
    toAccountId: z.string().min(1, { message: 'Target account is required' }),
  }),
};
