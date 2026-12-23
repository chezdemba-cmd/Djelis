import { authHeader } from "@/shared/auth/authClient";
import { LAUNCH_MODE } from "@/shared/config/launchMode";

async function loadCollection(section) {
  const headers = (await authHeader()) || {};
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  const res = await fetch(baseUrl + '/api/v1/catalog/home', {
    headers,
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error('Catalogue indisponible');
  const data = await res.json();
  const contents = data?.[section]?.contents;
  if (!Array.isArray(contents)) throw new Error('Catalogue invalide');
  return data[section];
}

export async function getCatalog() {
  if (LAUNCH_MODE) return [];
  const { contents } = await loadCollection('djaasoo');
  return contents.map(item => ({
    id: item.id,
    contentId: item.id,
    title: item.title,
    type: item.type === 'VIDEO' ? 'Film' : item.type,
    synopsis: item.synopsis || "",
    image: item.thumbnailUrl || '/assets/baobab.png',
    // L'URL de lecture est résolue à la demande via /stream/token
    // (contrôle des droits + URL signée courte).
    videoUrl: null,
    youtubeId: item.youtubeId || item.youtube_id || null,
    hasMedia: item.hasMedia !== false,
    age: item.ageRating || 'G',
    isPremium: item.isPremium !== false,
    rentalPriceFcfa: item.rentalPriceFcfa ?? null,
    rentalPriceEuro: item.rentalPriceEuro ?? null,
    category: (() => {
      const catStr = [
        item.genre?.slug,
        item.genre?.name,
        item.category?.slug,
        item.category?.name
      ].filter(Boolean).join(' ').toLowerCase();
      if (catStr.includes('theatre') || catStr.includes('théâtre') || catStr.includes('humour') || catStr.includes('comedy')) {
        return 'theatre';
      }
      if (catStr.includes('doc') || catStr.includes('culture') || catStr.includes('histoire') || catStr.includes('decouverte')) {
        return 'docs';
      }
      return 'cinema';
    })()
  }));
}

async function authHeaders() {
  return (await authHeader()) || null;
}

/**
 * Vrai si le classement d'âge convient à un profil Jeunesse.
 * Bloque les mentions 12/13/16/18 (+ variantes -12, R, MA…).
 */
export function isKidsFriendly(age) {
  if (!age) return true;
  const a = String(age).toLowerCase().replace(/\s/g, '');
  const blocked = ['12+', '-12', '13+', '16+', '-16', '18+', '-18', 'r', 'nc-17', 'ma', 'tv-ma'];
  return !blocked.includes(a) && !/1[2368]/.test(a);
}

export function visibleToProfile(item, profile) {
  const type = item.type?.toUpperCase();
  if (LAUNCH_MODE && type !== "AUDIO") return false;
  return !profile?.isKids || isKidsFriendly(item.age || item.ageRating || item.age_rating);
}

/** Adresse de la fiche publique, ou null si le titre n'en a pas. */
export function publicPath(item) {
  const age = item.ageRating || item.age_rating;
  if (item.type?.toUpperCase() !== "AUDIO" || !isKidsFriendly(age)) return null;
  return `/djelison/${encodeURIComponent(item.slug || item.id)}`;
}

export function coverFor(item) {
  const clip = item.youtubeId || item.youtube_id;
  if (/^[A-Za-z0-9_-]{11}$/.test(clip)) return `https://i.ytimg.com/vi/${clip}/hqdefault.jpg`;
  return item.thumbnailUrl || item.poster_url || "/icons/djelis-512.png";
}

/**
 * Récupère une URL de lecture signée à courte durée pour un contenu.
 * Le backend vérifie l'abonnement / la location avant de la délivrer.
 * Retourne null si non autorisé, non connecté, ou média absent.
 */
/**
 * Lance la location à l'acte (TVOD) d'un contenu : renvoie l'URL de la
 * passerelle de paiement à ouvrir, ou lève une Error avec le message serveur.
 */
export async function rentContent(contentId, provider = 'cinetpay') {
  const headers = await authHeaders();
  if (!headers) throw new Error('Vous devez être connecté pour louer un contenu.');
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  const res = await fetch(`${baseUrl}/api/v1/payments/rent`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ content_id: contentId, provider }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || "La location n'a pas pu être initiée.");
  }
  return data.redirect_url || null;
}

export async function getPlaybackUrl(contentId, episodeId, profileId) {
  if (!contentId) return null;
  const headers = await authHeaders();
  if (!headers) return null;
  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const res = await fetch(`${baseUrl}/api/v1/stream/token`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content_id: contentId,
        ...(episodeId ? { episode_id: episodeId } : {}),
        ...(profileId ? { profile_id: profileId } : {}),
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.signed_url || null;
  } catch (err) {
    console.error('Error fetching playback URL.', err.message);
    return null;
  }
}

