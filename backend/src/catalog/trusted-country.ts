import { isIP } from "net";

/** Country headers are usable only when supplied by a trusted ingress. */
export function trustedCountry(req: {
  headers: Record<string, unknown>;
  socket?: { remoteAddress?: string };
}): string | null {
  let value: unknown;
  if (process.env.VERCEL === "1") {
    // Vercel overwrites this header on requests to its functions. Do not fall
    // back to Cloudflare/client headers when the platform country is absent.
    value = req.headers["x-vercel-ip-country"];
  } else {
    // Exact immediate peer addresses only, never X-Forwarded-For or req.ip.
    // Configure only an ingress that strips/overwrites cf-ipcountry and cannot
    // be bypassed. Empty configuration deliberately trusts no country header.
    const normalize = (ip: string) =>
      ip.startsWith("::ffff:") ? ip.slice(7) : ip;
    const peer = normalize(req.socket?.remoteAddress || "");
    const peers = (process.env.GEO_TRUSTED_PROXY_IPS || "")
      .split(",")
      .map((ip) => normalize(ip.trim()))
      .filter((ip) => isIP(ip));
    if (!isIP(peer) || !peers.includes(peer)) return null;
    value = req.headers["cf-ipcountry"];
  }
  if (typeof value !== "string") return null;
  const country = value.toUpperCase();
  return /^[A-Z]{2}$/.test(country) && !["XX", "ZZ"].includes(country)
    ? country
    : null;
}
