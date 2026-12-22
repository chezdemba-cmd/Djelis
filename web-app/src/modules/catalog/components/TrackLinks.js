import Link from "next/link";
import Cover from "./Cover";
import styles from "./library.module.css";

export default function TrackLinks({ tracks }) {
  return (
    <ul className={`${styles.grid} ${styles.links}`}>
      {tracks.map(track => (
        <li className={styles.card} key={track.id}>
          <Link href={track.path} className={styles.play}>
            <span className={styles.art}><Cover item={track} /></span>
            <strong>{track.title}</strong>
            <span>{track.artist || track.label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
