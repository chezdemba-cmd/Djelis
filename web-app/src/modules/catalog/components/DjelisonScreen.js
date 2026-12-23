import { useState } from "react";
import { getDjelisonLibrary, visibleToProfile } from "../data/catalog";
import { useCatalog, CatalogNotice } from "./useCatalog";
import { TrackGrid } from "./MediaLibrary";
import ContinueWatching from "./ContinueWatching";
import HeroCarousel from "./HeroCarousel";
import CatalogMenu from "./CatalogMenu";
import styles from "./library.module.css";
import filters from "./DjelisonScreen.module.css";

const icons = { sons: "music_note", clips: "music_video", recits: "auto_stories", podcasts: "mic", live: "sensors" };
const empty = {
  sons: "Aucun son pour le moment.",
  clips: "Aucun clip pour le moment.",
  recits: "Aucun récit pour le moment.",
  podcasts: "Aucun podcast pour le moment.",
  live: "Aucun direct pour le moment.",
};

export default function DjelisonScreen({ currentProfile, library }) {
  const [selection, select] = useState({ section: "sons", category: "" });
  const { items, isLoading, failed, retry } = useCatalog(getDjelisonLibrary);

  if (isLoading || failed) {
    return <CatalogNotice isLoading={isLoading} failed={failed} retry={retry} />;
  }

  const section = items.sections.find(s => s.id === selection.section) || items.sections[0];
  const category = selection.category;
  const collection = items.tracks.filter(item =>
    item.section === section.id && visibleToProfile(item, currentProfile));
  const tracks = category ? collection.filter(item => item.subcategory === category) : collection;
  const selectSection = value => select({ section: value, category: "" });
  const selectCategory = value => select({ section: section.id, category: value });

  const menus = [{
    label: "Rubrique",
    value: section.id,
    options: items.sections.map(({ id, label }) => ({ value: id, label })),
    onChange: selectSection,
  }];
  if (section.categories.length) menus.push({
    label: "Catégorie",
    value: category,
    options: ["", ...section.categories].map(value => ({ value, label: value || "Tout" })),
    onChange: selectCategory,
  });

  return (
    <section className="screen-tab active" aria-label="DjeliSon">
      <div className={filters.controls}>
        <CatalogMenu menus={menus}>
          <div className={filters.sections} role="group" aria-label="Rubriques DjeliSon">
            {items.sections.map(tab => (
              <button type="button" className="tv-focusable" key={tab.id}
                aria-pressed={section.id === tab.id}
                onClick={() => selectSection(tab.id)}>
                <span aria-hidden="true" className="material-icons-round">{icons[tab.id]}</span>
                {tab.label}
              </button>
            ))}
          </div>
          <div className={filters.categories} role="group" aria-label={`Catégories · ${section.label}`}>
            {["", ...section.categories].map(value => (
              <button type="button" className="tv-focusable" key={value}
                aria-pressed={category === value} onClick={() => selectCategory(value)}>
                {value || "Tout"}
              </button>
            ))}
          </div>
        </CatalogMenu>
      </div>
      <ContinueWatching currentProfile={currentProfile} type="AUDIO" onResume={library.play}
        visibleIds={new Set(tracks.map(track => track.id))} />
      {tracks.length > 0 && <HeroCarousel key={section.id + category} items={tracks} onPlay={library.play} mediaType="audio" />}
      <div className={styles.section}>
        <h2 className={filters.title} aria-live="polite">
          {section.label}{category && <span> · {category}</span>}
        </h2>
        {tracks.length > 0 ? <TrackGrid items={tracks} library={library} /> : (
          <div className={filters.empty}>
            <span className="material-icons-round" aria-hidden="true">{icons[section.id]}</span>
            <p role="status">{category && section.id !== "live" ? "Aucun titre dans cette catégorie pour le moment." : empty[section.id]}</p>
            {category && <button type="button" onClick={() => selectCategory("")}>Tout afficher</button>}
          </div>
        )}
      </div>
    </section>
  );
}
