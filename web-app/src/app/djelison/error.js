"use client";

import styles from "./djelison.module.css";

export default function DjelisonError({ reset }) {
  return (
    <div className={styles.notice} role="alert">
      <h1>Catalogue indisponible</h1>
      <p>Réessayez dans quelques instants.</p>
      <button type="button" onClick={reset}>Réessayer</button>
    </div>
  );
}
