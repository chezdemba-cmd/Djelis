import { connection } from "next/server";
import { getPublicTracks } from "@/modules/catalog/data";

export default async function sitemap() {
  await connection();
  // En cas de panne, l’erreur est préférable à un plan sans les titres :
  // les moteurs conservent alors la dernière version lue.
  const { tracks } = await getPublicTracks();
  return [
    ...["/", "/djelison", "/privacy", "/terms", "/delete-account"].map(path => ({
      url: `https://djelis.com${path}`,
    })),
    ...tracks.map(track => ({ url: `https://djelis.com${track.path}` })),
  ];
}
