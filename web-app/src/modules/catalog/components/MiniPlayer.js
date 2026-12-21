import { useState, useRef, useEffect } from "react";
import { useMediaProgress } from "@/modules/catalog/hooks/useMediaProgress";

export default function MiniPlayer({ audioItem, onClose, currentProfile, onPlaybackError }) {
  const audioRef = useRef(null);
  useMediaProgress(audioRef, audioItem?.id, audioItem?.episodeId || null, currentProfile?.id || null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);

  // Démarre la lecture de manière robuste en gérant la politique d'autoplay du navigateur
  useEffect(() => {
    if (audioRef.current && audioItem?.audioUrl) {
      audioRef.current.load();
      const playPromise = audioRef.current.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => setIsPlaying(true))
          .catch((err) => {
            console.warn("Autoplay audio en attente d'interaction utilisateur:", err);
            setIsPlaying(false);
          });
      }
    }
  }, [audioItem?.audioUrl]);

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => setIsPlaying(true))
            .catch((e) => console.error("Erreur de reprise audio:", e));
        }
      }
    }
  };

  // Intègre le lecteur aux contrôles média du système (écran verrouillé,
  // notification Android, Control Center) via la Media Session API.
  useEffect(() => {
    if (!audioItem || typeof MediaMetadata === "undefined" || !navigator.mediaSession) return;

    navigator.mediaSession.metadata = new MediaMetadata({
      title: audioItem.title,
      artist: audioItem.artist || "DjeliSon",
      album: "Djeli'S",
      artwork: audioItem.image ? [{ src: audioItem.image }] : [],
    });

    const actions = {
      play: () => audioRef.current?.play().catch(() => setIsPlaying(false)),
      pause: () => audioRef.current?.pause(),
      seekbackward: () => {
        if (audioRef.current) audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 10);
      },
      seekforward: () => {
        const audio = audioRef.current;
        if (audio) audio.currentTime = Math.min(audio.duration || Infinity, audio.currentTime + 10);
      },
    };
    const installed = [];
    for (const [action, handler] of Object.entries(actions)) {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
        installed.push(action);
      } catch {
        // Certains navigateurs ne prennent en charge que lecture et pause.
      }
    }

    return () => {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = "none";
      for (const action of installed) navigator.mediaSession.setActionHandler(action, null);
    };
  }, [audioItem]);

  useEffect(() => {
    if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
    }
  }, [isPlaying]);

  const handleTimeUpdate = () => {
    if (audioRef.current && audioRef.current.duration > 0) {
      const prog = (audioRef.current.currentTime / audioRef.current.duration) * 100;
      setProgress(prog);
    }
  };

  if (!audioItem) return null;

  return (
    <div className="peppy-mini-player">
      <div className="peppy-player-glass">
        
        {/* Album / Track Art Indicator */}
        <div className={`peppy-record ${isPlaying ? 'spinning' : ''}`}>
          <span className="material-icons-round record-icon">music_note</span>
        </div>

        {/* Track Info */}
        <div className="peppy-track-info">
          <div className="peppy-track-title">{audioItem.title}</div>
          <div className="peppy-track-subtitle">DjeliSon Audio</div>
        </div>

        {/* Controls */}
        <div className="peppy-controls">
          <button className="peppy-btn play-btn" aria-label={isPlaying ? "Pause" : "Lire"} onClick={togglePlay}>
            <span className="material-icons-round">{isPlaying ? 'pause' : 'play_arrow'}</span>
          </button>
          <button className="peppy-btn close-btn" aria-label="Fermer le lecteur" onClick={onClose}>
            <span className="material-icons-round">close</span>
          </button>
        </div>

        {/* Progress Bar */}
        <div className="peppy-progress-bar">
          <div className="peppy-progress-fill" style={{ width: `${progress}%` }}></div>
        </div>

      </div>

      <audio
        ref={audioRef}
        src={audioItem.audioUrl}
        preload="auto"
        onLoadedMetadata={({ currentTarget: audio }) => {
          const start = Number(audioItem.startAt);
          if (start > 0 && start < audio.duration - 5) audio.currentTime = start;
        }}
        onTimeUpdate={handleTimeUpdate}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onError={() => onPlaybackError?.()}
      />

      <style dangerouslySetInnerHTML={{__html: `
        .peppy-mini-player {
          position: fixed;
          bottom: 24px;
          right: 24px;
          z-index: 9999;
          animation: slideUpPeppy 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }

        @keyframes slideUpPeppy {
          from { transform: translateY(100px) scale(0.9); opacity: 0; }
          to { transform: translateY(0) scale(1); opacity: 1; }
        }
        
        /* Glassmorphism & Vibrant Gradient Container */
        .peppy-player-glass {
          display: flex;
          align-items: center;
          gap: 15px;
          padding: 12px 20px 12px 12px;
          background: linear-gradient(135deg, rgba(255, 179, 0, 0.9), rgba(216, 67, 21, 0.9)); /* Vibrant Yellow to Orange/Crimson */
          backdrop-filter: blur(10px);
          border-radius: 50px;
          box-shadow: 0 10px 30px rgba(216, 67, 21, 0.4), inset 0 2px 5px rgba(255,255,255,0.3);
          border: 1px solid rgba(255, 255, 255, 0.4);
          position: relative;
          overflow: hidden;
          width: 320px;
        }

        /* Spinning Record */
        .peppy-record {
          width: 46px;
          height: 46px;
          background: #111;
          border-radius: 50%;
          display: flex;
          justify-content: center;
          align-items: center;
          box-shadow: 0 0 0 3px rgba(255,255,255,0.3);
          flex-shrink: 0;
          position: relative;
        }

        .peppy-record::after {
          content: '';
          position: absolute;
          width: 12px;
          height: 12px;
          background: #ffb300;
          border-radius: 50%;
        }

        .record-icon {
          color: rgba(255,255,255,0.4);
          font-size: 20px;
          z-index: 2;
        }

        .spinning {
          animation: spinRecord 3s linear infinite;
        }

        @keyframes spinRecord {
          100% { transform: rotate(360deg); }
        }

        /* Text Info */
        .peppy-track-info {
          flex: 1;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          white-space: nowrap;
        }

        .peppy-track-title {
          font-weight: 800;
          font-size: 15px;
          color: #fff;
          text-shadow: 0 1px 3px rgba(0,0,0,0.3);
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .peppy-track-subtitle {
          font-size: 12px;
          color: rgba(255, 255, 255, 0.8);
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        /* Buttons */
        .peppy-controls {
          display: flex;
          align-items: center;
          gap: 10px;
          z-index: 2;
        }

        .peppy-btn {
          width: 38px;
          height: 38px;
          border-radius: 50%;
          border: none;
          display: flex;
          justify-content: center;
          align-items: center;
          cursor: pointer;
          transition: transform 0.2s, background 0.2s;
        }

        .peppy-btn:hover {
          transform: scale(1.1);
        }

        .peppy-btn:active {
          transform: scale(0.95);
        }

        .play-btn {
          background: #fff;
          color: #E65100;
          box-shadow: 0 4px 10px rgba(0,0,0,0.2);
        }

        .play-btn .material-icons-round {
          font-size: 24px;
        }

        .close-btn {
          background: rgba(0,0,0,0.2);
          color: #fff;
          width: 32px;
          height: 32px;
        }

        .close-btn .material-icons-round {
          font-size: 18px;
        }

        /* Progress Bar (Integrated at the bottom of the pill) */
        .peppy-progress-bar {
          position: absolute;
          bottom: 0;
          left: 0;
          width: 100%;
          height: 5px;
          background: rgba(0,0,0,0.15);
        }

        .peppy-progress-fill {
          height: 100%;
          background: #fff;
          transition: width 0.1s linear;
          box-shadow: 0 0 8px rgba(255,255,255,0.8);
        }

        /* Mobile Adjustments */
        @media (max-width: 480px) {
          .peppy-mini-player {
            bottom: 80px; /* Above bottom nav */
            right: 15px;
            left: 15px;
          }
          .peppy-player-glass {
            width: auto;
          }
        }
      `}} />
    </div>
  );
}
