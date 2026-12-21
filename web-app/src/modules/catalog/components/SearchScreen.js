import { useState, useEffect } from "react";
import { getCatalog, getAudioCatalog, searchCatalog, visibleToProfile } from "../data/catalog";
import { LAUNCH_MODE } from "@/shared/config/launchMode";
import { useCatalog, CatalogNotice } from "./useCatalog";
import { TrackGrid } from "./MediaLibrary";
import styles from "./library.module.css";

export default function SearchScreen({ currentProfile, library }) {
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState(null);
  const { items, isLoading, failed, retry } = useCatalog(LAUNCH_MODE ? getAudioCatalog : getCatalog);
  const term = query.trim();

  useEffect(() => {
    if (!term) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const results = await searchCatalog(term);
      if (!cancelled) setResponse({ term, results });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [term]);

  const offline = term && response?.term === term && response.results === null;
  const results = !term ? items : offline
    ? items.filter(item => [item.title, item.artist, item.synopsis].some(value =>
        value?.toLowerCase().includes(term.toLowerCase())))
    : response?.results || [];
  const visible = results.filter(item => visibleToProfile(item, currentProfile));

  return (
    <section id="page-search" className={styles.section}>
      <h1>Recherche</h1>
      <label className="search-bar-field">
        <span aria-hidden="true" className="material-icons-round">search</span>
        <input type="search" aria-label="Rechercher un titre ou un artiste"
          placeholder="Un titre, un artiste…" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      {!term && <h2>À découvrir</h2>}
      {term && response?.term !== term ? <p role="status">Recherche en cours…</p>
        : (!term || offline) && (failed || isLoading)
          ? <CatalogNotice isLoading={isLoading} failed={failed} retry={retry} />
          : <>
            {offline && <p role="status">Recherche limitée aux titres déjà chargés.</p>}
            {visible.length > 0 ? <TrackGrid items={visible} library={library} />
              : <p role="status">{term ? `Aucun résultat pour « ${term} ».` : "Aucun titre disponible."}</p>}
          </>}
    </section>
  );
}
