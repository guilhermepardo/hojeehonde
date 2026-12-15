import { z } from 'zod';
import { isAdult } from './is-adult.js';

const email = z.email().max(254);
const personName = z.string().trim().min(1).max(100);

const profile = z.object({
  firstName: personName,
  lastName: personName,
  /** `YYYY-MM-DD` */
  birthDate: z.iso
    .date()
    .refine((date) => date >= '1900-01-01', 'Invalid birth date')
    .refine((date) => isAdult(date), 'Must be at least 18 years old'),
});

export const signUpSchema = profile.extend({
  email,
  // Keep the minimum in sync with the web form (apps/web/app/cadastro/sign-up-form.tsx).
  password: z.string().min(12).max(128),
});
export type SignUpDto = z.infer<typeof signUpSchema>;

/** The rest, email included, comes from Google. */
export const googleSignUpSchema = profile;
export type GoogleSignUpDto = z.infer<typeof googleSignUpSchema>;

export const signInSchema = z.object({
  email,
  // No minimum: passwords set under older rules must keep working.
  password: z.string().min(1).max(128),
});
export type SignInDto = z.infer<typeof signInSchema>;

export const verifyEmailSchema = z.object({
  token: z.string().min(1).max(512),
});
export type VerifyEmailDto = z.infer<typeof verifyEmailSchema>;

export const resendVerificationSchema = z.object({ email });
export type ResendVerificationDto = z.infer<typeof resendVerificationSchema>;
