import Link from "next/link";
import { TrackGrid } from "./MediaLibrary";
import styles from "./library.module.css";

export default function MyListScreen({ library }) {
  const { favorites, failed, isLoading } = library;

  return (
    <section id="page-mylist" className={styles.section}>
      <h1>Mes favoris</h1>
      {isLoading ? <p role="status">Chargement…</p> : !failed && (
        favorites.length > 0 ? <TrackGrid items={favorites} library={library} /> :
          <p>Pour ajouter un titre, touchez le cœur sur sa pochette dans <Link href="/djelison">DjeliSon</Link>.</p>
      )}
    </section>
  );
}
