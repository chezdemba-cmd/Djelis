import { useState } from "react";
import { authHeader } from "@/shared/auth/authClient";

export function DjelisonFields({ sections, value, onChange, youtubeAvailable = true }) {
  const section = sections.find(s => s.id === value.section);
  return (
    <div className="djelison-fields">
      <label>Rubrique DjeliSon
        <select required value={value.section || ""} onChange={event => {
          const id = event.target.value;
          onChange({ section: id, category: "" });
        }}>
          <option value="" disabled>{sections.length ? "Choisir une rubrique" : "Rubriques indisponibles"}</option>
          {sections.map(s => (
            <option key={s.id} value={s.id} disabled={!youtubeAvailable && ["clips", "live"].includes(s.id)}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label>Catégorie
        <select required value={value.category || ""} disabled={!section}
          onChange={event => onChange({ section: section.id, category: event.target.value })}>
          <option value="" disabled>Choisir une catégorie</option>
          {section?.categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
    </div>
  );
}

export function EditClassification({ item, sections, onSaved }) {
  const [value, setValue] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const label = sections.find(s => s.id === item.section)?.label;
  const initial = { section: item.section, category: item.subcategory };

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
      const headers = await authHeader();
      if (!headers) throw new Error("Reconnectez-vous pour classer ce titre.");
      const res = await fetch(`${base}/api/v1/admin/contents/${item.id}/classification`, {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      if (!res.ok) throw new Error("Classement refusé. Vérifiez la source et la catégorie.");
      onSaved(item.id, value);
      setValue(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return value ? (
    <form className="djelison-classify" onSubmit={save}>
      <DjelisonFields sections={sections} value={value} onChange={setValue} youtubeAvailable={!!item.youtubeId} />
      {error && <span role="alert">{error}</span>}
      <button disabled={saving}>Enregistrer</button>
      <button type="button" disabled={saving} onClick={() => setValue(null)}>Annuler</button>
    </form>
  ) : (
    <button className="djelison-edit" disabled={!sections.length} onClick={() => { setError(""); setValue(initial); }}>
      {label && <span>{label} · {item.subcategory}</span>}
      Classer
    </button>
  );
}
