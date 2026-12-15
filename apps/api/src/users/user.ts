/** A user as the rest of the app sees it: without the password hash. */
export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  emailVerified: boolean;
}

interface NewProfile {
  firstName: string;
  lastName: string;
  /** `YYYY-MM-DD` */
  birthDate: string;
  email: string;
}

export interface NewUser extends NewProfile {
  passwordHash: string;
}

/** An account at another provider. `subject` is its stable id there. */
export interface Identity {
  provider: string;
  subject: string;
}

/** Signs in through `identity`, whose provider verified `email`. */
export interface NewExternalUser extends NewProfile {
  identity: Identity;
}
