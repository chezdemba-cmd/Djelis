import { Logger, ServiceUnavailableException } from "@nestjs/common";
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { existsSync, lstatSync, readFileSync } from "fs";
import { join } from "path";

export const mediaRoot = process.env.DJELIS_MEDIA_ROOT || "/data/djelis-media";
const api = (process.env.PUBLIC_API_URL || "https://api.djelis.com").replace(
  /\/+$/,
  ""
);
const base = api + "/api/v1/media";
const sha = (v: string | Buffer) =>
  createHash("sha256").update(v).digest("hex");
const files = new Set<string>();
// Fichiers envoyés depuis l’administration. Leur nom est leur empreinte, ils ne
// passent donc pas par l’index historique.
export const uploadsRoot = join(mediaRoot, "uploads");
const UPLOADED = /^[a-f0-9]{64}\.(png|jpg|webp|mp3|m4a|wav|mp4)$/;
const COVER = /\.(png|jpg|webp)$/;
const PLAYABLE = /\.(mp3|m4a|wav|mp4)$/;
const refs = new Map<string, string>();

// Index privé, chargé à chaque démarrage. Aucun chemin ne vient de la requête.
const index = join(mediaRoot, "index.json");
if (existsSync(index)) {
  try {
    const entries = JSON.parse(readFileSync(index, "utf8"));
    for (const [key, file] of Object.entries(entries)) {
      if (
        !/^[a-f0-9]{64}$/.test(key) ||
        typeof file !== "string" ||
        !/^[a-f0-9]{64}\.(png|jpg|mp4)$/.test(file)
      )
        throw Error();
      const path = join(mediaRoot, file);
      if (
        !files.has(file) &&
        (!lstatSync(path).isFile() ||
          sha(readFileSync(path)) !== file.slice(0, 64))
      )
        throw Error();
      files.add(file);
      refs.set(key, file);
    }
    Logger.log(
      `Volume vérifié, ${files.size} fichiers pour ${refs.size} références`,
      "Media"
    );
  } catch {
    files.clear();
    refs.clear();
    Logger.error("Index ou fichier invalide, volume désactivé", "Media");
  }
}

function known(file: string) {
  return (
    files.has(file) ||
    (UPLOADED.test(file) && existsSync(join(uploadsRoot, file)))
  );
}

function fileFor(ref: string) {
  if (!ref.startsWith("volume:")) return refs.get(sha(ref));
  const file = ref.slice("volume:".length);
  return known(file) ? file : undefined;
}

/** Vrai si la référence désigne un fichier envoyé et toujours présent. */
export function isStored(ref: string) {
  return ref.startsWith("volume:") && !!fileFor(ref);
}

/** Chemin à servir, relatif à la racine du volume. */
export function mediaPath(file: string) {
  return files.has(file) ? file : "uploads/" + file;
}

export function isCover(file: string) {
  return COVER.test(file) && known(file);
}

export function coverUrl(ref?: string) {
  const file = ref && fileFor(ref);
  if (!file && ref?.startsWith("volume:")) return null;
  if (file) return isCover(file) ? base + "/covers/" + file : null;
  return ref;
}

// En cas de perte du volume, ne jamais réexposer la référence d'origine.
export function needsToken(ref?: string) {
  return (
    !!ref &&
    (refs.has(sha(ref)) || /^volume:|\/storage\/v1\/object\//i.test(ref))
  );
}

function sign(file: string, expires: string) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new ServiceUnavailableException();
  return createHmac("sha256", secret)
    .update("djelis-play-v1\n" + file + "\n" + expires)
    .digest("hex");
}

// Appelé uniquement par le contrôleur de streaming après validation des droits.
export function volumePlayback(ref: string) {
  const file = fileFor(ref);
  if (!file) return null;
  if (!PLAYABLE.test(file)) throw new ServiceUnavailableException();
  const expires = String(Math.floor(Date.now() / 1000) + 3600);
  return `${base}/play/${file}?expires=${expires}&signature=${sign(
    file,
    expires
  )}`;
}

export function validPlayback(
  file: string,
  expires: string,
  signature: string
) {
  if (
    !PLAYABLE.test(file) ||
    !known(file) ||
    typeof expires !== "string" ||
    !/^\d{10}$/.test(expires) ||
    Number(expires) <= Math.floor(Date.now() / 1000) ||
    typeof signature !== "string" ||
    !/^[a-f0-9]{64}$/.test(signature)
  )
    return false;
  return timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(sign(file, expires))
  );
}
