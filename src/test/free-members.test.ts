import { describe, expect, it, vi } from "vitest";
import { canOpenPaid, createFreeMember, usernameFromEmail, type GrantResult } from "@/lib/free-members";
import type { EmailAuthClient } from "@/lib/login";

const authWith = (error: { message: string; code?: string } | null): EmailAuthClient => ({
  signInWithPassword: vi.fn(async () => ({ error: null })),
  signUp: vi.fn(async () => ({ data: { session: error ? null : {} }, error })),
});
const free = async () => true;
/** Answers each grant call in turn, like the database would. */
const grants = (...answers: GrantResult[]) => {
  const fn = vi.fn<(email: string) => Promise<GrantResult>>();
  answers.forEach((a) => fn.mockResolvedValueOnce(a));
  return fn;
};

describe("free member accounts", () => {
  it("lets a free member open paid novels without a plan", () => {
    expect(canOpenPaid({ isOwner: false, planActive: false, isFree: true })).toBe(true);
  });

  it("locks paid novels again once the owner ends the free access", () => {
    expect(canOpenPaid({ isOwner: false, planActive: false, isFree: false })).toBe(false);
  });

  it("creates the account and then gives it free access", async () => {
    const auth = authWith(null);
    const grant = grants("no-account", "ok");
    expect(await createFreeMember(auth, grant, free, " Friend@Gmail.com ", "secret123")).toBe("created");
    expect(auth.signUp).toHaveBeenCalledOnce();
    expect(grant).toHaveBeenLastCalledWith("friend@gmail.com");
  });

  it("gives free access to an existing account without touching its password", async () => {
    const auth = authWith(null);
    expect(await createFreeMember(auth, grants("ok"), free, "old@yahoo.com", "x")).toBe("granted-existing");
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it("does not report success when the access could not be given", async () => {
    expect(await createFreeMember(authWith(null), grants("no-account", "error"), free, "a@gmail.com", "secret123")).toBe("error");
    expect(await createFreeMember(authWith(null), grants("error"), free, "a@gmail.com", "secret123")).toBe("error");
  });

  it("refuses new accounts on emails readers cannot use, and short passwords", async () => {
    const auth = authWith(null);
    expect(await createFreeMember(auth, grants("no-account"), free, "a@example.org", "secret123")).toBe("bad-email");
    expect(await createFreeMember(auth, grants("no-account"), free, "a@gmail.com", "123")).toBe("weak-password");
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it("makes a valid username from the email", () => {
    expect(usernameFromEmail("Nadia.Fan+1@gmail.com")).toBe("nadia.fan1");
    expect(usernameFromEmail("ab@gmail.com")).toBe("readerab");
    expect(usernameFromEmail("nadia@gmail.com", 1)).toBe("nadia2");
  });
});
