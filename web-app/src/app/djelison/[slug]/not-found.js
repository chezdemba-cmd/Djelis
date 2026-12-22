import Link from "next/link";
import styles from "../djelison.module.css";

export default function TrackNotFound() {
  return (
    <div className={styles.notice}>
      <h1>Ce titre n’est pas disponible</h1>
      <p>Il a peut-être été retiré, ou le lien est incomplet.</p>
      <Link href="/djelison">Voir les titres de DjeliSon</Link>
    </div>
  );
}
