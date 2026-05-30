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
    creditCardType: z.enum(['VISA', 'RUPAY', 'MASTERCARD']).optional().nullable(),
    creditLimit: z.preprocess(
      (val) => (val === '' || val === undefined ? 0 : Number(val)),
      z.number().min(0, 'Credit limit cannot be negative').optional()
    ),
    statementDay: z.preprocess(
      (val) => (val === '' || val === undefined ? undefined : Number(val)),
      z.number().min(1).max(31).optional()
    ),
    dueDay: z.preprocess(
      (val) => (val === '' || val === undefined ? undefined : Number(val)),
      z.number().min(1).max(31).optional()
    ),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'Credit Card') {
      if (!data.creditCardType) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['creditCardType'],
          message: 'Credit card type is required',
        });
      }

      const hasStatementDay = data.statementDay !== undefined && data.statementDay !== null;
      const hasDueDay = data.dueDay !== undefined && data.dueDay !== null;
      
      if (hasStatementDay && !hasDueDay) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dueDay'],
          message: 'Due day is required if Statement day is provided',
        });
      } else if (!hasStatementDay && hasDueDay) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['statementDay'],
          message: 'Statement day is required if Due day is provided',
        });
      }
    }
  }),
};
