# Module compte

Périmètre : connexion, inscription, vérification, réinitialisation, profils, compte et modale de connexion/offres.

Les deux interfaces de connexion par e-mail ouvrent `/forgot-password`. La réponse reste neutre pour les demandes acceptées. Le lien reçu ouvre `/reset-password` et un lien incomplet ou expiré permet de renouveler la demande. Ces pages sont exclues de l’indexation.

Entrée UI : index.js. Entrée données : data.js (deleteMyAccount). Les routes Next composent les pages.

Accès : /auth, /profiles, /users/me et adaptateurs /api/auth. Dépendances : shared/session, shared/auth et shared/config. Aucun import du catalogue. La session est transversale car consommée par tous les domaines. Le backend contrôle la propriété des profils et du compte.
