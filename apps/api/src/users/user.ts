/** A user as the rest of the app sees it: without the password hash. */
export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  emailVerified: boolean;
}

export interface NewUser {
  firstName: string;
  lastName: string;
  /** `YYYY-MM-DD` */
  birthDate: string;
  email: string;
  passwordHash: string;
}
