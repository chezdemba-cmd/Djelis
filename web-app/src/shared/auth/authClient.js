"use client";

// Les appels directs à Nest utilisent un jeton en mémoire dans cet onglet.
// Seuls les cookies HttpOnly de /api/auth persistent après un rechargement.
let accessToken = null;
let sessionVersion = 0;
const SKEW_MS = 60_000; // marge avant expiration pour déclencher un refresh
const NEGATIVE_TTL_MS = 30_000; // pas de nouvel essai de refresh pendant ce délai

let refreshInFlight = null; // dédoublonne les refresh concurrents
let noSessionUntil = 0; // horodatage jusqu'auquel on considère qu'il n'y a pas de session

function decodeJwtPayload(token) {
  try {
    const [, payload] = token.split(".");
    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}

function jwtExpiryMs(token) {
  const { exp } = decodeJwtPayload(token) || {};
  return typeof exp === "number" ? exp * 1000 : 0;
}

// Indication pour la navigation uniquement. Nest contrôle les permissions.
export function currentUserRole() {
  const token = readAccessToken();
  if (!token) return null;
  return decodeJwtPayload(token)?.role || null;
}

export function readAccessToken() {
  return typeof window === "undefined" ? null : accessToken;
}

export function removeLegacyTokens() {
  try {
    window.localStorage.removeItem("accessToken");
    window.localStorage.removeItem("jwt_token");
  } catch {
    // Le navigateur peut interdire l'accès au stockage.
  }
}

function storeAccessToken(token) {
  if (typeof window === "undefined") return;
  accessToken = token;
  noSessionUntil = 0;
}

export function clearClientAuth({ allowRefresh = false } = {}) {
  sessionVersion++;
  accessToken = null;
  noSessionUntil = allowRefresh ? 0 : Date.now() + NEGATIVE_TTL_MS;
  removeLegacyTokens();
}

// Le serveur consomme chaque cookie de renouvellement une seule fois.
function withSessionLock(action) {
  return globalThis.navigator?.locks
    ? navigator.locks.request("djelis-auth", action)
    : action();
}

export async function openSession(token, refreshToken) {
  const version = ++sessionVersion;
  await withSessionLock(async () => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, refreshToken }),
    });
    if (!res.ok || sessionVersion !== version) {
      throw new Error("Échec de synchronisation de la session.");
    }
    storeAccessToken(token);
  });
}

export function closeSession() {
  clearClientAuth();
  return withSessionLock(() => fetch("/api/auth/logout", { method: "POST" }));
}

async function performRefresh(version) {
  if (sessionVersion !== version) return null;
  try {
    const res = await fetch("/api/auth/refresh", {
      method: "POST",
      cache: "no-store",
    });
    if (sessionVersion !== version) return null;
    if (res.status === 401) {
      // Pas de session : on évite de retenter à chaque appel pendant un moment.
      clearClientAuth();
      return null;
    }
    if (!res.ok) {
      // 5xx (backend indisponible) : on ne pose pas le cache négatif.
      return null;
    }
    const data = await res.json().catch(() => ({}));
    if (sessionVersion !== version) return null;
    if (data && data.access_token) {
      storeAccessToken(data.access_token);
      return data.access_token;
    }
    // Le cookie a pu être renouvelé sans renvoyer de corps : on garde l'existant.
    return readAccessToken();
  } catch {
    return null;
  }
}

/** Renouvelle la session (un seul appel réseau même si invoqué en parallèle). */
export function refreshSession() {
  if (Date.now() < noSessionUntil) return Promise.resolve(null);
  if (!refreshInFlight) {
    const version = sessionVersion;
    refreshInFlight = withSessionLock(() => performRefresh(version)).finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

/**
 * Retourne un access token valide, en le renouvelant si nécessaire.
 * `null` si l'utilisateur n'a pas (ou plus) de session.
 */
export async function getAccessToken({ allowRefresh = true } = {}) {
  const current = readAccessToken();
  if (current && jwtExpiryMs(current) - Date.now() > SKEW_MS) return current;
  if (!allowRefresh || Date.now() < noSessionUntil) return current;
  return refreshSession();
}

/** En-tête Authorization prêt à l'emploi, ou `null` si non authentifié. */
export async function authHeader() {
  const token = await getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : null;
}

/**
 * `fetch` avec injection du Bearer et un retry unique après refresh sur 401.
 */
export async function authFetch(url, options = {}) {
  const token = await getAccessToken();
  const baseHeaders = { ...(options.headers || {}) };
  if (token) baseHeaders.Authorization = `Bearer ${token}`;

  let res = await fetch(url, { ...options, headers: baseHeaders });
  if (res.status === 401) {
    const fresh = await refreshSession();
    if (fresh) {
      res = await fetch(url, {
        ...options,
        headers: { ...baseHeaders, Authorization: `Bearer ${fresh}` },
      });
    }
  }
  return res;
}
