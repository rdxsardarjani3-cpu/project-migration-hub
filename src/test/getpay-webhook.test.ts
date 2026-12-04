import { describe, expect, it } from "vitest";

import { hmacHex, verifyGetpaySignature } from "@/lib/getpay.server";

const SECRET = "whsec_test_123";
const BODY = JSON.stringify({ type: "payment.paid", data: { payment: { id: "pay_1", status: "PAID" } } });
const NOW = 1_760_184_000;

async function sign(secret: string, timestamp: string, raw: string) {
  return hmacHex(secret, `${timestamp}.${raw}`);
}

describe("GetPay webhook signature", () => {
  it("accepts a delivery signed over timestamp dot raw body", async () => {
    const signature = await sign(SECRET, String(NOW), BODY);
    expect(
      await verifyGetpaySignature({ raw: BODY, timestamp: String(NOW), signature, secret: SECRET, nowSeconds: NOW }),
    ).toBe(true);
  });

  it("rejects a body that was changed after signing", async () => {
    const signature = await sign(SECRET, String(NOW), BODY);
    const tampered = BODY.replace('"PAID"', '"COMPLETED"');
    expect(
      await verifyGetpaySignature({ raw: tampered, timestamp: String(NOW), signature, secret: SECRET, nowSeconds: NOW }),
    ).toBe(false);
  });

  it("rejects a delivery whose timestamp is more than five minutes off", async () => {
    const signature = await sign(SECRET, String(NOW), BODY);
    expect(
      await verifyGetpaySignature({
        raw: BODY,
        timestamp: String(NOW),
        signature,
        secret: SECRET,
        nowSeconds: NOW + 301,
      }),
    ).toBe(false);
    expect(
      await verifyGetpaySignature({
        raw: BODY,
        timestamp: String(NOW),
        signature,
        secret: SECRET,
        nowSeconds: NOW + 300,
      }),
    ).toBe(true);
  });

  it("still accepts a rotated secret through the previous-signature header", async () => {
    const signature = await sign("whsec_old", String(NOW), BODY);
    expect(
      await verifyGetpaySignature({
        raw: BODY,
        timestamp: String(NOW),
        signature: "",
        previous: signature,
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).toBe(false);
    expect(
      await verifyGetpaySignature({
        raw: BODY,
        timestamp: String(NOW),
        signature: "",
        previous: signature,
        secret: "whsec_old",
        nowSeconds: NOW,
      }),
    ).toBe(true);
  });

  it("refuses a delivery with no secret configured", async () => {
    const signature = await sign(SECRET, String(NOW), BODY);
    expect(
      await verifyGetpaySignature({ raw: BODY, timestamp: String(NOW), signature, secret: "", nowSeconds: NOW }),
    ).toBe(false);
  });
});
