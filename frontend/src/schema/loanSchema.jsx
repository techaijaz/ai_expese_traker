import { z } from 'zod';

const formalLoanSchema = z.object({
  bankName: z.string().min(1, 'Lender/Bank name is required'),
  loanType: z.enum([
    'HOME',
    'CAR',
    'PERSONAL',
    'EDUCATION',
    'BUSINESS',
    'OTHER',
  ]),
  principal: z.union([z.string().min(1, 'Principal is required'), z.number()]).pipe(z.coerce.number().positive('Principal must be greater than 0')),
  interestRate: z.union([z.string().min(1, 'Interest rate is required'), z.number()]).pipe(z.coerce.number().min(0, 'Interest rate cannot be negative')),
  tenureMonths: z.union([z.string().min(1, 'Tenure is required'), z.number()]).pipe(z.coerce.number().int().positive('Tenure must be at least 1 month')),
  startDate: z.date({ required_error: 'Start date is required' }),
  associatedAccountId: z.string().min(1, 'Please select a disbursement account'),
});

const loanSchema = z.object({
  type: z.enum(['LENT', 'BORROWED']),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  party: z.string().min(1, 'Party is required'),
  accountId: z.string().min(1, 'Account is required'),
  date: z.date({ required_error: 'Date is required' }),
});

const payEmiSchema = z.object({
  accountId: z.string().min(1, 'Please select a payment account'),
});

export default { formalLoanSchema, loanSchema, payEmiSchema };
