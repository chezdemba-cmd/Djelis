import { supabase, isSupabaseConfigured } from "../utils/supabase";
import { authHeader } from "../lib/authClient";
import { LAUNCH_MODE } from "../lib/launchMode";

export const dummyCatalog = [
  {
    id: "c1",
    title: "Le Trône du Mandé",
    type: "Série",
    year: "2026",
    age: "12+",
    tag: "Historical Series",
    synopsis: "L'épopée historique légendaire qui retrace la fondation de l'Empire du Mali à travers les yeux de Soundiata Keita. Une production originale immersive pleine de drames, de conspirations et d'action historique.",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    bannerClass: "hero-banner",
    image: "/assets/king.png",
    category: "cinema"
  },
  {
    id: "c2",
    title: "Les Secrets du Baobab",
    type: "Film",
    year: "2025",
    age: "Tous publics",
    tag: "Exclusivité",
    synopsis: "Un jeune villageois découvre un parchemin scellé au cœur d'un baobab millénaire, révélant des secrets oubliés qui pourraient changer l'avenir de son peuple.",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
    image: "/assets/baobab.png",
    category: "cinema"
  },
  {
    id: "c3",
    title: "L'Or de Ségou",
    type: "Film",
    year: "2024",
    age: "12+",
    tag: "Drame",
    synopsis: "Dans les mines d'or traditionnelles près de Ségou, deux frères s'affrontent entre loyauté familiale et soif de richesse infinie.",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
    image: "/assets/king.png",
    category: "cinema"
  },
  {
    id: "c4",
    title: "Taxi à Bamako",
    type: "Film",
    year: "2025",
    age: "Tous publics",
    tag: "Comédie",
    synopsis: "Une folle journée dans les rues animées de Bamako à bord du taxi de Moussa, qui transporte sans le vouloir une mallette pleine de surprises.",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
    bannerClass: "img-bamako",
    image: "/assets/taxi_bamako.png",
    category: "cinema"
  },
  {
    id: "c5",
    title: "Le Retour de Guignol",
    type: "Théâtre",
    year: "2026",
    age: "Tous publics",
    tag: "Théâtre",
    synopsis: "La célèbre troupe théâtrale de retour sur scène pour une satire sociale mordante et hilarante qui met en scène la vie moderne urbaine.",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4",
    bannerClass: "img-guignol",
    image: "/assets/retour_guignol.png",
    category: "theatre"
  },
  {
    id: "c6",
    title: "Abidjan Comedy Show",
    type: "Humour",
    year: "2025",
    age: "10+",
    tag: "Humour",
    synopsis: "Les meilleurs humoristes d'Afrique de l'Ouest se réunissent à Abidjan pour une soirée de stand-up inoubliable, captée en exclusivité pour Djeli'S.",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4",
    bannerClass: "img-comedy",
    image: "/assets/comedy_show.png",
    category: "theatre"
  },
  {
    id: "c7",
    title: "Les Tranches de Vie",
    type: "Série Humour",
    year: "2024",
    age: "Tous publics",
    tag: "Série Humour",
    synopsis: "Une sitcom captivante qui suit le quotidien comique d'une grande famille abidjanaise unie malgré des disputes incessantes.",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
    bannerClass: "img-vie",
    image: "/assets/tranches_vie.png",
    category: "theatre"
  },
  {
    id: "c8",
    title: "L'Empire du Mali",
    type: "Documentaire",
    year: "2026",
    age: "Tous publics",
    tag: "Histoire",
    synopsis: "Une série documentaire en 4 épisodes qui plonge dans la gloire, l'administration, et la richesse culturelle de l'un des plus grands empires d'Afrique.",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4",
    bannerClass: "img-mali",
    image: "/assets/empire_mali.png",
    category: "docs"
  },
  {
    id: "c10",
    title: "Femmes du Sahel",
    type: "Documentaire",
    year: "2024",
    age: "Tous publics",
    tag: "Culture",
    synopsis: "Portraits de femmes inspirantes au Sahel, qui mènent des projets écologiques, éducatifs et artistiques face aux défis contemporains.",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    bannerClass: "img-sahel",
    image: "/assets/femmes_sahel.png",
    category: "docs"
  }
];

