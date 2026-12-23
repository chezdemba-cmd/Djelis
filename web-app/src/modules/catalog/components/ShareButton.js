import { useEffect, useRef, useState } from "react";
import styles from "./ShareButton.module.css";

// Partage l'adresse de la fiche publique, jamais le fichier ni un lien de
// lecture. Sans menu de partage du téléphone, le lien est copié.
export default function ShareButton({ item, compact = false }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!item.path) return null;

  async function share() {
    const url = new URL(item.path, window.location.origin).href;
    const name = `« ${item.title} »${item.artist ? ` de ${item.artist}` : ""}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: item.title, text: `Découvre ${name} sur Djeli’S`, url });
        return;
      } catch (err) {
        if (err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copiez ce lien :", url);
    }
  }

  return (
    <div className={compact ? styles.compact : styles.full}>
      <button type="button" className="tv-focusable" onClick={share}
        aria-label={compact ? `Partager · ${item.title}` : undefined}>
        <span className="material-icons-round" aria-hidden="true">{copied ? "check" : "share"}</span>
        {!compact && "Partager"}
      </button>
      <span role="status">{copied && "Lien copié"}</span>
    </div>
  );
}
