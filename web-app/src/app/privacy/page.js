import Link from "next/link";
import LegalPage from "@/app/components/LegalPage";

export const metadata = {
  alternates: { canonical: "/privacy" },
  title: "Politique de Confidentialité | Djeli'S",
  description:
    "Données utilisées par Djeli'S sur le web et sur mobile, gestion du compte et demandes de suppression.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage path="/privacy" title="Politique de confidentialité" updated="22 décembre 2026">
      <section>
        <h2>1. Services concernés</h2>
        <p>
          Cette politique concerne le site <a href="https://djelis.com">djelis.com</a> et les
          applications mobiles de Djeli&apos;S. Pendant le lancement, DjeliSon permet
          d&apos;écouter de la musique et de regarder des clips avec un compte gratuit.
        </p>
      </section>

      <section>
        <h2>2. Données utilisées</h2>
        <ul>
          <li>
            <strong>Compte et profils.</strong> Selon la méthode choisie, nous utilisons
            votre adresse e-mail ou votre numéro de téléphone pour identifier le compte et
            vous transmettre des liens ou codes de vérification. Nous enregistrons une
            empreinte de votre mot de passe, les noms et avatars des profils et le choix
            du mode Jeunesse.
          </li>
          <li>
            <strong>Lecture.</strong> Le service associe au profil les favoris, la progression
            et l&apos;historique lorsque vous utilisez ces fonctions. Le navigateur conserve
            le profil sélectionné sur votre appareil pour le retrouver à votre prochaine visite.
          </li>
          <li>
            <strong>Connexion.</strong> Le service utilise des identifiants de session,
            des informations sur votre appareil et votre adresse IP pour gérer les accès,
            limiter les abus et vérifier les restrictions de diffusion.
          </li>
          <li>
            <strong>Diagnostic.</strong> Si le suivi des erreurs est activé pour votre
            version de l&apos;application, Sentry peut recevoir un rapport technique
            indiquant notamment la version de l&apos;application, le type d&apos;appareil
            et la trace de l&apos;erreur.
          </li>
          <li>
            <strong>Paiements.</strong> Les paiements sont désactivés pendant le lancement.
            Lorsqu&apos;une transaction est effectuée, le service enregistre notamment sa
            référence, sa date, son montant, sa devise, son statut et le prestataire utilisé.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Utilisation des données</h2>
        <p>
          Ces informations servent à vous connecter, à récupérer l&apos;accès à votre compte,
          à personnaliser chaque profil, à filtrer les contenus jeunesse et à permettre
          la lecture. Elles servent aussi à corriger les erreurs, à prévenir la fraude et,
          pour les services payants, à gérer la facturation.
        </p>
      </section>

      <section>
        <h2>4. Protection des accès</h2>
        <p>
          Le site et les applications utilisent HTTPS pour communiquer avec nos serveurs.
          Le navigateur utilise des cookies de session. Les applications mobiles utilisent
          le stockage sécurisé de l&apos;appareil pour conserver les jetons de connexion.
          Le serveur vérifie les droits de lecture avant de délivrer un lien temporaire
          vers un média protégé.
        </p>
      </section>

      <section>
        <h2>5. Services tiers</h2>
        <p>
          Djeli&apos;S ne vend ni ne loue vos données à des fins publicitaires.
          Nos prestataires techniques traitent les informations nécessaires
          à l&apos;hébergement, à la diffusion, à l&apos;envoi des e-mails et des SMS
          ou au diagnostic des erreurs. Pour les paiements, nous faisons appel à
          Wave et CinetPay. Nous pouvons également communiquer des informations aux
          autorités lorsqu&apos;une obligation légale nous y contraint.
        </p>
        <p>
          Certains clips utilisent le lecteur intégré de YouTube. Quand il se charge,
          votre appareil communique avec Google, qui peut recevoir votre adresse IP,
          des informations techniques et des données sur votre utilisation du lecteur.
          Consultez les{" "}
          <a href="https://policies.google.com/privacy?hl=fr">
            règles de confidentialité de Google
          </a>.
        </p>
      </section>

      <section>
        <h2>6. Vos droits et la suppression du compte</h2>
        <p>
          Vous pouvez demander à consulter ou à rectifier vos données, à vous opposer
          aux traitements non essentiels ou à supprimer votre compte. Écrivez à{" "}
          <a href="mailto:privacy@djelis.com">privacy@djelis.com</a>.
          Ne communiquez jamais votre mot de passe ou un code de vérification.
        </p>
        <p>
          Pour supprimer directement votre compte, ouvrez votre espace personnel et
          choisissez <strong>Supprimer mon compte</strong>. Cette action est définitive
          après confirmation. La page{" "}
          <Link href="/delete-account">Suppression du compte</Link>{" "}
          détaille les démarches sur le web et sur mobile, y compris si vous ne pouvez
          plus vous connecter.
        </p>
      </section>

      <section>
        <h2>7. Conservation et suppression des données</h2>
        <p>
          Les informations du compte restent dans la base active jusqu&apos;à la
          suppression du compte. Cette suppression entraîne celle des profils, favoris,
          historiques de lecture, appareils enregistrés, sessions, locations et abonnements
          associés. Les données supprimées peuvent rester dans les sauvegardes techniques
          jusqu&apos;au renouvellement de celles-ci.
        </p>
        <p>
          Les références et les montants des paiements éventuels restent dans les
          enregistrements comptables pour la durée applicable. Le lien avec votre
          identifiant de compte est retiré lors de la suppression.
        </p>
        <p>
          Les codes SMS sont valables 5 minutes, les liens de réinitialisation du mot
          de passe 1 heure et les liens de vérification de l&apos;adresse e-mail 24 heures.
          Ces délais limitent l&apos;utilisation des codes et des liens. Pour toute question
          sur la conservation des données ou des sauvegardes, contactez-nous à
          l&apos;adresse ci-dessous.
        </p>
      </section>

      <section>
        <h2>8. Profils Jeunesse</h2>
        <p>
          Lorsqu&apos;un profil Jeunesse est sélectionné, le catalogue applique un
          filtre selon la classification des contenus. Nous ne collectons aucune
          donnée à des fins commerciales sur les profils enfants.
        </p>
      </section>

      <section>
        <h2>9. Nous contacter</h2>
        <p>
          Pour exercer vos droits ou poser une question, écrivez à notre équipe.
        </p>
        <div>
          <p><strong>Djeli&apos;S Platform</strong></p>
          <p>Email Confidentialité : <a href="mailto:privacy@djelis.com">privacy@djelis.com</a></p>
          <p>Support général : <a href="mailto:contact@djelis.com">contact@djelis.com</a></p>
          <p>Site officiel : <a href="https://djelis.com">https://djelis.com</a></p>
        </div>
      </section>
    </LegalPage>
  );
}
