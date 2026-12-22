import Link from "next/link";
import { useSession } from "@/shared/session/SessionContext";
import { LAUNCH_MODE } from "@/shared/config/launchMode";
import LibraryPage from "./MediaLibrary";
import styles from "./TrackListening.module.css";

function Player({ item, library }) {
  return (
    <button type="button" className={styles.main} onClick={() => library.play(item)}>
      <span className="material-icons-round" aria-hidden="true">play_arrow</span>
      {item.youtubeId ? "Regarder" : "Écouter"}
    </button>
  );
}

// La fiche est publique. Seule une session avec un profil affiche le lecteur,
// et l’API contrôle encore les droits avant de fournir un lien audio.
export default function TrackListening({ track }) {
  const { isAuthenticated, isLoading, currentProfile } = useSession();
  if (isAuthenticated && currentProfile) return <LibraryPage screen={Player} item={track} />;
  if (isAuthenticated) return <Link className={styles.main} href="/browse">Choisir un profil</Link>;
  return (
    <div className={styles.visitor} aria-busy={isLoading}>
      <Link className={styles.main} href="/register">{LAUNCH_MODE ? "Créer un compte gratuit" : "Créer un compte"}</Link>
      <Link className={styles.login} href="/login">Se connecter</Link>
      <p>Un compte est nécessaire pour {track.youtubeId ? "regarder ce titre" : "écouter ce titre"}.</p>
    </div>
  );
}
