import { z } from 'zod';

const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/;
const passwordMessage = 'Password must contain at least one uppercase letter, one lowercase letter, one number and one special character';

export default {
  signUpSchema: () => {
    return z.object({
      firstName: z
        .string({ required_error: 'First name is required' })
        .min(2, {
          message: 'First name is required and must be at least 2 characters',
        })
        .max(50, {
          message: 'First name must be at most 50 characters',
        })
        .regex(/^[^<>]*$/, { message: 'Invalid characters in name.' }),
      lastName: z
        .string({ required_error: 'Last name is required' })
        .min(2, { message: 'Last name must be at least 2 characters' })
        .max(50, {
          message: 'Last name must be at most 50 characters',
        })
        .regex(/^[^<>]*$/, { message: 'Invalid characters in name.' }),
      email: z
        .string({ required_error: 'Email is required' })
        .min(1, {
          message: 'Email is required',
        })
        .email({ message: 'Invalid email' }),
      phone: z
        .string()
        .min(10, { message: 'Phone number must be at least 10 digits' })
        .max(15, { message: 'Phone number must be at most 15 digits' })
        .optional()
        .or(z.literal('')),
      password: z
        .string({ required_error: 'Password is required' })
        .min(8, { message: 'Password must be at least 8 characters' })
        .max(72, { message: 'Password must be at most 72 characters' })
        .regex(passwordRegex, { message: passwordMessage }),
      consent: z.preprocess((val) => (val === true || val === 1 ? 1 : 0), z.number().refine((val) => val === 1, {
        message: 'You must agree to the terms and conditions',
      })),
    });
  },
  signInSchema: () => {
    return z.object({
      email: z
        .string({ required_error: 'Email is required' })
        .min(1, {
          message: 'Email is required',
        })
        .email({ message: 'Invalid email' }),
      password: z
        .string({ required_error: 'Password is required' })
        .min(8, { message: 'Password must be at least 8 characters' }),
    });
  },
  forgotPasswordSchema: () => {
    return z.object({
      email: z
        .string({ required_error: 'Email is required' })
        .min(1, { message: 'Email is required' })
        .email({ message: 'Invalid email' }),
    });
  },
  resetPasswordSchema: () => {
    return z.object({
      newPassword: z
        .string({ required_error: 'Password is required' })
        .min(8, { message: 'Password must be at least 8 characters' })
        .max(72, { message: 'Password must be at most 72 characters' })
        .regex(passwordRegex, { message: passwordMessage }),
      confirmPassword: z
        .string({ required_error: 'Please confirm your password' })
        .min(8, { message: 'Password must be at least 8 characters' }),
    }).refine((data) => data.newPassword === data.confirmPassword, {
      message: "Passwords don't match",
      path: ["confirmPassword"],
    });
  },
};
