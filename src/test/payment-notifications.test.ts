import { describe, expect, it } from "vitest";
import { isUnseenPayment, paymentDate } from "@/lib/payment-notifications";

describe("owner payment notifications", () => {
  it("counts a completed payment that the owner has not seen", () => {
    expect(isUnseenPayment({ id: "payment-1", status: "paid" }, [])).toBe(true);
  });

  it("does not alert for a pending payment", () => {
    expect(isUnseenPayment({ id: "payment-2", status: "pending" }, [])).toBe(false);
  });

  it("does not count a payment again after the owner has seen it", () => {
    expect(isUnseenPayment({ id: "payment-1", status: "paid" }, ["payment-1"])).toBe(false);
  });

  it("uses the actual paid time for the notification", () => {
    expect(paymentDate({ paid_at: "2026-12-03T04:00:00Z", created_at: "2026-12-03T03:55:00Z" })).toBe("2026-12-03T04:00:00Z");
  });
});
