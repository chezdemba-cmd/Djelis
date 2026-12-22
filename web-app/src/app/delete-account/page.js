import Link from "next/link";
import LegalPage from "@/app/components/LegalPage";

export const metadata = {
  alternates: { canonical: "/delete-account" },
  title: "Suppression de compte | Djeli'S",
  description:
    "Comment demander la suppression de votre compte Djeli'S et de vos données personnelles.",
};

export default function DeleteAccountPage() {
  return (
    <LegalPage path="/delete-account" title="Suppression de votre compte Djeli’S" updated="22 décembre 2026">
      <section>
        <h2>Comment demander la suppression</h2>
        <ol>
          <li>
            <strong>Sur le web</strong>, <Link href="/login">connectez-vous</Link> et
            choisissez votre profil. Dans <Link href="/profile">Profil</Link>,
            sélectionnez <strong>Supprimer mon compte</strong> puis confirmez.
          </li>
          <li>
            <strong>Sur mobile</strong>, ouvrez <strong>Compte</strong>, touchez{" "}
            <strong>Supprimer mon compte</strong> et confirmez les deux étapes.
          </li>
          <li>
            <strong>Sans accès à votre compte</strong>, écrivez à{" "}
            <a href="mailto:privacy@djelis.com">privacy@djelis.com</a> avec
            pour objet « Demande de suppression de compte ». Utilisez l&apos;adresse
            associée au compte ou indiquez le numéro utilisé pour vous inscrire.
            Nous vérifions votre identité avant de traiter la demande sous 48 heures.
          </li>
        </ol>
        <p>
          La suppression concerne <strong>tous les profils du compte</strong>.
          Elle est définitive une fois confirmée et acceptée par le service.
        </p>
        <p>
          Ne transmettez jamais votre mot de passe ou un code de vérification par e-mail.
        </p>
      </section>

      <section>
        <h2>Données supprimées</h2>
        <ul>
          <li>le compte et les identifiants de connexion</li>
          <li>tous les profils utilisateurs (dont profils Jeunesse)</li>
          <li>l&apos;historique de lecture et la progression</li>
          <li>les favoris (« Ma liste »)</li>
          <li>les appareils et sessions enregistrés</li>
          <li>les locations associées au compte</li>
          <li>les abonnements en cours</li>
        </ul>
      </section>

      <section>
        <h2>Données conservées</h2>
        <p>
          Les enregistrements des paiements éventuels sont dissociés de votre compte
          et conservés pour les besoins comptables applicables. Les sauvegardes techniques
          peuvent contenir des données antérieures à la suppression jusqu&apos;à leur
          renouvellement.
        </p>
      </section>

      <section>
        <h2>Contact</h2>
        <p>
          Confidentialité :{" "}
          <a href="mailto:privacy@djelis.com">privacy@djelis.com</a>
          <br />
          Support général :{" "}
          <a href="mailto:contact@djelis.com">contact@djelis.com</a>
        </p>
      </section>
    </LegalPage>
  );
}
