"use client";

import { useSession } from "@/shared/session/SessionContext";
import DjelisonScreen from "@/modules/catalog/components/DjelisonScreen";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import MiniPlayer from "@/modules/catalog/components/MiniPlayer";
import VideoPlayerScreen from "@/modules/catalog/components/VideoPlayerScreen";

import { getPlaybackUrl, resolveFallbackAudio } from "@/modules/catalog/data/catalog";

export default function DjelisonPage() {
  const { isAuthenticated, currentProfile } = useSession();
  const router = useRouter();
  const [currentAudio, setCurrentAudio] = useState(null);
  const [playError, setPlayError] = useState("");
  const [currentVideo, setCurrentVideo] = useState(null);

  useEffect(() => {
    if (!isAuthenticated || !currentProfile) {
      router.push("/browse");
    }
  }, [isAuthenticated, currentProfile, router]);

  if (!isAuthenticated || !currentProfile) return null;

  const handlePlayMedia = async (item) => {
    if (!item) return;
    setPlayError("");
    if (item.youtubeId) {
      // Clips et vidéos YouTube : lecture via le lecteur vidéo immersif
      setCurrentVideo(item);
      setCurrentAudio(null);
    } else {
      // Fichiers audio natifs (MP3, podcasts, WAV)
      let resolvedUrl = item.requiresPlaybackToken ? null : item.audioUrl;
      // Si aucune audioUrl valide n'est encore résolue et qu'on a un contentId, tenter le jeton de streaming
      if ((!resolvedUrl || resolvedUrl.includes("soundhelix")) && item.contentId) {
        try {
          const streamUrl = await getPlaybackUrl(item.contentId, item.episodeId);
          if (streamUrl) {
            resolvedUrl = streamUrl;
          }
        } catch (e) {
          console.warn("Could not retrieve stream token for audio:", e);
        }
      }
      if (item.requiresPlaybackToken && !resolvedUrl) {
        setCurrentAudio(null);
        setPlayError("Lecture indisponible. Vérifiez votre connexion et vos droits d’accès.");
        return;
      }
      if (!resolvedUrl || resolvedUrl.includes("soundhelix")) {
        resolvedUrl = resolveFallbackAudio(item.title, item.slug);
      }

      setCurrentAudio({
        ...item,
        audioUrl: resolvedUrl,
      });
      setCurrentVideo(null);
    }
  };

  return (
    <div className="app-page active">
      <section className="screen-tab active">
        {playError && <p role="alert">{playError}</p>}
        <DjelisonScreen currentProfile={currentProfile} onPlayAudio={handlePlayMedia} />
      </section>

      <MiniPlayer key={currentAudio?.id} audioItem={currentAudio} currentProfile={currentProfile}
        onPlaybackError={() => {
          setCurrentAudio(null);
          setPlayError("Lecture interrompue. Relancez le titre pour renouveler l’accès.");
        }}
        onClose={() => setCurrentAudio(null)} />
      <VideoPlayerScreen isOpen={!!currentVideo} videoItem={currentVideo} onClose={() => setCurrentVideo(null)} />
    </div>
  );
}
