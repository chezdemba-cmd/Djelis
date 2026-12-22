export const MAX_PAGE_SIZE = 50;
const MAX_PAGE = 10_000;

/** Entier positif borné. Une valeur absente ou illisible donne la valeur par défaut. */
function bounded(value: unknown, fallback: number, max: number): number {
  const parsed = typeof value === "string" ? parseInt(value, 10) : NaN;
  return parsed >= 1 ? Math.min(parsed, max) : fallback;
}

export function pagination(
  page: unknown,
  limit: unknown,
  defaultLimit: number
) {
  return {
    page: bounded(page, 1, MAX_PAGE),
    limit: bounded(limit, defaultLimit, MAX_PAGE_SIZE),
  };
}
