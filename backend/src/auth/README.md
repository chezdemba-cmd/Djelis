# Authentification

Entrée Nest : AuthModule ; contrôleur : /api/v1/auth. Dépendances : Prisma, JwtService, notifications e-mail/SMS et throttler.

Les demandes de récupération passent par `POST /api/v1/auth/forgot-password` avec `email`. Le serveur répond 400 aux corps invalides, 429 en cas de dépassement et 503 si la configuration d’envoi manque. Pour une requête valide, la réponse reste identique quel que soit le compte. Seule une correspondance active et unique déclenche l’envoi à l’adresse enregistrée. Un refus du prestataire invalide le lien concerné.

Configurer `RESEND_API_KEY`, `EMAIL_FROM` avec un expéditeur vérifié et `APP_URL=https://djelis.com` dans le service API. Le lien expire après une heure. `POST /api/v1/auth/reset-password` reçoit `token` et `new_password` (8 à 128 caractères). La transaction consomme le lien une seule fois et supprime les sessions en base.

RegisterDto et LoginDto sont des classes concrètes héritant de DeviceDto. Ne pas les remplacer par des types intersections dans les paramètres décorés : la métadonnée doit rester la classe afin que ValidationPipe applique les décorateurs. Les noms JSON existants deviceUuid/deviceName/os et les en-têtes x-device-* sont conservés.

La configuration commune configure() de bootstrap.ts installe le même ValidationPipe dans le runtime standard/serverless et les tests HTTP. auth-validation.spec.ts teste sans base les refus avant appel du service. Le test e2e avec base réutilise cette configuration mais n'est pas exécuté lors des tests unitaires.
