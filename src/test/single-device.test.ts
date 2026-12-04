import { describe, expect, it } from "vitest";
import { needsClaim, sessionIdOf, shouldSignOutOtherSessions } from "@/lib/single-device";

describe("one active reader device", () => {
  it("revokes other sessions after a reader claims a new login", () => {
    expect(shouldSignOutOtherSessions("claimed")).toBe(true);
  });

  it("does not restrict the owner account to one device", () => {
    expect(shouldSignOutOtherSessions("owner")).toBe(false);
  });

  it("claims the device for a new sign-in but not again for the same sign-in", () => {
    const token = (id: string) => `h.${btoa(JSON.stringify({ session_id: id }))}.s`;
    expect(sessionIdOf(token("login-1"))).toBe("login-1");
    expect(needsClaim("login-1", null)).toBe(true);
    expect(needsClaim("login-2", "login-1")).toBe(true);
    expect(needsClaim("login-1", "login-1")).toBe(false);
  });

  it("still claims when the sign-in cannot be identified", () => {
    expect(sessionIdOf("not-a-token")).toBeNull();
    expect(needsClaim(null, "login-1")).toBe(true);
  });
});
