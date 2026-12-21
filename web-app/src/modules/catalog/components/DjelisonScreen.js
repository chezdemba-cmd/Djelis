import { useState } from "react";
import { getAudioCatalog, visibleToProfile } from "../data/catalog";
import { useCatalog, CatalogNotice } from "./useCatalog";
import { TrackGrid } from "./MediaLibrary";
import ContinueWatching from "./ContinueWatching";
import HeroCarousel from "./HeroCarousel";
import styles from "./library.module.css";

export default function DjelisonScreen({ currentProfile, library }) {
  const [activeTab, setActiveTab] = useState("music");
  const { items, isLoading, failed, retry } = useCatalog(getAudioCatalog);
  const catalog = items.filter(item => visibleToProfile(item, currentProfile));

  if (isLoading || failed || !catalog.length) {
    return <CatalogNotice isLoading={isLoading} failed={failed} retry={retry} />;
  }

  const tabs = [
    { id: "music", label: "Musique et clips", icon: "music_note" },
    { id: "podcasts", label: "Podcasts et récits", icon: "mic" },
  ];
  const tracks = catalog.filter(item => (item.isClip ? "music" : item.category) === activeTab);

  return (
    <section className="screen-tab active">
      <ContinueWatching currentProfile={currentProfile} type="AUDIO" onResume={library.play} />
      <div className="djelison-tabs-container">
        <div className="djelison-tabs">
          {tabs.map(tab => (
            <button key={tab.id} type="button" aria-pressed={activeTab === tab.id}
              className={`djelison-tab-btn tv-focusable ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}>
              <span aria-hidden="true" className="material-icons-round">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>
      {tracks.length > 0 && <HeroCarousel key={activeTab} items={tracks} onPlay={library.play} mediaType="audio" />}
      <div className={styles.section}>
        <h2>{activeTab === "music" ? "Morceaux et clips" : "Podcasts et récits"}</h2>
        {tracks.length > 0
          ? <TrackGrid items={tracks} library={library} />
          : <p role="status">Aucun titre dans cette rubrique pour le moment.</p>}
      </div>
    </section>
  );
}
