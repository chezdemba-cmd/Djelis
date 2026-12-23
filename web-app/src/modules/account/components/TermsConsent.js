import styles from "./TermsConsent.module.css";

// Les pages s'ouvrent dans un nouvel onglet pour garder la saisie en cours.
export default function TermsConsent({ id, ...props }) {
  return (
    <div className={styles.consent}>
      <input id={id} type="checkbox" required {...props} />
      <label htmlFor={id}>
        J’ai lu et j’accepte les{" "}
        <a href="/terms" target="_blank" rel="noopener">conditions d’utilisation</a>{" "}
        de Djeli’S.
      </label>
    </div>
  );
}
