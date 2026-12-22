import { coverFor, isKidsFriendly } from "./catalog";

// Données publiques lues par le serveur Next, sans session. Elles ne
// contiennent aucun lien de lecture.
function toPublicTrack(item, sections) {
  const section = sections.find(({ id }) => id === item.section)?.label || "DjeliSon";
  const category = item.subcategory === "Autres" ? "" : item.subcategory || "";
  return {
    id: item.id,
    contentId: item.id,
    type: "AUDIO",
    title: item.title,
    artist: item.artist || "",
    synopsis: item.synopsis?.trim() || "",
    path: `/djelison/${encodeURIComponent(item.slug || item.id)}`,
    image: coverFor(item),
    coverKey: item.poster_url || item.youtube_id,
    youtubeId: item.youtube_id || null,
    requiresPlaybackToken: true,
    age: item.age_rating || "G",
    section: item.section,
    label: [section, category].filter(Boolean).join(" · "),
    publishedAt: item.published_at || null,
  };
}

// Le délai évite de bloquer une page publique si l’API ne répond plus.
async function read(path, options) {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  const res = await fetch(`${baseUrl}/api/v1/catalog/contents${path}`, {
    ...options,
    signal: AbortSignal.timeout(5000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Catalogue indisponible");
  return res.json();
}

/** Titres publiés et tout public, avec les rubriques de DjeliSon. */
export async function getPublicTracks() {
  const items = [];
  let sections = [];
  for (let page = 1, last = 1; page <= last; page++) {
    const result = await read(`?type=audio&limit=50&page=${page}`, { next: { revalidate: 60 } });
    if (!Array.isArray(result?.data)) throw new Error("Catalogue invalide");
    items.push(...result.data);
    sections = result.sections || sections;
    last = result.meta?.lastPage || 1;
  }
  return {
    sections,
    tracks: items.filter(item => isKidsFriendly(item.age_rating)).map(item => toPublicTrack(item, sections)),
  };
}

/** Fiche publique d’un titre, ou null s’il n’est pas publié. */
export async function getPublicTrack(slug) {
  const { sections, tracks } = await getPublicTracks();
  const known = tracks.find(({ path, id }) => path === `/djelison/${encodeURIComponent(slug)}` || id === slug);
  if (known) return { track: known, tracks };
  // Un titre tout juste publié n’est pas encore dans la liste en cache.
  const item = await read(`/${encodeURIComponent(slug)}`, { cache: "no-store" });
  if (item?.type !== "audio" || !isKidsFriendly(item.age_rating)) return null;
  return { track: toPublicTrack(item, sections), tracks };
}
