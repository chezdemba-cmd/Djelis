import { useEffect, useRef, useState } from "react";
import { adminRequest, uploadFile } from "../data/admin";

export const COVER_TYPES = "image/jpeg,image/png,image/webp";

export default function EditDetails({ item, onClose, onSaved }) {
  const dialog = useRef(null);
  const [value, setValue] = useState({
    title: item.title,
    artist: item.creator?.displayName || "",
    synopsis: item.synopsis || "",
  });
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
        json: { title: value.title.trim(), artist: value.artist.trim(), synopsis: value.synopsis.trim(), coverPath },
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
