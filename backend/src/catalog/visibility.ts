import { Prisma } from "@prisma/client";

/**
 * Seule règle de visibilité d’une fiche : active, diffusion commencée et non
 * terminée. À utiliser pour toute lecture destinée au public.
 */
export function visibleNow() {
  const now = new Date();
  return {
    isActive: true,
    AND: [
      { OR: [{ publishedAt: null }, { publishedAt: { lte: now } }] },
      { OR: [{ unpublishedAt: null }, { unpublishedAt: { gt: now } }] },
    ],
  } satisfies Prisma.ContentWhereInput;
}

/** Même règle que le web et Flutter : 12 ans et plus sont hors Jeunesse. */
export function isKidsFriendly(age?: string | null) {
  const rating = (age || "").toLowerCase().replace(/\s/g, "");
  return (
    !["r", "nc-17", "ma", "tv-ma"].includes(rating) && !/1[2368]/.test(rating)
  );
}
