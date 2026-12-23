import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cover, ShareButton, TrackLinks, TrackListening } from "@/modules/catalog";
import { getPublicTrack } from "@/modules/catalog/data";
import styles from "../djelison.module.css";

const site = "https://djelis.com";
const types = { sons: "MusicRecording", clips: "MusicRecording", podcasts: "PodcastEpisode" };

// Une seule lecture de l’API pour les métadonnées et la page.
const load = cache(async slug => {
  return (await getPublicTrack(decodeURIComponent(slug))) || notFound();
});

function describe(track) {
  if (track.synopsis) {
    const text = track.synopsis.replace(/\s+/g, " ");
    return text.length > 160 ? `${text.slice(0, 157).trimEnd()}…` : text;
  }
  const action = track.youtubeId ? "Regardez" : "Écoutez";
  return `${action} « ${track.title} »${track.artist ? ` de ${track.artist}` : ""} sur DjeliSon, la musique et les récits d’Afrique de l’Ouest.`;
}

// Les pochettes d’origine peuvent peser plusieurs mégaoctets. Les messageries
// ignorent les images trop lourdes, d’où la version réduite par Next.
function shareImage(track) {
  if (track.image.startsWith("https://i.ytimg.com/")) return track.image;
  if (track.image.startsWith("https://api.djelis.com/")) {
    return `${site}/_next/image?url=${encodeURIComponent(track.image)}&w=640&q=75`;
  }
  return `${site}/assets/partage.jpg`;
}

export async function generateMetadata({ params }) {
  const { track } = await load((await params).slug);
  const name = track.artist ? `${track.title} – ${track.artist}` : track.title;
  return {
    title: `${name} | Djeli’S`,
    description: describe(track),
    alternates: { canonical: track.path },
    openGraph: {
      type: "website",
      siteName: "Djeli’S",
      locale: "fr_FR",
      title: name,
      url: track.path,
      images: [{ url: shareImage(track), alt: `Pochette de ${track.title}` }],
    },
  };
}

export default async function TrackPage({ params }) {
  const { track, tracks } = await load((await params).slug);
  const others = tracks.filter(({ id }) => id !== track.id).slice(0, 8);
  const url = site + track.path;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": types[track.section] || "CreativeWork",
        "@id": url,
        url,
        name: track.title,
        description: describe(track),
        image: shareImage(track),
        ...(track.publishedAt && { datePublished: track.publishedAt }),
        ...(track.artist && (types[track.section] === "MusicRecording"
          ? { byArtist: { "@type": "MusicGroup", name: track.artist } }
          : { author: { "@type": "Person", name: track.artist } })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [["Djeli’S", site], ["DjeliSon", `${site}/djelison`], [track.title, url]]
          .map(([name, item], index) => ({ "@type": "ListItem", position: index + 1, name, item })),
      },
    ],
  };

  return (
    <div className={styles.page}>
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Link href="/djelison" className={styles.back}>
        <span className="material-icons-round" aria-hidden="true">arrow_back</span>
        DjeliSon
      </Link>
      <article className={styles.track}>
        <Cover item={track} alt={`Pochette de ${track.title}`} sizes="(max-width: 760px) 92vw, 540px" preload />
        <div>
          <p className={styles.label}>{track.label}</p>
          <h1>{track.title}</h1>
          {track.artist && <p className={styles.artist}>{track.artist}</p>}
          {track.synopsis && <p className={styles.synopsis}>{track.synopsis}</p>}
          <div className={styles.actions}>
            <TrackListening key={track.id} track={track} />
            <ShareButton item={{ title: track.title, artist: track.artist, path: track.path }} />
          </div>
        </div>
      </article>
      {others.length > 0 && (
        <section aria-labelledby="others">
          <h2 id="others">À découvrir aussi</h2>
          <TrackLinks tracks={others} />
        </section>
      )}
    </div>
  );
}
