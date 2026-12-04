import { describe, expect, it } from "vitest";
import { isAllowedLoginEmail, createReaderAccount, isValidUsername, safeReaderReturn, signInOnly } from "@/lib/login";

describe("reader email rule: only Gmail or Outlook", () => {
  it("accepts Gmail addresses", () => {
    expect(isAllowedLoginEmail("Reader.Name@Gmail.com")).toBe(true);
    expect(isAllowedLoginEmail("reader@googlemail.com")).toBe(true);
  });
  it("accepts Outlook, Hotmail and Live addresses", () => {
    expect(isAllowedLoginEmail("reader@outlook.com")).toBe(true);
    expect(isAllowedLoginEmail("reader@hotmail.co.uk")).toBe(true);
    expect(isAllowedLoginEmail("reader@live.com")).toBe(true);
  });
  it("rejects every other email provider", () => {
    expect(isAllowedLoginEmail("reader@yahoo.com")).toBe(false);
    expect(isAllowedLoginEmail("reader@example.com")).toBe(false);
    expect(isAllowedLoginEmail("reader@gmail.com.evil.io")).toBe(false);
    expect(isAllowedLoginEmail("not-an-email")).toBe(false);
  });
});

describe("after reader sign-in", () => {
  it("returns to the page the reader came from, never another site", () => {
    expect(safeReaderReturn("/novels/man-yaram", "https://site.test")).toBe("/novels/man-yaram");
    expect(safeReaderReturn("https://evil.test/x", "https://site.test")).toBe("/");
    expect(safeReaderReturn("//evil.test", "https://site.test")).toBe("/");
    expect(safeReaderReturn("/login", "https://site.test")).toBe("/");
  });
});

describe("separate Sign in and Sign up", () => {
  const free = async () => true;
  const fake = (existing: Record<string, string>) => {
    const calls: string[] = [];
    return {
      calls,
      signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
        calls.push("signIn");
        return { error: existing[email] === password ? null : { message: "Invalid login credentials" } };
      },
      signUp: async ({ email, password, options }: { email: string; password: string; options?: { data?: Record<string, string> } }) => {
        calls.push(`signUp:${options?.data?.["username"] ?? ""}`);
        if (email in existing) return { data: { session: null }, error: { message: "User already registered" } };
        existing[email] = password;
        return { data: { session: { ok: true } }, error: null };
      },
    };
  };

  it("Sign up creates the account and signs in straight away when no email check is needed", async () => {
    const auth = fake({});
    expect(await createReaderAccount(auth, "new@gmail.com", "secret123", "Novel.Lover", free, "PK", true)).toBe("created");
    expect(auth.calls).toEqual(["signUp:novel.lover"]);
  });
  it("Sign up on an email that already has an account says so and keeps the old password", async () => {
    const existing = { "me@gmail.com": "secret123" };
    const auth = fake(existing);
    expect(await createReaderAccount(auth, "me@gmail.com", "other-pass", "someone", free, "PK", true)).toBe("exists");
    expect(existing["me@gmail.com"]).toBe("secret123");
  });
  it("Sign up needs a username of 3 to 32 letters, numbers, dot, dash or underscore", () => {
    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("a".repeat(33))).toBe(false);
    expect(isValidUsername("has space")).toBe(false);
    expect(isValidUsername("Sara_99")).toBe(true);
  });
  it("Sign up refuses a username someone already has, without creating an account", async () => {
    const auth = fake({});
    expect(await createReaderAccount(auth, "new@gmail.com", "secret123", "taken", async () => false, "PK", true)).toBe("username-taken");
    expect(auth.calls).toEqual([]);
  });
  it("Sign in works for an existing reader with the right password", async () => {
    const auth = fake({ "me@gmail.com": "secret123" });
    expect(await signInOnly(auth, "me@gmail.com", "secret123")).toBe("signed-in");
  });
  it("signup requires a real country choice, not an empty or invented country", async () => {
    const auth = fake({});
    for (const country of ["", "XX"]) {
      expect(await createReaderAccount(auth, "new@gmail.com", "secret123", "reader", free, country, true)).toBe("bad-country");
    }
    expect(auth.calls).toEqual([]);
  });
  it("signup requires the reader to tick the self-declaration", async () => {
    const auth = fake({});
    expect(await createReaderAccount(auth, "new@gmail.com", "secret123", "reader", free, "PK", false)).toBe("human-unchecked");
    expect(auth.calls).toEqual([]);
  });
  it("saves the reader's selected Pakistan country with signup", async () => {
    let metadata: Record<string, string> | undefined;
    const auth = {
      ...fake({}),
      signUp: async (input: { options?: { data?: Record<string, string> } }) => {
        metadata = input.options?.data;
        return { data: { session: { ok: true } }, error: null };
      },
    };
    expect(await createReaderAccount(auth, "new@gmail.com", "secret123", "reader", free, "PK", true)).toBe("created");
    expect(metadata?.["country_code"]).toBe("PK");
  });
  it("Sign up asks the reader to confirm their email when the site does not sign them in straight away", async () => {
    const auth = {
      ...fake({}),
      signUp: async () => ({ data: { session: null }, error: null }),
    };
    expect(await createReaderAccount(auth, "new@gmail.com", "secret123", "reader", free, "PK", true)).toBe("confirm-email");
  });
  it("Sign in never creates an account for a new email", async () => {
    const auth = fake({});
    expect(await signInOnly(auth, "new@gmail.com", "secret123")).toBe("wrong-password");
    expect(auth.calls).toEqual(["signIn"]);
  });
});
