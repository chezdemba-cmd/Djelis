import { JwtService } from "@nestjs/jwt";
import { isIPv6 } from "net";

const jwt = new JwtService({});

/** Identifiant d'un jeton signé par cette API, même expiré. Sinon null. */
function subject(token: unknown, secret?: string): string | null {
  if (typeof token !== "string" || !token || !secret) return null;
  try {
    const { sub } = jwt.verify(token, { secret, ignoreExpiration: true });
    return typeof sub === "string" && sub ? sub : null;
  } catch {
    return null;
  }
}

/** Un abonné IPv6 dispose d'un /64 entier : compter le préfixe, pas l'adresse. */
export function clientAddress(ip = "unknown"): string {
  const address = ip.replace(/^::ffff:(?=\d+\.)/i, "").split("%")[0];
  if (!isIPv6(address)) return address;
  const [head, tail] = address.split("::");
  const left = head ? head.split(":") : [];
  if (tail !== undefined) {
    const right = tail ? tail.split(":") : [];
    while (left.length + right.length < 8) left.push("0");
    left.push(...right);
  }
  const prefix = left.slice(0, 4).map((part) => parseInt(part, 16) || 0);
  return prefix.map((part) => part.toString(16)).join(":") + "::/64";
}

/**
 * Clé de quota d'une requête.
 *
 * Le serveur Next relaie les sessions de tous les visiteurs depuis une seule
 * adresse : ces appels sont comptés par compte, d'après un jeton dont la
 * signature est vérifiée. Les autres routes d'authentification (connexion,
 * inscription, codes) restent toujours comptées par adresse, pour qu'un compte
 * existant ne donne pas d'essais supplémentaires.
 */
export function throttleTracker(req: Record<string, any>): string {
  const path = String(req.path || "");
  let user: string | null = null;
  if (/\/auth\/(refresh|logout)\/?$/i.test(path)) {
    user = subject(req.body?.refresh_token, process.env.JWT_REFRESH_SECRET);
  } else if (!/\/auth\//i.test(path)) {
    const [, bearer] =
      /^Bearer (\S+)$/i.exec(req.headers?.authorization || "") || [];
    user = subject(bearer, process.env.JWT_SECRET);
  }
  return user ? `user:${user}` : `ip:${clientAddress(req.ip)}`;
}