export async function getFavorites(profileId, { reportError = false } = {}) {
  const headers = await authHeaders();
  if (!headers || !profileId) {
    if (reportError) throw new Error("Profil indisponible");
    return [];
  }
  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const qs = profileId ? `?profile_id=${encodeURIComponent(profileId)}` : '';
    const res = await fetch(`${baseUrl}/api/v1/favorites${qs}`, { headers });
    if (res.ok) {
      const contents = await res.json();
      return contents.map(item => ({
        id: item.id,
        contentId: item.id,
        title: item.title,
        type: item.type,
        path: publicPath(item),
        age: item.ageRating || 'G',
        requiresPlaybackToken: Boolean(item.requiresPlaybackToken),
        synopsis: item.synopsis || "",
        image: coverFor(item),
        videoUrl: null,
        youtubeId: item.youtubeId || item.youtube_id || null,
        hasMedia: item.hasMedia !== false,
      }));
    }
  } catch (err) {
    if (reportError) throw err;
  }
  if (reportError) throw new Error("Favoris indisponibles");
  return [];
}

export async function addFavorite(contentId, profileId) {
  const headers = await authHeaders();
  if (!headers) return false;
  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const res = await fetch(`${baseUrl}/api/v1/favorites/${contentId}`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(profileId ? { profile_id: profileId } : {}),
    });
    return res.ok && (await res.json()).success === true;
  } catch (err) {
    console.error("Error adding favorite.", err.message);
    return false;
  }
}

export async function removeFavorite(contentId, profileId) {
  const headers = await authHeaders();
  if (!headers) return false;
  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const qs = profileId ? `?profile_id=${encodeURIComponent(profileId)}` : '';
    const res = await fetch(`${baseUrl}/api/v1/favorites/${contentId}${qs}`, { method: 'DELETE', headers });
    return res.ok && (await res.json()).success === true;
  } catch (err) {
    console.error("Error removing favorite.", err.message);
    return false;
  }
}

export async function searchCatalog(query, { page = 1, limit = 20 } = {}) {
  try {
    const headers = (await authHeader()) || {};
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const params = new URLSearchParams({ q: query, page: String(page), limit: String(limit) });
    const res = await fetch(`${baseUrl}/api/v1/catalog/search?${params}`, { headers });
    if (res.ok) {
      const { data } = await res.json();
      return (data || []).map(item => ({
        ...item,
        path: publicPath(item),
        contentId: item.id,
        age: item.age_rating || item.ageRating || "G",
        image: coverFor(item),
        youtubeId: item.youtube_id || item.youtubeId || null,
        requiresPlaybackToken: true,
      }));
    }
  } catch (err) {
    console.error("Error searching catalog from NestJS API.", err.message);
  }
  return null;
}

export async function getAudioCatalog() {
  return (await getDjelisonLibrary()).tracks;
}

// Ancienne réponse conservée pendant une rotation du cache du catalogue.
const legacySections = [
  ["sons", "Sons"], ["clips", "Clips"], ["recits", "Récits"],
  ["podcasts", "Podcasts"], ["live", "Live"],
].map(([id, label]) => ({ id, label, categories: [] }));

export async function getDjelisonLibrary() {
  const data = await loadCollection('djelison');
  const sections = data.sections?.length ? data.sections : legacySections;
  const tracks = data.contents.map(item => {
    const youtubeId = item.youtubeId || item.youtube_id || null;
    const fallback = item.genre?.slug === "podcasts" ? "podcasts" : youtubeId ? "clips" : "sons";
    const section = sections.find(s => s.id === item.section) || sections.find(s => s.id === fallback) || sections[0];
    const subcategory = item.subcategory || "Autres";
    return {
      id: item.id,
      contentId: item.id,
      title: item.title,
      path: publicPath({ ...item, type: "AUDIO" }),
      artist: item.creator?.displayName || "",
      type: "AUDIO",
      age: item.ageRating || "G",
      section: section.id,
      subcategory,
      genre: subcategory !== "Autres" ? subcategory : section.label,
      tag: [section.label, subcategory !== "Autres" && subcategory].filter(Boolean).join(" · "),
      year: item.publishedAt ? new Date(item.publishedAt).getFullYear().toString() : "2026",
      image: coverFor(item),
      requiresPlaybackToken: Boolean(item.requiresPlaybackToken),
      audioUrl: item.requiresPlaybackToken ? null : item.audioUrl || null,
      youtubeId,
      isClip: section.id === "clips",
    };
  });
  return { sections, tracks };
}