export const dummyAudioCatalog = [
  {
    id: "a1",
    title: "Paroles de Griot",
    artist: "Sékou le Griot",
    category: "podcasts",
    tag: "Podcast",
    year: "2025",
    image: "/assets/griot.png",
    audioUrl: "/assets/audio/paroles_sages.mp3"
  },
  {
    id: "a2",
    title: "Épopées Mandingues",
    artist: "Kora Masters",
    category: "podcasts",
    tag: "Récit",
    year: "2026",
    image: "/assets/kora.png",
    audioUrl: "/assets/audio/kora_masters.mp3"
  },
  {
    id: "a3",
    title: "Contes d'Anansi",
    artist: "Griot Magique",
    category: "podcasts",
    tag: "Conte",
    year: "2024",
    image: "/assets/anansi.png",
    audioUrl: "/assets/audio/anansi.mp3"
  }
];

export function resolveFallbackAudio(title = '', slug = '') {
  const s = `${title} ${slug}`.toLowerCase();
  if (s.includes('diarabi') || s.includes('sidiki') || s.includes('kora')) return '/assets/audio/diarabi.mp3';
  if (s.includes('sage') || s.includes('griot') || s.includes('conte')) return '/assets/audio/paroles_sages.mp3';
  if (s.includes('anansi') || s.includes('recit')) return '/assets/audio/anansi.mp3';
  return '/assets/audio/kora_masters.mp3';
}

export async function getCatalog() {
  // Mode lancement : DjaaSoo fermé — pas de catalogue vidéo, ni de repli sur les
  // données de démonstration (sinon des films factices s'afficheraient).
  if (LAUNCH_MODE) return [];
  try {
    const headers = (await authHeader()) || {};
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const res = await fetch(`${baseUrl}/api/v1/catalog/home`, { headers });
    if (res.ok) {
      const data = await res.json();
      if (data && data.djaasoo && data.djaasoo.contents && data.djaasoo.contents.length > 0) {
        return data.djaasoo.contents.map(item => ({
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
    }
  } catch (err) {
    console.error("Error fetching video catalog from NestJS API. Fallback to local data.", err.message);
  }
  // Fallback to dummy data
  return dummyCatalog;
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

/**
 * Supprime définitivement le compte connecté (DELETE /users/me).
 * Lève une Error avec le message serveur en cas d'échec.
 */
export async function deleteMyAccount() {
  const headers = await authHeaders();
  if (!headers) throw new Error('Vous devez être connecté pour supprimer votre compte.');
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  const res = await fetch(`${baseUrl}/api/v1/users/me`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || "La suppression du compte a échoué.");
  }
}

export async function getPlaybackUrl(contentId, episodeId = null) {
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

export async function getFavorites(profileId) {
  const headers = await authHeaders();
  if (!headers) return [];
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
        type: item.type === 'VIDEO' ? 'Film' : item.type,
        synopsis: item.synopsis || "",
        image: item.thumbnailUrl || '/assets/baobab.png',
        videoUrl: null,
        youtubeId: item.youtubeId || item.youtube_id || null,
        hasMedia: item.hasMedia !== false,
      }));
    }
  } catch (err) {
    console.error("Error fetching favorites from NestJS API.", err.message);
  }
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
    return res.ok;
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
    return res.ok;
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
      return data || [];
    }
  } catch (err) {
    console.error("Error searching catalog from NestJS API.", err.message);
  }
  return null;
}

export async function getAudioCatalog() {
  try {
    const headers = (await authHeader()) || {};
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const res = await fetch(`${baseUrl}/api/v1/catalog/home`, { headers });
    if (res.ok) {
      const data = await res.json();
      if (data && data.djelison && data.djelison.contents && data.djelison.contents.length > 0) {
        return data.djelison.contents.map(item => ({
          id: item.id,
          contentId: item.id,
          title: item.title,
          artist: item.creator?.displayName || "Artiste Djeli'S",
          category: (item.genre?.slug === 'musique' || item.genre?.name?.toLowerCase().includes('musique')) ? 'music' : 'podcasts',
          genre: item.genre?.name || "Musique",
          tag: item.category?.name || "Audio",
          year: item.publishedAt ? new Date(item.publishedAt).getFullYear().toString() : "2026",
          image: item.thumbnailUrl || '/assets/anansi.png',
          requiresPlaybackToken: Boolean(item.requiresPlaybackToken),
          audioUrl: item.requiresPlaybackToken ? null : item.audioUrl || resolveFallbackAudio(item.title, item.slug),
          youtubeId: item.youtubeId || item.youtube_id || null,
          isClip: Boolean(item.youtubeId || item.youtube_id),
        }));
      }
    }
  } catch (err) {
    console.error("Error fetching audio catalog from NestJS API. Fallback to local data.", err.message);
  }
  // Fallback to dummy data
  return dummyAudioCatalog;
}
