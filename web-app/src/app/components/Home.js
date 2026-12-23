"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/shared/session/SessionContext";
import { LAUNCH_MODE } from "@/shared/config/launchMode";
import { SOCIAL_LINKS } from "@/shared/config/contact";
import { Cover } from "@/modules/catalog";
import styles from "./Home.module.css";

function InstallLink() {
  const [prompt, setPrompt] = useState(null);
  const [instructions, setInstructions] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const ready = event => {
      event.preventDefault();
      setPrompt(event);
    };
    const done = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", done);
    };
  }, []);

  if (installed) return null;
  return (
    <div className={styles.install}>
      <button type="button" aria-expanded={instructions} onClick={async () => {
        if (!prompt) return setInstructions(!instructions);
        setPrompt(null);
        try {
          await prompt.prompt();
        } catch {
          setInstructions(true);
        }
      }}>
        <span className="material-icons-round" aria-hidden="true">install_mobile</span>
        Ajouter à l’écran d’accueil
      </button>
      {instructions && (
        <p>Sur iPhone ou iPad, ouvrez le site dans Safari, touchez Partager puis « Sur l’écran d’accueil ». Sur Android, ouvrez le menu de Chrome puis « Ajouter à l’écran d’accueil ».</p>
      )}
    </div>
  );
}

function Selection({ titles }) {
  return (
    <section className={styles.selection} aria-labelledby="selection-title">
      <h2 id="selection-title">À découvrir sur DjeliSon</h2>
      <div className={styles.titles}>
        {titles.map(item => (
          <Link key={item.id} href={item.path} className={styles.title}>
            <Cover item={item} />
            <strong>{item.title}</strong>
            <span>{item.artist || item.label}</span>
          </Link>
        ))}
      </div>
      <Link className={styles.all} href="/djelison">Voir tous les titres</Link>
    </section>
  );
}

export default function Home({ titles }) {
  const { isAuthenticated } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (isAuthenticated) router.replace("/browse");
  }, [isAuthenticated, router]);

  return (
    <div className={styles.home}>
      <section className={styles.hero}>
        <div className={styles.art}>
          <Image src="/assets/kora.png" alt="" fill preload sizes="(max-width: 760px) 140vw, 72vw" />
        </div>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>{LAUNCH_MODE ? "DjeliSon · Accès gratuit" : "DjaaSoo & DjeliSon"}</p>
          <h1>Les voix de <br /><em>l’Afrique de l’Ouest</em></h1>
          <p className={styles.description}>{LAUNCH_MODE
            ? "Écoutez les artistes de la région et regardez leurs clips, gratuitement et sans abonnement."
            : "Retrouvez les films, les séries et la musique d’Afrique de l’Ouest au même endroit."}</p>
          <Link href={LAUNCH_MODE ? "/register" : "/login"} className={styles.cta}>
            {LAUNCH_MODE ? "Créer un compte gratuit" : "Commencer"}
            <span className="material-icons-round" aria-hidden="true">arrow_forward</span>
          </Link>
          <InstallLink />
        </div>
      </section>
      {!isAuthenticated && titles.length > 0 && <Selection titles={titles} />}
      <footer className={styles.footer}>
        <span>© Djeli’S</span>
        {SOCIAL_LINKS.map(({ name, url }) => (
          <a key={name} href={url} target="_blank" rel="noopener">{name}</a>
        ))}
        <Link href="/privacy">Confidentialité</Link>
        <Link href="/terms">Conditions d’utilisation</Link>
        <Link href="/delete-account">Supprimer mon compte</Link>
      </footer>
    </div>
  );
}
