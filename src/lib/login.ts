/**
 * Reader sign-in rules. Email + password accounts are limited to real Gmail and
 * Outlook / Hotmail / Live inboxes; the database enforces the same rule on sign-up.
 */
import { isValidCountry } from "@/lib/countries";

const ALLOWED_DOMAIN = /^(gmail\.com|googlemail\.com|msn\.com|(outlook|hotmail|live)\.[a-z]{2,3}(\.[a-z]{2})?)$/;

export function isAllowedLoginEmail(email: string): boolean {
  const value = email.trim().toLowerCase();
  const at = value.lastIndexOf("@");
  if (at < 1 || at !== value.indexOf("@")) return false;
  return ALLOWED_DOMAIN.test(value.slice(at + 1));
}

export const ALLOWED_EMAIL_HINT = "Use a Gmail or Outlook (Hotmail / Live) address.";

/** Same-origin path to return to after reader sign-in; anything unsafe goes home. */
export function safeReaderReturn(value: string | null | undefined, origin: string): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  try {
    const base = new URL(origin);
    const target = new URL(value, base);
    if (target.origin !== base.origin) return "/";
    if (["/login", "/auth", "/reset-password"].some((p) => target.pathname === p || target.pathname.startsWith(`${p}/`))) {
      return "/";
    }
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/";
  }
}

export type EmailLoginResult =
  | "signed-in"
  | "created"
  | "confirm-email"
  | "wrong-password"
  | "weak-password"
  | "exists"
  | "bad-username"
  | "username-taken"
  | "bad-country"
  | "human-unchecked"
  | "error";

/** Usernames: 3–32 characters, lowercase letters, numbers, dot, dash or underscore; starts with a letter or number. */
const USERNAME = /^[a-z0-9][a-z0-9._-]{2,31}$/;
export const normalizeUsername = (value: string) => value.trim().toLowerCase();
export const isValidUsername = (value: string) => USERNAME.test(normalizeUsername(value));
export const USERNAME_HINT = "3–32 characters: letters, numbers, dot, dash or underscore.";

type AuthError = { message: string; code?: string | undefined } | null;
export interface EmailAuthClient {
  signInWithPassword(c: { email: string; password: string }): Promise<{ error: AuthError }>;
  signUp(c: {
    email: string;
    password: string;
    options?: { data?: Record<string, string>; emailRedirectTo?: string };
  }): Promise<{ data: { session: unknown }; error: AuthError }>;
}

/**
 * Sign-in only: never creates an account, so a mistyped email says "wrong password"
 * instead of silently opening a second account for the reader.
 */
export async function signInOnly(auth: EmailAuthClient, email: string, password: string): Promise<EmailLoginResult> {
  const signIn = await auth.signInWithPassword({ email, password });
  if (!signIn.error) return "signed-in";
  if (/invalid.*credentials/i.test(signIn.error.message) || signIn.error.code === "invalid_credentials") return "wrong-password";
  return "error";
}

/**
 * Sign-up only: creates the reader account. When the site signs readers in straight away the
 * result is "created"; when it asks them to confirm their email first, it is "confirm-email".
 */
export async function createReaderAccount(
  auth: EmailAuthClient,
  email: string,
  password: string,
  username: string,
  isUsernameFree: (name: string) => Promise<boolean>,
  country: string,
  humanConfirmed: boolean,
  confirmReturnUrl?: string,
): Promise<EmailLoginResult> {
  if (!isValidCountry(country)) return "bad-country";
  // A reader declaration, not CAPTCHA or server-side bot protection.
  if (!humanConfirmed) return "human-unchecked";
  const name = normalizeUsername(username);
  if (!USERNAME.test(name)) return "bad-username";
  if (!(await isUsernameFree(name))) return "username-taken";
  // The username is saved to the reader's profile on sign-up and shown on their reviews and requests.
  const signUp = await auth.signUp({ email, password, options: {
      data: { username: name, display_name: name, country_code: country },
      ...(confirmReturnUrl ? { emailRedirectTo: confirmReturnUrl } : {}),
    },
  });
  if (signUp.error) {
    if (/registered|exists/i.test(signUp.error.message) || signUp.error.code === "user_already_exists") return "exists";
    if (/pwned|weak|leak|password/i.test(signUp.error.message)) return "weak-password";
    return "error";
  }
  return signUp.data.session ? "created" : "confirm-email";
}
