import { authHeader } from "@/shared/auth/authClient";

const ATTEMPTS = 6;

export async function adminRequest(path, { json, ...options } = {}) {
  const auth = await authHeader();
  if (!auth) throw new Error("Votre session a expiré. Reconnectez-vous.");
  const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  const res = await fetch(`${base}/api/v1/admin${path}`, {
    ...options,
    ...(json && { body: JSON.stringify(json) }),
    headers: { "Content-Type": json ? "application/json" : "application/octet-stream", ...auth },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error([body.message || `Erreur ${res.status}`].flat().join(" "));
    error.status = res.status;
    throw error;
  }
  return body;
}

// Une coupure ou une surcharge passagère ne fait pas perdre l’envoi : le
// serveur accepte de recevoir deux fois le même morceau.
async function sendChunk(path, body) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await adminRequest(path, { method: "PUT", body, signal: AbortSignal.timeout(90000) });
    } catch (error) {
      const temporary = !error.status || error.status === 429 || error.status >= 500;
      if (!temporary) throw error;
      if (attempt === ATTEMPTS) {
        throw new Error(error.status ? error.message : "Connexion interrompue. Vérifiez votre réseau puis recommencez.");
      }
      await new Promise(resolve => setTimeout(resolve, 1000 * 2 ** (attempt - 1)));
    }
  }
}

/** Envoie un fichier et renvoie la référence à enregistrer dans la fiche. */
export async function uploadFile(kind, file, onProgress) {
  const { id, chunkSize } = await adminRequest("/uploads", { method: "POST", json: { kind, size: file.size } });
  let offset = 0;
  let result;
  while (offset < file.size) {
    result = await sendChunk(`/uploads/${id}?offset=${offset}`, file.slice(offset, offset + chunkSize));
    offset = result.received;
    onProgress?.(Math.round((offset / file.size) * 100));
  }
  return result.path;
}
