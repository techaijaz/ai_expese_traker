import { z } from 'zod';

const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/;

export default {
  settingSchema: () => {
    return z.object({
      firstName: z
        .string({ required_error: 'First name is required' })
        .min(3, {
          message: 'First name is required and must be at least 3 characters',
        })
        .max(72, {
          message: 'First name is required and must be at most 72 characters',
        }),
      lastName: z.string({ required_error: 'Last name is required' }).max(72, {
        message: 'Last name is required and must be at most 72 characters',
      }),
      email: z
        .string({ required_error: 'Email is required' })
        .min(1, {
          message: 'Email is required',
        })
        .email({ message: 'Invalid email' }),
      phone: z.string({ required_error: 'Phone is required' }).min(1, {
        message: 'Phone is required',
      }),
      country: z.string({}),
      currency: z.string({}),
      appearance: z.string({}),
      language: z.string({}),
    });
  },
  passwordSchema: () => {
    return z.object({
      oldpassword: z
        .string({ required_error: 'Old Password is required' })
        .min(1, {
          message: 'Old Password is required',
        }),
      password: z
        .string({ required_error: 'Password is required' })
        .min(1, {
          message: 'Password is required',
        })
        .min(4, { message: 'Password must be at least 4 characters' }),
      confirmPassword: z
        .string({ required_error: 'Confirm Password is required' })
        .min(1, {
          message: 'Confirm Password is required',
        }),
    });
  },
  partySchema: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    relation: z.enum(['FRIEND', 'FAMILY', 'VENDOR', 'CLIENT']),
  }),
  createPasswordSchema: (isGoogleLogin) => {
    return z.object({
      current: isGoogleLogin 
        ? z.string().optional() 
        : z.string().min(1, 'Current password is required').min(8, 'Required min. 8 characters'),
      newPwd: z.string()
        .min(1, 'New password is required')
        .min(8, 'Min. 8 characters required')
        .regex(passwordRegex, 'Must have uppercase, lowercase, number & special char'),
      confirm: z.string().min(1, 'Please confirm your password')
    }).superRefine((data, ctx) => {
      if (!isGoogleLogin && data.current && data.current === data.newPwd) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['newPwd'],
          message: 'Must be different from current',
        });
      }
      if (data.newPwd !== data.confirm) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['confirm'],
          message: 'Passwords do not match',
        });
      }
    });
  },
};
