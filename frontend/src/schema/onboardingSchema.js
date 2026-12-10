import { z } from 'zod';

// Same limits as the server (validationOnboardingCompleteBody).
const money = (label) =>
  z.preprocess(
    (v) => (v === '' ? 0 : Number(v)),
    z
      .number({ invalid_type_error: `${label} must be a number` })
      .min(0, `${label} cannot be negative`)
      .max(1e12, `${label} is too large`),
  );

const day = z.preprocess(
  (v) => (v === '' ? null : Number(v)),
  z.number().int('1 to 31').min(1, '1 to 31').max(31, '1 to 31').nullable(),
);

/**
 * The fields differ by account type. Parsing drops everything the type does not
 * use, so the parsed value is exactly what gets sent.
 */
export function accountSchema(type) {
  const hasDigits = type === 'BANK' || type === 'CREDIT_CARD';
  const base = z.object({
    type: z.literal(type),
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(50, 'Name is too long')
      .refine((v) => v.toLowerCase() !== 'cash', 'Account name cannot be "Cash"'),
    accountNumber: hasDigits
      ? z.string().regex(/^\d{4}$/, 'Must be exactly 4 digits')
      : z.any().transform(() => ''),
    balance: money('Balance'),
  });

  if (type !== 'CREDIT_CARD') return base;

  return base
    .extend({
      creditLimit: money('Credit limit'),
      creditCardType: z.enum(['VISA', 'RUPAY', 'MASTERCARD']),
      statementDay: day,
      dueDay: day,
    })
    .refine((a) => (a.statementDay === null) === (a.dueDay === null), {
      path: ['dueDay'],
      message: 'Fill both days, or neither',
    });
}
