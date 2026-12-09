/**
 * Paddle webhook source-IP allowlist.
 *
 * Paddle publishes its current sending IPs at `GET https://api.paddle.com/ips`
 * (`data.ipv4_cidrs`, currently /32s; the sandbox list lives at
 * `sandbox-api.paddle.com/ips` and uses different addresses). The lists can change, so they
 * are fetched â€” never hard-coded â€” and cached per isolate for an hour. Both lists are unioned
 * so the same Worker code serves sandbox testing and live traffic without an env switch of
 * this file; signature verification remains the primary control, this is defence in depth.
 *
 * Cross-request rule (see lib/server-cache.ts): cache the RESOLVED list only. Storing the
 * fetch promise in module scope would hand one request's promise to another, which the
 * Workers runtime rejects once the creating request ends.
 */

const IPS_ENDPOINTS = ["https://api.paddle.com/ips", "https://sandbox-api.paddle.com/ips"] as const;
const CACHE_TTL_MS = 60 * 60 * 1000;

let cached: { cidrs: string[]; fetchedAt: number } | undefined;

async function fetchCidrs(endpoint: string): Promise<string[]> {
  const res = await fetch(endpoint, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Paddle IPs ${endpoint} -> ${res.status}`);
  const body = (await res.json()) as {
    data?: { ipv4_cidrs?: string[]; ipv6_cidrs?: string[] };
  };
  return [...(body.data?.ipv4_cidrs ?? []), ...(body.data?.ipv6_cidrs ?? [])];
}

/** Current union of Paddle's live + sandbox webhook CIDRs, or [] if neither list loads. */
export async function getPaddleWebhookCidrs(): Promise<string[]> {
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) return cached.cidrs;

  const settled = await Promise.allSettled(IPS_ENDPOINTS.map(fetchCidrs));
  const cidrs = [
    ...new Set(settled.flatMap((r) => (r.status === "fulfilled" ? r.value : []))),
  ];
  if (cidrs.length > 0) cached = { cidrs, fetchedAt: Date.now() };
  return cidrs;
}

function ipToBigInt(ip: string): bigint | null {
  if (ip.includes(":")) {
    // IPv6, with possible "::" compression and an embedded IPv4 tail.
    let addr = ip.toLowerCase();
    const embedded = addr.match(/(\d+\.\d+\.\d+\.\d+)$/);
    if (embedded) {
      const v4 = embedded[1].split(".").map(Number);
      if (v4.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
      const hi = ((v4[0] << 8) | v4[1]).toString(16);
      const lo = ((v4[2] << 8) | v4[3]).toString(16);
      addr = `${addr.slice(0, -embedded[1].length)}${hi}:${lo}`;
    }
    const halves = addr.split("::");
    if (halves.length > 2) return null;
    const head = halves[0] ? halves[0].split(":") : [];
    const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
    const missing = 8 - head.length - tail.length;
    if (missing < 0 || (halves.length === 1 && missing !== 0)) return null;
    const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill("0"), ...tail];
    if (groups.length !== 8) return null;
    let value = BigInt(0);
    for (const g of groups) {
      const n = Number.parseInt(g || "0", 16);
      if (Number.isNaN(n) || n < 0 || n > 0xffff) return null;
      value = (value << BigInt(16)) | BigInt(n);
    }
    return value;
  }
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let value = BigInt(0);
  for (const p of parts) {
    const n = Number(p);
    if (!Number.isInteger(n) || n < 0 || n > 255 || String(n) !== p.replace(/^0+(?=\d)/, "")) {
      // Tolerate leading zeros numerically but reject non-numeric/short forms via the checks above.
      if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    }
    value = (value << BigInt(8)) | BigInt(n);
  }
  return value;
}

/** True when `ip` falls inside any CIDR in the list (bare IPs are treated as /32 or /128). */
export function isIpInCidrs(ip: string, cidrs: string[]): boolean {
  const value = ipToBigInt(ip.trim());
  if (value === null) return false;
  const isV6 = ip.includes(":");
  for (const cidr of cidrs) {
    const [addr, bitsStr] = cidr.split("/");
    if (!addr || addr.includes(":") !== isV6) continue;
    const base = ipToBigInt(addr);
    if (base === null) continue;
    const maxBits = isV6 ? 128 : 32;
    const bits = bitsStr === undefined ? maxBits : Number(bitsStr);
    if (!Number.isInteger(bits) || bits < 0 || bits > maxBits) continue;
    if (bits === 0) return true;
    const shift = BigInt(maxBits - bits);
    if (value >> shift === base >> shift) return true;
  }
  return false;
}

/**
 * Whether a webhook delivery's source IP is Paddle's. Fail-open by design ONLY when the
 * allowlist itself is unavailable (both /ips fetches failed): the HMAC signature check in the
 * webhook route is the authoritative gate, and a transient /ips outage must not drop real
 * provisioning events. Callers must still reject when this returns false for a known list.
 */
export async function isAllowedPaddleWebhookIp(ip: string): Promise<boolean> {
  const cidrs = await getPaddleWebhookCidrs().catch(() => [] as string[]);
  if (cidrs.length === 0) return true;
  return isIpInCidrs(ip, cidrs);
}

