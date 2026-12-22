import {
  BadRequestException,
  ConflictException,
  HttpException,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException,
  UnsupportedMediaTypeException,
} from "@nestjs/common";
import { createHash, randomUUID } from "crypto";
import { createReadStream } from "fs";
import {
  FileHandle,
  mkdir,
  open,
  readdir,
  rename,
  stat,
  statfs,
  unlink,
  writeFile,
} from "fs/promises";
import { join } from "path";
import { uploadsRoot } from "./volume-media";

export type UploadKind = "media" | "cover";

const MB = 1024 * 1024;
// Le proxy coupe une requête dont le corps n’est pas reçu en une minute.
// Un envoi par morceaux passe aussi sur une connexion lente.
export const CHUNK_BYTES = MB;
const MAX_BYTES = { cover: 10 * MB, media: 500 * MB };
// La base partage le disque du serveur : garder de la place pour elle.
const RESERVED_BYTES = 3 * 1024 * MB;
const ABANDONED_MS = 24 * 3600 * 1000;
const UPLOAD_ID = /^[0-9a-f-]{36}-(media|cover)-(\d{1,10})$/;

/** Type réel du fichier, d’après ses premiers octets. */
export function detectExtension(head: Buffer, kind: UploadKind) {
  const text = (start: number, end: number) =>
    head.toString("latin1", start, end);
  if (kind === "cover") {
    if (text(0, 8) === "\x89PNG\r\n\x1a\n") return "png";
    if (text(0, 3) === "\xff\xd8\xff") return "jpg";
    if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "webp";
    throw new UnsupportedMediaTypeException(
      "Image non reconnue. Formats acceptés : JPG, PNG ou WebP."
    );
  }
  if (text(0, 3) === "ID3") return "mp3";
  // Trame MPEG : synchronisation puis numéro de couche, absent d’un flux AAC.
  if (head[0] === 0xff && (head[1] & 0xe0) === 0xe0 && head[1] & 0x06)
    return "mp3";
  if (text(0, 4) === "RIFF" && text(8, 12) === "WAVE") return "wav";
  if (text(4, 8) === "ftyp") {
    const brand = text(8, 12);
    if (/^M4[AB] $/.test(brand)) return "m4a";
    if (/^(iso|mp4|avc|M4V|MSNV|dash|3gp)/.test(brand)) return "mp4";
  }
  throw new UnsupportedMediaTypeException(
    "Fichier non reconnu. Formats acceptés : MP3, M4A, WAV ou MP4."
  );
}

// Une panne du disque ne doit exposer ni chemin ni détail du serveur.
async function storage<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof HttpException) throw error;
    Logger.error(`Écriture impossible (${error?.code || "inconnu"})`, "Media");
    throw new ServiceUnavailableException(
      "Le stockage des fichiers est indisponible sur le serveur."
    );
  }
}

async function removeAbandoned() {
  for (const name of await readdir(uploadsRoot)) {
    if (!name.endsWith(".part")) continue;
    const path = join(uploadsRoot, name);
    const info = await stat(path).catch(() => null);
    if (info && Date.now() - info.mtimeMs > ABANDONED_MS)
      await unlink(path).catch(() => undefined);
  }
}

export function startUpload(kind: UploadKind, size: number) {
  if (size > MAX_BYTES[kind]) {
    throw new PayloadTooLargeException(
      `Fichier trop lourd. Maximum : ${MAX_BYTES[kind] / MB} Mo.`
    );
  }
  return storage(async () => {
    // Sans volume monté, le dossier parent manque et l’envoi est refusé :
    // le fichier serait sinon perdu au prochain déploiement.
    await mkdir(uploadsRoot).catch((error) => {
      if (error.code !== "EEXIST") throw error;
    });
    await removeAbandoned();
    const { bavail, bsize } = await statfs(uploadsRoot);
    if (bavail * bsize - size < RESERVED_BYTES) {
      throw new ServiceUnavailableException(
        "Il n’y a plus assez de place sur le serveur pour ce fichier."
      );
    }
    const id = `${randomUUID()}-${kind}-${size}`;
    await writeFile(join(uploadsRoot, id + ".part"), "", { flag: "wx" });
    return { id, chunkSize: CHUNK_BYTES };
  });
}

async function finish(part: string, handle: FileHandle, kind: UploadKind) {
  const head = Buffer.alloc(12);
  await handle.read(head, 0, 12, 0);
  const extension = detectExtension(head, kind);
  await handle.sync();
  await handle.close();
  const hash = createHash("sha256");
  for await (const data of createReadStream(part)) hash.update(data);
  const file = `${hash.digest("hex")}.${extension}`;
  await rename(part, join(uploadsRoot, file));
  return "volume:" + file;
}

/**
 * Écrit un morceau à sa position. Renvoyer le même morceau est sans effet, ce
 * qui permet au navigateur de réessayer après une coupure. Le dernier morceau
 * renvoie la référence à enregistrer dans la fiche.
 */
export function writeChunk(id: string, offset: number, data: Buffer) {
  const match = UPLOAD_ID.exec(id);
  if (!match) throw new BadRequestException("Envoi inconnu.");
  const kind = match[1] as UploadKind;
  const size = Number(match[2]);
  const received = offset + data.length;
  if (
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    !data.length ||
    received > size
  )
    throw new BadRequestException("Morceau invalide.");
  if (offset === 0) detectExtension(data, kind);

  return storage(async () => {
    const part = join(uploadsRoot, id + ".part");
    const handle = await open(part, "r+").catch((error) => {
      if (error.code === "ENOENT")
        throw new NotFoundException("Envoi expiré. Recommencez.");
      throw error;
    });
    try {
      if ((await handle.stat()).size < offset)
        throw new ConflictException("Un morceau manque. Recommencez.");
      for (let done = 0; done < data.length; ) {
        const { bytesWritten } = await handle.write(
          data,
          done,
          data.length - done,
          offset + done
        );
        done += bytesWritten;
      }
      if (received < size) return { received };
      return { received, path: await finish(part, handle, kind) };
    } finally {
      await handle.close().catch(() => undefined);
    }
  });
}
