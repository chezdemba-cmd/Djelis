// Test de restauration hors production. Accepte un ZIP ou une archive tar de Coolify.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawn } = require("node:child_process");
const { createHash } = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const { once } = require("node:events");

async function verify(file, reference) {
  if (!file) throw Error("Fournir le chemin de l'archive et éventuellement celui de l'index de référence.");
  const archive = path.resolve(file);
  const tar = process.platform === "win32" ? "tar.exe" : "tar";
  const entries = execFileSync(tar, ["-tf", archive], { encoding: "utf8" })
    .split(/\r?\n/).filter(name => name && name !== "./");
  const valid = /^[0-9a-f]{64}\.(?:jpg|png|mp4)$/;
  const files = new Map();
  for (const entry of entries) {
    const name = entry.replace(/^\.\//, "");
    if ((name !== "index.json" && !valid.test(name)) || files.has(name)) {
      throw Error("Nom de fichier inattendu ou entrée en double.");
    }
    files.set(name, entry);
  }
  if (!files.has("index.json")) throw Error("Index manquant.");
  const root = path.join(__dirname, "..", ".tools", "djelis-migration");
  fs.mkdirSync(root, { recursive: true });
  const dir = fs.mkdtempSync(path.join(root, "restore-"));
  // Lire chaque fichier sur stdout. Aucun chemin ou lien de l'archive n'est extrait directement.
  for (const [name, entry] of files) {
    const target = path.join(dir, name);
    const child = spawn(tar, ["-xOf", archive, entry], { windowsHide: true });
    const hash = createHash("sha256");
    child.stdout.on("data", chunk => hash.update(chunk));
    child.stderr.resume();
    const [[code]] = await Promise.all([
      once(child, "close"),
      pipeline(child.stdout, fs.createWriteStream(target, { flags: "wx", mode: 0o600 })),
    ]);
    if (code !== 0 || (name !== "index.json" && hash.digest("hex") !== name.slice(0, 64))) {
      throw Error("Échec de lecture ou empreinte incorrecte pour " + name);
    }
  }
  const raw = fs.readFileSync(path.join(dir, "index.json"));
  if (reference && !raw.equals(fs.readFileSync(reference))) throw Error("L'index diffère de la référence.");
  const index = JSON.parse(raw);
  const refs = Object.entries(index);
  if (!refs.length || refs.some(([key, name]) =>
    !/^[0-9a-f]{64}$/.test(key) || !valid.test(name) || !files.has(name)
  )) throw Error("Index invalide ou média manquant.");
  console.log(JSON.stringify({ dir, files: files.size, references: refs.length,
    indexedMedia: new Set(Object.values(index)).size, indexCompared: Boolean(reference) }));
}

verify(process.argv[2], process.argv[3]).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
