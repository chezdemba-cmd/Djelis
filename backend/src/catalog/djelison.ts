import { BadRequestException } from "@nestjs/common";

const music = [
  "Tradi",
  "Rap",
  "Afrobeat",
  "Mandé",
  "Reggae",
  "Gospel",
  "Autres",
];

export const djelisonSections = [
  { id: "sons", label: "Sons", categories: music },
  { id: "clips", label: "Clips", categories: music },
  {
    id: "recits",
    label: "Récits",
    categories: ["Contes", "Légendes", "Histoire", "Témoignages", "Autres"],
  },
  {
    id: "podcasts",
    label: "Podcasts",
    categories: [
      "Culture",
      "Société",
      "Interviews",
      "Actualité",
      "Sport",
      "Autres",
    ],
  },
  {
    id: "live",
    label: "Live",
    categories: [
      "Concerts",
      "Émissions",
      "Festivals",
      "Débats",
      "Conférences",
      "Autres",
    ],
  },
];

function key(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

// Les noms de Genre sont uniques dans la catégorie DjeliSon. Le préfixe
// distingue par exemple un son Rap d’un clip Rap sans toucher aux anciens genres.
const groups = djelisonSections.flatMap(({ id, label, categories }) =>
  categories.map((subcategory) => ({
    section: id,
    subcategory,
    name: `${label} · ${subcategory}`,
    slug: `djelison-${id}-${key(subcategory)}`,
  }))
);

export function selectedGenre(
  section: string,
  category: string,
  youtubeId?: string | null
) {
  const match = groups.find(
    (g) => g.section === section && g.subcategory === category
  );
  if (!match)
    throw new BadRequestException("Rubrique ou catégorie DjeliSon invalide.");
  if ((section === "clips" || section === "live") && !youtubeId) {
    throw new BadRequestException(
      "Un lien YouTube est requis pour les clips et les directs."
    );
  }
  return { name: match.name, slug: match.slug };
}

export function classifyAudio(item: {
  youtubeId?: string | null;
  genre?: { slug?: string; name?: string } | null;
}) {
  const slug = key(item.genre?.slug || item.genre?.name || "");
  const exact = groups.find((group) => group.slug === slug);
  if (exact) return { section: exact.section, subcategory: exact.subcategory };

  // Pour les anciennes fiches, la source distingue uniquement les titres
  // musicaux. Un podcast hébergé sur YouTube reste un podcast.
  const source = item.youtubeId ? "clips" : "sons";
  const legacy = groups.find(
    (g) =>
      (g.section === source || !["clips", "sons"].includes(g.section)) &&
      key(g.subcategory) === slug &&
      slug !== "autres"
  );
  if (legacy)
    return { section: legacy.section, subcategory: legacy.subcategory };
  const section = /^podcast/.test(slug)
    ? "podcasts"
    : /^(recit|conte|legende)/.test(slug)
    ? "recits"
    : /^(live|direct|concert|emission)/.test(slug)
    ? "live"
    : source;
  return { section, subcategory: "Autres" };
}
