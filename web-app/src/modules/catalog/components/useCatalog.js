import { useEffect, useState } from "react";

export function useCatalog(load) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    load().then(
      items => { if (active) setResult({ items, failed: false }); },
      () => { if (active) setResult({ items: [], failed: true }); },
    );
    return () => { active = false; };
  }, [load, attempt]);
  function retry() {
    setResult(null);
    setAttempt(value => value + 1);
  }
  return { items: result?.items ?? [], failed: result?.failed, isLoading: !result, retry };
}

export function CatalogNotice({ isLoading, failed, retry }) {
  return (
    <div style={{ padding: "40px", textAlign: "center" }} role="status">
      {isLoading ? "Chargement du catalogue…" : failed ? (
        <>
          <p>Le catalogue est indisponible pour le moment.</p>
          <button type="button" className="tv-focusable" onClick={retry}>Réessayer</button>
        </>
      ) : "Aucun titre disponible pour le moment."}
    </div>
  );
}
