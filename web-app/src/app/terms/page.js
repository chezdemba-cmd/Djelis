import Link from "next/link";
import LegalPage from "@/app/components/LegalPage";
import { CONTACT_EMAIL } from "@/shared/config/contact";

export const metadata = {
  alternates: { canonical: "/terms" },
  title: "Conditions Générales d'Utilisation (CGU) | Djeli'S",
  description:
    "Conditions générales d'utilisation et de vente de la plateforme de streaming Djeli'S (DjaaSoo et DjeliSon).",
};

export default function TermsPage() {
  return (
    <LegalPage path="/terms" title="Conditions générales d’utilisation" updated="23 décembre 2026">
      <section>
        <h2>1. Objet du Service</h2>
        <p>
          Les présentes Conditions Générales d&apos;Utilisation (CGU) régissent
          l&apos;accès et l&apos;utilisation de la plateforme de streaming{" "}
          <strong>Djeli&apos;S</strong>, éditée et exploitée sur le web (
          <a href="https://djelis.com">https://djelis.com</a>) et sur les applications
          mobiles officielles.
        </p>
        <p>
          Pendant le lancement, DjeliSon est gratuit avec un compte.
          L&apos;espace vidéo DjaaSoo est en préparation.
        </p>
        <ul>
          <li>
            <strong>DjaaSoo</strong> est le futur service de vidéo à la demande (cinéma,
            séries, documentaires, captations théâtrales et humour).
          </li>
          <li>
            <strong>DjeliSon</strong> réunit la musique et les clips vidéo.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Acceptation des Conditions</h2>
        <p>
          Pour créer un compte, l&apos;utilisateur doit accepter les présentes
          conditions en cochant la case prévue à l&apos;inscription. Sans cette
          acceptation, le compte n&apos;est pas créé.
        </p>
        <p>
          Les artistes, producteurs et ayants droit qui confient une œuvre à
          Djeli&apos;S acceptent également ces conditions, comme le précise la{" "}
          <a href="#artistes">section 6</a>.
        </p>
      </section>

      <section>
        <h2>3. Inscription et Sécurité du Compte</h2>
        <p>
          Pour accéder à l&apos;intégralité des contenus et fonctionnalités,
          l&apos;utilisateur doit créer un compte personnel avec une adresse e-mail
          et un mot de passe.
        </p>
        <p>
          L&apos;utilisateur est seul responsable de la confidentialité de ses identifiants.
          Toute utilisation de la plateforme réalisée avec ses identifiants est réputée
          effectuée par lui-même.
        </p>
      </section>

      <section>
        <h2>4. Tarifs, Abonnements et Locations (VOD)</h2>
        <p>
          Les abonnements et les locations sont désactivés pendant le lancement.
          Les formules payantes ci-dessous ne s&apos;appliquent que si elles sont
          disponibles au moment de votre commande.
        </p>
        <ul>
          <li>
            Les <strong>contenus gratuits</strong> sont accessibles aux utilisateurs inscrits.
          </li>
          <li>
            Le <strong>Pass Premium</strong> donne un accès illimité au catalogue couvert pendant la période souscrite.
          </li>
          <li>
            La <strong>location à l&apos;acte</strong> donne accès à un film ou un spectacle pour une durée de 48 heures à compter de la validation du
            paiement.
          </li>
        </ul>
        <p>
          Lorsque le paiement est disponible, les prestataires proposés sont{" "}
          <strong>Wave Mobile Money</strong> et <strong>CinetPay</strong> (Orange Money, MTN, Moov, cartes bancaires).
        </p>
      </section>

      <section>
        <h2>5. Propriété Intellectuelle et Droits d&apos;Auteur</h2>
        <p>
          L&apos;ensemble des œuvres (films, musiques, scénarios, illustrations, marques
          et logos) présents sur Djeli&apos;S sont protégés par le droit d&apos;auteur
          et les traités internationaux relatifs à la propriété intellectuelle.
        </p>
        <p>
          Djeli&apos;S concède à l&apos;utilisateur une licence personnelle, non exclusive,
          non transférable et révocable, strictement limitée à un usage privé et familial.
          Sont formellement interdits : la capture de flux, le téléchargement illicite,
          la rediffusion publique, la copie ou la commercialisation de tout ou partie des
          contenus.
        </p>
        <p>
          Pour les clips diffusés via le lecteur intégré de YouTube, les{" "}
          <a href="https://www.youtube.com/t/terms">conditions d’utilisation de YouTube</a>{" "}
          s’appliquent également.
        </p>
      </section>

      <section id="artistes">
        <h2>6. Artistes et Œuvres Diffusées</h2>
        <p>
          En envoyant une œuvre à Djeli&apos;S pour qu&apos;elle y soit diffusée,
          l&apos;artiste, le producteur ou l&apos;ayant droit{" "}
          <strong>accepte les présentes conditions d&apos;utilisation</strong>. Elles
          s&apos;appliquent pendant toute la durée de diffusion de l&apos;œuvre sur
          Djeli&apos;S.
        </p>
        <p>La personne qui envoie l&apos;œuvre :</p>
        <ul>
          <li>
            garantit qu&apos;elle détient les droits nécessaires, ou l&apos;accord de tous
            les ayants droit (auteurs, compositeurs, interprètes et producteurs) ;
          </li>
          <li>
            autorise Djeli&apos;S, sans exclusivité, à héberger l&apos;œuvre, à
            l&apos;adapter techniquement et à la diffuser sur son site et ses
            applications ;
          </li>
          <li>
            autorise l&apos;affichage du titre, du nom de l&apos;artiste et des visuels
            fournis pour présenter l&apos;œuvre, y compris sur les réseaux sociaux de
            Djeli&apos;S.
          </li>
        </ul>
        <p>
          L&apos;artiste conserve ses droits sur son œuvre et reste libre de la diffuser
          ailleurs. Toute rémunération ou exclusivité fait l&apos;objet d&apos;un accord
          écrit séparé.
        </p>
        <p>
          Pour demander le retrait d&apos;une œuvre ou signaler une diffusion sans
          autorisation, l&apos;ayant droit peut écrire à{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </section>

      <section>
        <h2>7. Disponibilité et Territoires de Diffusion</h2>
        <p>
          Certains contenus peuvent faire l&apos;objet de restrictions géographiques
          (géo-blocage légal) conformément aux accords conclus avec les créateurs,
          producteurs et ayants droit. Djeli&apos;S s&apos;efforce d&apos;assurer une
          disponibilité du service 24h/24 et 7j/7, sous réserve des périodes de
          maintenance programmée.
        </p>
      </section>

      <section>
        <h2>8. Résiliation et Clôture de Compte</h2>
        <p>
          L&apos;utilisateur peut à tout moment résilier son abonnement ou demander la
          suppression définitive de son compte sur la{" "}
          <Link href="/delete-account">page dédiée à la suppression du compte</Link>.
          La résiliation d&apos;un abonnement met fin
          au renouvellement automatique à l&apos;échéance de la période en cours.
        </p>
      </section>

      <section>
        <h2>9. Loi Applicable et Juridiction</h2>
        <p>
          Les présentes conditions sont régies et interprétées conformément au droit
          applicable. En cas de litige, les parties s&apos;efforceront de trouver une
          solution amiable avant toute action judiciaire.
        </p>
      </section>

      <section>
        <h2>10. Contact</h2>
        <p>
          Notre équipe répond aux questions et aux réclamations sur le service.
        </p>
        <div>
          <p><strong>Service Client Djeli&apos;S</strong></p>
          <p>Email : <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
        </div>
      </section>
    </LegalPage>
  );
}
