import Link from "next/link";
import { connection } from "next/server";
import { DjelisonPage, TrackLinks } from "@/modules/catalog";
import { getPublicTracks } from "@/modules/catalog/data";
import styles from "./djelison.module.css";

export const metadata = {
  title: "DjeliSon : musique, clips et récits d’Afrique de l’Ouest | Djeli’S",
  description: "Découvrez les sons, les clips, les récits et les podcasts d’Afrique de l’Ouest disponibles sur DjeliSon.",
  alternates: { canonical: "/djelison" },
};

export default async function Page() {
  await connection();
  const { sections, tracks } = await getPublicTracks();
  const groups = sections
    .map(section => ({ ...section, tracks: tracks.filter(track => track.section === section.id) }))
    .filter(section => section.tracks.length);

  return (
    <DjelisonPage>
      <div className={styles.page}>
        <h1>DjeliSon</h1>
        <p className={styles.intro}>
          La musique, les clips et les récits d’Afrique de l’Ouest. <Link href="/register">Créez un compte</Link> pour les écouter.
        </p>
        {groups.map(section => (
          <section key={section.id} aria-labelledby={section.id}>
            <h2 id={section.id}>{section.label}</h2>
            <TrackLinks tracks={section.tracks} />
          </section>
        ))}
        {!groups.length && <p>Aucun titre disponible pour le moment.</p>}
      </div>
    </DjelisonPage>
  );
}
