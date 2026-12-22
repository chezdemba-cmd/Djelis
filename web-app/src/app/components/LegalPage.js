import Link from "next/link";
import styles from "./LegalPage.module.css";

const links = [
  ["/privacy", "Confidentialité"],
  ["/terms", "Conditions d’utilisation"],
  ["/delete-account", "Suppression du compte"],
];

export default function LegalPage({ path, title, updated, children }) {
  return (
    <article className={styles.document}>
      <header>
        <Link href="/" className={styles.back}>
          <span aria-hidden="true" className="material-icons-round">arrow_back</span>
          Retour à Djeli’S
        </Link>
        <h1>{title}</h1>
        <p>Dernière mise à jour le {updated}</p>
      </header>
      {children}
      <footer>
        <nav aria-label="Informations sur le service">
          {links.filter(([href]) => href !== path).map(([href, label]) => (
            <Link key={href} href={href}>{label}</Link>
          ))}
        </nav>
        <span>© 2026 Djeli’S</span>
      </footer>
    </article>
  );
}
