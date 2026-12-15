import { z } from 'zod';
import { isAdult } from './is-adult.js';

const email = z.email().max(254);
// Keep the limits in sync with the web forms (apps/web/app/components/new-password-fields.tsx).
const newPassword = z.string().min(12).max(128);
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
  password: newPassword,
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

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(1).max(512),
  password: newPassword,
});
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
