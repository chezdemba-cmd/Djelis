import { useCatalog, CatalogNotice } from "./useCatalog";
import { useState, useEffect } from "react";
import { getCatalog, getFavorites, addFavorite, removeFavorite, isKidsFriendly, rentContent } from "@/modules/catalog/data/catalog";
import DetailsModal from "@/modules/catalog/components/DetailsModal";
import VideoPlayerScreen from "@/modules/catalog/components/VideoPlayerScreen";
import ContinueWatching from "@/modules/catalog/components/ContinueWatching";
import HeroCarousel from "@/modules/catalog/components/HeroCarousel";
import CatalogMenu from "@/modules/catalog/components/CatalogMenu";

const tabs = [
  { value: "cinema", label: "Cinéma & Séries", icon: "movie" },
  { value: "theatre", label: "Théâtre & Humour", icon: "theater_comedy" },
  { value: "docs", label: "Documentaires", icon: "explore" },
];

export default function DjaasooScreen({ currentProfile }) {
  const [activeTab, setActiveTab] = useState("cinema");
  const { items: catalog, isLoading, failed, retry } = useCatalog(getCatalog);
  const [lastWatched, setLastWatched] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [playingVideo, setPlayingVideo] = useState(null);
  const [isVideoOpen, setIsVideoOpen] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState(new Set());

  // Les favoris sont propres à chaque profil : on les recharge à chaque changement.
  useEffect(() => {
    const loadFavorites = async () => {
      const favs = await getFavorites(currentProfile?.id);
      setFavoriteIds(new Set(favs.map(f => f.id)));
    };
    loadFavorites();
  }, [currentProfile?.id]);

  const toggleFavorite = async (e, item) => {
    e.stopPropagation();
    const isFavorite = favoriteIds.has(item.id);
    setFavoriteIds(prev => {
      const next = new Set(prev);
      if (isFavorite) next.delete(item.id); else next.add(item.id);
      return next;
    });
    if (isFavorite) {
      await removeFavorite(item.id, currentProfile?.id);
    } else {
      await addFavorite(item.id, currentProfile?.id);
    }
  };

  const filterByCategory = (category) => {
    return catalog.filter((item) => {
      const matchCat = item.category === category;
      if (currentProfile?.isKids) {
        return matchCat && isKidsFriendly(item.age);
      }
      return matchCat;
    });
  };

  const cinemaItems = filterByCategory("cinema");
  const theatreItems = filterByCategory("theatre");
  const docsItems = filterByCategory("docs");

  const openDetails = (item) => {
    setSelectedItem(item);
    setIsDetailsOpen(true);
  };
  const closeDetails = () => {
    setSelectedItem(null);
    setIsDetailsOpen(false);
  };
  
  const playVideo = (item) => {
    setIsDetailsOpen(false);
    setPlayingVideo(item);
    setIsVideoOpen(true);
  };

  const handleRent = async (item) => {
    try {
      const url = await rentContent(item.contentId || item.id, "cinetpay");
      if (url) {
        window.location.href = url;
      } else {
        alert("Location initiée. Suivez les instructions de paiement.");
      }
    } catch (err) {
      alert(err.message || "La location n'a pas pu être initiée.");
    }
  };
  const closeVideo = () => {
    setIsVideoOpen(false);
    setPlayingVideo(null);
  };

  if (isLoading || failed || !catalog.length) {
    return <CatalogNotice isLoading={isLoading} failed={failed} retry={retry} />;
  }

  return (
    <>
      <DetailsModal
        isOpen={isDetailsOpen}
        item={selectedItem}
        onClose={closeDetails}
        onPlay={() => playVideo(selectedItem)}
        onRent={handleRent}
      />
      
      <VideoPlayerScreen 
        isOpen={isVideoOpen} 
        videoItem={playingVideo}
        onClose={closeVideo} 
      />

      <ContinueWatching currentProfile={currentProfile} type="VIDEO" onResume={playVideo} />

      <div className="djaasoo-tabs-container">
        <CatalogMenu menus={[{ label: "Catalogue", value: activeTab, options: tabs, onChange: setActiveTab }]}>
          <div className="djaasoo-tabs">
            {tabs.map(tab => (
              <button
                type="button"
                key={tab.value}
                className={`djaasoo-tab-btn tv-focusable ${activeTab === tab.value ? "active" : ""}`}
                aria-pressed={activeTab === tab.value}
                onClick={() => setActiveTab(tab.value)}
              >
                <span aria-hidden="true" className="material-icons-round">{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </CatalogMenu>
      </div>

      {activeTab === "cinema" && (
        <div className="djaasoo-sub-tab-content active">
          <HeroCarousel 
            items={cinemaItems} 
            onPlay={playVideo} 
            onOpenDetails={openDetails} 
            mediaType="video" 
          />
          
          <div className="netflix-content-row">
            <h2 className="netflix-row-title">Films Populaires <span className="explore-all">Tout explorer <span className="material-icons-round">chevron_right</span></span></h2>
            <div className="netflix-slider">
              {cinemaItems.map((item) => (
                <div key={item.id} className="netflix-card tv-focusable" onClick={() => openDetails(item)}>
                  <div className="netflix-card-img-container">
                    <img src={item.image} alt={item.title} className="netflix-card-img" />
                  </div>
                  <div className="netflix-card-hover">
                    <div className="netflix-card-hover-img" style={{ backgroundImage: `url(${item.image})` }}></div>
                    <div className="netflix-card-hover-content">
                      <div className="netflix-card-controls">
                        <div className="controls-left">
                          <button className="circle-btn play-btn" onClick={(e) => { e.stopPropagation(); playVideo(item); }}>
                            <span className="material-icons-round">play_arrow</span>
                          </button>
                          <button className="circle-btn" onClick={(e) => toggleFavorite(e, item)} title={favoriteIds.has(item.id) ? "Retirer de Ma Liste" : "Ajouter à Ma Liste"}>
                            <span className="material-icons-round">{favoriteIds.has(item.id) ? "check" : "add"}</span>
                          </button>
                          <button className="circle-btn" onClick={(e) => { e.stopPropagation(); }}>
                            <span className="material-icons-round">thumb_up</span>
                          </button>
                        </div>
                        <div className="controls-right">
                          <button className="circle-btn" onClick={() => openDetails(item)}>
                            <span className="material-icons-round">expand_more</span>
                          </button>
                        </div>
                      </div>
                      <div className="netflix-card-metadata">
                        <span className="match-score">Recommandé à 98%</span>
                        <span className="age-rating">{item.age || '16+'}</span>
                        <span className="duration">1 h {String(item.id).length % 59} min</span>
                        <span className="resolution">HD</span>
                      </div>
                      <div className="netflix-card-tags">
                        <span>Sensationnel</span> • <span>Action</span> • <span>Palpitant</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "theatre" && (
        <div className="djaasoo-sub-tab-content active">
          <HeroCarousel 
            items={theatreItems} 
            onPlay={playVideo} 
            onOpenDetails={openDetails} 
            mediaType="video" 
          />
          
          <div className="netflix-content-row">
            <h2 className="netflix-row-title">Spectacles en vedette <span className="explore-all">Tout explorer <span className="material-icons-round">chevron_right</span></span></h2>
            <div className="netflix-slider">
              {theatreItems.map((item) => (
                <div key={item.id} className="netflix-card tv-focusable" onClick={() => openDetails(item)}>
                  <div className="netflix-card-img-container">
                    <img src={item.image} alt={item.title} className="netflix-card-img" />
                  </div>
                  <div className="netflix-card-hover">
                    <div className="netflix-card-hover-img" style={{ backgroundImage: `url(${item.image})` }}></div>
                    <div className="netflix-card-hover-content">
                      <div className="netflix-card-controls">
                        <div className="controls-left">
                          <button className="circle-btn play-btn" onClick={(e) => { e.stopPropagation(); playVideo(item); }}>
                            <span className="material-icons-round">play_arrow</span>
                          </button>
                          <button className="circle-btn" onClick={(e) => toggleFavorite(e, item)} title={favoriteIds.has(item.id) ? "Retirer de Ma Liste" : "Ajouter à Ma Liste"}>
                            <span className="material-icons-round">{favoriteIds.has(item.id) ? "check" : "add"}</span>
                          </button>
                          <button className="circle-btn" onClick={(e) => { e.stopPropagation(); }}>
                            <span className="material-icons-round">thumb_up</span>
                          </button>
                        </div>
                        <div className="controls-right">
                          <button className="circle-btn" onClick={() => openDetails(item)}>
                            <span className="material-icons-round">expand_more</span>
                          </button>
                        </div>
                      </div>
                      <div className="netflix-card-metadata">
                        <span className="match-score">Recommandé à 98%</span>
                        <span className="age-rating">{item.age || '16+'}</span>
                        <span className="duration">1 h {String(item.id).length % 59} min</span>
                        <span className="resolution">HD</span>
                      </div>
                      <div className="netflix-card-tags">
                        <span>Hilarant</span> • <span>Stand-up</span> • <span>Live</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "docs" && (
        <div className="djaasoo-sub-tab-content active">
          <HeroCarousel 
            items={docsItems} 
            onPlay={playVideo} 
            onOpenDetails={openDetails} 
            mediaType="video" 
          />
          
          <div className="netflix-content-row">
            <h2 className="netflix-row-title">Culture & Découverte <span className="explore-all">Tout explorer <span className="material-icons-round">chevron_right</span></span></h2>
            <div className="netflix-slider">
              {docsItems.map((item) => (
                <div key={item.id} className="netflix-card tv-focusable" onClick={() => openDetails(item)}>
                  <div className="netflix-card-img-container">
                    <img src={item.image} alt={item.title} className="netflix-card-img" />
                  </div>
                  <div className="netflix-card-hover">
                    <div className="netflix-card-hover-img" style={{ backgroundImage: `url(${item.image})` }}></div>
                    <div className="netflix-card-hover-content">
                      <div className="netflix-card-controls">
                        <div className="controls-left">
                          <button className="circle-btn play-btn" onClick={(e) => { e.stopPropagation(); playVideo(item); }}>
                            <span className="material-icons-round">play_arrow</span>
                          </button>
                          <button className="circle-btn" onClick={(e) => toggleFavorite(e, item)} title={favoriteIds.has(item.id) ? "Retirer de Ma Liste" : "Ajouter à Ma Liste"}>
                            <span className="material-icons-round">{favoriteIds.has(item.id) ? "check" : "add"}</span>
                          </button>
                          <button className="circle-btn" onClick={(e) => { e.stopPropagation(); }}>
                            <span className="material-icons-round">thumb_up</span>
                          </button>
                        </div>
                        <div className="controls-right">
                          <button className="circle-btn" onClick={() => openDetails(item)}>
                            <span className="material-icons-round">expand_more</span>
                          </button>
                        </div>
                      </div>
                      <div className="netflix-card-metadata">
                        <span className="match-score">Recommandé à 98%</span>
                        <span className="age-rating">{item.age || '10+'}</span>
                        <span className="duration">52 min</span>
                        <span className="resolution">HD</span>
                      </div>
                      <div className="netflix-card-tags">
                        <span>Fascinant</span> • <span>Histoire</span> • <span>Nature</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
