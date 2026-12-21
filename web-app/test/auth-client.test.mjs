import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import {
  authHeader, clearClientAuth, closeSession, currentUserRole, getAccessToken,
  openSession, readAccessToken, refreshSession, removeLegacyTokens,
} from "../src/shared/auth/authClient.js";

const originalFetch = globalThis.fetch;
const payload = Buffer.from(JSON.stringify({
  role: "ADMIN",
  exp: Math.floor(Date.now() / 1000) + 900,
})).toString("base64url");
const token = `test.${payload}.test`;

let storage;
beforeEach(() => {
  storage = new Map([["accessToken", "legacy"], ["jwt_token", "old"]]);
  globalThis.window = {
    localStorage: {
      getItem: (key) => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  };
});

afterEach(() => {
  clearClientAuth({ allowRefresh: true });
  delete globalThis.window;
  globalThis.fetch = originalFetch;
});

test("ignore les anciens jetons et conserve le nouveau uniquement en mémoire", async () => {
  assert.equal(readAccessToken(), null);
  removeLegacyTokens();
  assert.equal(storage.size, 0);
  globalThis.fetch = async () => Response.json({ success: true });
  await openSession(token, "refresh");
  assert.equal(currentUserRole(), "ADMIN");
  assert.deepEqual(await authHeader(), { Authorization: `Bearer ${token}` });
  assert.equal(storage.size, 0);
  await closeSession();
  assert.equal(readAccessToken(), null);
});

test("ne publie pas le rôle si le serveur refuse la connexion", async () => {
  globalThis.fetch = async () => new Response(null, { status: 401 });
  await assert.rejects(openSession(token, "refresh"), /synchronisation/);
  assert.equal(currentUserRole(), null);
});

test("mutualise les renouvellements après rechargement", async () => {
  removeLegacyTokens();
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return Response.json({ access_token: token });
  };
  assert.deepEqual(await Promise.all([getAccessToken(), getAccessToken()]), [token, token]);
  assert.equal(calls, 1);
  assert.equal(storage.size, 0);
});

test("une réponse tardive ne rouvre pas une session fermée", async () => {
  const pending = Promise.withResolvers();
  const started = Promise.withResolvers();
  globalThis.fetch = () => {
    started.resolve();
    return pending.promise;
  };
  const refresh = refreshSession();
  await started.promise;
  clearClientAuth();
  pending.resolve(Response.json({ access_token: token }));
  assert.equal(await refresh, null);
  assert.equal(readAccessToken(), null);
});
