"use client";

import { useSession } from "@/shared/session/SessionContext";
import { ProfileSelector } from "@/modules/account";
import { LAUNCH_MODE } from "@/shared/config/launchMode";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import styles from "./browse.module.css";

export default function BrowsePage() {
  const { isAuthenticated, currentProfile, selectProfile } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/');
    }
  }, [isAuthenticated, router]);

  if (!isAuthenticated) return null;

  if (!currentProfile) {
    return <ProfileSelector onSelectProfile={selectProfile} />;
  }

  const audio = { name: "DjeliSon", path: "/djelison", image: "/assets/kora.png", info: "Musique, clips et récits", icon: "headphones" };
  const films = { name: "DjaaSoo", path: "/djaasoo", image: "/assets/king.png", info: "Films, séries et théâtre", icon: LAUNCH_MODE ? "lock" : "movie" };
  const choices = LAUNCH_MODE ? [audio, films] : [films, audio];

  return (
    <section className={styles.browse}>
      <h1>Que souhaitez-vous explorer ?</h1>
      <div className={styles.choices}>
        {choices.map(choice => (
          <Link className={styles.choice} key={choice.path} href={choice.path}>
            <Image src={choice.image} alt="" fill sizes="(max-width: 700px) 90vw, 460px" />
            <span className={styles.label}>
              <span className="material-icons-round" aria-hidden="true">{choice.icon}</span>
              {choice.icon === "lock" ? "Bientôt disponible" : choice === audio ? "Écouter" : "Regarder"}
            </span>
            <strong>{choice.name}</strong>
            <span>{choice.info}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
