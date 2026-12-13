import { createHmac } from "node:crypto";
import { describe, expect, test } from "vitest";
import { verifyPolarSignature, mapPolarStatus } from "@/lib/polar";

const SECRET_BYTES = new TextEncoder().encode("polar-test-secret-key");
const SECRET = `whsec_${Buffer.from(SECRET_BYTES).toString("base64")}`;
const PAYLOAD = JSON.stringify({ type: "subscription.created", data: { id: "sub_1" } });

function sign(id: string, timestamp: string, payload: string): string {
  return createHmac("sha256", SECRET_BYTES).update(`${id}.${timestamp}.${payload}`).digest("base64");
}

describe("Polar webhook signature verification", () => {
  const id = "evt_123";
  const now = Math.floor(Date.now() / 1000).toString();

  test("accepts a correctly signed delivery", async () => {
    const signature = `v1,${sign(id, now, PAYLOAD)}`;
    await expect(
      verifyPolarSignature({ payload: PAYLOAD, webhookId: id, timestamp: now, signatureHeader: signature, secret: SECRET }),
    ).resolves.toBe(true);
  });

  test("accepts when any rotation entry matches", async () => {
    const signature = `v1,${"A".repeat(44)} v1,${sign(id, now, PAYLOAD)}`;
    await expect(
      verifyPolarSignature({ payload: PAYLOAD, webhookId: id, timestamp: now, signatureHeader: signature, secret: SECRET }),
    ).resolves.toBe(true);
  });

  test("rejects a tampered payload", async () => {
    const signature = `v1,${sign(id, now, PAYLOAD)}`;
    await expect(
      verifyPolarSignature({
        payload: PAYLOAD.replace("sub_1", "sub_2"),
        webhookId: id,
        timestamp: now,
        signatureHeader: signature,
        secret: SECRET,
      }),
    ).resolves.toBe(false);
  });

  test("rejects stale timestamps", async () => {
    const old = String(Math.floor(Date.now() / 1000) - 3600);
    const signature = `v1,${sign(id, old, PAYLOAD)}`;
    await expect(
      verifyPolarSignature({ payload: PAYLOAD, webhookId: id, timestamp: old, signatureHeader: signature, secret: SECRET }),
    ).resolves.toBe(false);
  });

  test("rejects missing headers and wrong secrets", async () => {
    const signature = `v1,${sign(id, now, PAYLOAD)}`;
    await expect(
      verifyPolarSignature({ payload: PAYLOAD, webhookId: "", timestamp: now, signatureHeader: signature, secret: SECRET }),
    ).resolves.toBe(false);
    await expect(
      verifyPolarSignature({ payload: PAYLOAD, webhookId: id, timestamp: now, signatureHeader: signature, secret: "whsec_d3Jvbmc=" }),
    ).resolves.toBe(false);
  });
});

describe("mapPolarStatus", () => {
  test("maps Polar statuses onto the app enum", () => {
    expect(mapPolarStatus("active")).toBe("ACTIVE");
    expect(mapPolarStatus("trialing")).toBe("TRIALING");
    expect(mapPolarStatus("past_due")).toBe("PAST_DUE");
    expect(mapPolarStatus("unpaid")).toBe("PAST_DUE");
    expect(mapPolarStatus("canceled")).toBe("CANCELED");
    expect(mapPolarStatus("incomplete")).toBe("INCOMPLETE");
    expect(mapPolarStatus(undefined)).toBe("INCOMPLETE");
  });
});
