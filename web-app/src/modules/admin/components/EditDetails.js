import { useEffect, useRef, useState } from "react";
import { adminRequest, AGE_RATINGS, firstDay, lastDay, uploadFile } from "../data/admin";

export const COVER_TYPES = "image/jpeg,image/png,image/webp";

export default function EditDetails({ item, onClose, onSaved }) {
  const dialog = useRef(null);
  const [initial] = useState({
    title: item.title,
    artist: item.creator?.displayName || "",
    synopsis: item.synopsis || "",
    ageRating: item.ageRating || "G",
    publishedAtStart: firstDay(item),
    publishedAtEnd: lastDay(item),
  });
  const [value, setValue] = useState(initial);
  const [cover, setCover] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const field = name => ({
    value: value[name],
    onChange: event => setValue({ ...value, [name]: event.target.value }),
  });

  useEffect(() => { dialog.current.showModal(); }, []);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const coverPath = cover ? await uploadFile("cover", cover) : undefined;
      await adminRequest(`/contents/${item.id}`, {
        method: "PATCH",
        // Seuls les champs modifiés partent, pour garder l’heure exacte de publication.
        json: {
          ...Object.fromEntries(Object.entries(value)
            .filter(([name, text]) => text !== initial[name])
            .map(([name, text]) => [name, text.trim()])),
          coverPath,
        },
      });
      onSaved();
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  }

  return (
    <dialog className="admin-edit" ref={dialog} aria-labelledby="admin-edit-title" onClose={onClose}
      onCancel={event => { if (saving) event.preventDefault(); }}>
      <form onSubmit={save}>
        <h2 id="admin-edit-title">Modifier la fiche</h2>
        <label>Titre<input required maxLength={200} pattern=".*\S.*" {...field("title")} /></label>
        <label>Artiste<input maxLength={120} {...field("artist")} /></label>
        <label>Présentation<textarea rows={5} maxLength={5000} {...field("synopsis")} /></label>
        <small>L’artiste et la présentation apparaissent sur la page publique du titre et aident Google à la trouver.</small>
        <label>Public
          <select {...field("ageRating")}>
            {AGE_RATINGS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <small>À partir de 12 ans, le titre disparaît des pages publiques et des profils Jeunesse.</small>
        <label>Début de diffusion<input type="date" required={!!initial.publishedAtStart} {...field("publishedAtStart")} /></label>
        <label>Dernier jour de diffusion (facultatif)<input type="date" min={value.publishedAtStart} {...field("publishedAtEnd")} /></label>
        <label>Nouvelle pochette (facultative)
          <input type="file" accept={COVER_TYPES} onChange={event => setCover(event.target.files[0] || null)} />
        </label>
        {item.youtubeId && <small>Sur le site, les titres YouTube affichent la vignette de la vidéo, pas cette pochette.</small>}
        {error && <p role="alert">{error}</p>}
        <div>
          <button disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</button>
          <button type="button" disabled={saving} onClick={() => dialog.current.close()}>Annuler</button>
        </div>
      </form>
    </dialog>
  );
}
