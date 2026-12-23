# Module compte

Périmètre : connexion, inscription, vérification, réinitialisation, profils, compte et modale de connexion/offres.

La page publique `/delete-account` propose un lien vers `/profile`. Le profil déclenche `deleteMyAccount` après confirmation. En cas de succès, la déconnexion efface le profil local. Le test Chromium dans `test/launch.browser.mjs` simule une annulation, un refus serveur et un succès sur un compte fictif.

Les écrans publics de connexion et de récupération partagent la feuille de style `login.css`. Le sélecteur n’affiche que les profils renvoyés par Nest. Une liste vide invite à créer un profil. Une panne propose de réessayer. Le compte propose de changer de profil ou de joindre le support par e-mail.

Les deux interfaces de connexion par e-mail ouvrent `/forgot-password`. La réponse reste neutre pour les demandes acceptées. Le lien reçu ouvre `/reset-password` et un lien incomplet ou expiré permet de renouveler la demande. Ces pages sont exclues de l’indexation.

L’inscription demande une adresse e-mail et l’acceptation des conditions d’utilisation (`TermsConsent`, page et modale). La case est décochée par défaut et l’acceptation est contrôlée dans le navigateur ; l’API ne l’enregistre pas. La connexion par téléphone reste ouverte aux comptes existants. `/forgot-password` affiche aussi l’adresse de contact, pour les comptes sans e-mail et pendant une panne d’envoi.

Entrée UI : index.js. Entrée données : data.js (deleteMyAccount). Les routes Next composent les pages.

Les pages et la modale appellent une seule fois `login(token, refreshToken)` de `useSession()`. Le contexte attend la validation par `/api/auth/login` avant de publier le rôle. Le jeton d’accès reste en mémoire et les cookies HttpOnly persistent. Le renouvellement est commun aux appels concurrents de l’onglet. Depuis la racine, lancer `node --test web-app/test/auth-client.test.mjs` pour contrôler ce comportement.

Accès : /auth, /profiles, /users/me et adaptateurs /api/auth. Dépendances : shared/session, shared/auth et shared/config. Aucun import du catalogue. La session est transversale car consommée par tous les domaines. Le backend contrôle la propriété des profils et du compte.
