import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/shared/session/SessionContext";
import { addFavorite, getFavorites, getPlaybackUrl, removeFavorite, visibleToProfile } from "../data/catalog";
import { useCatalog } from "./useCatalog";
import MiniPlayer from "./MiniPlayer";
import VideoPlayerScreen from "./VideoPlayerScreen";
import ShareButton from "./ShareButton";
import styles from "./library.module.css";

// La page remonte la bibliothèque au changement de profil pour réinitialiser
// le lecteur, les demandes en cours et la liste des favoris ensemble.
export default function LibraryPage({ screen, item }) {
  const { isAuthenticated, currentProfile } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!isAuthenticated || !currentProfile) router.push("/browse");
  }, [isAuthenticated, currentProfile, router]);

  if (!isAuthenticated || !currentProfile) return null;
  return <div className="app-page active">
    <MediaLibrary profile={currentProfile} key={currentProfile.id} screen={screen} item={item} />
  </div>;
}

function MediaLibrary({ profile, screen: Screen, item }) {
  const [media, setMedia] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const request = useRef(0);
  const load = useCallback(() => getFavorites(profile.id, { reportError: true }), [profile.id]);
  const { items, failed, isLoading, retry } = useCatalog(load);
  const favorites = items.filter(item => visibleToProfile(item, profile));

  async function toggleFavorite(item) {
    if (pending || isLoading || failed || !visibleToProfile(item, profile)) return;
    setError("");
    setPending(true);
    const change = favorites.some(f => f.id === item.id) ? removeFavorite : addFavorite;
    const updated = await change(item.id, profile.id);
    if (updated) retry();
    else setError("Impossible de modifier vos favoris. Réessayez.");
    setPending(false);
  }

  async function play(item) {
    if (!item || !visibleToProfile(item, profile)) return;
    const sequence = ++request.current;
    setError("");
    setMedia(null);
    if (item.youtubeId || item.type?.toUpperCase() !== "AUDIO") {
      setMedia({ video: item, sequence });
      return;
    }

    const direct = !item.requiresPlaybackToken && item.audioUrl && !item.audioUrl.includes("soundhelix");
    const audioUrl = direct ? item.audioUrl : await getPlaybackUrl(item.contentId, item.episodeId, profile.id);
    if (sequence !== request.current) return;
    if (!audioUrl || audioUrl.includes("soundhelix")) {
      setError("Lecture indisponible. Vérifiez votre connexion et vos droits d’accès.");
      return;
    }
    setMedia({ audio: { ...item, audioUrl, requiresPlaybackToken: !direct }, sequence });
  }

  const close = () => setMedia(null);

  return (
    <>
      {failed && <p className={styles.notice} role="alert">
        Favoris indisponibles. <button onClick={retry}>Réessayer</button>
      </p>}
      <Screen currentProfile={profile} item={item} library={{ play, favorites, toggleFavorite, pending: pending || isLoading || failed, failed, isLoading }} />
      {error && <div className={styles.error} role="alert">
        {error} <button type="button" onClick={() => setError("")}>Fermer</button>
      </div>}
      {media?.audio && <MiniPlayer key={media.sequence} audioItem={media.audio}
        currentProfile={profile} onClose={close} onPlaybackError={() => {
          close();
          setError("Lecture interrompue. Relancez le titre pour renouveler l’accès.");
        }} />}
      {media?.video && <VideoPlayerScreen key={media.sequence} isOpen videoItem={media.video} onClose={close} />}
    </>
  );
}

export function TrackGrid({ items, library }) {
  return (
    <div className={styles.grid}>
      {items.map(item => {
        const favorite = library.favorites.some(f => f.id === item.id);
        return (
          <article className={styles.card} key={item.id}>
            <button type="button" aria-label={`Lire ${item.title}`} className={styles.play}
              onClick={() => library.play(item)}>
              <span className={styles.art}>
                <img loading="lazy" src={item.image} alt="" />
                <span aria-hidden="true" className="material-icons-round">play_arrow</span>
              </span>
              <strong>{item.title}</strong>
              <span>{item.artist || (typeof item.genre === "string" && item.genre) || (item.youtubeId ? "Clip" : item.type?.toUpperCase() === "AUDIO" ? "Audio" : "Vidéo")}</span>
            </button>
            <button type="button" className={styles.save} aria-pressed={favorite}
              aria-label={`${favorite ? "Retirer des favoris" : "Ajouter aux favoris"} · ${item.title}`}
              disabled={library.pending} onClick={() => library.toggleFavorite(item)}>
              <span aria-hidden="true" className="material-icons-round">{favorite ? "favorite" : "favorite_border"}</span>
            </button>
            <ShareButton item={item} compact />
          </article>
        );
      })}
    </div>
  );
}
