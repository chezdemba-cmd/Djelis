"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/shared/session/SessionContext";
import { LAUNCH_MODE } from "@/shared/config/launchMode";
import { getAudioCatalog, isKidsFriendly } from "@/modules/catalog/data";
import styles from "./page.module.css";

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

function Cover({ item }) {
  const [unavailable, setUnavailable] = useState(false);
  const src = unavailable ? "/icons/djelis-512.png" : item.image;
  const optimize = /^https:\/\/(?:api\.djelis\.com\/api\/v1\/media\/covers\/[^/?#]+|i\.ytimg\.com\/vi\/[\w-]{11}\/hqdefault\.jpg)$/.test(src);
  return <Image src={src} unoptimized={!optimize} alt="" width={420} height={246}
    sizes="(max-width: 760px) 50vw, 320px" onError={() => setUnavailable(true)} />;
}

function Selection() {
  const [titles, setTitles] = useState([]);
  const [selected, setSelected] = useState(null);
  const dialog = useRef(null);

  useEffect(() => {
    let active = true;
    getAudioCatalog().then(items => {
      if (!active) return;
      const covers = new Set();
      const selection = items.filter(item => {
        if (!isKidsFriendly(item.age) || !item.coverKey || covers.has(item.coverKey)) return false;
        covers.add(item.coverKey);
        return true;
      });
      setTitles(selection.slice(0, 5));
    }).catch(() => {
      // La page publique reste utilisable pendant une panne du catalogue.
    });
    return () => { active = false; };
  }, []);

  if (!titles.length) return null;
  return (
    <section className={styles.selection} aria-labelledby="selection-title">
      <h2 id="selection-title">À découvrir sur DjeliSon</h2>
      <div className={styles.titles}>
        {titles.map(item => (
          <button type="button" key={item.id} aria-haspopup="dialog" className={styles.title} onClick={() => {
            setSelected(item);
            dialog.current.showModal();
          }}>
            <Cover item={item} />
            <strong>{item.title}</strong>
            <span>{item.isClip ? "Clip" : item.genre}</span>
          </button>
        ))}
      </div>
      <dialog className={styles.preview} ref={dialog} aria-labelledby="title-name" onClose={() => setSelected(null)}>
        {selected && <>
          <Cover item={selected} />
          <h2 id="title-name">{selected.title}</h2>
          <p>Connectez-vous pour retrouver ce titre dans la rubrique DjeliSon.</p>
          <Link className={styles.cta} href="/login">Se connecter</Link>
          <Link className={styles.register} href="/register">Créer un compte</Link>
        </>}
        <button type="button" aria-label="Fermer" onClick={() => dialog.current.close()}>
          <span className="material-icons-round" aria-hidden="true">close</span>
        </button>
      </dialog>
    </section>
  );
}

export default function Home() {
  const { isAuthenticated, isLoading } = useSession();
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
      {!isLoading && !isAuthenticated && <Selection />}
      <footer className={styles.footer}>
        <span>© Djeli’S</span>
        <Link href="/privacy">Confidentialité</Link>
        <Link href="/terms">Conditions d’utilisation</Link>
        <Link href="/delete-account">Supprimer mon compte</Link>
      </footer>
    </div>
  );
}
